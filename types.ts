export interface Athlete {
  id: string;
  name: string;
  avatar_initials: string;
  team: string;
}

export interface Tester {
  id: string;
  name: string;
  initials: string;
}

export interface TeamMember {
  uid: string;
  displayName: string;
  role: 'owner' | 'tech';
  inviteCode?: string;
}

export type PrepStage = 'packed' | 'cleaned' | 'base' | 'race_wax' | 'brushed' | 'ready';

export interface RaceBagItem {
  ski_id: string;
  prep_stage: PrepStage;
  wax_note?: string;
  structure_note?: string;
}

export interface RaceBag {
  id: string;
  name: string;
  venue: string;
  race_date: string;
  athlete_id?: string;
  notes?: string;
  items: RaceBagItem[];
  updated_at: string;
}

/** A place the team has added, with its position. */
export interface SavedPlace {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
}

export interface TeamProfile {
  name: string;
  id: string;
  created_at: string;
  inviteCode?: string;
  ownerUid?: string;
  waxInventory?: string[];
  raceBags?: RaceBag[];
  places?: SavedPlace[];
}

export interface GrindHistoryEntry {
  id: string;
  date: string; // ISO YYYY-MM-DD
  grind: string;
  shop?: string;
  notes?: string;
}

export interface Ski {
  id: string; // Primary Key / Sticker # (e.g. "12")
  nickname?: string; // Optional friendly name (e.g. "Rocket", "Red One")
  owner_id: string; // Foreign Key to Athlete
  brand: string;
  model: string;
  technique: 'Skate' | 'Classic';
  construction: 'Cold' | 'Warm' | 'Universal' | 'Wet' | 'Unknown';

  // Base properties
  grind: string; // Stone grind (the shop's own code or a description)
  structure: string; // Default hand structure (e.g. Linear 1mm)
  current_grind_since?: string; // ISO YYYY-MM-DD — tests before this date belong to pre-grind era
  grind_history?: GrindHistoryEntry[];

  is_active: boolean;
  created_at: string;
  current_elo?: number;

  // Digital Twin / Camber DNA
  fa?: number; // Stiffness / Force Amplitude (kg or N scale)
  hr?: number; // Half-Gap Height (mm)
  p1?: number; // Front Pressure Peak (0-100)
  p2?: number; // Rear Pressure Peak (0-100)
}

export interface TestResult {
  id: string;
  ski_id?: string; // Optional for Product tests
  rank: number;
  diff_cm: number;
  tester_id?: string;
  is_race_pair?: boolean;
  blind_code?: string; // Assigned anonymous code during Blind A/B testing (e.g. "A", "B")

  // Product Test Specifics
  bib?: string;
  product_name?: string;

  // Hardware specific
  grind?: string;
  structure?: string;

  // Chemistry specific
  wax?: string;
  wax_app?: string;
  topping?: string;
  topping_app?: string;

  feeling?: number; // 1-10 Subjective Score

  // Kick Test Specifics
  kick_score?: number; // 1-10 Subjective Grip
  glide_score?: number; // 1-10 Subjective Glide
  kick_base?: string;
  kick_middle?: string;
  kick_top?: string;
}

export interface TestSession {
  id: string;
  date: string;
  location: string;

  session_type?: 'Fleet' | 'Product';
  product_category?: 'Paraffin' | 'Topping' | 'Structure' | 'Other';

  test_mode: 'Hardware' | 'Chemistry';
  protocol?: 'Glide' | 'Kick';
  is_blind_test?: boolean;
  tester_name?: string;
  air_temp: number | null;
  snow_temp: number | null;
  humidity: number | null;

  // Snow Physics
  snow_type: string;
  grain_shape?: 'New' | 'Fine' | 'Coarse' | 'Faceted' | null;
  track_state?: 'Hard' | 'Glazed' | 'Soft' | 'Wet' | 'Powder' | null;

  notes: string;
  results: TestResult[];
}

export type CsvMapping = {
  date: string;
  location: string;
  ski_id: string;
  rank: string;
  diff: string;
  air_temp: string;
  snow_temp: string;
  grind: string;
  test_id: string;
};

export interface TeamBackupPayload {
  version: 'godglid-2027-v1';
  exportedAt: string;
  team: TeamProfile;
  athletes: Athlete[];
  testers: Tester[];
  skis: Ski[];
  sessions: TestSession[];
}

export type AiProviderId = 'gemini' | 'chatgpt' | 'claude';

export interface CommunityEntry {
  rank: number;
  label: string;
  grind?: string | null;
  construction?: string | null;
  structure?: string | null;
  diffCm: number;
}

export interface CommunityContributor {
  uid: string;
  alias: string;
  region: string;
  contributionCount: number;
  lastTestId: string;
  firstContributedAt?: string;
  lastContributedAt?: string;
}

export interface CommunityTeaser {
  id: string;
  contributorUid: string;
  contributorAlias: string;
  region: string;
  location: string;
  date: string;
  sessionType: 'Fleet' | 'Product';
  productCategory?: 'Paraffin' | 'Topping' | 'Structure' | 'Other' | null;
  technique: 'Skate' | 'Classic' | 'Mixed';
  airTemp: number | null;
  snowTemp: number | null;
  humidity: number | null;
  snowType: string;
  entryCount: number;
  visibility: 'teaser';
  createdAt?: string;
}

export interface CommunityTest {
  id: string;
  contributorUid: string;
  contributorAlias: string;
  region: string;
  location: string;
  date: string;
  sessionType: 'Fleet' | 'Product';
  productCategory?: 'Paraffin' | 'Topping' | 'Structure' | 'Other' | null;
  protocol: 'Glide' | 'Kick';
  technique: 'Skate' | 'Classic' | 'Mixed';
  isBlindTest: boolean;
  airTemp: number | null;
  snowTemp: number | null;
  humidity: number | null;
  snowType: string;
  grainShape?: string | null;
  trackState?: string | null;
  winningLabel: string;
  winningGrind?: string | null;
  winningConstruction?: string | null;
  entries: CommunityEntry[];
  visibility: 'community';
  createdAt?: string;
}

