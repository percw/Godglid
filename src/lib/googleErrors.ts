import firebaseConfig from '../../firebase-applet-config.json';
import { SheetsAuthError } from './googleSheetsService';

export interface GoogleProblem {
  message: string;
  /** What helps: signing in again, choosing the sheet again, or only waiting and retrying. */
  fix: 'reconnect' | 'choose' | 'retry';
  /** Page where the owner of the GodGlid installation can correct the setup. */
  link?: string;
}

const API_LIBRARY = `https://console.cloud.google.com/apis/library?project=${firebaseConfig.projectId}`;
const FIREBASE_AUTH = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication`;

/** Turns an error from Google sign-in, Drive or Sheets into one sentence people can act on. */
export function explainGoogleError(err: unknown, lang: 'no' | 'en'): GoogleProblem {
  const tx = (no: string, en: string) => (lang === 'no' ? no : en);
  const code = (err as { code?: string } | null)?.code || '';

  if (err instanceof SheetsAuthError) {
    switch (err.reason) {
      case 'expired':
        return {
          fix: 'reconnect',
          message: tx('Tilgangen til Google er utløpt. Koble til på nytt.', 'Google access has expired. Reconnect.'),
        };
      case 'missing-scope':
        return {
          fix: 'reconnect',
          message: tx(
            'GodGlid fikk ikke lov til å lagre i Google Disk. Logg inn på nytt og kryss av for Google Disk i vinduet fra Google.',
            'GodGlid was not allowed to save in Google Drive. Sign in again and tick the Google Drive box in the Google window.'
          ),
        };
      case 'api-disabled':
        return {
          fix: 'retry',
          link: err.link || API_LIBRARY,
          message: tx(
            `${err.service || 'Google Sheets API'} er ikke slått på for denne utgaven av GodGlid. Den som drifter appen, må slå det på. Det kan ta et par minutter før det virker.`,
            `${err.service || 'Google Sheets API'} is not switched on for this copy of GodGlid. Whoever runs the app must switch it on. It can take a few minutes to work.`
          ),
        };
      default:
        return {
          fix: 'choose',
          message: tx(
            'GodGlid har ikke tilgang til arket. Velg arket på nytt, eller be eieren om å gi deg redigeringstilgang.',
            'GodGlid does not have access to the sheet. Choose it again, or ask the owner for edit access.'
          ),
        };
    }
  }

  if (code === 'auth/popup-blocked') {
    return {
      fix: 'reconnect',
      message: tx(
        'Nettleseren stoppet vinduet fra Google. Tillat sprettoppvinduer for denne siden, og prøv igjen.',
        'The browser blocked the Google window. Allow pop-ups for this site and try again.'
      ),
    };
  }
  if (code === 'auth/user-cancelled') {
    return {
      fix: 'reconnect',
      message: tx(
        'Du sa nei til tilgangen, så GodGlid kan ikke lagre i Google. Du kan prøve igjen, eller fortsette uten konto.',
        'You declined access, so GodGlid cannot save to Google. Try again, or continue without an account.'
      ),
    };
  }
  if (code === 'auth/unauthorized-domain') {
    return {
      fix: 'retry',
      link: `${FIREBASE_AUTH}/settings`,
      message: tx(
        `Innlogging er ikke slått på for ${window.location.hostname}. Den som drifter appen, må legge adressen til under Authorized domains i Firebase.`,
        `Sign-in is not switched on for ${window.location.hostname}. Whoever runs the app must add it under Authorized domains in Firebase.`
      ),
    };
  }
  if (code === 'auth/operation-not-allowed') {
    return {
      fix: 'retry',
      link: `${FIREBASE_AUTH}/providers`,
      message: tx(
        'Google-innlogging er ikke slått på i Firebase. Den som drifter appen, må slå det på.',
        'Google sign-in is not switched on in Firebase. Whoever runs the app must switch it on.'
      ),
    };
  }
  // fetch() rejects with a TypeError when there is no connection
  if (code === 'auth/network-request-failed' || err instanceof TypeError) {
    return {
      fix: 'retry',
      message: tx('Får ikke kontakt med Google. Sjekk dekningen og prøv igjen.', 'Cannot reach Google. Check the signal and try again.'),
    };
  }
  if (code.startsWith('auth/')) {
    return {
      fix: 'reconnect',
      message: tx(`Innloggingen gikk ikke. Prøv igjen. (${code})`, `Sign-in did not work. Try again. (${code})`),
    };
  }
  return {
    fix: 'retry',
    message: tx(
      'Google svarer ikke som det skal akkurat nå. Vent litt og prøv igjen.',
      'Google is not responding properly right now. Wait a little and try again.'
    ),
  };
}
