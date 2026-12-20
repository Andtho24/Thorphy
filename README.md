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
3. Åpne siden én gang med `#admin` på slutten (`…/thorphy/#admin`). Uten Supabase slås admin-modus på i den nettleseren. Med Supabase (se under) åpnes innloggingen. Seerne ser ingen redigeringsknapper.

## Supabase: innlogging og felles database

Med Supabase lagres spillene, spillpoolen og bildene i en database. Du logger inn som admin rett på siden, og alle seere ser endringene med en gang. Det trengs ingen ny `games.json`.

1. Lag et gratis prosjekt på supabase.com.
2. Åpne *SQL Editor*, lim inn hele `supabase/oppsett.sql` og trykk *Run*. Skriptet lager tabellene `games`, `higher_lower_games` og `admins`, sikkerhetsreglene (RLS) og bildebøtta `covers`. Det kan kjøres på nytt uten at noe går tapt.
3. Gå til *Authentication → Users → Add user*. Lag en bruker med e-posten og passordet ditt, og huk av for *Auto Confirm User*. Slå gjerne av *Allow new users to sign up* under *Authentication → Sign In / Providers*.
4. Kjør den siste linjen i `oppsett.sql` med din e-post: `insert into public.admins (user_id) select id from auth.users where email = 'din@epost.no';`. Bare brukere i `admins` kan endre noe.
5. Under *Project Settings → API* finner du *Project URL* og *anon public key*. Lim dem inn i `public/supabase-config.json`, eller sett `VITE_SUPABASE_URL` og `VITE_SUPABASE_ANON_KEY` som miljøvariabler hos Vercel. Anon-nøkkelen er laget for å ligge åpent. Det er sikkerhetsreglene som stopper seerne.
6. Åpne siden med `#admin`, logg inn, og importer en sikkerhetskopi fra Claude-siden («Sikkerhetskopi» i bunnteksten). Spillene, spillpoolen og bildene lastes da opp til Supabase.

Spill du fjerner fra spillpoolen, lagres som en rad i `higher_lower_games` med `cover_url = 'skjult'`, så tabellen trenger ingen nye kolonner.

### Chatten: chatte-teller og Grunnleggerne

Forsiden har en seksjon «Chatten» med Grunnleggerne (de ti første som skriver i chatten) og en toppliste over de mest aktive, denne måneden og totalt.

- Kjør `supabase/chatten.sql` én gang i *SQL Editor* (etter `oppsett.sql`). Den lager tabellene `chatters` og `chat_months`.
- Når du er logget inn som admin og har siden åpen, leser den Twitch-chatten til #thorsno anonymt (uten konto og nøkkel) og lagrer tallene hvert 15. sekund. Det trengs ikke noe program i bakgrunnen. Bare én fane teller om gangen, og du kan sette telleren på pause.
- Poeng: 1 for hvert minutt man er aktiv i chatten (maks ett i minuttet, så spam lønner seg ikke) og 5 for hver stream man er med på. Streamdagen skifter kl. 06, så en stream over midnatt teller som én.
- Din egen konto og kjente botter (Nightbot, StreamElements, Streamlabs med flere) telles ikke.
- `!skjulmeg` i chatten skjuler en chatter fra siden, og `!vismeg` viser vedkommende igjen. En skjult grunnlegger vises som «Anonym grunnlegger».
- Chatten vises bare på Supabase-siden. Claude-versjonen kan ikke koble til Twitch.

Når Supabase er satt opp, vinner det over `games.json`. Supabase fungerer bare på egen hosting. Claude-versjonen kan ikke koble til andre nettsteder, så der lagres alt i selve siden som før.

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

## Troféhylla

Et vitrineskap per år. Lysstripene tennes rad for rad når skapet kommer til syne, hvert trofé har en lyskjegle i coverets farge og et speilbilde i glasshylla, og troféene vipper i 3D mot musa. Skapene lyser sterkere jo flere Platinum du har (fullt fra 20). Spill du spiller nå, står som glassilhuetter på årets hylle og fylles med lys nedenfra etter trofé-prosenten. Adressen er `#trofehylla`.

**Visningsmodus:** trykk på et trofé, så flyr det til en sokkel under spotlys med en plakett (måned, timer, score, troféer og «Historien bak», som hentes fra notatet på spillet). Piltastene eller sveip blar, og Esc lukker. «Vis frem samlingen» starter fra det nyeste troféet.

## Platinum-øyeblikket

Når et spill får Platinum i fullført-visningen, spilles en egen sekvens etter at totalscoren er avslørt: lyssøyle, troféet som stiger, «PLATINUM» og lysringer. Troféet lander i «Platinum låst opp»-boksen, og Troféhylla i menyen får «+1» til du har besøkt den. Øyeblikket endrer ingen data. Klikk, Esc eller «Hopp over» avslutter, og «Spill av Platinum-øyeblikket» spiller det igjen, også fra visningsmodusen i Troféhylla.

Lyden (laget i nettleseren, uten lydfiler) står av som standard. Slå den på med høyttalerknappen i fullført-visningen eller i øyeblikket, så huskes valget.

## Thorphy Wrapped

En årsoppsummering i fullskjerm, laget for å vises på stream: antall fullførte spill, timer, Platinum, årets spill, kategorivinnerne, maraton og sprint, sjangre, måned for måned og et oppsummeringskort med «Del». Lysbilder uten data hoppes over.

- Åpnes fra banneret på Forsiden, eller med `#wrapped` (`#wrapped-2025` for et bestemt år). I januar og februar vises fjoråret.
- Bla med piltastene, mellomrom, eller ved å trykke på høyre eller venstre del av skjermen. «Autospill» blar videre hvert 8. sekund.
- Timer regnes fra spillene som ble fullført i året.

## Farge fra coveret

Spiller nå, Neste i køen, detaljvisningen, fullført-visningen, Troféhylla og Årets spill i Wrapped får en glød i hovedfargen fra coveret. Fargen hentes fra bildet i nettleseren. Er coveret grått, eller kan ikke bildet leses (for eksempel et bilde fra et nettsted som ikke tillater det), brukes vanlig cyan.

## Minispill

- **Dagens spillquiz:** 7 spørsmål som er like for alle hele dagen, alltid med 1–2 spørsmål om norsk spillhistorie. Chatten svarer A–D, og du kan trykke A–D på tastaturet. Spørsmålene roterer, så det går over en uke før noe kommer igjen.
- **Tidsmaskinen:** to cover side om side, og du gjetter om spillet til høyre kom ut tidligere eller senere. Spillene hentes fra den innebygde lista, fra spillpoolen og fra loggen din (spill med bilde og utgivelsesår). Rekorden lagres i nettleseren.
- **Gjett coveret:** et cover vises tett innzoomet og zoomer ut i fem steg. Jo tidligere riktig svar, jo flere poeng (5 til 1). Bruker ekte coverbilder fra loggen og spillpoolen, og trenger minst 4.
- **Emoji-gåten:** et spill beskrevet med fire emojier som kommer én og én. Svar tidlig for flere poeng (4 til 1). Gåtene ligger i `EMOJI` i `src/lib/minigames.js`.
- **Med alternativer eller fritt gjett:** i Gjett coveret og Emoji-gåten kan du velge A–D-alternativer, eller la chatten skrive svaret og trykke «Chatten har svaret» når noen treffer.
- **Blind rangering:** fem ting fra et tema kommer én og én, og du plasserer hver på 1–5 uten å vite hva som kommer etterpå. Dagens tema er likt for alle.
- **Del resultat** kopierer en kort tekst du kan lime inn i chatten.

**Administrer spillpool** (bare for admin) viser hvilke spill som mangler bilde. Der kan du laste opp cover, legge til nye spill med tittel, år og bilde, og fjerne spill. Fjernede spill ligger under «Fjernet», der du kan legge dem tilbake. Et spill fra loggen som fjernes fra poolen, blir værende i loggen. Med Supabase lagres de i `higher_lower_games` og bøtta `covers`. I Claude-versjonen lagres de i siden.

Spørsmål, temaer, emoji-gåter og den innebygde spillista ligger i `src/lib/minigames.js` (`QUIZ`, `NORSK`, `EMOJI`, `BLIND_SETS`, `RELEASES`).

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
    TrophyShelf.jsx       siden «Troféhylla» (vitrineskapet)
    TrophyInspect.jsx     visningsmodus med sokkel og spotlys
    PlatinumMoment.jsx    Platinum-øyeblikket
    GameTheme.jsx         spillets farger på hele siden
    Holo.jsx              lys som følger musa, holo-kort
    TestLab.jsx           bryteren på testsiden (bare med VITE_TESTLAB=1)
    Wrapped.jsx           Thorphy Wrapped og banneret på Forsiden
    MiniGames.jsx         siden «Minispill»: quiz, Tidsmaskinen, blind rangering
    GuessGames.jsx        Gjett coveret og Emoji-gåten
    miniShared.jsx        felles deler: poengtellere, Del resultat, konfetti
    PoolAdmin.jsx         «Administrer spillpool»: bilder, nye spill og fjerning av spill
    LoginModal.jsx        admin-innlogging med Supabase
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
    supabase.js           Supabase: lesing, lagring, bildeopplasting og admin-sjekk
    pool.js               samler spillene til Tidsmaskinen, Gjett coveret og Spillklassikere
    coverColor.js         henter fargepaletten fra et cover
    chime.js              lyden til Platinum-øyeblikket (Web Audio)
    wrapped.js            tallene til Thorphy Wrapped
    template.js           malen for den publiserte siden
    covers.js             genererte SVG-cover (1024×1024)
    format.js             datoer, timer, totalscore
    stats.js              tallene til statistikken
    minigames.js          quizspørsmål og utgivelsesår til minispillene
```

## Lagring

Siden har fire moduser, og velger selv:

**Delt logg (publisert som Claude-artifact).** Spillene ligger som JSON inne i selve siden (`<script id="thorsno-data">`). Når eieren lagrer, bygger siden en ny versjon av seg selv med de nye dataene og publiserer den (`artifact.publish`). Alle som åpner lenken ser derfor den samme loggen, også uten innlogging. Bare eieren og redaktører ser knappene for å redigere, og innloggingen på Claude fungerer som admin-pålogging. Opplastede cover lagres i artifactens bildelagring og vises fra `/_blob/<id>`. Se `src/lib/backend.js` og `src/lib/template.js`.

**Egen hosting med Supabase.** Er `supabase-config.json` fylt ut (eller miljøvariablene satt), hentes alt fra Supabase. Se avsnittet om Supabase over.

**Egen hosting med `games.json`.** Finnes `games.json` ved siden av siden, er det den alle ser. Bare nettlesere med admin-modus (`#admin`) kan redigere, og endringene ligger lokalt til du laster opp en ny `games.json`.

**Lokal (uten `games.json`).** Spilldata lagres i `localStorage` (nøkkel `thorsno.spillogg.v1`), og opplastede cover i IndexedDB. Alt ligger i nettleseren til den som bruker siden.

`npm run build` legger eksempelspillene inn som startdata. Vil du bygge med dine egne spill, eksporterer du en backup fra siden og kjører `SEED_FILE=backup.json npm run build`. Bygger du for den publiserte Claude-siden, må startdataene være dataene som ligger i siden nå, ellers overskrives loggen.

## Totalscore

Totalscore er snittet av de fem kategoriene. Når hver kategori går i 0,5-steg, blir snittet alltid et helt tidels tall, så én desimal (f.eks. 8,7) er nøyaktig.

## PSN-trofésynk (automatisk)

`scripts/psn-sync.mjs` henter trofé-progresjonen fra PlayStation Network og oppdaterer spillet med status «Spiller nå» i Supabase. Overlayet (`overlay.html`) og nettsiden oppdaterer seg selv.

**Oppsett (én gang):** legg inn to hemmeligheter under *Settings › Secrets and variables › Actions*:

- `PSN_NPSSO`: logg inn på playstation.com, åpne https://ca.account.sony.com/api/v1/ssocookie og kopier verdien til `npsso` (64 tegn). Behandle den som et passord. Den må fornyes ca. hver 2. måned.
- `SUPABASE_SERVICE_KEY`: Supabase › Project Settings › API keys › *secret*/*service_role*-nøkkelen.

**Bruk:**

- **Vakt (helt automatisk):** én kjøring passer på hele tiden i ca. 5,5 timer og starter så seg selv på nytt. Er Thorsno live på Twitch, sjekkes PSN hvert 30. sekund; ellers hvert 5. minutt, og det ses etter stream hvert minutt.
- **Start vakta første gang** (eller etter en feil, f.eks. utløpt NPSSO): *Actions › PSN-trofésynk › Run workflow* med modus `vakt`.
- **Reserve:** tidsplanen hvert 5. minutt starter en ny vakt hvis ingen går (men ikke hvis forrige feilet). GitHub starter planlagte kjøringer ujevnt, så vakta er hovedløsningen.
- `strom` i *Run workflow* gir bare strømmemodus i et valgt antall minutter.
- **Alle PS4/PS5-spill med status «Spiller nå» eller «Fullført»** synkes (trofeer og timer), så Platinum-grinding i et fullført spill oppdateres også. Ønskeliste og Kommende hoppes over. Tallene går bare oppover.
- **Spilletid:** timer spilt hentes også fra PSN («Spilte spill», hvert 5. minutt) og oppdateres bare oppover, så en verdi du har skrevet inn selv aldri blir mindre. PSN oppdaterer tiden når en spilløkt avsluttes.
