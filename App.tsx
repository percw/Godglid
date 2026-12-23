import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard,
  Target,
  ClipboardPlus,
  Warehouse,
  History,
  Settings,
  Cloud,
  Sparkles,
  Loader2,
  FileSpreadsheet,
  RefreshCw,
  Briefcase,
  QrCode,
  UploadCloud,
  WifiOff,
  Globe,
  Menu,
  BookOpen,
} from 'lucide-react';
import { onAuthStateChanged, User } from 'firebase/auth';

import {
  Athlete,
  CommunityContributor,
  CommunityTeaser,
  CommunityTest,
  RaceBag,
  Ski,
  TeamMember,
  TeamProfile,
  Tester,
  TestSession,
  SavedPlace,
} from './types';
import {
  DEFAULT_WAX_INVENTORY,
  DEMO_TEAM,
  INITIAL_ATHLETES,
  INITIAL_SESSIONS,
  INITIAL_SKIS,
  INITIAL_TESTERS,
  STORAGE_KEYS,
} from './db';
import {
  auth,
  clearSheetsAccessToken,
  getIsSigningIn,
  getSheetsAccessToken,
  signInWithGoogleWorkspace,
  requestConsentNextTime,
  signOutWorkspace,
  testFirestoreConnection,
} from './src/lib/firebase';
import {
  addAthleteCloud,
  addTesterCloud,
  deleteAthleteCloud,
  deleteSessionCloud,
  deleteSkiCloud,
  deleteTesterCloud,
  loadOrCreateUserProfile,
  regenerateInviteCodeCloud,
  saveSessionsBatchCloud,
  saveSkisBatchCloud,
  subscribeTeamWorkspace,
  updateTeamNameCloud,
  updateWaxInventoryCloud,
  upsertSessionCloud,
  upsertSkiCloud,
} from './src/lib/firestoreService';
import {
  getSheetVersion,
  getSpreadsheetUrl,
  loadWorkspaceFromSheet,
  mergeAndSyncToSheet,
  SHEET_TABS,
  SheetsAuthError,
} from './src/lib/googleSheetsService';
import { explainGoogleError, type GoogleProblem } from './src/lib/googleErrors';
import {
  clearOfflineQueue,
  getTouchedTabs,
  loadOfflineQueue,
  loadOfflineSnapshot,
  loadSyncBase,
  OfflineQueueItem,
  saveOfflineQueue,
  saveOfflineSnapshot,
  saveSyncBase,
  SheetTabKey,
} from './src/lib/offlineQueue';
import {
  addMissingRecords,
  clearInviteFromUrl,
  findOrCreateSheet,
  readInvitedSheetId,
} from './src/lib/autoSetup';
import { mergeWorkspace, WorkspaceData } from './src/lib/workspaceMerge';
import { addPlace, loadDevicePlaces, saveDevicePlaces } from './src/lib/places';
import { claimLocalWorkspace, describeMe, renamePairs, separatePairs } from './src/lib/people';
import { startProductTest, loadTestDraft, renamePairsInDraft } from './src/lib/testDraft';
import { buildRacePlan, type RacePlanRequest } from './src/lib/racePlan';
import {
  clearLocalWorkspace,
  createLocalWorkspace,
  loadLocalWorkspace,
  saveLocalWorkspace,
} from './src/lib/localWorkspace';
import { LanguageToggle, useI18n } from './src/lib/i18n';
import {
  deleteOwnCommunityTest,
  fetchCommunityTeasers,
  fetchCommunityTests,
  fetchMyContributorStatus,
} from './src/lib/communityService';

import { Logo } from './components/Logo';
import { ThemeToggle } from './components/ThemeToggle';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { Dashboard } from './components/Dashboard';
import { SessionInput } from './components/SessionInput';
import { FleetView } from './components/FleetView';
import { HistoryView } from './components/HistoryView';
import { TestDetailView } from './components/TestDetailView';
import { FilterBar } from './components/FilterBar';
import { FeedbackModal } from './components/FeedbackModal';

// Loaded when first opened, so the app itself starts quickly on a slow connection
const NO_PLACES: SavedPlace[] = [];

const LandingPage = lazy(() => import('./components/LandingPage').then((m) => ({ default: m.LandingPage })));
const RaceLab2027 = lazy(() => import('./components/RaceLab2027').then((m) => ({ default: m.RaceLab2027 })));
const CommunityHub = lazy(() => import('./components/CommunityHub').then((m) => ({ default: m.CommunityHub })));
const PublishCommunityModal = lazy(() => import('./components/PublishCommunityModal').then((m) => ({ default: m.PublishCommunityModal })));
const RaceBagPlanner = lazy(() => import('./components/RaceBagPlanner').then((m) => ({ default: m.RaceBagPlanner })));
const TeamSettings = lazy(() => import('./components/TeamSettings').then((m) => ({ default: m.TeamSettings })));
const SkiProfile = lazy(() => import('./components/SkiProfile').then((m) => ({ default: m.SkiProfile })));
const CompareSkisModal = lazy(() => import('./components/CompareSkisModal').then((m) => ({ default: m.CompareSkisModal })));
const CsvImporterModal = lazy(() => import('./components/CsvImporterModal').then((m) => ({ default: m.CsvImporterModal })));
const GoogleSheetsSetup = lazy(() => import('./components/GoogleSheetsSetup').then((m) => ({ default: m.GoogleSheetsSetup })));
const DataMethod = lazy(() => import('./components/DataMethod').then((m) => ({ default: m.DataMethod })));
const Onboarding = lazy(() => import('./components/Onboarding').then((m) => ({ default: m.Onboarding })));
const QrScannerModal = lazy(() => import('./components/QrToolsModal').then((m) => ({ default: m.QrScannerModal })));
const QrStickerModal = lazy(() => import('./components/QrToolsModal').then((m) => ({ default: m.QrStickerModal })));

type ActiveTab =
  | 'dashboard'
  | 'racelab'
  | 'community'
  | 'input'
  | 'bags'
  | 'fleet'
  | 'history'
  | 'method'
  | 'settings';

/** Always visible at the bottom on a phone. */
const MAIN_TABS: ActiveTab[] = ['dashboard', 'fleet', 'input', 'history'];
type BackendPreference = 'sheets' | 'firebase';

const SHEET_ID_KEY = 'godglid_sheet_id_v1';
const SHEET_OWNER_KEY = 'godglid_sheet_owner_v1';
const SHEET_TITLE_KEY = 'godglid_sheet_title_v1';
const BACKEND_PREF_KEY = 'godglid_backend_pref_v1';

const App: React.FC = () => {
  const { lang, t, tx } = useI18n();
  // Dual Theme: Daylight Snow ('light') & Wax Truck ('dark')
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.THEME) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_KEYS.THEME, theme);
    } catch {
      // Ignore storage failures
    }
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  // Auth & Backend Mode State
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [sheetsToken, setSheetsToken] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<GoogleProblem | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  // True when the account-free mode holds the user's own data instead of the sample data
  const [isOwnLocalData, setIsOwnLocalData] = useState(false);
  const [localWorkspace, setLocalWorkspace] = useState<WorkspaceData | null>(loadLocalWorkspace);

  const [backendPref, setBackendPref] = useState<BackendPreference>(() => {
    try {
      return localStorage.getItem(BACKEND_PREF_KEY) === 'firebase' ? 'firebase' : 'sheets';
    } catch {
      return 'sheets';
    }
  });

  // Google Sheets Connection Metadata (non-secret ID/title only — NEVER token!)
  const [connectedSheetId, setConnectedSheetId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(SHEET_ID_KEY);
    } catch {
      return null;
    }
  });
  const [connectedSheetTitle, setConnectedSheetTitle] = useState<string | null>(() => {
    try {
      return localStorage.getItem(SHEET_TITLE_KEY);
    } catch {
      return null;
    }
  });
  const [sheetLoaded, setSheetLoaded] = useState(false);
  const [sheetLoading, setSheetLoading] = useState(false);
  // Set when the sheet could not be opened and there is no copy on this device to show instead
  const [sheetLoadError, setSheetLoadError] = useState<GoogleProblem | null>(null);
  const [sheetSyncing, setSheetSyncing] = useState(false);
  const syncingRef = useRef(false);
  const syncFailuresRef = useRef(0);
  const [autoSetup, setAutoSetup] = useState<'idle' | 'running' | 'failed'>('idle');
  const [autoSetupError, setAutoSetupError] = useState<GoogleProblem | null>(null);
  const [addLocalToSheet, setAddLocalToSheet] = useState(false);
  const [invitedSheetId, setInvitedSheetId] = useState<string | null>(readInvitedSheetId);
  const [sheetLastSynced, setSheetLastSynced] = useState<string | null>(null);
  const [sheetsAuthExpired, setSheetsAuthExpired] = useState(false);
  const [showSheetSwitcher, setShowSheetSwitcher] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueueItem[]>(() =>
    loadOfflineQueue(
      typeof localStorage !== 'undefined' ? localStorage.getItem(SHEET_ID_KEY) : null
    )
  );

  // Firebase Team State
  const [activeTeamId, setActiveTeamId] = useState<string | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  // Domain Data State
  const [teamProfile, setTeamProfile] = useState<TeamProfile | null>(null);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [testers, setTesters] = useState<Tester[]>([]);
  const [skis, setSkis] = useState<Ski[]>([]);
  const [sessions, setSessions] = useState<TestSession[]>([]);

  // Latest workspace and queue, so several edits in the same tick build on each other
  const workspaceRef = useRef<WorkspaceData | null>(null);
  workspaceRef.current = teamProfile
    ? { teamProfile, athletes, testers, skis, sessions }
    : null;
  const queueRef = useRef<OfflineQueueItem[]>(offlineQueue);

  // The signed-in person in a shared sheet
  const me = useMemo(
    () => (user && !isDemoMode && backendPref === 'sheets' ? describeMe(user.uid, user.displayName, tx('Meg', 'Me')) : null),
    [user, isDemoMode, backendPref, lang]
  );

  // Navigation & Modal UI State
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => (loadTestDraft()?.dueling ? 'input' : 'dashboard'));
  const [chosenAthleteId, setSelectedAthleteId] = useState<string | null>(null);
  // Remounts the logger when a pair in the test under way got a new number
  const [loggerKey, setLoggerKey] = useState(0);
  const [selectedLocation, setSelectedLocation] = useState<string>('All');
  const [selectedSkiId, setSelectedSkiId] = useState<string | null>(null);
  const [compareSkiIds, setCompareSkiIds] = useState<string[] | null>(null);
  const [viewSessionId, setViewSessionId] = useState<string | null>(null);
  const [showMoreNav, setShowMoreNav] = useState(false);
  // Pairs the front page suggested for the next test
  const [testPreset, setTestPreset] = useState<string[] | undefined>();
  useEffect(() => {
    if (activeTab !== 'input') setTestPreset(undefined);
  }, [activeTab]);
  const [qrStickerSkis, setQrStickerSkis] = useState<Ski[] | null>(null);
  const [qrScannerCallback, setQrScannerCallback] = useState<((skiId: string) => void) | null>(
    null
  );
  const [showCsvImporter, setShowCsvImporter] = useState(false);

  // Open Glide Network (Give-to-Get Community) State
  const [communityContributor, setCommunityContributor] = useState<CommunityContributor | null>(
    null
  );
  const [communityTeasers, setCommunityTeasers] = useState<CommunityTeaser[]>([]);
  const [communityTests, setCommunityTests] = useState<CommunityTest[]>([]);
  const [communityLoading, setCommunityLoading] = useState(false);
  const [communityError, setCommunityError] = useState<string | null>(null);
  const [publishModalSessionId, setPublishModalSessionId] = useState<string | null | undefined>(
    undefined
  );
  const [raceLabPreset, setRaceLabPreset] = useState<{
    location: string;
    airTemp: number | null;
    snowTemp: number | null;
    humidity: number | null;
  } | null>(null);

  const [feedback, setFeedback] = useState<{
    isOpen: boolean;
    type: 'success' | 'error' | 'warning' | 'info';
    title: string;
    message: string;
    confirmLabel?: string;
    onConfirm?: () => void;
  }>({ isOpen: false, type: 'info', title: '', message: '' });

  /** Explains a Google error in a dialog, with the button that helps. */
  const showGoogleProblem = (title: string, err: unknown, before = '') => {
    const problem = explainGoogleError(err, lang);
    if (err instanceof SheetsAuthError && err.reason === 'missing-scope') requestConsentNextTime();
    const { link } = problem;
    const action =
      problem.fix === 'choose'
        ? { confirmLabel: tx('Velg ark', 'Choose sheet'), onConfirm: () => setShowSheetSwitcher(true) }
        : problem.fix === 'reconnect'
        ? { confirmLabel: tx('Logg inn på nytt', 'Sign in again'), onConfirm: () => void handleGoogleSignIn() }
        : link
        ? {
            confirmLabel: tx('Åpne innstillingen', 'Open the setting'),
            onConfirm: () => void window.open(link, '_blank', 'noopener'),
          }
        : {};
    setFeedback({
      isOpen: true,
      type: 'warning',
      title,
      message: `${before} ${problem.message}`.trim(),
      ...action,
    });
  };

  const [communityWanted, setCommunityWanted] = useState(false);
  useEffect(() => {
    if (activeTab === 'community' || publishModalSessionId !== undefined) setCommunityWanted(true);
  }, [activeTab, publishModalSessionId]);

  const refreshCommunityData = useCallback(async (uid: string | null) => {
    if (!uid) {
      setCommunityContributor(null);
      setCommunityTeasers([]);
      setCommunityTests([]);
      setCommunityError(null);
      return;
    }
    setCommunityLoading(true);
    setCommunityError(null);
    try {
      const [contrib, teasers] = await Promise.all([
        fetchMyContributorStatus(uid),
        fetchCommunityTeasers(80),
      ]);
      setCommunityContributor(contrib);
      setCommunityTeasers(teasers);
      if (contrib && contrib.contributionCount >= 1) {
        const tests = await fetchCommunityTests(120);
        setCommunityTests(tests);
      } else {
        setCommunityTests([]);
      }
    } catch (err: any) {
      setCommunityError(
        err?.message || tx('Fikk ikke hentet Åpent Glidnettverk akkurat nå.', 'Could not load Open Glide Network data right now.')
      );
    } finally {
      setCommunityLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.uid && !isDemoMode) {
      // Reads count against the shared free Firestore quota, so wait until someone looks
      if (communityWanted) refreshCommunityData(user.uid);
    } else {
      setCommunityContributor(null);
      setCommunityTeasers([]);
      setCommunityTests([]);
    }
  }, [user?.uid, isDemoMode, communityWanted, refreshCommunityData]);

  // Track browser online / offline connectivity for cold-weather stadium use
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Keep offlineQueue synced when connectedSheetId changes
  useEffect(() => {
    queueRef.current = loadOfflineQueue(connectedSheetId);
    setOfflineQueue(queueRef.current);
  }, [connectedSheetId]);

  // Verify Firestore reachability once on boot
  useEffect(() => {
    testFirestoreConnection();
  }, []);

  // Load workspace from Google Sheet (read-only), with offline snapshot support
  const syncCountRef = useRef(0);
  const fetchFromGoogleSheet = useCallback(
    async (spreadsheetId: string, tokenOverride?: string | null, forceOverwriteDrafts = false, quiet = false) => {
      const existingDrafts = loadOfflineQueue(spreadsheetId);
      const cachedSnap = loadOfflineSnapshot(spreadsheetId);

      // If offline or user has unsynced field drafts and didn't explicitly discard them, hydrate from local snapshot!
      if (!navigator.onLine && cachedSnap) {
        setTeamProfile(cachedSnap.teamProfile);
        setMembers([]);
        setAthletes(cachedSnap.athletes);
        setTesters(cachedSnap.testers);
        setSkis(cachedSnap.skis);
        setSessions(cachedSnap.sessions);
        setConnectedSheetId(cachedSnap.spreadsheetId);
        setConnectedSheetTitle(cachedSnap.title);
        setSheetLoaded(true);
        return true;
      }

      if (existingDrafts.length > 0 && cachedSnap && !forceOverwriteDrafts) {
        setTeamProfile(cachedSnap.teamProfile);
        setMembers([]);
        setAthletes(cachedSnap.athletes);
        setTesters(cachedSnap.testers);
        setSkis(cachedSnap.skis);
        setSessions(cachedSnap.sessions);
        setConnectedSheetId(cachedSnap.spreadsheetId);
        setConnectedSheetTitle(cachedSnap.title);
        setSheetLoaded(true);
        return true;
      }

      const token = tokenOverride ?? getSheetsAccessToken() ?? sheetsToken;
      if (!token) {
        if (cachedSnap) {
          setTeamProfile(cachedSnap.teamProfile);
          setMembers([]);
          setAthletes(cachedSnap.athletes);
          setTesters(cachedSnap.testers);
          setSkis(cachedSnap.skis);
          setSessions(cachedSnap.sessions);
          setConnectedSheetId(cachedSnap.spreadsheetId);
          setConnectedSheetTitle(cachedSnap.title);
          setSheetLoaded(true);
        }
        setSheetsAuthExpired(true);
        return false;
      }
      setSheetLoading(true);
      setSheetLoadError(null);
      setSheetsAuthExpired(false);
      const syncsBefore = syncCountRef.current;
      try {
        const data = await loadWorkspaceFromSheet(token, spreadsheetId);
        // A sync finished while the sheet was loading, so these rows may be older than what is on screen
        if (quiet && syncsBefore !== syncCountRef.current) return false;
        // Something was logged while the sheet was loading: keep it, the next sync merges both
        if (!forceOverwriteDrafts && cachedSnap && loadOfflineQueue(spreadsheetId).length > 0) {
          return true;
        }
        setTeamProfile(data.teamProfile);
        setMembers([]);
        setAthletes(data.athletes);
        setTesters(data.testers);
        setSkis(data.skis);
        setSessions(data.sessions);
        setConnectedSheetId(data.spreadsheetId);
        setConnectedSheetTitle(data.title);
        setSheetLoaded(true);
        setSheetLastSynced(
          new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        );
        if (forceOverwriteDrafts) {
          clearOfflineQueue(spreadsheetId);
          queueRef.current = [];
          setOfflineQueue([]);
        }
        saveSyncBase(spreadsheetId, {
          teamProfile: data.teamProfile,
          athletes: data.athletes,
          testers: data.testers,
          skis: data.skis,
          sessions: data.sessions,
        });
        saveOfflineSnapshot({
          spreadsheetId: data.spreadsheetId,
          title: data.title,
          savedAt: new Date().toISOString(),
          teamProfile: data.teamProfile,
          athletes: data.athletes,
          testers: data.testers,
          skis: data.skis,
          sessions: data.sessions,
        });
        try {
          localStorage.setItem(SHEET_ID_KEY, data.spreadsheetId);
          localStorage.setItem(SHEET_TITLE_KEY, data.title);
        } catch {
          // Ignore storage errors
        }
        return true;
      } catch (err: any) {
        if (err instanceof SheetsAuthError && err.status === 401) {
          clearSheetsAccessToken();
          setSheetsToken(null);
          setSheetsAuthExpired(true);
        } else if (quiet) {
          // The next check tries again, and what is on screen still works
        } else if (cachedSnap) {
          if (err instanceof SheetsAuthError) {
            showGoogleProblem(
              tx('Du ser kopien på denne enheten', 'You are seeing the copy on this device'),
              err
            );
          }
          setTeamProfile(cachedSnap.teamProfile);
          setAthletes(cachedSnap.athletes);
          setTesters(cachedSnap.testers);
          setSkis(cachedSnap.skis);
          setSessions(cachedSnap.sessions);
          setSheetLoaded(true);
        } else {
          if (err instanceof SheetsAuthError && err.reason === 'missing-scope') requestConsentNextTime();
          setSheetLoadError(explainGoogleError(err, lang));
        }
        return false;
      } finally {
        setSheetLoading(false);
      }
    },
    [sheetsToken, lang]
  );

  // Firebase Auth listener (clears in-memory access token when signed out)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (firebaseUser) {
        try {
          const owner = localStorage.getItem(SHEET_OWNER_KEY);
          if (owner && owner !== firebaseUser.uid) {
            // Another account on a shared device must not open the previous person's sheet
            localStorage.removeItem(SHEET_ID_KEY);
            localStorage.removeItem(SHEET_TITLE_KEY);
            setConnectedSheetId(null);
            setConnectedSheetTitle(null);
            setSheetLoaded(false);
          }
          localStorage.setItem(SHEET_OWNER_KEY, firebaseUser.uid);
        } catch {
          // Storage is blocked, so no earlier sheet is remembered either
        }
        setIsDemoMode(false);
        const memToken = getSheetsAccessToken();
        if (memToken) {
          setSheetsToken(memToken);
        } else if (!getIsSigningIn()) {
          clearSheetsAccessToken();
          setSheetsToken(null);
        }

        if (backendPref === 'firebase') {
          setProfileLoading(true);
          try {
            const profile = await loadOrCreateUserProfile(firebaseUser);
            setActiveTeamId(profile.teamId);
          } catch (err: any) {
            setAuthError({
              fix: 'retry',
              message: tx('Fikk ikke hentet laget. Prøv igjen.', 'Could not load the team. Try again.'),
            });
          } finally {
            setProfileLoading(false);
          }
        }
      } else {
        clearSheetsAccessToken();
        setSheetsToken(null);
        setActiveTeamId(null);
        setSheetLoaded(false);
      }
    });
    return () => unsub();
  }, [backendPref]);

  // Auto-load connected Google Sheet (or offline snapshot when disconnected / drafts queued)
  useEffect(() => {
    if (
      user &&
      backendPref === 'sheets' &&
      connectedSheetId &&
      !sheetLoaded &&
      !sheetLoading &&
      !sheetLoadError &&
      !showSheetSwitcher &&
      (sheetsToken || loadOfflineSnapshot(connectedSheetId))
    ) {
      fetchFromGoogleSheet(connectedSheetId, sheetsToken);
    }
  }, [
    user,
    backendPref,
    connectedSheetId,
    sheetsToken,
    isOnline,
    offlineQueue.length,
    sheetLoaded,
    sheetLoading,
    sheetLoadError,
    showSheetSwitcher,
    fetchFromGoogleSheet,
  ]);

  // Live Firestore Subscription when in Firebase backend mode
  useEffect(() => {
    if (!user || backendPref !== 'firebase' || !activeTeamId) return;
    const unsub = subscribeTeamWorkspace(
      activeTeamId,
      {
        onTeam: (team) => setTeamProfile(team && { ...team, places: loadDevicePlaces(activeTeamId) }),
        onMembers: setMembers,
        onAthletes: setAthletes,
        onTesters: setTesters,
        onSkis: setSkis,
        onSessions: setSessions,
      },
      (err) => {
        setFeedback({
          isOpen: true,
          type: 'error',
          title: tx('Fikk ikke synkronisert', 'Could not sync'),
          message: err.message,
        });
      }
    );
    return () => unsub();
  }, [user, backendPref, activeTeamId]);

  const enterDemoMode = () => {
    setAuthError(null);
    setIsDemoMode(true);
    setIsOwnLocalData(false);
    try {
      const savedTeam = localStorage.getItem(STORAGE_KEYS.TEAM);
      const savedAthletes = localStorage.getItem(STORAGE_KEYS.ATHLETES);
      const savedTesters = localStorage.getItem(STORAGE_KEYS.TESTERS);
      const savedSkis = localStorage.getItem(STORAGE_KEYS.SKIS);
      const savedSessions = localStorage.getItem(STORAGE_KEYS.SESSIONS);

      setTeamProfile(savedTeam ? JSON.parse(savedTeam) : DEMO_TEAM);
      setMembers([]);
      setAthletes(savedAthletes ? JSON.parse(savedAthletes) : INITIAL_ATHLETES);
      setTesters(savedTesters ? JSON.parse(savedTesters) : INITIAL_TESTERS);
      setSkis(savedSkis ? JSON.parse(savedSkis) : INITIAL_SKIS);
      setSessions(savedSessions ? JSON.parse(savedSessions) : INITIAL_SESSIONS);
    } catch {
      setTeamProfile(DEMO_TEAM);
      setAthletes(INITIAL_ATHLETES);
      setTesters(INITIAL_TESTERS);
      setSkis(INITIAL_SKIS);
      setSessions(INITIAL_SESSIONS);
    }
  };

  const applyWorkspace = (data: WorkspaceData) => {
    setTeamProfile(data.teamProfile);
    setMembers([]);
    setAthletes(data.athletes);
    setTesters(data.testers);
    setSkis(data.skis);
    setSessions(data.sessions);
  };

  const enterOwnLocalWorkspace = () => {
    const workspace = localWorkspace || createLocalWorkspace(lang);
    setAuthError(null);
    applyWorkspace(workspace);
    setIsOwnLocalData(true);
    setIsDemoMode(true);
    setActiveTab(workspace.sessions.length > 0 && !loadTestDraft()?.dueling ? 'dashboard' : 'input');
  };

  // Someone who logs tests without an account goes straight to them, not to the start page
  const openedLocalData = useRef(false);
  useEffect(() => {
    if (!authReady || openedLocalData.current) return;
    openedLocalData.current = true;
    const hasStarted =
      !!localWorkspace &&
      localWorkspace.sessions.length + localWorkspace.skis.length + (loadTestDraft()?.results.length ?? 0) > 0;
    if (!user && !invitedSheetId && hasStarted) {
      enterOwnLocalWorkspace();
    }
  }, [authReady]);

  const handleGoogleSignIn = async (): Promise<string | null> => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const { accessToken } = await signInWithGoogleWorkspace(user?.email);
      if (accessToken) {
        setSheetsToken(accessToken);
        setSheetsAuthExpired(false);
        setSheetLoadError(null);
        setAutoSetupError(null);
        setAutoSetup((state) => (state === 'failed' ? 'idle' : state));
        syncFailuresRef.current = 0;
        return accessToken;
      }
      return null;
    } catch (err: any) {
      // Closing the window, or opening it twice, is a choice and not an error
      if (err?.code !== 'auth/popup-closed-by-user' && err?.code !== 'auth/cancelled-popup-request') {
        setAuthError(explainGoogleError(err, lang));
        if (sheetLoaded || isDemoMode) showGoogleProblem(tx('Ikke koblet til Google', 'Not connected to Google'), err);
      }
      return null;
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOutOrExit = async () => {
    if (user) {
      await signOutWorkspace();
      setActiveTeamId(null);
      setTeamProfile(null);
      setSheetLoaded(false);
      setSheetsToken(null);
      setShowSheetSwitcher(false);
    }
    setIsDemoMode(false);
    setActiveTab('dashboard');
  };

  const switchBackendPreference = (pref: BackendPreference) => {
    setBackendPref(pref);
    try {
      localStorage.setItem(BACKEND_PREF_KEY, pref);
    } catch {
      // Ignore
    }
  };

  const activeBackendMode: 'sheets' | 'firebase' | 'demo' =
    isDemoMode || !user ? 'demo' : backendPref;
  const waxInventory = teamProfile?.waxInventory || DEFAULT_WAX_INVENTORY;

  const showStorageFullWarning = () =>
    setFeedback({
      isOpen: true,
      type: 'error',
      title: lang === 'no' ? 'Ikke lagret på enheten' : 'Not saved on this device',
      message:
        lang === 'no'
          ? 'Nettleseren har ikke plass til flere data. Ikke lukk siden før du har synkronisert til Google-arket eller eksportert en sikkerhetskopi.'
          : 'The browser has no room for more data. Keep this page open until you have synced to your Google Sheet or exported a backup.',
    });

  // --- OFFLINE DRAFT QUEUE & ONE-CLICK BATCH SYNC TO GOOGLE SHEETS ---
  const stageSheetDraft = (
    tab: SheetTabKey | 'ALL',
    summary: string,
    nextState: {
      teamProfile?: TeamProfile | null;
      athletes?: Athlete[];
      testers?: Tester[];
      skis?: Ski[];
      sessions?: TestSession[];
    },
    destructive = false
  ) => {
    const current: WorkspaceData = workspaceRef.current || {
      teamProfile: {
        id: connectedSheetId || 'local',
        name: connectedSheetTitle || 'Team',
        created_at: new Date().toISOString(),
        waxInventory,
      },
      athletes,
      testers,
      skis,
      sessions,
    };
    const next: WorkspaceData = {
      teamProfile: nextState.teamProfile || current.teamProfile,
      athletes: nextState.athletes ?? current.athletes,
      testers: nextState.testers ?? current.testers,
      skis: nextState.skis ?? current.skis,
      sessions: nextState.sessions ?? current.sessions,
    };
    // Whoever saves something is listed with their own name
    if (me && !next.athletes.some((a) => a.id === me.athlete.id)) next.athletes = [...next.athletes, me.athlete];
    if (me && !next.testers.some((t) => t.id === me.tester.id)) next.testers = [...next.testers, me.tester];
    workspaceRef.current = next;

    if (nextState.teamProfile !== undefined) setTeamProfile(nextState.teamProfile);
    if (next.athletes !== current.athletes) setAthletes(next.athletes);
    if (next.testers !== current.testers) setTesters(next.testers);
    if (nextState.skis) setSkis(nextState.skis);
    if (nextState.sessions) setSessions(nextState.sessions);

    if (!connectedSheetId) return;

    const snapshotSaved = saveOfflineSnapshot({
      spreadsheetId: connectedSheetId,
      title: connectedSheetTitle || 'GodGlid Google Sheet',
      savedAt: new Date().toISOString(),
      ...next,
    });

    const entry: OfflineQueueItem = {
      id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      tab,
      summary,
      destructive,
    };
    queueRef.current = [...queueRef.current, entry];
    setOfflineQueue(queueRef.current);
    const queueSaved = saveOfflineQueue(connectedSheetId, queueRef.current);
    if (!snapshotSaved || !queueSaved) showStorageFullWarning();
  };

  // Explicit confirmation dialog before pushing the batched offline draft queue to Google Sheets
  const syncToSheet = async (manual: boolean) => {
    const local = workspaceRef.current;
    if (!connectedSheetId || !local || queueRef.current.length === 0 || syncingRef.current) return;
    const token = getSheetsAccessToken() ?? sheetsToken;
    if (!token) {
      setSheetsAuthExpired(true);
      return;
    }

    syncingRef.current = true;
    setSheetSyncing(true);
    try {
      const sentIds = new Set(queueRef.current.map((q) => q.id));
      const base = loadSyncBase(connectedSheetId);
      const { merged, conflicts, renamed, title } = await mergeAndSyncToSheet(
        token,
        connectedSheetId,
        getTouchedTabs(queueRef.current),
        base,
        local
      );
      // Edits made while the request was running stay queued on top of the synced rows
      const remaining = queueRef.current.filter((q) => !sentIds.has(q.id));
      syncCountRef.current++;
      const inSheetBefore = new Set(base?.sessions.map((s) => s.id));
      const withNewIds = (data: WorkspaceData) =>
        renamePairs(data, renamed, (s) => !inSheetBefore.has(s.id), base ?? merged);
      if (renamed.length > 0) {
        renamePairsInDraft(renamed);
        setLoggerKey((key) => key + 1);
      }
      const nextWorkspace =
        remaining.length > 0 && workspaceRef.current
          ? mergeWorkspace(withNewIds(local), withNewIds(workspaceRef.current), merged).merged
          : {
              teamProfile: merged.teamProfile,
              athletes: merged.athletes,
              testers: merged.testers,
              skis: merged.skis,
              sessions: merged.sessions,
            };
      workspaceRef.current = nextWorkspace;
      applyWorkspace(nextWorkspace);
      saveSyncBase(connectedSheetId, merged);
      saveOfflineSnapshot({
        spreadsheetId: connectedSheetId,
        title,
        savedAt: new Date().toISOString(),
        ...nextWorkspace,
      });
      queueRef.current = remaining;
      setOfflineQueue(remaining);
      saveOfflineQueue(connectedSheetId, remaining);
      const conflictNote =
        conflicts.length === 0
          ? ''
          : lang === 'no'
          ? `Endret både her og i arket: ${conflicts.slice(0, 8).join(', ')}. Din versjon ble beholdt, unntatt der du slettet noe en annen hadde endret.`
          : `Changed both here and in the sheet: ${conflicts.slice(0, 8).join(', ')}. Your version was kept, except where you deleted something a teammate had edited.`;
      setSheetLastSynced(
        new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      );
      syncFailuresRef.current = 0;
      if (renamed.length > 0) {
        // A notice and not a dialog, since a test may be under way
        const names = renamed.map((r) => tx(`${r.from} heter nå ${r.to}`, `${r.from} is now ${r.to}`)).join(', ');
        setTeamNews(
          tx(
            `Noen andre har samme skinummer, så ${names}. Testene dine følger med.`,
            `Someone else has the same ski number, so ${names}. Your tests follow along.`
          )
        );
      }
      if (conflictNote) {
        setFeedback({
          isOpen: true,
          type: 'info',
          title: lang === 'no' ? 'Endret av flere samtidig' : 'Changed by several people',
          message: conflictNote,
        });
      }
    } catch (err: any) {
      syncFailuresRef.current++;
      if (err instanceof SheetsAuthError && err.status === 401) {
        clearSheetsAccessToken();
        setSheetsToken(null);
        setSheetsAuthExpired(true);
        syncFailuresRef.current = 0;
      } else if (manual || (err instanceof SheetsAuthError && syncFailuresRef.current === 1)) {
        showGoogleProblem(
          tx('Kunne ikke synkronisere', 'Could not sync'),
          err,
          tx('Endringene er lagret på denne enheten.', 'Your changes are saved on this device.')
        );
      }
    } finally {
      syncingRef.current = false;
      setSheetSyncing(false);
    }
  };

  const handleSyncQueuedChangesToSheet = () => {
    if (!navigator.onLine) {
      setFeedback({
        isOpen: true,
        type: 'info',
        title: lang === 'no' ? 'Ingen dekning' : 'No signal',
        message:
          lang === 'no'
            ? 'Endringene er lagret på denne enheten og sendes når du har dekning.'
            : 'Your changes are saved on this device and are sent when signal returns.',
      });
      return;
    }
    void syncToSheet(true);
  };

  // Send changes to the sheet a moment after the last edit; wait longer after each failure
  useEffect(() => {
    if (
      activeBackendMode !== 'sheets' ||
      !sheetLoaded ||
      !sheetsToken ||
      !isOnline ||
      sheetSyncing ||
      offlineQueue.length === 0
    ) {
      return;
    }
    const delay = Math.min(300_000, 1500 * 4 ** syncFailuresRef.current);
    const timer = window.setTimeout(() => void syncToSheet(false), delay);
    return () => window.clearTimeout(timer);
  }, [activeBackendMode, sheetLoaded, sheetsToken, isOnline, sheetSyncing, offlineQueue]);

  // Pick up teammates' tests while the app is in view, at most once a minute
  const [teamNews, setTeamNews] = useState('');
  useEffect(() => {
    if (!teamNews) return;
    const timer = window.setTimeout(() => setTeamNews(''), 8000);
    return () => window.clearTimeout(timer);
  }, [teamNews]);
  const lastPullRef = useRef(Date.now());
  const sheetVersionRef = useRef('');
  useEffect(() => {
    const pull = async () => {
      if (
        document.visibilityState !== 'visible' ||
        activeBackendMode !== 'sheets' ||
        !connectedSheetId ||
        !sheetLoaded ||
        !getSheetsAccessToken() ||
        !navigator.onLine ||
        syncingRef.current ||
        queueRef.current.length > 0 ||
        Date.now() - lastPullRef.current < 60_000
      ) {
        return;
      }
      lastPullRef.current = Date.now();
      // Everyone in the group shares Google's limit for reading, so the sheet is only read when it has changed
      const version = await getSheetVersion(getSheetsAccessToken()!, connectedSheetId).catch(() => '');
      if (version && version === sheetVersionRef.current) return;
      if (syncingRef.current || queueRef.current.length > 0) return;
      const known = new Set(workspaceRef.current?.sessions.map((s) => s.id));
      if (!(await fetchFromGoogleSheet(connectedSheetId, undefined, false, true))) return;
      sheetVersionRef.current = version;
      // Tests logged here while the sheet was loading are not news
      if (queueRef.current.length > 0) return;
      const fromTeam = (loadOfflineSnapshot(connectedSheetId)?.sessions ?? []).filter((s) => !known.has(s.id));
      if (fromTeam.length === 0) return;
      const places = [...new Set(fromTeam.map((s) => s.location))].join(', ');
      setTeamNews(
        fromTeam.length === 1
          ? tx(`Ny test fra laget: ${places}`, `New test from the team: ${places}`)
          : tx(`${fromTeam.length} nye tester fra laget: ${places}`, `${fromTeam.length} new tests from the team: ${places}`)
      );
    };
    const onVisible = () => void pull();
    const timer = window.setInterval(onVisible, 20_000);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [activeBackendMode, connectedSheetId, sheetLoaded, fetchFromGoogleSheet]);

  // First sign-in: open the user's sheet or create it, with no setup screen
  useEffect(() => {
    if (
      !user ||
      !sheetsToken ||
      backendPref !== 'sheets' ||
      connectedSheetId ||
      invitedSheetId ||
      showSheetSwitcher ||
      autoSetup !== 'idle'
    ) {
      return;
    }
    setAutoSetup('running');
    const hasLocalRecords =
      localWorkspace !== null && localWorkspace.sessions.length + localWorkspace.skis.length > 0;
    const unclaimed = hasLocalRecords ? localWorkspace : createLocalWorkspace(lang);
    const starter = me ? claimLocalWorkspace(unclaimed, me) : unclaimed;
    findOrCreateSheet(sheetsToken, starter)
      .then(async (sheet) => {
        if (hasLocalRecords) {
          if (sheet.created) {
            clearLocalWorkspace();
            setLocalWorkspace(null);
          } else {
            setAddLocalToSheet(true);
          }
        }
        setConnectedSheetId(sheet.spreadsheetId);
        setConnectedSheetTitle(sheet.title);
        await fetchFromGoogleSheet(sheet.spreadsheetId, sheetsToken);
        setAutoSetup('idle');
      })
      .catch((err) => {
        if (err instanceof SheetsAuthError && err.status === 401) {
          clearSheetsAccessToken();
          setSheetsToken(null);
          setAutoSetup('idle');
          return;
        }
        if (err instanceof SheetsAuthError && err.reason === 'missing-scope') {
          // This access cannot be used, so the setup page asks for it again
          requestConsentNextTime();
          clearSheetsAccessToken();
          setSheetsToken(null);
        }
        setAutoSetupError(explainGoogleError(err, lang));
        setAutoSetup('failed');
      });
  }, [user, sheetsToken, backendPref, connectedSheetId, invitedSheetId, showSheetSwitcher, autoSetup]);

  // Tests logged before sign-in join the sheet the user already had
  useEffect(() => {
    if (!me || !addLocalToSheet || !sheetLoaded || !localWorkspace || !workspaceRef.current) return;
    setAddLocalToSheet(false);
    stageSheetDraft(
      'ALL',
      lang === 'no' ? 'La til tester fra denne enheten' : 'Added tests from this device',
      addMissingRecords(workspaceRef.current, localWorkspace, me)
    );
    clearLocalWorkspace();
    setLocalWorkspace(null);
  }, [addLocalToSheet, sheetLoaded, localWorkspace]);

  const handlePullFromSheetWithGuard = () => {
    if (!connectedSheetId) return;
    if (offlineQueue.length > 0) {
      setFeedback({
        isOpen: true,
        type: 'warning',
        title:
          lang === 'no'
            ? `Forkaste ${offlineQueue.length} usynkroniserte endringer?`
            : `Discard ${offlineQueue.length} Unsynced Local Draft(s)?`,
        message:
          lang === 'no'
            ? 'Du har endringer i offline-køen som ikke er sendt til Google Sheets ennå. Å hente arket på nytt vil overskrive dem.'
            : 'You have local changes waiting in the offline queue. Pulling fresh rows from Google Sheets will discard unsynced local drafts.',
        confirmLabel: lang === 'no' ? 'Forkast & hent ark' : 'Discard Drafts & Pull',
        onConfirm: () => {
          fetchFromGoogleSheet(connectedSheetId, undefined, true);
        },
      });
      return;
    }
    fetchFromGoogleSheet(connectedSheetId, undefined, true);
  };

  const persistDemo = (key: string, val: unknown) => {
    // The user's own local data is saved as one workspace by the effect below
    if (isOwnLocalData) return;
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {
      // Ignore quota errors
    }
  };

  useEffect(() => {
    if (!isDemoMode || !isOwnLocalData || !teamProfile) return;
    const workspace = { teamProfile, athletes, testers, skis, sessions };
    setLocalWorkspace(workspace);
    if (!saveLocalWorkspace(workspace)) showStorageFullWarning();
  }, [isDemoMode, isOwnLocalData, teamProfile, athletes, testers, skis, sessions]);

  // --- UNIFIED CRUD HANDLERS (GOOGLE SHEETS OFFLINE QUEUE / FIREBASE / DEMO) ---
  const handleSaveSession = async (newSession: TestSession) => {
    if (activeBackendMode === 'sheets') {
      const next = [newSession, ...(workspaceRef.current?.sessions || sessions)];
      stageSheetDraft(
        'SESSIONS',
        tx(`Ny test på ${newSession.location} (${newSession.results.length} rader)`, `New test at ${newSession.location} (${newSession.results.length} rows)`),
        { sessions: next }
      );
      setActiveTab('dashboard');
      setViewSessionId(newSession.id);
      return;
    }

    if (activeBackendMode === 'firebase' && activeTeamId) {
      await upsertSessionCloud(activeTeamId, newSession, false);
    } else {
      const updated = [newSession, ...sessions];
      setSessions(updated);
      persistDemo(STORAGE_KEYS.SESSIONS, updated);
    }
    setActiveTab('dashboard');
    setViewSessionId(newSession.id);
  };

  const handleUpdateSession = async (updatedSession: TestSession) => {
    if (activeBackendMode === 'sheets') {
      const next = sessions.map((s) => (s.id === updatedSession.id ? updatedSession : s));
      stageSheetDraft(
        'SESSIONS',
        tx(`Endret test på ${updatedSession.location} (${updatedSession.date})`, `Edited test at ${updatedSession.location} (${updatedSession.date})`),
        { sessions: next }
      );
      return;
    }

    if (activeBackendMode === 'firebase' && activeTeamId) {
      await upsertSessionCloud(activeTeamId, updatedSession, true);
    } else {
      const next = sessions.map((s) => (s.id === updatedSession.id ? updatedSession : s));
      setSessions(next);
      persistDemo(STORAGE_KEYS.SESSIONS, next);
    }
  };

  const handleDeleteSession = async (id: string) => {
    const target = sessions.find((s) => s.id === id);
    if (activeBackendMode === 'sheets') {
      const next = sessions.filter((s) => s.id !== id);
      stageSheetDraft(
        'SESSIONS',
        tx(`Slettet test på ${target?.location || id}`, `Deleted test at ${target?.location || id}`),
        { sessions: next },
        true
      );
      return;
    }

    if (activeBackendMode === 'firebase' && activeTeamId) {
      await deleteSessionCloud(activeTeamId, id);
    } else {
      const next = sessions.filter((s) => s.id !== id);
      setSessions(next);
      persistDemo(STORAGE_KEYS.SESSIONS, next);
    }
  };

  const handleUpsertSki = async (ski: Ski, isUpdate: boolean) => {
    if (activeBackendMode === 'sheets') {
      const next = isUpdate
        ? skis.map((s) => (s.id === ski.id ? ski : s))
        : [...skis.filter((s) => s.id !== ski.id), ski];
      stageSheetDraft(
        'SKIS',
        tx(`${isUpdate ? 'Endret' : 'La til'} ski #${ski.id}`, `${isUpdate ? 'Updated' : 'Added'} ski #${ski.id}`),
        { skis: next }
      );
      return;
    }

    if (activeBackendMode === 'firebase' && activeTeamId) {
      await upsertSkiCloud(activeTeamId, ski, isUpdate);
    } else {
      const next = isUpdate
        ? skis.map((s) => (s.id === ski.id ? ski : s))
        : [...skis.filter((s) => s.id !== ski.id), ski];
      setSkis(next);
      persistDemo(STORAGE_KEYS.SKIS, next);
    }
  };

  const handleAddSkis = async (candidates: Ski[]) => {
    // The logger may only see one athlete's skis, so never overwrite a pair that already exists
    const newSkis = candidates.filter((c) => !skis.some((s) => s.id === c.id));
    if (newSkis.length === 0) return;
    if (activeBackendMode === 'sheets') {
      const map = new Map<string, Ski>(skis.map((s) => [s.id, s]));
      newSkis.forEach((s) => map.set(s.id, s));
      const next = Array.from(map.values());
      stageSheetDraft('SKIS', tx(`La til ${newSkis.length} skipar`, `Added ${newSkis.length} ski pair(s)`), { skis: next });
      return;
    }

    if (activeBackendMode === 'firebase' && activeTeamId) {
      await saveSkisBatchCloud(activeTeamId, newSkis);
    } else {
      const map = new Map<string, Ski>(skis.map((s) => [s.id, s]));
      newSkis.forEach((s) => map.set(s.id, s));
      const next = Array.from(map.values());
      setSkis(next);
      persistDemo(STORAGE_KEYS.SKIS, next);
    }
  };

  const handleDeleteSki = async (id: string) => {
    if (activeBackendMode === 'sheets') {
      const next = skis.filter((s) => s.id !== id);
      stageSheetDraft('SKIS', tx(`Slettet ski #${id}`, `Deleted ski #${id}`), { skis: next }, true);
      return;
    }

    if (activeBackendMode === 'firebase' && activeTeamId) {
      await deleteSkiCloud(activeTeamId, id);
    } else {
      const next = skis.filter((s) => s.id !== id);
      setSkis(next);
      persistDemo(STORAGE_KEYS.SKIS, next);
    }
  };

  const handleBatchImport = async (imported: { skis: Ski[]; sessions: TestSession[] }) => {
    const current = workspaceRef.current;
    // Imported numbers that belong to someone else's pair get the owner's initials
    const payload = current
      ? separatePairs({ ...current, ...imported }, current, { ski: () => true, session: () => true }).local
      : imported;
    const skiMap = new Map<string, Ski>(skis.map((s) => [s.id, s]));
    payload.skis.forEach((s) => skiMap.set(s.id, s));
    const nextSkis = Array.from(skiMap.values());

    const sessMap = new Map<string, TestSession>(sessions.map((s) => [s.id, s]));
    payload.sessions.forEach((s) => sessMap.set(s.id, s));
    const nextSessions = Array.from(sessMap.values()).sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );

    if (activeBackendMode === 'sheets') {
      stageSheetDraft(
        'ALL',
        tx(`Hentet inn ${payload.skis.length} par og ${payload.sessions.length} tester`, `Imported ${payload.skis.length} pairs and ${payload.sessions.length} tests`),
        { skis: nextSkis, sessions: nextSessions }
      );
      return;
    }

    if (activeBackendMode === 'firebase' && activeTeamId) {
      if (payload.skis.length > 0) await saveSkisBatchCloud(activeTeamId, payload.skis);
      if (payload.sessions.length > 0) await saveSessionsBatchCloud(activeTeamId, payload.sessions);
    } else {
      setSkis(nextSkis);
      setSessions(nextSessions);
      persistDemo(STORAGE_KEYS.SKIS, nextSkis);
      persistDemo(STORAGE_KEYS.SESSIONS, nextSessions);
    }
  };

  const handleSaveScanned = async (payload: { skis: Ski[]; sessions: TestSession[] }) => {
    // The logger may only see one athlete's skis, so never overwrite a pair that already exists
    await handleBatchImport({ ...payload, skis: payload.skis.filter((c) => !skis.some((s) => s.id === c.id)) });
    setActiveTab('history');
  };

  const saveTeamPart = (part: Pick<TeamProfile, 'raceBags' | 'places'>, summary: string) => {
    const baseTeam: TeamProfile = (activeBackendMode === 'sheets' && workspaceRef.current?.teamProfile) || teamProfile || {
      id: connectedSheetId || 'local',
      name: connectedSheetTitle || 'Nordic Service Team',
      created_at: new Date().toISOString(),
      waxInventory,
    };
    const nextTeam: TeamProfile = { ...baseTeam, ...part };

    if (activeBackendMode === 'sheets') {
      stageSheetDraft('CONFIG', summary, { teamProfile: nextTeam });
      return;
    }

    setTeamProfile(nextTeam);
    persistDemo(STORAGE_KEYS.TEAM, nextTeam);
  };

  const handleSaveRaceBags = async (nextBags: RaceBag[], summary: string) => saveTeamPart({ raceBags: nextBags }, summary);

  const places = teamProfile?.places || NO_PLACES;
  const savePlaces = (next: SavedPlace[], summary: string) => {
    if (activeBackendMode === 'firebase' && activeTeamId) saveDevicePlaces(activeTeamId, next);
    saveTeamPart({ places: next }, summary);
  };
  const handleAddPlace = (place: SavedPlace) =>
    savePlaces(addPlace(places, place), tx(`La til stedet ${place.name}`, `Added the place ${place.name}`));
  const handleRemovePlace = (place: SavedPlace) =>
    savePlaces(places.filter((p) => p.id !== place.id), tx(`Fjernet stedet ${place.name}`, `Removed the place ${place.name}`));

  const handlePackTopSkisToBag = async (payload: {
    venue: string;
    raceDate: string;
    skiIds: string[];
  }) => {
    const existing = teamProfile?.raceBags || [];
    const newBag: RaceBag = {
      id: `bag_${Date.now()}`,
      name: tx(`${payload.venue}: valgte ski`, `${payload.venue}: picked skis`),
      venue: payload.venue,
      race_date: payload.raceDate,
      athlete_id: selectedAthleteId !== 'ALL' ? selectedAthleteId : undefined,
      items: payload.skiIds.map((ski_id) => ({ ski_id, prep_stage: 'packed' })),
      updated_at: new Date().toISOString(),
    };
    await handleSaveRaceBags(
      [newBag, ...existing],
      tx(`Pakket ${payload.skiIds.length} par fra rennlaben til ${payload.venue}`, `Packed ${payload.skiIds.length} pairs from the race lab for ${payload.venue}`)
    );
    setActiveTab('bags');
  };

  const handlePlanRace = async (request: RacePlanRequest) => {
    const plan = buildRacePlan(visibleSkis, sessions, request, lang);
    const bag: RaceBag = { ...plan, athlete_id: selectedAthleteId !== 'ALL' ? selectedAthleteId : undefined };
    await handleSaveRaceBags(
      [bag, ...(teamProfile?.raceBags || [])],
      tx(`Laget rennplanen ${bag.name}`, `Made the race plan ${bag.name}`)
    );
    setActiveTab('bags');
  };

  const handleUpdateTeamName = async (name: string) => {
    if (activeBackendMode === 'sheets' && teamProfile) {
      const next = { ...teamProfile, name };
      stageSheetDraft('CONFIG', tx(`Endret lagnavnet til «${name}»`, `Renamed team to "${name}"`), { teamProfile: next });
      return;
    }

    if (activeBackendMode === 'firebase' && activeTeamId) {
      await updateTeamNameCloud(activeTeamId, name);
    } else if (teamProfile) {
      const next = { ...teamProfile, name };
      setTeamProfile(next);
      persistDemo(STORAGE_KEYS.TEAM, next);
    }
  };

  const handleRegenerateInviteCode = async () => {
    if (activeBackendMode === 'firebase' && activeTeamId && user && teamProfile) {
      await regenerateInviteCodeCloud(
        activeTeamId,
        teamProfile.inviteCode,
        teamProfile.name,
        user.uid
      );
    }
  };

  const handleAddAthlete = async (athlete: Athlete) => {
    if (activeBackendMode === 'sheets') {
      const next = [...athletes, athlete];
      stageSheetDraft('ATHLETES', tx(`La til utøveren ${athlete.name}`, `Added athlete "${athlete.name}"`), { athletes: next });
      return;
    }

    if (activeBackendMode === 'firebase' && activeTeamId) {
      await addAthleteCloud(activeTeamId, athlete);
    } else {
      const next = [...athletes, athlete];
      setAthletes(next);
      persistDemo(STORAGE_KEYS.ATHLETES, next);
    }
  };

  const handleDeleteAthlete = async (id: string) => {
    const target = athletes.find((a) => a.id === id);
    if (activeBackendMode === 'sheets') {
      const next = athletes.filter((a) => a.id !== id);
      stageSheetDraft(
        'ATHLETES',
        tx(`Fjernet utøveren ${target?.name || id}`, `Removed athlete "${target?.name || id}"`),
        { athletes: next },
        true
      );
      return;
    }

    if (activeBackendMode === 'firebase' && activeTeamId) {
      await deleteAthleteCloud(activeTeamId, id);
    } else {
      const next = athletes.filter((a) => a.id !== id);
      setAthletes(next);
      persistDemo(STORAGE_KEYS.ATHLETES, next);
    }
  };

  const handleAddTester = async (tester: Tester) => {
    if (activeBackendMode === 'sheets') {
      const next = [...testers, tester];
      stageSheetDraft('TESTERS', tx(`La til testeren ${tester.name}`, `Added tester "${tester.name}"`), { testers: next });
      return;
    }

    if (activeBackendMode === 'firebase' && activeTeamId) {
      await addTesterCloud(activeTeamId, tester);
    } else {
      const next = [...testers, tester];
      setTesters(next);
      persistDemo(STORAGE_KEYS.TESTERS, next);
    }
  };

  const handleDeleteTester = async (id: string) => {
    const target = testers.find((t) => t.id === id);
    if (activeBackendMode === 'sheets') {
      const next = testers.filter((t) => t.id !== id);
      stageSheetDraft(
        'TESTERS',
        tx(`Fjernet testeren ${target?.name || id}`, `Removed tester "${target?.name || id}"`),
        { testers: next },
        true
      );
      return;
    }

    if (activeBackendMode === 'firebase' && activeTeamId) {
      await deleteTesterCloud(activeTeamId, id);
    } else {
      const next = testers.filter((t) => t.id !== id);
      setTesters(next);
      persistDemo(STORAGE_KEYS.TESTERS, next);
    }
  };

  const handleUpdateWaxInventory = async (items: string[]) => {
    if (activeBackendMode === 'sheets' && teamProfile) {
      const next = { ...teamProfile, waxInventory: items };
      stageSheetDraft('CONFIG', tx(`Oppdaterte smøreskrinet (${items.length} produkter)`, `Updated wax box (${items.length} products)`), {
        teamProfile: next,
      });
      return;
    }

    if (activeBackendMode === 'firebase' && activeTeamId) {
      await updateWaxInventoryCloud(activeTeamId, items);
    } else if (teamProfile) {
      const next = { ...teamProfile, waxInventory: items };
      setTeamProfile(next);
      persistDemo(STORAGE_KEYS.TEAM, next);
    }
  };

  // --- GLOBAL CONTEXT FILTERING ---
  const uniqueLocations = useMemo(() => {
    const set = new Set<string>();
    sessions.forEach((s) => {
      if (s.location) set.add(s.location);
    });
    return Array.from(set).sort();
  }, [sessions]);

  // Newcomers are listed in the sheet when they first save something, but must be known here before that
  const people = me && !athletes.some((a) => a.id === me.athlete.id) ? [...athletes, me.athlete] : athletes;
  const myAthleteId = me?.athlete.id ?? athletes[0]?.id ?? 'unassigned';
  // In a shared sheet people see their own skis first
  const selectedAthleteId =
    chosenAthleteId ??
    (skis.some((s) => s.owner_id === myAthleteId) && skis.some((s) => s.owner_id !== myAthleteId) ? myAthleteId : 'ALL');

  const visibleSkis = useMemo(() => {
    if (selectedAthleteId === 'ALL') return skis;
    return skis.filter((s) => s.owner_id === selectedAthleteId);
  }, [skis, selectedAthleteId]);

  const visibleSessions = useMemo(() => {
    const athleteSkiIds =
      selectedAthleteId === 'ALL'
        ? null
        : new Set(skis.filter((k) => k.owner_id === selectedAthleteId).map((k) => k.id));

    return sessions.filter((s) => {
      if (selectedLocation !== 'All' && s.location !== selectedLocation) return false;
      if (athleteSkiIds && s.session_type !== 'Product') {
        const hasMatch = s.results.some((r) => r.ski_id && athleteSkiIds.has(r.ski_id));
        if (!hasMatch) return false;
      }
      return true;
    });
  }, [sessions, selectedLocation, selectedAthleteId, skis]);

  const selectedSkiObj = useMemo(
    () => skis.find((s) => s.id === selectedSkiId) || null,
    [skis, selectedSkiId]
  );

  const selectedSessionObj = useMemo(
    () => sessions.find((s) => s.id === viewSessionId) || null,
    [sessions, viewSessionId]
  );

  // --- RENDER GATES ---
  if (!authReady || profileLoading) {
    return (
      <div className="min-h-screen bg-[#F7F9FC] dark:bg-[#0B0F17] flex flex-col items-center justify-center gap-3 text-[#475569] dark:text-[#94A3B8]">
        <Loader2 size={24} className="animate-spin text-[#0066FF] dark:text-[#00D2FF]" />
        <span className="font-mono text-xs">{tx('Laster GodGlid ...', 'Loading GodGlid ...')}</span>
      </div>
    );
  }

  // Gate 1: Public Free-Forever Landing Page
  if (!user && !isDemoMode) {
    return (
      <LandingPage
        theme={theme}
        onToggleTheme={toggleTheme}
        onStartDemo={enterDemoMode}
        onStartLocal={enterOwnLocalWorkspace}
        hasLocalData={Boolean(localWorkspace)}
        onGoogleSignIn={async () => {
          await handleGoogleSignIn();
        }}
        authLoading={authLoading}
        authError={authError}
        isInvited={Boolean(invitedSheetId)}
      />
    );
  }

  if (user && autoSetup === 'running') {
    return (
      <div className="min-h-screen bg-[#F7F9FC] dark:bg-[#0B0F17] flex flex-col items-center justify-center gap-3 text-[#475569] dark:text-[#94A3B8]">
        <Loader2 size={24} className="animate-spin text-[#059669] dark:text-[#10B981]" />
        <span className="text-sm">
          {lang === 'no' ? 'Gjør klar Google-arket ditt ...' : 'Preparing your Google Sheet ...'}
        </span>
      </div>
    );
  }

  // Gate 2A: Google Sheets Setup / Re-auth Screen (unless cached offline workspace is loaded!)
  const hasOfflineSheetCache = Boolean(connectedSheetId && loadOfflineSnapshot(connectedSheetId));
  if (
    user &&
    (showSheetSwitcher ||
      invitedSheetId ||
      (backendPref === 'sheets' &&
        (!connectedSheetId || (!sheetsToken && !hasOfflineSheetCache) || !sheetLoaded)))
  ) {
    if (connectedSheetId && sheetsToken && sheetLoading && !showSheetSwitcher) {
      return (
        <div className="min-h-screen bg-[#F7F9FC] dark:bg-[#0B0F17] flex flex-col items-center justify-center gap-3 text-[#475569] dark:text-[#94A3B8]">
          <Loader2 size={24} className="animate-spin text-[#059669] dark:text-[#10B981]" />
          <span className="font-mono text-xs">
            {tx('Henter data fra "', 'Loading live data from "')}{connectedSheetTitle || 'Google Sheet'}"...
          </span>
        </div>
      );
    }

    return (
      <GoogleSheetsSetup
        user={user}
        accessToken={sheetsToken}
        savedSpreadsheetId={connectedSheetId}
        savedSpreadsheetTitle={connectedSheetTitle}
        localWorkspace={localWorkspace}
        invitedSheetId={invitedSheetId}
        setupError={autoSetupError || sheetLoadError}
        signInError={authError}
        onRetryAutoSetup={
          autoSetup === 'failed'
            ? () => {
                setAutoSetupError(null);
                setAutoSetup('idle');
              }
            : sheetLoadError
            ? () => setSheetLoadError(null)
            : undefined
        }
        onLocalWorkspaceMoved={() => {
          clearLocalWorkspace();
          setLocalWorkspace(null);
        }}
        onReconnectGoogle={handleGoogleSignIn}
        onConnectedSheet={async ({ spreadsheetId, title }) => {
          switchBackendPreference('sheets');
          setAutoSetup('idle');
          setAutoSetupError(null);
          setSheetLoadError(null);
          // What a friend logged before opening the invite comes along to the shared sheet
          if (invitedSheetId && localWorkspace && localWorkspace.sessions.length + localWorkspace.skis.length > 0) {
            setAddLocalToSheet(true);
          }
          setInvitedSheetId(null);
          clearInviteFromUrl();
          setConnectedSheetId(spreadsheetId);
          setConnectedSheetTitle(title);
          setShowSheetSwitcher(false);
          setSheetLoaded(false);
          await fetchFromGoogleSheet(spreadsheetId);
        }}
        onUseFirebaseInstead={async () => {
          setShowSheetSwitcher(false);
          setInvitedSheetId(null);
          switchBackendPreference('firebase');
          setProfileLoading(true);
          try {
            const profile = await loadOrCreateUserProfile(user);
            setActiveTeamId(profile.teamId);
          } finally {
            setProfileLoading(false);
          }
        }}
        onUseDemoInstead={async () => {
          setShowSheetSwitcher(false);
          await signOutWorkspace();
          enterDemoMode();
        }}
        onSignOut={handleSignOutOrExit}
        onCancel={
          (showSheetSwitcher || invitedSheetId) && (sheetLoaded || activeTeamId)
            ? () => {
                setShowSheetSwitcher(false);
                setInvitedSheetId(null);
                clearInviteFromUrl();
              }
            : undefined
        }
      />
    );
  }

  // Gate 2B: Firebase Team Setup (if user explicitly chose built-in Firebase backend)
  if (user && backendPref === 'firebase' && !activeTeamId) {
    return (
      <Onboarding
        user={user}
        onComplete={(teamId) => setActiveTeamId(teamId)}
        onSignOut={handleSignOutOrExit}
        onSwitchToDemo={async () => {
          await signOutWorkspace();
          enterDemoMode();
        }}
      />
    );
  }

  const navItems: { id: ActiveTab; label: string; shortLabel: string; icon: React.ElementType }[] = [
    { id: 'dashboard', label: t('nav.dashboard'), shortLabel: t('nav.dashboard.short'), icon: LayoutDashboard },
    { id: 'racelab', label: t('nav.racelab'), shortLabel: t('nav.racelab.short'), icon: Target },
    { id: 'community', label: t('nav.community'), shortLabel: t('nav.community.short'), icon: Globe },
    { id: 'input', label: t('nav.input'), shortLabel: t('nav.input.short'), icon: ClipboardPlus },
    { id: 'bags', label: t('nav.bags'), shortLabel: t('nav.bags.short'), icon: Briefcase },
    { id: 'fleet', label: t('nav.fleet'), shortLabel: t('nav.fleet.short'), icon: Warehouse },
    { id: 'history', label: t('nav.history'), shortLabel: t('nav.history.short'), icon: History },
    { id: 'method', label: t('nav.method'), shortLabel: t('nav.method.short'), icon: BookOpen },
    { id: 'settings', label: t('nav.settings'), shortLabel: t('nav.settings.short'), icon: Settings },
  ];

  const openGlobalQrLookup = () => {
    setQrScannerCallback(() => (skiId: string) => {
      const match = skis.find((s) => s.id === skiId);
      if (match) {
        setSelectedSkiId(match.id);
      } else {
        setFeedback({
          isOpen: true,
          type: 'warning',
          title: lang === 'no' ? 'Ski ikke funnet' : 'Ski Not Found',
          message:
            lang === 'no'
              ? `Skannet kode #${skiId}, men fant ikke paret i aktiv skipark.`
              : `Scanned code #${skiId}, but that pair is not in the active Ski Park.`,
        });
      }
    });
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] dark:bg-[#0B0F17] text-[#0E1726] dark:text-[#F1F5F9] flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex fixed left-0 top-0 bottom-0 w-64 bg-white dark:bg-[#111827] border-r border-[#E2E8F0] dark:border-[#1E293B] flex-col justify-between z-40">
        <div className="p-4 space-y-6">
          <div className="flex items-center gap-3 px-2 pt-1">
            <Logo size={36} />
            <div className="min-w-0">
              <div className="font-display font-extrabold text-base tracking-tight leading-tight">
                GodGlid
              </div>
              <div className="text-[11px] font-mono text-[#475569] dark:text-[#94A3B8] truncate">
                {teamProfile?.name || connectedSheetTitle || tx('Skitesting', 'Ski testing')}
              </div>
            </div>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full h-10 px-3 rounded-lg flex items-center gap-3 text-sm font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0066FF]/10 dark:bg-[#00D2FF]/15 text-[#0066FF] dark:text-[#00D2FF]'
                      : 'text-[#475569] dark:text-[#94A3B8] hover:bg-[#F7F9FC] dark:hover:bg-[#161F30] hover:text-[#0E1726] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  <Icon size={17} strokeWidth={active ? 2.4 : 2} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Workspace Controls */}
        <div className="p-4 border-t border-[#E2E8F0] dark:border-[#1E293B] space-y-2.5">
          {activeBackendMode === 'sheets' && connectedSheetId ? (
            <div className="space-y-2">
              {offlineQueue.length > 0 && (
                <button
                  type="button"
                  disabled={sheetSyncing}
                  onClick={handleSyncQueuedChangesToSheet}
                  className="w-full h-9 px-3 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {sheetSyncing ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <UploadCloud size={14} />
                  )}
                  <span>
                    {t('sync.push')} ({offlineQueue.length})
                  </span>
                </button>
              )}
              <div className="px-2.5 py-1.5 text-[11px] font-mono text-[#059669] dark:text-[#10B981] font-semibold flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 truncate">
                  {!isOnline ? (
                    <>
                      <WifiOff size={13} className="shrink-0 text-amber-500" />
                      <span className="text-amber-600 dark:text-amber-400">{t('sync.offline')}</span>
                    </>
                  ) : (
                    <>
                      <FileSpreadsheet size={13} className="shrink-0" />
                      <span className="truncate">
                        {offlineQueue.length > 0
                          ? `${offlineQueue.length} ${t('sync.queued')}`
                          : t('sync.synced')}
                      </span>
                    </>
                  )}
                </span>
                <button
                  type="button"
                  disabled={sheetLoading}
                  onClick={handlePullFromSheetWithGuard}
                  title={tx('Hent siste endringer fra Google-arket', 'Get the latest changes from the Google Sheet')}
                  className="text-[#475569] dark:text-[#94A3B8] hover:text-[#059669] cursor-pointer"
                >
                  <RefreshCw size={13} className={sheetLoading ? 'animate-spin' : ''} />
                </button>
              </div>
            </div>
          ) : activeBackendMode === 'firebase' ? (
            <div className="px-2.5 py-1.5 text-[11px] font-mono text-[#475569] dark:text-[#94A3B8] flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[#0066FF] dark:text-[#00D2FF] font-semibold">
                <Cloud size={13} /> {tx('Synkronisert', 'Synced')}
              </span>
              <span>{teamProfile?.inviteCode}</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleGoogleSignIn}
              className="w-full h-9 px-3 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <FileSpreadsheet size={14} /> {t('sync.connectSheet')}
            </button>
          )}

          <div className="flex items-center justify-between gap-2">
            <ThemeToggle theme={theme} onToggle={toggleTheme} />
            <LanguageToggle compact />
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Utility Header */}
        <header className="no-print sticky top-0 z-30 h-14 bg-[#F7F9FC]/90 dark:bg-[#0B0F17]/90 backdrop-blur-md border-b border-[#E2E8F0] dark:border-[#1E293B] px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 lg:hidden">
            <Logo size={28} />
            <span className="font-display font-extrabold text-sm">GodGlid</span>
          </div>

          <div className="hidden sm:block">
            <FilterBar
              locations={uniqueLocations}
              selectedLocation={selectedLocation}
              onLocationChange={setSelectedLocation}
              athletes={athletes}
              selectedAthleteId={selectedAthleteId}
              onAthleteChange={setSelectedAthleteId}
              myAthleteId={myAthleteId}
            />
          </div>

          <div className="flex items-center gap-2">
            {!isOnline && (
              <span className="h-8 px-2.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-[11px] font-mono font-bold inline-flex items-center gap-1">
                <WifiOff size={12} /> {t('sync.offline')}
              </span>
            )}

            {activeBackendMode === 'sheets' && connectedSheetId && offlineQueue.length > 0 && (
              <button
                type="button"
                disabled={sheetSyncing}
                onClick={handleSyncQueuedChangesToSheet}
                className="h-8 px-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-mono font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {sheetSyncing ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <UploadCloud size={12} />
                )}
                <span>
                  {t('sync.push')} ({offlineQueue.length})
                </span>
              </button>
            )}

            {activeBackendMode === 'sheets' && connectedSheetId && (
              <button
                type="button"
                disabled={sheetLoading}
                onClick={handlePullFromSheetWithGuard}
                className="h-8 px-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#161F30] text-xs font-mono font-semibold inline-flex items-center gap-1.5 text-[#059669] dark:text-[#10B981] cursor-pointer disabled:opacity-60"
              >
                <RefreshCw size={12} className={sheetLoading ? 'animate-spin' : ''} />
                <span className="hidden md:inline">{t('sync.pull')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={openGlobalQrLookup}
              title={t('qr.scanner')}
              className="h-8 px-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#161F30] hover:border-[#0066FF]/50 text-xs font-mono font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <QrCode size={13} className="text-[#0066FF] dark:text-[#00D2FF]" />
              <span className="hidden sm:inline">{t('sync.scanQr')}</span>
            </button>

            <LanguageToggle />

            <div className="lg:hidden">
              <ThemeToggle theme={theme} onToggle={toggleTheme} compact />
            </div>

            <div className="hidden xl:flex items-center gap-2.5 text-xs font-mono text-[#475569] dark:text-[#94A3B8]">
              <span>
                {visibleSkis.length} {t('sync.pairs')}
              </span>
              <span>·</span>
              <span>
                {visibleSessions.length} {t('sync.sessions')}
              </span>
              {activeBackendMode === 'demo' && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 text-[#059669] dark:text-[#10B981] font-semibold">
                    <Sparkles size={11} /> {isOwnLocalData ? t('sync.localOnly') : 'Demo'}
                  </span>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Inline Re-Auth Prompt Banner if Google Sheets OAuth Token Expired (401) */}
        {sheetsAuthExpired && activeBackendMode === 'sheets' && (
          <div className="no-print mx-4 sm:mx-6 mt-4 p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs">
              <strong className="text-[#0E1726] dark:text-[#F1F5F9]">
                {tx('Ikke koblet til Google-arket akkurat nå.', 'Not connected to the Google Sheet right now.')}
              </strong>{' '}
              <span className="text-[#475569] dark:text-[#94A3B8]">
                {offlineQueue.length === 0
                  ? tx(
                      'Du ser kopien på denne enheten og kan logge som vanlig.',
                      'You are seeing the copy on this device and can log as usual.'
                    )
                  : tx(
                      `Du kan logge som vanlig. ${offlineQueue.length === 1 ? 'Én endring' : `${offlineQueue.length} endringer`} venter på å bli sendt til arket.`,
                      `You can log as usual. ${offlineQueue.length === 1 ? 'One change is' : `${offlineQueue.length} changes are`} waiting to be sent to the sheet.`
                    )}
              </span>
            </div>
            <GoogleSignInButton
              label={tx('Koble til', 'Connect')}
              loading={authLoading}
              onClick={async () => {
                const tok = await handleGoogleSignIn();
                if (tok && connectedSheetId && offlineQueue.length === 0) {
                  await fetchFromGoogleSheet(connectedSheetId, tok);
                }
              }}
              className="h-9 px-3.5 text-xs"
            />
          </div>
        )}

        {teamNews && (
          <div
            role="status"
            className="no-print fixed z-40 left-4 right-4 bottom-20 lg:left-auto lg:right-6 lg:bottom-6 lg:max-w-sm px-4 py-3 rounded-xl bg-[#0E1726] dark:bg-[#F1F5F9] text-white dark:text-[#0E1726] text-sm font-semibold"
          >
            {teamNews}
          </div>
        )}

        {/* Active View Canvas */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-10">
          <Suspense fallback={<Loader2 size={24} className="mx-auto mt-20 animate-spin text-[#0066FF] dark:text-[#00D2FF]" />}>
          {athletes.length > 1 && ['dashboard', 'fleet', 'history'].includes(activeTab) && (
            <div className="sm:hidden mb-4">
              <FilterBar
                locations={uniqueLocations}
                selectedLocation={selectedLocation}
                onLocationChange={setSelectedLocation}
                athletes={athletes}
                selectedAthleteId={selectedAthleteId}
                onAthleteChange={setSelectedAthleteId}
                myAthleteId={myAthleteId}
              />
            </div>
          )}
          {activeTab === 'dashboard' && (
            <Dashboard
              skis={visibleSkis}
              sessions={visibleSessions}
              allSkis={skis}
              allSessions={sessions}
              onSelectSki={(id) => setSelectedSkiId(id)}
              onSelectSession={(id) => setViewSessionId(id)}
              onOpenRaceLab={() => setActiveTab('racelab')}
              onOpenNewTest={(skiIds) => {
                setTestPreset(skiIds);
                setActiveTab('input');
              }}
              onPlanRace={handlePlanRace}
              places={places}
              onAddPlace={handleAddPlace}
              onRemovePlace={handleRemovePlace}
              isDark={theme === 'dark'}
            />
          )}

          {activeTab === 'racelab' && (
            <RaceLab2027
              skis={skis}
              sessions={sessions}
              athletes={athletes}
              selectedAthleteId={selectedAthleteId}
              teamProfile={teamProfile}
              onSelectSki={(id) => setSelectedSkiId(id)}
              onCompareSkis={(ids) => setCompareSkiIds(ids)}
              onPackTopSkisToBag={handlePackTopSkisToBag}
              presetConditions={raceLabPreset}
              places={places}
              onAddPlace={handleAddPlace}
              onRemovePlace={handleRemovePlace}
            />
          )}

          {activeTab === 'community' && (
            <CommunityHub
              isDemoMode={isDemoMode}
              currentUid={user?.uid || null}
              contributor={communityContributor}
              teasers={communityTeasers}
              tests={communityTests}
              loading={communityLoading}
              error={communityError}
              userSessionCount={sessions.length}
              onRefresh={() => refreshCommunityData(user?.uid || null)}
              onOpenPublishModal={() => setPublishModalSessionId(null)}
              onDeleteOwnTest={async (testId) => {
                await deleteOwnCommunityTest(testId);
                setCommunityTests((prev) => prev.filter((x) => x.id !== testId));
                setCommunityTeasers((prev) => prev.filter((x) => x.id !== testId));
                setFeedback({
                  isOpen: true,
                  type: 'info',
                  title: lang === 'no' ? 'Delt test fjernet' : 'Shared Test Removed',
                  message:
                    lang === 'no'
                      ? 'Din anonymiserte test er fjernet fra Åpent Glidnettverk.'
                      : 'Your anonymized test was removed from the Open Glide Network.',
                });
              }}
              onGoToLogger={() => setActiveTab('input')}
              onStartTest={(topic, names) => {
                if (topic !== 'Grind' && topic !== 'Kick') startProductTest(topic, names);
                setActiveTab('input');
              }}
              onOpenMethod={() => setActiveTab('method')}
              onSignInGoogle={async () => {
                await handleGoogleSignIn();
              }}
              onApplyToRaceLab={(conditions) => {
                setRaceLabPreset(conditions);
                setActiveTab('racelab');
              }}
            />
          )}

          {activeTab === 'input' && (
            <SessionInput
              key={loggerKey}
              skis={skis}
              myAthleteId={myAthleteId}
              myName={me?.athlete.name ?? testers[0]?.name ?? ''}
              athletes={people}
              testers={testers}
              waxInventory={waxInventory}
              sessions={sessions}
              onSaveSession={handleSaveSession}
              onSaveScanned={handleSaveScanned}
              onAddSkis={handleAddSkis}
              onOpenQrScan={(cb) => setQrScannerCallback(() => cb)}
              onShareSessionToCommunity={(sessionId) => setPublishModalSessionId(sessionId)}
              presetSkiIds={testPreset}
              knownPlaces={Array.from(new Set([...sessions.map((s) => s.location), ...places.map((p) => p.name)]))}
              places={places}
              onAddPlace={handleAddPlace}
            />
          )}

          {activeTab === 'bags' && (
            <RaceBagPlanner
              bags={teamProfile?.raceBags || []}
              skis={skis}
              athletes={athletes}
              selectedAthleteId={selectedAthleteId}
              onSaveBags={handleSaveRaceBags}
              onSelectSki={(id) => setSelectedSkiId(id)}
              onOpenQrScan={(cb) => setQrScannerCallback(() => cb)}
            />
          )}

          {activeTab === 'fleet' && (
            <FleetView
              skis={visibleSkis}
              allSkis={skis}
              myAthleteId={myAthleteId}
              sessions={sessions}
              athletes={people}
              selectedAthleteId={selectedAthleteId}
              onSelectSki={(id) => setSelectedSkiId(id)}
              onCompareSkis={(ids) => setCompareSkiIds(ids)}
              onUpsertSki={handleUpsertSki}
              onDeleteSki={handleDeleteSki}
              onOpenQrStickers={(targetSkis) => setQrStickerSkis(targetSkis)}
              onOpenQrScanner={openGlobalQrLookup}
              onOpenCsvImport={() => setShowCsvImporter(true)}
            />
          )}

          {activeTab === 'history' && (
            <HistoryView
              sessions={visibleSessions}
              skis={skis}
              athletes={athletes}
              myAthleteId={myAthleteId}
              testers={testers}
              teamProfile={teamProfile}
              onSelectSession={(id) => setViewSessionId(id)}
              onDeleteSession={handleDeleteSession}
              onBatchImport={handleBatchImport}
              onOpenCsvImport={() => setShowCsvImporter(true)}
              onShareSessionToCommunity={(sessionId) => setPublishModalSessionId(sessionId)}
            />
          )}

          {activeTab === 'method' && <DataMethod onNewTest={() => setActiveTab('input')} />}

          {activeTab === 'settings' && (
            <TeamSettings
              isOwnLocalData={isOwnLocalData}
              backendMode={activeBackendMode}
              sheetsMeta={
                connectedSheetId
                  ? {
                      spreadsheetId: connectedSheetId,
                      title: connectedSheetTitle || 'GodGlid Google Sheet',
                      url: getSpreadsheetUrl(connectedSheetId),
                      lastSyncedAt: sheetLastSynced,
                    }
                  : null
              }
              isRefreshingSheet={sheetLoading}
              onRefreshFromSheet={handlePullFromSheetWithGuard}
              onOpenSheetSwitcher={() => setShowSheetSwitcher(true)}
              currentUid={user?.uid || null}
              teamProfile={teamProfile}
              members={members}
              athletes={athletes}
              testers={testers}
              waxInventory={waxInventory}
              skis={skis}
              sessions={sessions}
              onUpdateTeamName={handleUpdateTeamName}
              onRegenerateInviteCode={handleRegenerateInviteCode}
              onAddAthlete={handleAddAthlete}
              onDeleteAthlete={handleDeleteAthlete}
              onAddTester={handleAddTester}
              onDeleteTester={handleDeleteTester}
              onUpdateWaxInventory={handleUpdateWaxInventory}
              onSignOutOrExit={handleSignOutOrExit}
              onSignInFromDemo={async () => {
                await handleGoogleSignIn();
              }}
            />
          )}
          </Suspense>
        </main>
      </div>

      {/* Phone navigation: four main places, the rest behind "More" */}
      {showMoreNav && (
        <div className="no-print lg:hidden fixed inset-0 z-30 bg-black/40" onClick={() => setShowMoreNav(false)}>
          <div className="absolute bottom-16 inset-x-0 p-3 mb-[env(safe-area-inset-bottom)] bg-white dark:bg-[#111827] rounded-t-2xl grid grid-cols-2 gap-2">
            {navItems
              .filter((item) => !MAIN_TABS.includes(item.id))
              .map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`h-14 px-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] flex items-center gap-3 text-sm font-semibold text-left cursor-pointer ${
                      activeTab === item.id ? 'text-[#0066FF] dark:text-[#00D2FF]' : ''
                    }`}
                  >
                    <Icon size={19} className="shrink-0" /> {item.label}
                  </button>
                );
              })}
          </div>
        </div>
      )}
      <nav className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-40 pb-safe bg-white dark:bg-[#111827] border-t border-[#E2E8F0] dark:border-[#1E293B]">
        <div className="h-16 grid grid-cols-5">
          {[
            ...MAIN_TABS.map((id) => navItems.find((item) => item.id === id)!),
            { id: 'more' as const, shortLabel: tx('Mer', 'More'), icon: Menu },
          ].map((item) => {
            const Icon = item.icon;
            const active =
              item.id === 'more' ? showMoreNav || !MAIN_TABS.includes(activeTab) : !showMoreNav && activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-expanded={item.id === 'more' ? showMoreNav : undefined}
                onClick={() => {
                  if (item.id === 'more') {
                    setShowMoreNav((open) => !open);
                  } else {
                    setShowMoreNav(false);
                    setActiveTab(item.id);
                  }
                }}
                className={`flex flex-col items-center justify-center gap-1 text-xs font-semibold cursor-pointer ${
                  active ? 'text-[#0066FF] dark:text-[#00D2FF]' : 'text-[#64748B] dark:text-[#94A3B8]'
                }`}
              >
                <Icon size={21} strokeWidth={active ? 2.4 : 1.9} />
                {item.shortLabel}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <Suspense fallback={null}>
      {selectedSkiObj && (
        <SkiProfile
          ski={selectedSkiObj}
          allSkis={skis}
          sessions={sessions}
          onClose={() => setSelectedSkiId(null)}
          onSelectSession={(id) => setViewSessionId(id)}
          onCompareWithSki={(skiId) => {
            const partner = skis.find(
              (s) => s.id !== skiId && s.technique === selectedSkiObj.technique
            );
            setSelectedSkiId(null);
            if (partner) {
              setCompareSkiIds([skiId, partner.id]);
            }
          }}
          onUpsertSki={handleUpsertSki}
          onOpenQrStickers={(targetSkis) => setQrStickerSkis(targetSkis)}
          isDark={theme === 'dark'}
        />
      )}

      {compareSkiIds && compareSkiIds.length >= 2 && (
        <CompareSkisModal
          skiIds={compareSkiIds}
          allSkis={skis}
          sessions={sessions}
          onClose={() => setCompareSkiIds(null)}
          onSelectSession={(id) => setViewSessionId(id)}
        />
      )}

      {selectedSessionObj && (
        <TestDetailView
          session={selectedSessionObj}
          skis={skis}
          onClose={() => setViewSessionId(null)}
          onSelectSki={(id) => setSelectedSkiId(id)}
          onUpdateSession={handleUpdateSession}
          onShareSessionToCommunity={(sessionId) => {
            setViewSessionId(null);
            setPublishModalSessionId(sessionId);
          }}
        />
      )}

      {publishModalSessionId !== undefined && (
        <PublishCommunityModal
          sessions={sessions}
          initialSessionId={publishModalSessionId}
          skis={skis}
          currentUid={user?.uid || null}
          existingContributor={communityContributor}
          onClose={() => setPublishModalSessionId(undefined)}
          onRequireSignIn={async () => {
            setPublishModalSessionId(undefined);
            await handleGoogleSignIn();
          }}
          onPublished={async ({ contributor }) => {
            setPublishModalSessionId(undefined);
            setCommunityContributor(contributor);
            await refreshCommunityData(user?.uid || null);
            setActiveTab('community');
            setFeedback({
              isOpen: true,
              type: 'success',
              title:
                lang === 'no'
                  ? 'Åpent Glidnettverk låst opp!'
                  : 'Open Glide Network Unlocked!',
              message:
                lang === 'no'
                  ? 'Takk for bidraget! Din anonymiserte test er publisert og alle fellesskapets topplister og testresultater er nå åpne.'
                  : 'Thank you for contributing! Your anonymized test is live and all community leaderboards and session insights are now unlocked.',
            });
          }}
        />
      )}

      {qrStickerSkis && qrStickerSkis.length > 0 && (
        <QrStickerModal
          skis={qrStickerSkis}
          teamName={teamProfile?.name || connectedSheetTitle || 'GODGLID'}
          onClose={() => setQrStickerSkis(null)}
        />
      )}

      {qrScannerCallback && (
        <QrScannerModal
          skis={skis}
          onDetectedSkiId={(skiId) => qrScannerCallback(skiId)}
          onClose={() => setQrScannerCallback(null)}
        />
      )}

      {showCsvImporter && (
        <CsvImporterModal
          athletes={people}
          myAthleteId={myAthleteId}
          existingSkis={skis}
          onImport={handleBatchImport}
          onClose={() => setShowCsvImporter(false)}
        />
      )}

      <FeedbackModal
        isOpen={feedback.isOpen}
        type={feedback.type}
        title={feedback.title}
        message={feedback.message}
        confirmLabel={feedback.confirmLabel}
        onConfirm={feedback.onConfirm}
        onClose={() => setFeedback((f) => ({ ...f, isOpen: false, onConfirm: undefined }))}
      />
      </Suspense>
    </div>
  );
};

export default App;
