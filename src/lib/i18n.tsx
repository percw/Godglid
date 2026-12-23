import React, { createContext, useContext, useEffect, useState } from 'react';

export type Language = 'en' | 'no';

const LANG_KEY = 'godglid_lang_v1';

const DICTIONARY: Record<string, { en: string; no: string }> = {
  // Navigation
  'nav.dashboard': { en: 'Dashboard', no: 'Oversikt' },
  'nav.dashboard.short': { en: 'Dash', no: 'Hjem' },
  'nav.racelab': { en: '2027 Race Lab', no: '2027 Rennlab' },
  'nav.racelab.short': { en: 'Race Lab', no: 'Rennlab' },
  'nav.community': { en: 'Open Network', no: 'Fellesskap' },
  'nav.community.short': { en: 'Network', no: 'Nettverk' },
  'nav.input': { en: 'Field Logger', no: 'Testlogg' },
  'nav.input.short': { en: 'Log Test', no: 'Logg' },
  'nav.bags': { en: 'Race Ski Bags', no: 'Skibag' },
  'nav.bags.short': { en: 'Bags', no: 'Bag' },
  'nav.fleet': { en: 'Ski Park', no: 'Skipark' },
  'nav.fleet.short': { en: 'Park', no: 'Park' },
  'nav.history': { en: 'History & Import', no: 'Historikk' },
  'nav.history.short': { en: 'History', no: 'Historikk' },
  'nav.method': { en: 'Data and method', no: 'Data og metode' },
  'nav.method.short': { en: 'Data', no: 'Data' },
  'nav.settings': { en: 'Team & Open Source', no: 'Lag & Åpen Kilde' },
  'nav.settings.short': { en: 'Settings', no: 'Oppsett' },

  // Header & Sync
  'sync.offline': { en: 'Offline', no: 'Frakoblet' },
  'sync.online': { en: 'Online', no: 'Tilkoblet' },
  'sync.pull': { en: 'Pull Sheet', no: 'Hent ark' },
  'sync.push': { en: 'Sync to Sheet', no: 'Synk nå' },
  'sync.queued': { en: 'queued', no: 'i kø' },
  'sync.synced': { en: 'Synced', no: 'Synkronisert' },
  'sync.scanQr': { en: 'Scan QR', no: 'Skann QR' },
  'sync.pairs': { en: 'pairs', no: 'par' },
  'sync.sessions': { en: 'sessions', no: 'økter' },
  'sync.localOnly': { en: 'This device only', no: 'Kun denne enheten' },
  'sync.connectSheet': { en: 'Connect Google Sheet', no: 'Koble Google-ark' },

  // Race Lab & Weather
  'racelab.title': { en: '2027 Race Lab & Predictor', no: '2027 Rennlab & Prognose' },
  'racelab.kicker': { en: 'Before the race', no: 'Før rennet' },
  'racelab.subtitle': {
    en: 'Pick a venue and conditions, and see which skis, grinds and wax your tests point to.',
    no: 'Velg sted og føre, og se hvilke ski, slip og smøring testene dine peker på.',
  },
  'racelab.printBrief': { en: 'Print Race Brief', no: 'Skriv ut rennbrief' },
  'racelab.compareTop': { en: 'Compare Top', no: 'Sammenlign topp' },
  'racelab.addToBag': { en: 'Pack Top Picks', no: 'Pakk i skibag' },
  'racelab.weatherTitle': { en: 'Live Hourly Venue Forecast', no: 'Varsel time for time' },
  'racelab.weatherSubtitle': {
    en: 'Tap a race-window hour to load air, snow, humidity & track conditions automatically.',
    no: 'Trykk på et klokkeslett for å laste luft, snø, fuktighet og føre automatisk.',
  },
  'racelab.currentGrindOnly': { en: 'Current Grind Era Only', no: 'Kun nåværende slip' },
  'racelab.includePreGrind': { en: 'Include Pre-Grind History', no: 'Inkluder gammel slip' },

  // Field Logger & Blind Test
  'logger.title': { en: 'Field Test Logger', no: 'Feltlogger for skitest' },
  'logger.subtitle': {
    en: 'Fast cold-weather logging for glide, kick, blind A/B heats, duels & AI sheets.',
    no: 'Rask logging i kulda for glid, feste, blindtest, dueller og AI-skanning.',
  },
  'logger.gloveMode': { en: 'Glove Mode', no: 'Vottemodus' },
  'logger.blindTab': { en: 'Blind A/B', no: 'Blindtest' },
  'logger.glideTab': { en: 'Glide Heat', no: 'Glidtest' },
  'logger.kickTab': { en: 'Classic Kick', no: 'Festetest' },
  'logger.productTab': { en: 'Wax / Product', no: 'Smøring / Produkt' },
  'logger.soloTab': { en: 'Test alone', no: 'Test alene' },
  'logger.ocrTab': { en: 'AI Sheet Scan', no: 'AI-skann ark' },
  'logger.blindSetup': { en: '1. Select Skis & Shuffle Blind Codes', no: '1. Velg ski og trekk blindkoder' },
  'logger.blindLock': { en: 'Lock Identities & Start Blind Run', no: 'Skjul ski-ID og start blindtest' },
  'logger.blindReveal': { en: 'Unblind & Reveal Winners', no: 'Avslør vinnere og ski-ID' },
  'logger.blindActiveBanner': {
    en: 'BLIND MODE ACTIVE — Ski identities are hidden until you tap Reveal.',
    no: 'BLINDTEST AKTIV — Ski-ID og slip er skjult til du trykker Avslør.',
  },
  'logger.addRun': { en: 'Log Next Run', no: 'Logg neste drag' },
  'logger.saveDraft': { en: 'Save to Offline Queue', no: 'Lagre i offline-kø' },
  'logger.saveSession': { en: 'Save Test Session', no: 'Lagre testøkt' },

  // Re-Grind
  'regrind.title': { en: 'Stone Grind History & Era Isolation', no: 'Sliphistorikk og tidsperiode' },
  'regrind.logNew': { en: 'Log Re-Grind', no: 'Registrer omslip' },
  'regrind.currentEra': { en: 'Current Grind Era', no: 'Nåværende slip' },
  'regrind.allTime': { en: 'All-Time (All Grinds)', no: 'All historikk' },
  'regrind.preGrindTag': { en: 'Pre-Grind', no: 'Før omslip' },
  'regrind.activeSince': { en: 'Active since', no: 'Aktiv siden' },

  // Race Bag Planner
  'bags.title': { en: 'Race-Day Ski Bag & Wax Prep', no: 'Skibag & Smøreplan' },
  'bags.subtitle': {
    en: 'Pack pairs for upcoming races and track every ski from cleaning to race-ready brushing.',
    no: 'Pakk skipar til renn og følg hvert par fra rens til ferdig børstet racingski.',
  },
  'bags.newBag': { en: 'New Ski Bag', no: 'Ny skibag' },
  'bags.printChecklist': { en: 'Print Bag Sheet', no: 'Skriv ut bag-liste' },
  'bags.stage.packed': { en: 'Packed', no: 'Pakket' },
  'bags.stage.cleaned': { en: 'Cleaned', no: 'Renset' },
  'bags.stage.base': { en: 'Base Wax', no: 'Grunnprepp' },
  'bags.stage.race_wax': { en: 'Race Wax', no: 'Rennvoks' },
  'bags.stage.brushed': { en: 'Brushed', no: 'Børstet' },
  'bags.stage.ready': { en: 'Race Ready', no: 'Rennklar' },

  // QR & CSV
  'qr.stickers': { en: 'QR Stickers', no: 'QR-lapper' },
  'qr.scanner': { en: 'Scan Ski QR', no: 'Skann ski-QR' },
  'csv.importBtn': { en: 'Import CSV', no: 'Importer CSV' },
};

interface I18nContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  t: (key: string, fallback?: string) => string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'en',
  setLang: () => {},
  toggleLang: () => {},
  t: (key, fallback) => DICTIONARY[key]?.en || fallback || key,
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === 'no' || saved === 'en') return saved;
      // Default to Norwegian if browser locale is Norwegian
      if (typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('nb')) {
        return 'no';
      }
      if (typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('nn')) {
        return 'no';
      }
      if (typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('no')) {
        return 'no';
      }
    } catch {
      // ignore
    }
    return 'en';
  });

  useEffect(() => {
    try {
      localStorage.setItem(LANG_KEY, lang);
      document.documentElement.lang = lang;
    } catch {
      // ignore
    }
  }, [lang]);

  const setLang = (next: Language) => setLangState(next);
  const toggleLang = () => setLangState((prev) => (prev === 'en' ? 'no' : 'en'));
  const t = (key: string, fallback?: string) => {
    const entry = DICTIONARY[key];
    if (entry) return entry[lang];
    return fallback || key;
  };

  return (
    <I18nContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </I18nContext.Provider>
  );
};

/** Norwegian names for the fixed values stored in the sheet. The stored value stays English. */
const TERMS: Record<string, string> = {
  Skate: 'Skøyting',
  Classic: 'Klassisk',
  Cold: 'Kald',
  Warm: 'Varm',
  Wet: 'Våt',
  New: 'Nysnø',
  Fine: 'Finkornet',
  Coarse: 'Grovkornet',
  Faceted: 'Kantkornet',
  Transformed: 'Omdannet',
  Hard: 'Hardt',
  Glazed: 'Blankt',
  Soft: 'Mykt',
  Powder: 'Løst',
  Paraffin: 'Glider',
  Structure: 'Struktur',
  Product: 'Produkt',
  Other: 'Annet',
  Wax: 'Smøring',
  Glide: 'Glid',
  Kick: 'Feste',
  Grind: 'Slip',
  All: 'Alle',
  Unlogged: 'Ikke ført',
  Unknown: 'Ukjent',
  Clear: 'Klart',
  Cloudy: 'Skyet',
  Overcast: 'Overskyet',
  Fog: 'Tåke',
  'Rain / Sleet': 'Regn eller sludd',
  Snowfall: 'Snø',
  'Snow Showers': 'Snøbyger',
  Showers: 'Regnbyger',
};

export function useI18n() {
  const context = useContext(I18nContext);
  const { lang } = context;
  return {
    ...context,
    tx: (no: string, en: string) => (lang === 'no' ? no : en),
    term: (value: string) => (lang === 'no' && TERMS[value]) || value,
  };
}

export const LanguageToggle: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { lang, toggleLang } = useI18n();
  return (
    <button
      type="button"
      onClick={toggleLang}
      title={lang === 'no' ? 'Bytt språk til engelsk' : 'Switch language to Norwegian'}
      className={`h-8 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#161F30] hover:border-[#0066FF]/50 dark:hover:border-[#00D2FF]/50 font-mono text-[11px] font-bold inline-flex items-center justify-center transition-colors cursor-pointer ${
        compact ? 'px-2' : 'px-2.5 gap-1'
      }`}
    >
      <span className={lang === 'no' ? 'text-[#0066FF] dark:text-[#00D2FF]' : 'text-[#94A3B8]'}>
        NO
      </span>
      <span className="text-[#CBD5E1] dark:text-[#334155]">/</span>
      <span className={lang === 'en' ? 'text-[#0066FF] dark:text-[#00D2FF]' : 'text-[#94A3B8]'}>
        EN
      </span>
    </button>
  );
};
