/**
 * Dirty Dozen Security Test Specification for GodGlid Firestore Rules.
 * Run against Firebase Emulator Suite when validating rules locally.
 */
export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated read of team skis',
    operation: 'get',
    path: '/teams/team-alpha/skis/12',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified email creating team',
    operation: 'create',
    path: '/teams/team-alpha',
    auth: { uid: 'u1', email_verified: false },
    payload: { id: 'team-alpha', name: 'Norway', inviteCode: 'NOR27A', ownerUid: 'u1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-user profile read (PII isolation)',
    operation: 'get',
    path: '/users/user-a',
    auth: { uid: 'user-b', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow field injection on ski create',
    operation: 'create',
    path: '/teams/team-alpha/skis/12',
    auth: { uid: 'u1', email_verified: true },
    payload: { id: '12', owner_id: 'a1', brand: 'Fischer', technique: 'Skate', construction: 'Cold', is_active: true, isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Owner spoofing on team create',
    operation: 'create',
    path: '/teams/team-spoof',
    auth: { uid: 'attacker', email_verified: true },
    payload: { id: 'team-spoof', name: 'Spoof', inviteCode: 'SPF271', ownerUid: 'victim' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Unauthorized team self-join with wrong invite code',
    operation: 'create',
    path: '/teams/team-alpha/members/attacker',
    auth: { uid: 'attacker', email_verified: true },
    payload: { uid: 'attacker', displayName: 'Mallory', role: 'tech', inviteCode: 'WRONG1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Member role escalation via update',
    operation: 'update',
    path: '/teams/team-alpha/members/tech-1',
    auth: { uid: 'tech-1', email_verified: true },
    payload: { role: 'owner' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Invite code collection scraping via list',
    operation: 'list',
    path: '/inviteCodes',
    auth: { uid: 'u1', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'ID poisoning with invalid characters',
    operation: 'create',
    path: '/teams/team-alpha/skis/bad$id!with/junk',
    auth: { uid: 'u1', email_verified: true },
    payload: { id: 'bad$id!with/junk', owner_id: 'a1', brand: 'Fischer', technique: 'Skate', construction: 'Cold', is_active: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Client-forged createdAt timestamp',
    operation: 'create',
    path: '/teams/team-alpha/sessions/s-forged',
    auth: { uid: 'u1', email_verified: true },
    payload: { id: 's-forged', date: '2027-02-24', location: 'Falun', test_mode: 'Hardware', results: [{ id: 'r1', rank: 1, diff_cm: 0 }], createdAt: '1999-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Value poisoning on ski update (wrong type)',
    operation: 'update',
    path: '/teams/team-alpha/skis/12',
    auth: { uid: 'u1', email_verified: true },
    payload: { brand: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unbounded results array exceeding 64 items',
    operation: 'create',
    path: '/teams/team-alpha/sessions/s-huge',
    auth: { uid: 'u1', email_verified: true },
    payload: { id: 's-huge', date: '2027-02-24', location: 'Falun', test_mode: 'Hardware', results: Array.from({ length: 65 }, (_, i) => ({ id: `r${i}`, rank: i + 1, diff_cm: i })) },
    expected: 'PERMISSION_DENIED',
  },
];
