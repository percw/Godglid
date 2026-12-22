# Run your own copy

The app is a static site. Hosting it needs no server and no secret keys. Sign-in and the shared test network use Firebase, so your copy needs its own Firebase project.

1. Create a [Firebase project](https://console.firebase.google.com/), add a web app, and put its values in `firebase-applet-config.json`. Set `firestoreDatabaseId` only if you use a named database.
2. Under **Authentication**, turn on Google sign-in and add your domain under **Settings > Authorized domains**.
3. Create a Firestore database and publish `firestore.rules`. They decide who can read and write shared tests, and they let the [Garmin watch app](garmin.md) exchange tests with the site.
4. In [Google Cloud](https://console.cloud.google.com/apis/library), for the same project, enable the **Google Sheets API**, **Google Drive API** and **Google Picker API**.
5. On the consent screen, add the scope `https://www.googleapis.com/auth/drive.file` and set the app to **In production**. With this scope GodGlid only sees sheets it created or the user picked.
6. If you restrict the API key, allow the Picker API and what Firebase needs, and add your domain and `https://docs.google.com/*` as websites.
7. Run `npm run build` and publish the `dist` folder. `vercel.json` has the settings for Vercel.

When something in steps 2, 4 or 5 is missing, the app says which setting it is and links to it.

## Optional: read photos of test sheets on your own server

`npm run build`, then `NODE_ENV=production npm start` serves the app with an endpoint that reads photographed test sheets with Gemini. Set `GEMINI_API_KEY` in the environment. Without it, people can still copy a ready-made prompt into the AI service they already use.
