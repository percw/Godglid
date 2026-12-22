# GodGlid

[Norsk](README.md)

GodGlid is a free and open tool for testing cross-country skis. You log glide, kick and structure on your phone, and the app tells you which skis suit today's conditions. The tests are stored in your own Google Sheet.

**[Open GodGlid](https://glidepath-nine.vercel.app)**. You can start without an account.

![The front page with the best skis for the temperature, the ski map and a glide test, shown with made-up sample data](docs/images/app-en.webp)

## What you can do

- **Find today's skis.** The app weighs your tests by temperature and says how certain the answer is.
- **Test glide, kick, wax and structure.** You can also test blind, as a knockout, or alone. A zero test takes away the difference the skis had before anything went on.
- **See your ski map.** It shows the best pair and structure for each temperature, and where you lack tests.
- **Log without signal.** Tests are stored on the phone and sent to the sheet when you are back online.
- **Run the test from a Garmin watch.** Prepare the test on the phone, and tap the winner of each duel on the watch. The watch app is not in the Garmin store yet. See [how it works](docs/garmin.md).
- **Make a race plan.** Pick a place, day and start time, and the app suggests skis, structure and wax from your tests.
- **Share with your team.** Share the Google Sheet and send the invite link from the app.

## The data is yours

When you sign in with Google, the app creates a sheet in your own Google Drive. It only gets access to sheets it created or that you choose. Nothing is shared with others until you press share. See [how the sheet is laid out](docs/google-sheet.md).

## Run the code

You need Node 24.12 or newer.

```bash
npm ci
npm run dev
```

Open `http://localhost:3000` and choose "Start without an account" or the demo. Neither needs any Google setup. To put your own copy online, follow [the hosting guide](docs/hosting.md).

## Join in

Bug reports, ideas and code are welcome, also from people who test skis and do not write code. Read [how to contribute](CONTRIBUTING.md).

## License

[MIT](LICENSE). Use, change and share the code freely.
