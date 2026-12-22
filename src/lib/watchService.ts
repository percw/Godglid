import { deleteField, doc, getDocFromServer, onSnapshot, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { db } from './firebase';
import type { WatchChannel } from './watch';

const channelDoc = (channel: string) => doc(db, 'watchChannels', channel);

/** Finds the watch that shows this code. Null when the code is wrong or too old. */
export async function connectWatch(code: string): Promise<string | null> {
  const pairing = doc(db, 'watchPairings', code);
  const channel = await getDocFromServer(pairing).then(
    (found) => found.data()?.channel as string | undefined,
    (error) => {
      // The rules refuse codes that have run out
      if (error?.code === 'permission-denied') return undefined;
      throw error;
    }
  );
  if (!channel) return null;
  await writeBatch(db).update(channelDoc(channel), { pairedAt: serverTimestamp() }).delete(pairing).commit();
  return channel;
}

export async function sendTestToWatch(channel: string, test: { testId: string; names: string[]; notes: string[] }): Promise<void> {
  await updateDoc(channelDoc(channel), {
    ...test,
    sentAt: serverTimestamp(),
    resultFor: deleteField(),
    duels: deleteField(),
  });
}

/** Calls back at once and each time the watch has sent a duel. Null when the watch has been reset. */
export function followWatch(channel: string, onChange: (channel: WatchChannel | null) => void, onError: () => void): () => void {
  return onSnapshot(
    channelDoc(channel),
    (snapshot) => {
      if (!snapshot.metadata.fromCache) onChange((snapshot.data() as WatchChannel | undefined) ?? null);
    },
    onError
  );
}
