# The Garmin watch app

Prepare a test in GodGlid, then run it from the watch: one duel at a time, with the phone in your pocket. The code is in `garmin/`.

It is made for the fenix 5 and newer watches with a colour screen, with or without touch. `garmin/manifest.xml` lists them.

## Using it

1. Open GodGlid on the watch. It shows a code of six characters.
2. In GodGlid on the phone, pick the pairs or products, press **Koble til klokka** (Connect the watch) and type the code. This is only needed once.
3. Press **Send til klokka** (Send to the watch).
4. On the watch, tap the winner. With buttons, UP is the upper pair and DOWN the lower one.
5. Scroll to the distance in centimetres by dragging or with UP and DOWN, then confirm with START or the green button.

BACK undoes the last duel. Hold UP for the menu. The phone follows along, and has the finished test ready to check and save. Without a connection the duels stay on the watch and are sent when the phone is near and the app is open.

## How the watch and the site talk

The watch cannot sign in with Google, and GodGlid has no server. They meet in one small Firestore document, `watchChannels/<id>`, where the id is a random 128-bit number the watch made. Whoever knows the id can read and write that document, and nobody can list them. The code on the watch leads to the id for 15 minutes or until it is used. The document holds ski numbers, short notes and who won, and is overwritten by the next test. Weather, place and history never leave the phone and your sheet.

This needs the current `firestore.rules` published in Firebase. If you host your own copy, put your project id in `garmin/source/Config.mc`.

## Building

You need the [Connect IQ SDK](https://developer.garmin.com/connect-iq/sdk/) and a developer key.

```bash
cd garmin
monkeyc -f monkey.jungle -d fr970 -o bin/godglid.prg -y developer_key.der   # one watch
monkeyc -f monkey.jungle -e -o bin/godglid.iq -y developer_key.der           # the store package
```

Copy the `.prg` file to `GARMIN/Apps` on the watch to try it. The `.iq` file is uploaded to the Connect IQ Store. Keep the key: every update must be signed with the same one, and it must never be committed.

To install without a cable, upload a beta first. A beta needs its own app id, so change `id` in a copy of `manifest.xml` before you build it. Only the account that uploaded a beta can see and install it. The public release is a separate upload with the id in this repository.
