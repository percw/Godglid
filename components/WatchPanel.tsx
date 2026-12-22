import React, { useEffect, useState } from 'react';
import { Check, Loader2, Watch } from 'lucide-react';
import type { Ski } from '../types';
import { useI18n } from '../src/lib/i18n';
import { knockoutResults, type KnockoutState } from '../src/lib/knockout';
import {
  knockoutFromWatch,
  loadWatchLink,
  readPairingCode,
  readyForWatch,
  saveWatchLink,
  watchDuels,
  sameEntrants,
  watchNote,
  type WatchChannel,
  type WatchLink,
} from '../src/lib/watch';

// Firestore is only loaded for those who use a watch
const service = () => import('../src/lib/watchService');

interface WatchPanelProps {
  skis: Ski[];
  /** Pairs or products in the order they meet. Empty when nothing is typed on this device. */
  entrants: string[];
  mode: 'glide' | 'product';
  describe: (id: string) => { title: string; detail: string };
  /** Puts the duels from the watch into the test. */
  onDuels: (knockout: KnockoutState, mode: 'glide' | 'product') => void;
  /** Shows the finished test, ready to save. */
  onShowResult: () => void;
}

const primaryClass =
  'min-h-12 px-5 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-default';

const secondaryClass =
  'min-h-11 px-4 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-default';

export const WatchPanel: React.FC<WatchPanelProps> = ({ skis, entrants, mode, describe, onDuels, onShowResult }) => {
  const { tx } = useI18n();
  const [link, setLinkState] = useState<WatchLink | null>(loadWatchLink);
  const [channel, setChannel] = useState<WatchChannel | null>(null);
  const [asking, setAsking] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  const setLink = (next: WatchLink | null) => {
    saveWatchLink(next);
    setLinkState(next);
  };
  const noContact = tx(
    'Fikk ikke kontakt med klokketjenesten. Sjekk at du er på nett, og prøv igjen.',
    'Could not reach the watch service. Check that you are online and try again.'
  );

  const channelId = link?.channel;
  useEffect(() => {
    if (!channelId) return;
    let stop = () => {};
    let left = false;
    void service().then(
      ({ followWatch }) => {
        if (!left) stop = followWatch(channelId, setChannel, () => setProblem(noContact));
      },
      () => setProblem(noContact)
    );
    return () => {
      left = true;
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelId]);

  const fromWatch = channel && knockoutFromWatch(channel, link?.testId);
  const fromWatchJson = fromWatch ? JSON.stringify(fromWatch) : '';
  // Another test may be on the screen by now; then the duels wait for a tap
  const sameTest = !!fromWatch && (entrants.length === 0 || sameEntrants(fromWatch.slots, entrants));

  const takeDuels = () => {
    if (!link || !fromWatch) return;
    onDuels(fromWatch, link.mode ?? mode);
    setLink({ ...link, applied: fromWatchJson });
  };
  useEffect(() => {
    if (sameTest && fromWatchJson && link?.applied !== fromWatchJson) takeDuels();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromWatchJson, sameTest]);

  const connect = async (code: string) => {
    setBusy(true);
    setProblem('');
    try {
      const found = await (await service()).connectWatch(code);
      if (found) {
        setLink({ channel: found });
        setAsking(false);
        setTyped('');
      } else {
        setProblem(tx('Fant ikke koden. Se på klokka om den har fått en ny.', 'Code not found. Check if the watch shows a new one.'));
      }
    } catch {
      setProblem(noContact);
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    if (!link) return;
    setBusy(true);
    setProblem('');
    const testId = Date.now().toString(36);
    try {
      await (await service()).sendTestToWatch(link.channel, {
        testId,
        names: entrants,
        notes: entrants.map((id) => watchNote(mode === 'glide' ? skis.find((s) => s.id === id) : undefined)),
      });
      setLink({ channel: link.channel, testId, mode });
      onDuels({ slots: entrants, winners: {}, gaps: {} }, mode);
    } catch {
      setProblem(noContact);
    } finally {
      setBusy(false);
    }
  };

  const type = (value: string) => {
    setTyped(value);
    const code = readPairingCode(value);
    // The last letter is enough; no button to find with cold fingers
    if (code && !busy) void connect(code);
  };

  const box = 'p-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] space-y-3 text-sm';
  const problemLine = problem && (
    <p role="alert" className="text-red-600 dark:text-red-400 font-semibold">
      {problem}
    </p>
  );

  if (!link) {
    return (
      <div className={box}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-bold inline-flex items-center gap-2">
            <Watch size={18} /> {tx('Kjør testen fra Garmin-klokka', 'Run the test from your Garmin watch')}
          </p>
          {!asking && (
            <button type="button" onClick={() => setAsking(true)} className={secondaryClass}>
              {tx('Koble til klokka', 'Connect the watch')}
            </button>
          )}
        </div>
        {asking && (
          <label className="block space-y-2">
            <span>{tx('Åpne GodGlid på klokka og skriv koden du ser der.', 'Open GodGlid on the watch and type the code it shows.')}</span>
            <span className="mt-2 flex items-center gap-3">
              <input
                autoFocus
                value={typed}
                onChange={(e) => type(e.target.value)}
                autoCapitalize="characters"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                maxLength={8}
                placeholder="ABC 234"
                className="scroll-mb-48 h-14 w-44 text-center text-2xl font-mono font-bold uppercase rounded-xl bg-[#F7F9FC] dark:bg-[#161F30] border border-[#E2E8F0] dark:border-[#1E293B]"
              />
              {busy && <Loader2 size={20} className="animate-spin" />}
            </span>
          </label>
        )}
        {problemLine}
      </div>
    );
  }

  const duels = channel ? watchDuels(channel, link.testId) : 0;
  const total = (channel?.names?.length ?? 0) - 1;
  const standings = fromWatch && knockoutResults(fromWatch);

  return (
    <div className={box}>
      {link.testId && fromWatch && !sameTest ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>{tx('Klokka har dueller fra en annen test.', 'The watch has duels from another test.')}</p>
          <button type="button" onClick={takeDuels} className={primaryClass}>
            {tx('Hent dem', 'Load them')}
          </button>
        </div>
      ) : standings ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-bold inline-flex items-center gap-2 text-[#059669] dark:text-[#10B981]">
            <Check size={18} /> {tx(`Klokka er ferdig. ${describe(standings[0].ski_id!).title} vant.`, `The watch is done. ${describe(standings[0].ski_id!).title} won.`)}
          </p>
          <button
            type="button"
            onClick={() => {
              setLink({ channel: link.channel });
              onShowResult();
            }}
            className={primaryClass}
          >
            {tx('Se over og lagre', 'Check and save')}
          </button>
        </div>
      ) : link.testId ? (
        <p className="font-bold inline-flex items-center gap-2" aria-live="polite">
          <Watch size={18} />
          {duels > 0
            ? tx(`Klokka har kjørt ${duels} av ${total} dueller.`, `The watch has run ${duels} of ${total} duels.`)
            : tx('Testen er sendt. Åpne GodGlid på klokka.', 'The test is sent. Open GodGlid on the watch.')}
        </p>
      ) : (
        <p className="font-bold inline-flex items-center gap-2">
          <Watch size={18} /> {tx('Kjør duellene fra klokka, med mobilen i lomma.', 'Run the duels from the watch, with the phone in your pocket.')}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {!standings && entrants.length > 0 && (
          <button type="button" onClick={send} disabled={busy || !readyForWatch(entrants)} className={link.testId ? secondaryClass : primaryClass}>
            {busy ? <Loader2 size={18} className="animate-spin" /> : <Watch size={18} />}
            {link.testId ? tx('Send på nytt', 'Send again') : tx('Send til klokka', 'Send to the watch')}
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            setLink(null);
            setChannel(null);
            setProblem('');
          }}
          className="min-h-11 px-2 font-semibold underline underline-offset-4 cursor-pointer"
        >
          {tx('Koble fra klokka', 'Disconnect the watch')}
        </button>
      </div>
      {problemLine}
    </div>
  );
};
