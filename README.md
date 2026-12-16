# Thorphy

Spillogg for Twitch-kanalen Thorsno. Laget med React, Tailwind CSS og Lucide-ikoner.

## Kom i gang

```bash
npm install
npm run dev      # utviklingsserver på http://localhost:5173
npm run build    # bygger alt til én selvstendig fil: dist/index.html (via scripts/assemble.mjs)
```

`dist/index.html` kan lastes opp til hvilket som helst webhotell, sammen med `games.json` og `covers/` fra `public/` (Vite kopierer dem til `dist/`).

## Publisere med GitHub

1. Lag et nytt repo på GitHub (for eksempel `thorphy`) og last opp hele denne mappen. Ta ikke med `node_modules`.
2. **GitHub Pages:** I repoet går du til *Settings → Pages* og velger *GitHub Actions* som kilde. Workflowen i `.github/workflows/deploy.yml` bygger og publiserer siden hver gang du endrer noe på `main`. Adressen blir `https://<brukernavn>.github.io/thorphy/`.
   **Eller Vercel:** *Add New → Project*, velg repoet og trykk *Deploy*. Vercel finner selv `npm run build` og `dist`.
3. Åpne siden én gang med `#admin` på slutten (`…/thorphy/#admin`). Da slås admin-modus på i den nettleseren, og du ser knappene for å legge til og redigere. Seerne ser ingen redigeringsknapper.

### Legge til spill og bilder

- **Spill:** Legg til eller rediger på siden i admin-modus. Endringene lagres først bare i nettleseren din, og et banner øverst sier fra. Trykk «Last ned games.json», og last fila opp til `public/games.json` i repoet (*Add file → Upload files*, erstatt den gamle). Etter cirka ett minutt ser alle den nye versjonen.
- **Bilder:** Last opp coverbildet til `public/covers/` i repoet (helst 1024 × 1024). I skjemaet velger du «Bilde-URL» og skriver `covers/filnavn.webp`. Laster du heller opp bildet direkte i skjemaet, blir det lagt inn i `games.json`. Det fungerer, men fila blir stor hvis du har mange spill.
- **Fra Claude-versjonen:** Åpne «Sikkerhetskopi» på Claude-siden og kopier JSON-en. Lim den inn som `public/games.json`. Coverbildene blir med.

`games.json` er bare data, så du kan også redigere den direkte på GitHub. Formatet er det samme som i sikkerhetskopien.

## Hvor endrer jeg hva?

| Hva | Fil |
| --- | --- |
| Navn og Twitch-lenke | `src/lib/constants.js` → `BRAND` og `CHANNEL` |
| Plattformer, sjangre, statustekster | `src/lib/constants.js` |
| De fem karakterkategoriene | `src/lib/constants.js` → `CRITERIA` |
| Eksempelspillene | `src/lib/sampleGames.js` |
| Farger og fonter | `tailwind.config.js` og `src/index.css` |
| Genererte landskaps-cover | `src/lib/covers.js` |

## Visninger

Siden har fire visninger i toppmenyen: `#forside`, `#alle-spill`, `#topplista` og `#minispill`. Lenken kan deles direkte til hver av dem.

## Forsiden: Spiller nå og Neste i køen

- **Spiller nå** er spillet med status «Spiller nå». Setter du et nytt spill til «Spiller nå», kan det forrige flyttes til Kommende automatisk.
- **Neste i køen** velges med bryteren i skjemaet eller med «Sett som neste i køen» i detaljvisningen. Bare ett spill kan stå der om gangen. Er ingen valgt, vises det første planlagte spillet.

## Minispill

- **Dagens spillquiz:** 7 spørsmål som er like for alle hele dagen. Chatten svarer A–D, og du kan trykke A–D på tastaturet.
- **Høyere eller lavere:** gjett om et spill kom ut tidligere eller senere enn et annet. Rekorden lagres i nettleseren.

Spørsmål og spill ligger i `src/lib/minigames.js`, og det er lett å legge til flere.

## Fullført-visning for stream

Når spillet du spiller er ferdig, trykker du «Marker som fullført» (i «Spiller nå» eller i detaljvisningen). Da åpnes en fullskjermvisning laget for å fanges i OBS:

1. Detaljer: timer, dato, troféer (låst opp / totalt) og Platinum.
2. Karakter: de fem kategoriene én og én, med stor slider. Piltastene justerer med 0,5, og Enter går videre.
3. Totalscore: tallet teller opp, og Platinum vises hvis du tok det.
4. Topplista: spillet glir inn nederst og dras jevnt oppover gjennom lista til riktig plass. Lik score gir delt plass (1, 2, 2, 4 …).

Ingenting lagres før du trykker «Lagre i loggen». Knappen øverst til høyre gir fullskjerm.

## Struktur

```
src/
  App.jsx                 state, lagring, angre-meldinger
  components/
    Header.jsx            toppmeny: Forside / Alle spill / Topplista / Minispill
    NowPlaying.jsx        «Spiller nå» og «Neste i køen» på forsiden
    MiniGames.jsx         siden «Minispill»: quiz og høyere eller lavere
    StatsDashboard.jsx    statistikk som regnes ut fra spillene
    HomePreview.jsx       3 sist fullført + 3 kommende på forsiden
    GameLibrary.jsx       siden «Alle spill»: faner, søk, filtre og sortering
    TopList.jsx           siden «Topplista»: pall for topp 3 og resten under
    GameCard.jsx          spillkort
    GameDetail.jsx        detaljvisning med totalscore og fem delkarakterer
    GameForm.jsx          legg til / rediger (cover, status, troféer, karakterer)
    CompletionShow.jsx    fullført-visningen for stream med rangering
    Platinum.jsx          Platinum-troféet (src/assets/platinum.webp)
    BackupModal.jsx       eksport/import av JSON-backup
    Cover.jsx             1:1-cover (URL, opplastet eller generert)
    ui.jsx                badges, select, modal, toast
  lib/
    storage.js            localStorage + IndexedDB, bildebehandling, backup
    backend.js            delt modus: innebygde data, publisering, admin-sjekk
    template.js           malen for den publiserte siden
    covers.js             genererte SVG-cover (1024×1024)
    format.js             datoer, timer, totalscore
    stats.js              tallene til statistikken
    minigames.js          quizspørsmål og utgivelsesår til minispillene
```

## Lagring

Siden har tre moduser, og velger selv:

**Delt logg (publisert som Claude-artifact).** Spillene ligger som JSON inne i selve siden (`<script id="thorsno-data">`). Når eieren lagrer, bygger siden en ny versjon av seg selv med de nye dataene og publiserer den (`artifact.publish`). Alle som åpner lenken ser derfor den samme loggen, også uten innlogging. Bare eieren og redaktører ser knappene for å redigere, og innloggingen på Claude fungerer som admin-pålogging. Opplastede cover lagres i artifactens bildelagring og vises fra `/_blob/<id>`. Se `src/lib/backend.js` og `src/lib/template.js`.

**Egen hosting med `games.json`.** Finnes `games.json` ved siden av siden, er det den alle ser. Bare nettlesere med admin-modus (`#admin`) kan redigere, og endringene ligger lokalt til du laster opp en ny `games.json`.

**Lokal (uten `games.json`).** Spilldata lagres i `localStorage` (nøkkel `thorsno.spillogg.v1`), og opplastede cover i IndexedDB. Alt ligger i nettleseren til den som bruker siden.

Vil du ha ekte innlogging og lagring rett fra siden på egen hosting, er Supabase neste steg. Da byttes `commit` i `src/App.jsx` ut med skriving til en Supabase-tabell.

`npm run build` legger eksempelspillene inn som startdata. Vil du bygge med dine egne spill, eksporterer du en backup fra siden og kjører `SEED_FILE=backup.json npm run build`. Bygger du for den publiserte Claude-siden, må startdataene være dataene som ligger i siden nå, ellers overskrives loggen.

## Totalscore

Totalscore er snittet av de fem kategoriene. Når hver kategori går i 0,5-steg, blir snittet alltid et helt tidels tall, så én desimal (f.eks. 8,7) er nøyaktig.
