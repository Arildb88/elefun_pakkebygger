# 004 – Verifikasjon

## T-01 Budsjett som absolutt grense på serveren (2026-12-09)

| Kontroll | Resultat |
| --- | --- |
| `node --test tests/package-candidates.test.cjs` | 6/6 bestått |
| `node --test tests/catalog.test.cjs tests/elefun-menu.test.cjs` | Alle bestått unntatt «shelf products are real Elefun items…» (Helikopter). Feilet også før endringen, uavhengig av 004. |
| `tsc --noEmit` | Ingen feil |
| `node scripts/run-framework.mjs build` | Bestått |

Dekker AC-01 (serverdelen: `over-budget`, ingen modellkall), AC-04 (`within` ≤ budsjett) og FR-07 (kompatibilitet kun via `evaluatePackage`).

Kjent midlertidig brudd: `/assistent` forventer fortsatt `{ draft }` fra ruten. Kundeflaten tilpasses i T-03.

### KI-logg
- Claude foreslo å flytte kandidatgenereringen uendret til `lib/package-candidates.ts`; ingen ny kompatibilitetslogikk.
- Linjen i prompten om å velge rimeligste alternativ når budsjettet ikke holder, er fjernet (strider mot FR-01).

## T-02 Nettlesermodell med WebLLM (2026-12-09)

| Kontroll | Resultat |
| --- | --- |
| `node --test tests/package-candidates.test.cjs` | 6/6 bestått (prompttesten utvidet) |
| `tsc --noEmit` | Ingen feil |
| `node scripts/run-framework.mjs build` | Bestått |

- `@mlc-ai/web-llm` 0.2.89. Modeller fra `prebuiltAppConfig`: `Qwen2.5-0.5B-Instruct-q4f16_1-MLC` (vram ca. 945 MB) og `Qwen2.5-1.5B-Instruct-q4f16_1-MLC` (vram ca. 1 630 MB), begge med `context_window_size` 4 096.
- Funn: Med alle produktbeskrivelser ble prompten opptil 20 651 tegn (fly, 20 pakker) – over kontekstvinduet. Prompten viser nå maks 8 alternativer, én pakke per modell spredt over prisområdet, og kortere beskrivelser. Største prompt er nå ca. 3 800 tegn. Alle pakker innenfor budsjett beholdes som alternativer på godkjenningssiden.

### KI-logg
- Claude oppdaget at modellbibliotekene heter `cs1k` og kontrollerte faktisk kontekstvindu (4 096) før prompten ble kortet ned.

## T-03 Kundeflate i `/assistent` (2026-12-09)

| Kontroll | Resultat |
| --- | --- |
| `tsc --noEmit`, `eslint` på endrede filer | Ingen feil |
| `node scripts/run-framework.mjs build` | Bestått. WebLLM ligger i en egen chunk (ca. 6 MB) som bare lastes når modellen sjekkes/brukes; sidekoden er ca. 21 KB. |
| Dev-server, `POST /api/pakkekonsulent` bil, budsjett 100 | `over-budget`, `minimumTotal` 1 594, rimeligste pakke WLToys Buggy RSR (AC-01) |
| Dev-server, bil, budsjett 20 000 | `ok`, 12 pakker, dyreste 8 958 ≤ 20 000, prompt 3 836 tegn (AC-04) |
| `/assistent`, `/assistent/godkjenning`, `/` | HTTP 200 |

Ikke kjørt av Claude (må testes manuelt i nettleser med WebGPU): nedlasting med fremdrift, generering av utkast, gjenbruk fra cache (AC-05, AC-06), og knappene «Vis rimeligste pakke» / «Bruk … kr som budsjett» (AC-02, AC-03).

### KI-logg
- Kunden må selv trykke «Last ned modell» første gang (FR-04). Er modellen allerede i nettleserens lager, lastes den automatisk.
- Uten WebGPU/HTTPS vises pakkene innenfor budsjett uten AI-tekst (FR-05).
- Ugyldig modellsvar prøves én gang til før det vises en feilmelding.

## T-04 Drift på Synology DS220+ (2026-12-09)

| Kontroll | Resultat |
| --- | --- |
| `docker compose config --services` | Kun `web` (AC-07) |
| `node --test` (alle tre filene) | 51 bestått, 1 feilet (samme Helikopter-test som før 004) |
| `tsc --noEmit` | Ingen feil |
| `node scripts/run-framework.mjs build` | Bestått |

- Fjernet `ollama`-tjenesten, `OLLAMA_*`-variablene og volumet `ollama-models` fra Compose, og `OLLAMA_*` fra `cloudflare-env.d.ts`.
- `DOCKER_SERVER_SETUP.md`, `README-local-package-assistant.md` og `README.md` beskriver HTTPS-krav, nettleserkrav, CSP for proxyen og bytte fra Ollama-oppsettet.
- Ikke kjørt av Claude: `docker compose up` på NAS-en og test gjennom HTTPS-proxyen.

## T-05 Retting etter NAS-test (2026-12-09)

Funn fra test på NAS: budsjettfeltet godtok ikke 5 000 kr (bare 4 901 / 5 001), og det fantes ingen måte å legge pakken i handlevogn eller sende pakker uten AI-tekst til godkjenning.

| Kontroll | Resultat |
| --- | --- |
| `tsc --noEmit` | Ingen feil |
| `node --test` (alle tre filene) | 51 bestått, 1 feilet (samme Helikopter-test som før 004) |
| `node scripts/run-framework.mjs build` | Bestått |
| `eslint app/assistent` | 1 feil i `review-client.tsx` (`setState` i effekt). Fantes før endringen. |

- Budsjettfeltet: `min=1 step=1` (AC-08).
- «Legg pakken i handlevogn» på AI-utkastet, i listen uten AI-tekst og på godkjenningssiden, uten pakkerabatt (AC-09).
- «Send til godkjenning» i listen uten AI-tekst lager et utkast merket «Uten språkmodell» (AC-10).
- Rimeligste pakke over budsjettet har fortsatt bare «Bruk … kr som budsjett» (FR-11).
- Må testes manuelt i nettleser: AC-08–AC-10.

## T-06 Færre pakker og roligere farger (2026-12-09)

| Kontroll | Resultat |
| --- | --- |
| `node --test tests/package-candidates.test.cjs` | 7/7 bestått (ny test for `sortByClosestToBudget`) |
| `node --test` (alle tre filene) | 52 bestått, 1 feilet (samme Helikopter-test som før 004) |
| `tsc --noEmit` | Ingen feil |
| `node scripts/run-framework.mjs build` | Bestått |
| Dev-server: `/assistent`, `/assistent/godkjenning` | HTTP 200 |

- Pakkelisten viser 3 pakker, nærmest budsjettet først, og «Vis flere pakker (N til)» viser 3 til (FR-12, AC-11).
- Felles pakkekort (`components/assistant-package.tsx`): navn, pris og status synlig; delene skjult bak «Se innhold».
- Farger etter DESIGN.md (FR-13): grønn bare på «Legg i handlevogn», gul på «Finn pakker»/«Godkjenn»/«Bruk … som budsjett», sekundærknapper hvite med blå tekst, varsler i warn-fargene, ingen blå toppboks eller etiketter over overskrifter, priser i Play.
- Må vurderes manuelt i nettleser: utseende og AC-11.

## T-07 Språkmodell på CPU (2026-12-09)

| Kontroll | Resultat |
| --- | --- |
| `tsc --noEmit` | Ingen feil |
| `node --test` (alle tre filene) | 52 bestått, 1 feilet (samme Helikopter-test som før 004) |
| `node scripts/run-framework.mjs build` | Bestått. `wllama.wasm` (10,8 MB) leveres fra appen som `application/wasm`. |
| Produksjonsbuild med wrangler: headere | `/assistent` har `COOP: same-origin` og `COEP: require-corp`; `/` og `/assistent/godkjenning` har dem ikke (AC-13) |
| Kryssopprinnelse på `/assistent` | Bare Google Fonts (sender `Cross-Origin-Resource-Policy: cross-origin`) og vanlige lenker |
| `POST /api/pakkekonsulent` bil, 5 000 kr | `ok`, 8 pakker, `optionIds` med 7 ID-er (én per modell) |

- `@wllama/wllama` 4.0.0 med `Qwen/Qwen2.5-0.5B-Instruct-GGUF` / `qwen2.5-0.5b-instruct-q4_0.gguf` (429 MB, størrelse fra Hugging Face-API).
- Både WebLLM og wllama får JSON-skjema der `candidateId` er begrenset til `optionIds`.
- Ventetidene i UI og dokumentasjon er anslag, ikke målt.
- Må testes manuelt: AC-12 (nettleser uten WebGPU, f.eks. Chrome med `--disable-gpu` eller Firefox uten WebGPU) og at proxyen sender COOP/COEP videre.

## T-08 Skille kundeside og adminside

Funn: Kunden kunne legge en pakke i handlevognen og deretter godkjenne eller avvise den selv. Godkjenning og handlevogn var ikke koblet, og kundesiden lenket til godkjenningssiden.

| Kontroll | Resultat |
|---|---|
| `tsc --noEmit` | OK |
| `node --test` (catalog, elefun-menu, package-candidates) | 52 bestått, 1 feilet (gammel Helikopter-test, fantes før 004) |
| Build | OK |
| Dev-server: `/assistent`, `/admin/pakkeforslag`, `/` | HTTP 200 |
| Dev-server: `/assistent/godkjenning` | HTTP 404 (flyttet) |
| COOP/COEP | Bare på `/assistent`, ikke på `/admin/pakkeforslag` eller `/` (AC-13) |
| HTML for `/assistent` og `/` | Ingen forekomst av «godkjenning» (AC-14) |

- Kundesiden: ingen lenke til godkjenning, ingen «Lagret til godkjenning»-boks, ingen «Send til godkjenning». AI-forslag lagres stille som utkast for intern kontroll (FR-10).
- Adminsiden `/admin/pakkeforslag`: mørk «Admin – intern side»-stripe, ingen handlevognknapp, `noindex`, ikke lenket fra bunnmenyen (FR-16).
- Manuelt gjenstår: se at admin-stripen og utkastet vises etter et AI-forslag i nettleseren (AC-10).

## T-09 Lagre ferdige pakker på NAS-en

| Kontroll | Resultat |
|---|---|
| `tsc --noEmit` | OK |
| `node --test` (catalog, elefun-menu, package-candidates, package-suggestions) | 56 bestått, 1 feilet (gammel Helikopter-test, fantes før 004) |
| `eslint` på endrede filer | OK (den gamle `setState`-i-effekt-feilen i adminsiden er også borte) |
| Build | OK |

Ende-til-ende mot produksjonsbuild med `wrangler dev --local --persist-to` (samme som containeren):

| Steg | Resultat |
|---|---|
| POST AI-forslag | 200, id |
| POST handlevogn med samme pakke og `draftId` | Samme id, utkastet merkes «lagt i handlevogn» (AC-15) |
| POST handlevogn med annen pakke uten AI | 201, ny rad med kilde `cart` (AC-15) |
| POST med `pakke-999` eller budsjett 100 kr | 422, ingenting lagret (AC-16) |
| PATCH status + tittel | 200 |
| Omstart av wrangler, GET | Begge radene finnes med endret status og tittel (AC-17) |
| `/admin/pakkeforslag` | 200, ingen COOP/COEP |
| DELETE | 204, én rad igjen |

- Manuelt gjenstår: AI-forslag i nettleseren på én maskin, og se at det vises på adminsiden på en annen (AC-10).

## T-10 Betingede pakker i pakkekonsulenten

Funn: FPV + Freestyle (og Long range) ga 0 pakker. Alle disse pakkene har åpne punkter (`cautions` i `model-accessories.json`) og status `CONDITIONAL`, og pakkekonsulenten tok bare med `CONFIRMED`/`RULE_DERIVED`.

| Kontroll | Resultat |
|---|---|
| `tsc --noEmit`, `eslint` på endrede filer, build | OK |
| `node --test` (4 filer) | 57 bestått, 1 feilet (gammel Helikopter-test) |
| FPV-pakker etter endring | Alle: 52 (44 betingede). Freestyle: 20. Whoop: 16 (8 betingede, Mobula6 uten oppgitt A30-lader). Long range: 16. |
| Rekkefølge, FPV uten underkategori | Kontrollerte whoop-pakker først, deretter betingede (test, AC-19) |
| Lengste prompt over alle kategorier | 4 472 tegn |

- Manuelt gjenstår: se varselmerket og forbeholdene på pakkekortet i nettleseren (AC-18).

## T-12 Flere FPV-modeller

Kildene er lest fra Elefuns produktsider 9. desember 2026 (se `docs/research/elefun-sources.md`). Pris, ID og navn er kontrollert mot sidenes `dataLayer`. Alle nye bilder er sett gjennom: rene produktbilder uten pris eller kampanjemerker. For kabelen 69438 er `_1` valgt fordi `_2` ser ut som XT60–XT60.

| Kontroll | Resultat |
|---|---|
| `tsc --noEmit`, build (exit 0) | OK |
| `node --test` (4 filer) | 59 bestått, 1 feilet (gammel Helikopter-test). Katalogtestene for bilder, kildelenker, briller mot videosystem og batterikontakter består med de nye produktene. |
| Whoop | Air65 II: 8 pakker fra 4 425 kr. Mobula7 O4: 8 pakker fra 8 982 kr, alle med XT60–XT30-kabel. |
| Freestyle | Nazgul DC5 Eco: 16 pakker fra 12 913 kr; Nazgul Evoque F5: 16 fra 13 933 kr. |
| Katalogrevisjon | `elefun-fpv-catalog-2026-12-09-v3`, så databasen på NAS-en får de nye produktene. |

Ikke lagt til: Mobula7 Analog 1S (batterikontakt ikke oppgitt), Mobula7 O4 68567 og Cinelog30 V2 (utgått).

## T-13 Rette Air75 II-lader og Nazgul F5-batteri

| Kontroll | Resultat |
|---|---|
| `tsc --noEmit`, build (exit 0) | OK |
| `node --test` (4 filer) | 60 bestått, 1 feilet (gammel Helikopter-test) |
| Air75 II og Air65 II | `CONDITIONAL` med ladebrett-forbeholdet, kan legges i handlevogn (AC-22, test) |
| Nazgul Evoque F5 | Batterivalg 69200 (1500 mAh) og 67444 (1480 mAh), begge 6S XT60 (AC-22, test) |
| Sortering | Testet med blandet liste (biler kontrollert + FPV betinget), siden alle FPV-pakker nå har forbehold (AC-19) |

- Testen «Air75 II har ingen åpne punkter» er erstattet med testen for ladebrett-forbeholdet.

## T-14 Antall batterier og flytid i pakkeforslaget

| Kontroll | Resultat |
|---|---|
| `tsc --noEmit`, `eslint` på endrede filer, build (exit 0) | OK |
| `node --test` (4 filer) | 67 bestått, 1 feilet (gammel Helikopter-test) |
| Tolkning av tekst | «4 batterier», «3 ekstra batterier og 30 min flytid», «1 time», «halvtime»; «3S 2200mAh» gir ingenting (test) |
| Air75 II, 30 min (AC-23) | Nok 4-pakninger, prisen inkluderer dem (test) |
| To batterier samtidig, «3 batterier» (AC-24) | 4 batterier (test) |
| Fly uten data, 60 min (AC-25) | Ett sett, merknad «kan ikke anslås» (test og API) |
| Budsjett (AC-26) | Ingen pakke over budsjettet med alle batteriene (test) |

Ende-til-ende mot produksjonsbuild (`wrangler dev --local`):

| Forespørsel | Resultat |
|---|---|
| Whoop, «vil fly 30 min» i tekst | `targetMinutes` 30; Air65 II med 1 × 5-pakning, ca. 31 min, 4 425 kr |
| Whoop, feltet 8 batterier | Air65 II med 2 × 5-pakning (10 batterier) |
| Fly, «1 time» | Ett batteri per pakke, merknad om at flytid ikke kan anslås |
| Bil, «4 batterier» | 4 batterier, ca. 29 min kjøretid for WLToys 1/14 |
| Whoop, 12 batterier, 4 500 kr | Bare kit med medfølgende batteri, med merknad. Etter funnet sorteres pakker som oppfyller ønsket først. |

Funn underveis:
- Pakker med medfølgende batteri (kan ikke få flere) kom øverst fordi de er rimeligst. Nå sorteres de etter pakkene som oppfyller ønsket.
- CPU-modellen hadde kontekstvindu 2 048 tokens, mindre enn en full FPV-prompt (~2 000 tokens) pluss svar. Økt til 4 096, som WebGPU-modellene.
- Prompten ble for lang med alle FPV-modellene. Nå maks 7 alternativer, modellen selv står ikke i delelisten, og kortere beskrivelser. Lengste prompt med batteriønske og 1 000 tegn beskrivelse er under 7 000 tegn (test).

Manuelt gjenstår: se batterilinjen på pakkekortet og at AI-teksten gjengir tallene.

## T-14 rettelse: rimeligste pakke med batteriønske

Funn fra test på NAS: med «30 min flytid» ble det ikke lagt til batterier i den rimeligste pakken. Årsak: minsteprisen og «Vis rimeligste pakke» brukte den rimeligste av alle pakker, og det var nettopp pakkene som ikke kan få flere batterier (Tinyhawk Lite med medfølgende batteri, eller modeller uten tidsanslag).

| Kontroll | Resultat |
|---|---|
| `tsc --noEmit`, build (exit 0) | OK |
| `node --test` (4 filer) | 69 bestått, 1 feilet (gammel Helikopter-test) |
| Whoop, 30 min, 100 kr (API) | Over budsjett, minstepris 4 425 kr: Air65 II med 5 batterier, ca. 31 min (AC-27) |
| Whoop, 30 min, 4 000 kr (bare kit passer) | Over budsjett med samme minstepris, ikke kitet (AC-27) |
| Whoop, 30 min, 4 425 kr | Pakker vises; språkmodellen får bare pakkene som oppfyller ønsket (test) |
| Fly, 60 min (ingen kan oppfylle) | Pakkene vises med merknad, rimeligste med merknad (test) |
