# GodGlid

[English](README.en.md)

GodGlid er et gratis og åpent verktøy for å teste langrennsski. Du logger glid, feste og struktur på mobilen, og appen forteller deg hvilke ski som passer dagens føre. Testene lagres i ditt eget Google-ark.

**[Åpne GodGlid](https://glidepath-nine.vercel.app)**. Du kan starte uten konto.

![Forsiden med beste ski for temperaturen, skikartet og en glidtest, vist med oppdiktede eksempeldata](docs/images/app-no.webp)

## Det du kan gjøre

- **Finne dagens ski.** Appen veier testene dine etter temperatur og sier hvor sikkert svaret er.
- **Teste glid, feste, smøring og struktur.** Kjør én og én duell, trykk på vinneren og dra avstanden i cm. Du kan også teste blindt eller alene. Med nulltest trekker appen fra forskjellen skiene hadde før du la på noe.
- **Se skikartet ditt.** Det viser beste par og struktur for hver temperatur, og hva du mangler tester på.
- **Logge uten dekning.** Testene lagres på mobilen og sendes til arket når du er på nett igjen.
- **Kjøre testen fra Garmin-klokka.** Gjør testen klar på mobilen, og trykk på vinneren av hver duell på klokka. Klokkeappen er ikke i Garmins butikk ennå. Se [hvordan den virker](docs/garmin.md) (på engelsk).
- **Teste sammen.** Venner kan dele ett ark. Hver har sine egne ski, og appen sammenligner merker og slip på tvers av alle.
- **Lage rennplan.** Velg sted, dag og starttid, så foreslår appen ski, struktur og smøring ut fra testene dine.
- **Dele med laget.** Del Google-arket og send invitasjonslenken fra appen.

## Dataene er dine

Når du logger inn med Google, lager appen et ark i din egen Google Disk. Den får bare tilgang til ark den har laget selv, eller som du velger. Ingenting deles med andre før du selv trykker på det. Se [hvordan arket er bygd opp](docs/google-sheet.md) (på engelsk).

## Kjør koden selv

Du trenger Node 24.12 eller nyere.

```bash
npm ci
npm run dev
```

Åpne `http://localhost:3000` og velg «Start uten konto» eller demoen. Da trenger du ikke sette opp noe hos Google. Vil du ha din egen utgave på nett, følger du [oppskriften for egen drift](docs/hosting.md) (på engelsk).

## Bli med

Feil, ideer og kode er velkommen, også fra deg som tester ski og ikke koder. Les [hvordan du bidrar](CONTRIBUTING.md).

## Lisens

[MIT](LICENSE). Du kan bruke, endre og dele koden fritt.
