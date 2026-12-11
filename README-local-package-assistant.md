# Pakkekonsulent med språkmodell i nettleseren

Spesifikasjon: [specs/004-nettlesermodell-og-budsjett/spec.md](specs/004-nettlesermodell-og-budsjett/spec.md).

## Hva som er lagt til

- `/assistent`: velg hovedkategori (bil, båt, fly, kameradrone eller FPV-drone), en tilgjengelig underkategori og budsjett. En språkmodell som kjører i nettleseren velger deretter en konkret modell og pakke blant de kompatibilitetskontrollerte alternativene.
- `/api/pakkekonsulent`: lager bare alternativer fra gjennomgåtte kompatibilitetsregler og filtrerer bort alt over budsjettet. Serveren kjører ingen språkmodell.
- `/admin/pakkeforslag`: intern adminside, atskilt fra kundesiden og ikke lenket fra menyen. Kundene ser ingen godkjenning. Viser AI-forslag og pakker kundene har lagt i handlevognen. AI-forslag kan redigeres, byttes til et annet kontrollert pakkealternativ (alle innenfor budsjettet), godkjennes, avvises eller slettes.
- `/api/pakkeforslag`: lagrer ferdige pakker på serveren i SQLite-databasen (D1 lokalt i wrangler, tabellen `package_suggestions`). Serveren regner pakkene på nytt fra katalogen før lagring, så nettleseren kan ikke lagre egne priser. På NAS-en ligger databasen i Docker-volumet `wrangler-state` og overlever ny build.
- Tilgang til adminsiden styres av HTTPS-innloggingen i proxyen. Appen har ingen egen innlogging.
- Godkjenning endrer ikke katalogen og legger ikke pakken inn i pakkegeneratoren.

## Antall batterier og flytid

Kunden kan oppgi antall batterier eller ønsket flytid totalt (kjøretid for biler), i egne felt eller i beskrivelsen («4 batterier», «30 min flytid», «1 time»). Serveren regner ut hvor mange batterier hver pakke trenger, og budsjettet gjelder hele pakken med batteriene. Tiden per batteri kommer fra `lib/flight-time.ts` og er et anslag. Mangler modellen data, får pakken ett batterisett og en merknad, og ingen tid gjettes. Flerpakninger («4pk») telles som flere batterier.

## Budsjett er en absolutt grense

Pakkekonsulenten foreslår aldri en pakke som koster mer enn budsjettet. Finnes ingen kompatibel pakke innenfor budsjettet, får kunden et varsel med laveste pris for valgt kategori og underkategori, og kan

- trykke **Vis rimeligste pakke** for å se deler, priser og kompatibilitetsstatus, eller
- trykke **Bruk … kr som budsjett** for å lage et forslag med den prisen.

Språkmodellen brukes ikke når ingenting passer budsjettet.

## Språkmodellen kjører på kundens maskin

Modellen kjøres på kundens grafikkort med [WebLLM](https://github.com/mlc-ai/web-llm) (WebGPU). Har maskinen ikke et grafikkort nettleseren kan bruke, for eksempel en rimelig bærbar PC, kjører modellen på prosessoren med [wllama](https://github.com/ngxson/wllama) (llama.cpp i WebAssembly). Første gang trykker kunden **Last ned modell**. Filene hentes fra Hugging Face direkte til nettleseren og lagres der til neste besøk. Serveren leverer ingen modellfiler.

| Modell | Kjører på | Nedlasting | Krav | Anslått ventetid (ikke målt) |
| --- | --- | --- | --- | --- |
| `Qwen2.5-0.5B-Instruct-q4f16_1-MLC` (standard med grafikkort) | Grafikkort (WebGPU) | ca. 0,4 GB | ca. 1 GB grafikkminne | under 30 s |
| `Qwen2.5-1.5B-Instruct-q4f16_1-MLC` | Grafikkort (WebGPU) | ca. 1 GB | ca. 1,7 GB grafikkminne | under 1 min |
| `Qwen/Qwen2.5-0.5B-Instruct-GGUF`, `q4_0` (standard uten grafikkort) | Prosessor (CPU) | ca. 0,43 GB | ca. 1 GB ledig minne | ofte 1–2 min |

Begge motorene begrenses med et JSON-skjema til pakke-ID-ene serveren har kontrollert.

For at CPU-modellen skal bruke flere prosessorkjerner, sender appen `Cross-Origin-Opener-Policy: same-origin` og `Cross-Origin-Embedder-Policy: require-corp` på `/assistent` (se `next.config.ts`). Resten av butikken får ikke disse headerne, fordi de ville blokkert produktbildene fra elefun.no.

Krav hos kunden:

- En nyere nettleser (Chrome, Edge, Firefox eller Safari). Med WebGPU brukes grafikkortet, ellers prosessoren.
- Siden må åpnes over **HTTPS** (eller `localhost`). Over vanlig `http://<IP>` slår nettleseren av WebGPU og modellagringen.
- Kunden kan alltid se og velge pakkene som passer budsjettet uten AI-tekst.

Språkmodellen lager tittel og begrunnelse og velger mellom pakker som allerede har bestått kompatibilitetskontrollen. Den kan ikke introdusere andre produkter, endre pris eller endre kompatibiliteten. Menneskelig gjennomgang er fortsatt nødvendig.

## Kjør med Docker Compose

```sh
docker compose up -d --build
```

Åpne `http://localhost:18085/assistent` på samme maskin. For server/NAS og tilgang fra andre PC-er, se [DOCKER_SERVER_SETUP.md](DOCKER_SERVER_SETUP.md).

## Lokal utvikling

```sh
corepack pnpm dev
```

Åpne `http://localhost:5173/assistent`. `localhost` regnes som sikker tilkobling, så språkmodellen fungerer uten HTTPS.

## Avgrensninger for prototypen

- Utkast deles ikke mellom brukere eller maskiner.
- Godkjent/avvist-statusen er kun lokal og betyr ikke at Elefun har kvalitetssikret produktpakken.
- Produktbeskrivelser og priser er prosjektets lokale katalogdata og kan være utdaterte.
- Modellen kan skrive feil i begrunnelsen, særlig den minste. Kontroller alle påstander og delene før godkjenning.
- Prompten viser modellen maks 7 alternativer (én pakke per modell) for å passe i modellens kontekstvindu (4 096 tokens, også for CPU-modellen). Alle pakker innenfor budsjettet kan likevel velges på adminsiden.
- Ikke legg inn ekte kunders personopplysninger. Teksten sendes til prototypens server for å bygge prompten, men ikke til Hugging Face.
