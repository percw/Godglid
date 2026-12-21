import {
  collection,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  limit,
  writeBatch,
  serverTimestamp,
  Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import type { Athlete, Ski, TeamMember, TeamProfile, Tester, TestSession } from '../../types';

export const DEFAULT_WAX_INVENTORY = [
  'Swix TS6 Blue',
  'Swix TS7 Violet',
  'Swix TS8 Red',
  'Swix TSP5 Turquoise',
  'Swix VG35 Base',
  'Swix V40 Blue Extra',
  'Swix VP45',
  'Rode Violet Multigrade',
  'Rode RXL Liquid',
  'Guru Extreme 39',
  'Toko Jet Liquid Cold',
];

export const sanitizeDocId = (raw: string): string => {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || crypto.randomUUID();
};

export const generateInviteCode = (): string => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  for (let i = 0; i < 6; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
};

const stripUndefined = <T extends Record<string, any>>(obj: T): Record<string, any> => {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
};

const sanitizeSkiPayload = (ski: Ski, isUpdate: boolean) => {
  const id = sanitizeDocId(ski.id);
  const base: Record<string, any> = {
    id,
    nickname: (ski.nickname || '').slice(0, 80),
    owner_id: (ski.owner_id || 'unassigned').slice(0, 128),
    brand: (ski.brand || 'Unknown').slice(0, 60),
    model: (ski.model || '').slice(0, 80),
    technique: ski.technique === 'Classic' ? 'Classic' : 'Skate',
    construction: ['Cold', 'Warm', 'Universal', 'Wet', 'Unknown'].includes(ski.construction)
      ? ski.construction
      : 'Universal',
    grind: (ski.grind || '').slice(0, 60),
    structure: (ski.structure || '').slice(0, 80),
    is_active: Boolean(ski.is_active),
    fa: typeof ski.fa === 'number' && Number.isFinite(ski.fa) ? ski.fa : null,
    hr: typeof ski.hr === 'number' && Number.isFinite(ski.hr) ? ski.hr : null,
    p1: typeof ski.p1 === 'number' && Number.isFinite(ski.p1) ? ski.p1 : null,
    p2: typeof ski.p2 === 'number' && Number.isFinite(ski.p2) ? ski.p2 : null,
    created_at: (ski.created_at || new Date().toISOString()).slice(0, 40),
    updatedAt: serverTimestamp(),
  };
  if (!isUpdate) {
    base.createdAt = serverTimestamp();
  }
  return { docId: id, payload: base };
};

const sanitizeSessionPayload = (session: TestSession, isUpdate: boolean) => {
  const id = sanitizeDocId(session.id);
  const boundedResults = (session.results || []).slice(0, 64).map((r) =>
    stripUndefined({
      id: sanitizeDocId(r.id || crypto.randomUUID()),
      ski_id: r.ski_id ? String(r.ski_id).slice(0, 64) : undefined,
      rank: Number.isFinite(Number(r.rank)) ? Number(r.rank) : 99,
      diff_cm: Number.isFinite(Number(r.diff_cm)) ? Number(r.diff_cm) : 0,
      tester_id: r.tester_id ? String(r.tester_id).slice(0, 128) : undefined,
      is_race_pair: Boolean(r.is_race_pair),
      bib: r.bib ? String(r.bib).slice(0, 24) : undefined,
      product_name: r.product_name ? String(r.product_name).slice(0, 120) : undefined,
      grind: r.grind ? String(r.grind).slice(0, 60) : undefined,
      structure: r.structure ? String(r.structure).slice(0, 80) : undefined,
      wax: r.wax ? String(r.wax).slice(0, 80) : undefined,
      wax_app: r.wax_app ? String(r.wax_app).slice(0, 60) : undefined,
      topping: r.topping ? String(r.topping).slice(0, 80) : undefined,
      topping_app: r.topping_app ? String(r.topping_app).slice(0, 60) : undefined,
      feeling: typeof r.feeling === 'number' && Number.isFinite(r.feeling) ? r.feeling : undefined,
      kick_score: typeof r.kick_score === 'number' && Number.isFinite(r.kick_score) ? r.kick_score : undefined,
      glide_score: typeof r.glide_score === 'number' && Number.isFinite(r.glide_score) ? r.glide_score : undefined,
      kick_base: r.kick_base ? String(r.kick_base).slice(0, 80) : undefined,
      kick_middle: r.kick_middle ? String(r.kick_middle).slice(0, 80) : undefined,
      kick_top: r.kick_top ? String(r.kick_top).slice(0, 80) : undefined,
    })
  );

  const safeResults = boundedResults.length > 0 ? boundedResults : [{ id: crypto.randomUUID(), rank: 1, diff_cm: 0 }];

  const base: Record<string, any> = {
    id,
    date: (session.date || new Date().toISOString().split('T')[0]).slice(0, 20),
    location: (session.location || 'Unknown').slice(0, 120),
    session_type: session.session_type === 'Product' ? 'Product' : 'Fleet',
    product_category:
      session.session_type === 'Product' &&
      session.product_category &&
      ['Paraffin', 'Topping', 'Structure', 'Other'].includes(session.product_category)
        ? session.product_category
        : null,
    test_mode: session.test_mode === 'Chemistry' ? 'Chemistry' : 'Hardware',
    protocol: session.protocol === 'Kick' ? 'Kick' : 'Glide',
    tester_name: session.tester_name ? session.tester_name.slice(0, 100) : null,
    air_temp: typeof session.air_temp === 'number' && Number.isFinite(session.air_temp) ? session.air_temp : null,
    snow_temp: typeof session.snow_temp === 'number' && Number.isFinite(session.snow_temp) ? session.snow_temp : null,
    humidity: typeof session.humidity === 'number' && Number.isFinite(session.humidity) ? session.humidity : null,
    snow_type: (session.snow_type || 'Unknown').slice(0, 80),
    grain_shape: session.grain_shape ? String(session.grain_shape).slice(0, 40) : null,
    track_state: session.track_state ? String(session.track_state).slice(0, 40) : null,
    notes: (session.notes || '').slice(0, 2000),
    results: safeResults,
    updatedAt: serverTimestamp(),
  };
  if (!isUpdate) {
    base.createdAt = serverTimestamp();
  }
  return { docId: id, payload: base };
};

export interface UserProfileRecord {
  uid: string;
  displayName: string;
  teamId: string | null;
}

export async function loadOrCreateUserProfile(user: User): Promise<UserProfileRecord> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: user.uid,
        displayName: data.displayName || user.displayName || 'Technician',
        teamId: data.teamId || null,
      };
    }
    const displayName = (user.displayName || user.email?.split('@')[0] || 'Technician').slice(0, 100);
    await setDoc(ref, {
      uid: user.uid,
      displayName,
      teamId: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { uid: user.uid, displayName, teamId: null };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createTeamWorkspace(params: {
  user: User;
  teamName: string;
  athletes: Athlete[];
  testers: Tester[];
  skis?: Ski[];
  sessions?: TestSession[];
}): Promise<{ teamId: string; inviteCode: string }> {
  const { user, teamName, athletes, testers, skis = [], sessions = [] } = params;
  const teamId = sanitizeDocId(`team_${crypto.randomUUID().slice(0, 12)}`);
  const inviteCode = generateInviteCode();
  const displayName = (user.displayName || user.email?.split('@')[0] || 'Head Tech').slice(0, 100);

  // Batch 1: Atomically create Team + Owner Member + InviteCode + update User pointer
  try {
    const batch1 = writeBatch(db);
    batch1.set(doc(db, 'teams', teamId), {
      id: teamId,
      name: teamName.trim().slice(0, 100) || 'Nordic Service Team',
      inviteCode,
      ownerUid: user.uid,
      waxInventory: DEFAULT_WAX_INVENTORY,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch1.set(doc(db, 'teams', teamId, 'members', user.uid), {
      uid: user.uid,
      displayName,
      role: 'owner',
      inviteCode,
      joinedAt: serverTimestamp(),
    });
    batch1.set(doc(db, 'inviteCodes', inviteCode), {
      code: inviteCode,
      teamId,
      teamName: teamName.trim().slice(0, 100) || 'Nordic Service Team',
      ownerUid: user.uid,
      createdAt: serverTimestamp(),
    });
    batch1.update(doc(db, 'users', user.uid), {
      teamId,
      updatedAt: serverTimestamp(),
    });
    await batch1.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `teams/${teamId}`);
  }

  // Batch 2+: Seed initial roster & optional demo fleet (chunked <= 400 ops per batch)
  const ops: Array<{ ref: ReturnType<typeof doc>; data: Record<string, any> }> = [];
  for (const a of athletes) {
    const aid = sanitizeDocId(a.id);
    ops.push({
      ref: doc(db, 'teams', teamId, 'athletes', aid),
      data: {
        id: aid,
        name: a.name.trim().slice(0, 100),
        avatar_initials: (a.avatar_initials || a.name.slice(0, 2)).toUpperCase().slice(0, 4),
        team: teamId,
        createdAt: serverTimestamp(),
      },
    });
  }
  for (const t of testers) {
    const tid = sanitizeDocId(t.id);
    ops.push({
      ref: doc(db, 'teams', teamId, 'testers', tid),
      data: {
        id: tid,
        name: t.name.trim().slice(0, 100),
        initials: (t.initials || t.name.slice(0, 2)).toUpperCase().slice(0, 4),
        team: teamId,
        createdAt: serverTimestamp(),
      },
    });
  }
  for (const s of skis) {
    const { docId, payload } = sanitizeSkiPayload(s, false);
    ops.push({ ref: doc(db, 'teams', teamId, 'skis', docId), data: payload });
  }
  for (const sess of sessions) {
    const { docId, payload } = sanitizeSessionPayload(sess, false);
    ops.push({ ref: doc(db, 'teams', teamId, 'sessions', docId), data: payload });
  }

  try {
    const chunkSize = 350;
    for (let i = 0; i < ops.length; i += chunkSize) {
      const batch = writeBatch(db);
      for (const op of ops.slice(i, i + chunkSize)) {
        batch.set(op.ref, op.data);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `teams/${teamId}/seed`);
  }

  return { teamId, inviteCode };
}

export async function joinTeamByInviteCode(user: User, rawCode: string): Promise<{ teamId: string; teamName: string }> {
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 6 || code.length > 12) {
    throw new Error('Invite code must be 6–12 alphanumeric characters.');
  }

  const codePath = `inviteCodes/${code}`;
  let teamId = '';
  let teamName = '';
  try {
    const codeSnap = await getDoc(doc(db, 'inviteCodes', code));
    if (!codeSnap.exists()) {
      throw new Error('Invite code not found. Double-check with your Head Technician.');
    }
    const data = codeSnap.data();
    teamId = data.teamId;
    teamName = data.teamName || 'Team Workspace';
  } catch (error) {
    if (error instanceof Error && error.message.includes('Invite code not found')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, codePath);
  }

  const displayName = (user.displayName || user.email?.split('@')[0] || 'Technician').slice(0, 100);
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'teams', teamId, 'members', user.uid), {
      uid: user.uid,
      displayName,
      role: 'tech',
      inviteCode: code,
      joinedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', user.uid), {
      teamId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return { teamId, teamName };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `teams/${teamId}/members/${user.uid}`);
  }
}

export async function updateTeamNameCloud(teamId: string, name: string): Promise<void> {
  const path = `teams/${teamId}`;
  try {
    await updateDoc(doc(db, 'teams', teamId), {
      name: name.trim().slice(0, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function regenerateInviteCodeCloud(
  teamId: string,
  oldCode: string | undefined,
  teamName: string,
  ownerUid: string
): Promise<string> {
  const newCode = generateInviteCode();
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'teams', teamId), {
      inviteCode: newCode,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'inviteCodes', newCode), {
      code: newCode,
      teamId,
      teamName: teamName.slice(0, 100),
      ownerUid,
      createdAt: serverTimestamp(),
    });
    if (oldCode) {
      batch.delete(doc(db, 'inviteCodes', oldCode));
    }
    await batch.commit();
    return newCode;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `teams/${teamId}`);
  }
}

export async function updateWaxInventoryCloud(teamId: string, waxInventory: string[]): Promise<void> {
  const bounded = waxInventory
    .map((w) => w.trim().slice(0, 80))
    .filter(Boolean)
    .slice(0, 64);
  try {
    await updateDoc(doc(db, 'teams', teamId), {
      waxInventory: bounded,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `teams/${teamId}`);
  }
}

export async function addAthleteCloud(teamId: string, athlete: Athlete): Promise<void> {
  const aid = sanitizeDocId(athlete.id);
  const path = `teams/${teamId}/athletes/${aid}`;
  try {
    await setDoc(doc(db, 'teams', teamId, 'athletes', aid), {
      id: aid,
      name: athlete.name.trim().slice(0, 100),
      avatar_initials: (athlete.avatar_initials || athlete.name.slice(0, 2)).toUpperCase().slice(0, 4),
      team: teamId,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAthleteCloud(teamId: string, athleteId: string): Promise<void> {
  const path = `teams/${teamId}/athletes/${athleteId}`;
  try {
    await deleteDoc(doc(db, 'teams', teamId, 'athletes', athleteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addTesterCloud(teamId: string, tester: Tester): Promise<void> {
  const tid = sanitizeDocId(tester.id);
  const path = `teams/${teamId}/testers/${tid}`;
  try {
    await setDoc(doc(db, 'teams', teamId, 'testers', tid), {
      id: tid,
      name: tester.name.trim().slice(0, 100),
      initials: (tester.initials || tester.name.slice(0, 2)).toUpperCase().slice(0, 4),
      team: teamId,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteTesterCloud(teamId: string, testerId: string): Promise<void> {
  const path = `teams/${teamId}/testers/${testerId}`;
  try {
    await deleteDoc(doc(db, 'teams', teamId, 'testers', testerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertSkiCloud(teamId: string, ski: Ski, isUpdate: boolean): Promise<void> {
  const { docId, payload } = sanitizeSkiPayload(ski, isUpdate);
  const path = `teams/${teamId}/skis/${docId}`;
  try {
    if (isUpdate) {
      const { created_at: _c, id: _id, ...updateFields } = payload;
      await updateDoc(doc(db, 'teams', teamId, 'skis', docId), updateFields);
    } else {
      await setDoc(doc(db, 'teams', teamId, 'skis', docId), payload);
    }
  } catch (error) {
    handleFirestoreError(error, isUpdate ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function saveSkisBatchCloud(teamId: string, skis: Ski[]): Promise<void> {
  const path = `teams/${teamId}/skis`;
  try {
    const chunkSize = 350;
    for (let i = 0; i < skis.length; i += chunkSize) {
      const batch = writeBatch(db);
      for (const ski of skis.slice(i, i + chunkSize)) {
        const { docId, payload } = sanitizeSkiPayload(ski, false);
        batch.set(doc(db, 'teams', teamId, 'skis', docId), payload);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSkiCloud(teamId: string, skiId: string): Promise<void> {
  const path = `teams/${teamId}/skis/${skiId}`;
  try {
    await deleteDoc(doc(db, 'teams', teamId, 'skis', skiId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertSessionCloud(teamId: string, session: TestSession, isUpdate: boolean): Promise<void> {
  const { docId, payload } = sanitizeSessionPayload(session, isUpdate);
  const path = `teams/${teamId}/sessions/${docId}`;
  try {
    if (isUpdate) {
      const { id: _id, ...updateFields } = payload;
      await updateDoc(doc(db, 'teams', teamId, 'sessions', docId), updateFields);
    } else {
      await setDoc(doc(db, 'teams', teamId, 'sessions', docId), payload);
    }
  } catch (error) {
    handleFirestoreError(error, isUpdate ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function saveSessionsBatchCloud(teamId: string, sessions: TestSession[]): Promise<void> {
  const path = `teams/${teamId}/sessions`;
  try {
    const chunkSize = 300;
    for (let i = 0; i < sessions.length; i += chunkSize) {
      const batch = writeBatch(db);
      for (const sess of sessions.slice(i, i + chunkSize)) {
        const { docId, payload } = sanitizeSessionPayload(sess, false);
        batch.set(doc(db, 'teams', teamId, 'sessions', docId), payload);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSessionCloud(teamId: string, sessionId: string): Promise<void> {
  const path = `teams/${teamId}/sessions/${sessionId}`;
  try {
    await deleteDoc(doc(db, 'teams', teamId, 'sessions', sessionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeTeamWorkspace(
  teamId: string,
  callbacks: {
    onTeam: (team: TeamProfile | null) => void;
    onMembers: (members: TeamMember[]) => void;
    onAthletes: (athletes: Athlete[]) => void;
    onTesters: (testers: Tester[]) => void;
    onSkis: (skis: Ski[]) => void;
    onSessions: (sessions: TestSession[]) => void;
  },
  onError: (err: Error) => void
): () => void {
  const unsubs: Unsubscribe[] = [];

  const handleErr = (op: OperationType, path: string) => (err: unknown) => {
    try {
      handleFirestoreError(err, op, path);
    } catch (wrapped) {
      onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
    }
  };

  unsubs.push(
    onSnapshot(
      doc(db, 'teams', teamId),
      (snap) => {
        if (!snap.exists()) {
          callbacks.onTeam(null);
          return;
        }
        const d = snap.data();
        callbacks.onTeam({
          id: d.id || snap.id,
          name: d.name || 'Team',
          inviteCode: d.inviteCode,
          ownerUid: d.ownerUid,
          waxInventory: Array.isArray(d.waxInventory) ? d.waxInventory : DEFAULT_WAX_INVENTORY,
          created_at: d.createdAt?.toDate ? d.createdAt.toDate().toISOString() : new Date().toISOString(),
        });
      },
      handleErr(OperationType.GET, `teams/${teamId}`)
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'teams', teamId, 'members'), limit(60)),
      (snap) => {
        callbacks.onMembers(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              uid: data.uid || d.id,
              displayName: data.displayName || 'Technician',
              role: data.role === 'owner' ? 'owner' : 'tech',
            };
          })
        );
      },
      handleErr(OperationType.LIST, `teams/${teamId}/members`)
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'teams', teamId, 'athletes'), limit(100)),
      (snap) => {
        callbacks.onAthletes(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: data.id || d.id,
              name: data.name,
              avatar_initials: data.avatar_initials,
              team: data.team || teamId,
            };
          })
        );
      },
      handleErr(OperationType.LIST, `teams/${teamId}/athletes`)
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'teams', teamId, 'testers'), limit(100)),
      (snap) => {
        callbacks.onTesters(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: data.id || d.id,
              name: data.name,
              initials: data.initials,
            };
          })
        );
      },
      handleErr(OperationType.LIST, `teams/${teamId}/testers`)
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'teams', teamId, 'skis'), limit(300)),
      (snap) => {
        callbacks.onSkis(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: data.id || d.id,
              nickname: data.nickname || undefined,
              owner_id: data.owner_id,
              brand: data.brand,
              model: data.model || '',
              technique: data.technique || 'Skate',
              construction: data.construction || 'Universal',
              grind: data.grind || '',
              structure: data.structure || '',
              is_active: Boolean(data.is_active),
              created_at: data.created_at || new Date().toISOString(),
              fa: typeof data.fa === 'number' ? data.fa : undefined,
              hr: typeof data.hr === 'number' ? data.hr : undefined,
              p1: typeof data.p1 === 'number' ? data.p1 : undefined,
              p2: typeof data.p2 === 'number' ? data.p2 : undefined,
            };
          })
        );
      },
      handleErr(OperationType.LIST, `teams/${teamId}/skis`)
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'teams', teamId, 'sessions'), limit(350)),
      (snap) => {
        const list: TestSession[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: data.id || d.id,
            date: data.date,
            location: data.location,
            session_type: data.session_type || 'Fleet',
            product_category: data.product_category || undefined,
            test_mode: data.test_mode || 'Hardware',
            protocol: data.protocol || 'Glide',
            tester_name: data.tester_name || undefined,
            air_temp: typeof data.air_temp === 'number' ? data.air_temp : null,
            snow_temp: typeof data.snow_temp === 'number' ? data.snow_temp : null,
            humidity: typeof data.humidity === 'number' ? data.humidity : null,
            snow_type: data.snow_type || 'Unknown',
            grain_shape: data.grain_shape || null,
            track_state: data.track_state || null,
            notes: data.notes || '',
            results: Array.isArray(data.results) ? data.results : [],
          };
        });
        list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        callbacks.onSessions(list);
      },
      handleErr(OperationType.LIST, `teams/${teamId}/sessions`)
    )
  );

  return () => {
    unsubs.forEach((fn) => fn());
  };
}
