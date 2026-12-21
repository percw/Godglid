import firebaseConfig from '../../firebase-applet-config.json';

const PICKER_SCRIPT_URL = 'https://apis.google.com/js/api.js';

interface PickerResponse {
  action: string;
  docs?: Array<{ id: string; name?: string }>;
}

interface PickerView {
  setFileIds(ids: string): PickerView;
  setMode(mode: string): PickerView;
}

interface PickerBuilder {
  addView(view: PickerView): PickerBuilder;
  enableFeature(feature: string): PickerBuilder;
  setAppId(id: string): PickerBuilder;
  setDeveloperKey(key: string): PickerBuilder;
  setOAuthToken(token: string): PickerBuilder;
  setLocale(locale: string): PickerBuilder;
  setCallback(callback: (response: PickerResponse) => void): PickerBuilder;
  build(): { setVisible(visible: boolean): void };
}

declare global {
  interface Window {
    gapi?: {
      load(name: string, options: { callback: () => void; onerror: () => void }): void;
    };
    google?: {
      picker: {
        DocsView: new (viewId: string) => PickerView;
        PickerBuilder: new () => PickerBuilder;
        ViewId: { SPREADSHEETS: string };
        DocsViewMode: { LIST: string };
        Feature: { SUPPORT_DRIVES: string };
      };
    };
  }
}

let pickerReady: Promise<void> | null = null;

function loadPicker(): Promise<void> {
  pickerReady ??= new Promise<void>((resolve, reject) => {
    const fail = () => reject(new Error('Could not load the Google file picker.'));
    const script = document.createElement('script');
    script.src = PICKER_SCRIPT_URL;
    script.async = true;
    script.onerror = fail;
    script.onload = () => window.gapi!.load('picker', { callback: resolve, onerror: fail });
    document.head.appendChild(script);
  }).catch((err) => {
    pickerReady = null; // Let the next click try again, for example after signal returns
    throw err;
  });
  return pickerReady;
}

/**
 * Lets the user choose one spreadsheet. With the drive.file scope this choice is what
 * gives GodGlid access to a sheet it did not create. Resolves to null when cancelled.
 */
export async function pickSpreadsheet(
  accessToken: string,
  options: { locale: string; fileId?: string }
): Promise<{ id: string } | null> {
  await loadPicker();
  const { picker } = window.google!;
  const view = new picker.DocsView(picker.ViewId.SPREADSHEETS).setMode(picker.DocsViewMode.LIST);
  if (options.fileId) view.setFileIds(options.fileId);

  return new Promise((resolve, reject) => {
    new picker.PickerBuilder()
      .addView(view)
      .enableFeature(picker.Feature.SUPPORT_DRIVES)
      .setAppId(firebaseConfig.messagingSenderId) // Same value as the Cloud project number
      .setDeveloperKey(firebaseConfig.apiKey)
      .setOAuthToken(accessToken)
      .setLocale(options.locale)
      .setCallback((response) => {
        if (response.action === 'picked') {
          const doc = response.docs?.[0];
          resolve(doc ? { id: doc.id } : null);
        } else if (response.action === 'cancel') {
          resolve(null);
        } else if (response.action === 'error') {
          reject(new Error('The Google file picker reported an error.'));
        }
      })
      .build()
      .setVisible(true);
  });
}
