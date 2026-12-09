# Pakkekonsulent med språkmodell i nettleseren

Spesifikasjon: [specs/004-nettlesermodell-og-budsjett/spec.md](specs/004-nettlesermodell-og-budsjett/spec.md).

## Hva som er lagt til

- `/assistent`: velg hovedkategori (bil, båt, fly, kameradrone eller FPV-drone), en tilgjengelig underkategori og budsjett. En språkmodell som kjører i nettleseren velger deretter en konkret modell og pakke blant de kompatibilitetskontrollerte alternativene.
- `/api/pakkekonsulent`: lager bare alternativer fra gjennomgåtte kompatibilitetsregler og filtrerer bort alt over budsjettet. Serveren kjører ingen språkmodell.
- `/assistent/godkjenning`: egen side der utkast kan leses, redigeres, velge et annet kontrollert pakkealternativ (alle innenfor budsjettet), godkjennes, avvises eller slettes.
- Utkast og godkjenningsstatus lagres i `localStorage` i nettleseren. Dette er en enkel prototype for én nettleser, ikke et delt administrasjonssystem.
- Godkjenning endrer ikke katalogen og legger ikke pakken inn i pakkegeneratoren.

## Budsjett er en absolutt grense

Pakkekonsulenten foreslår aldri en pakke som koster mer enn budsjettet. Finnes ingen kompatibel pakke innenfor budsjettet, får kunden et varsel med laveste pris for valgt kategori og underkategori, og kan

- trykke **Vis rimeligste pakke** for å se deler, priser og kompatibilitetsstatus, eller
- trykke **Bruk … kr som budsjett** for å lage et forslag med den prisen.

Språkmodellen brukes ikke når ingenting passer budsjettet.

## Språkmodellen kjører på kundens maskin

Modellen kjøres med [WebLLM](https://github.com/mlc-ai/web-llm) på kundens grafikkort (WebGPU). Første gang trykker kunden **Last ned modell**. Filene hentes fra Hugging Face direkte til nettleseren og lagres der til neste besøk. Serveren leverer ingen modellfiler.

| Modell | Nedlasting | Grafikkminne |
| --- | --- | --- |
| `Qwen2.5-0.5B-Instruct-q4f16_1-MLC` (standard, «Liten og rask») | ca. 0,4 GB | ca. 1 GB |
| `Qwen2.5-1.5B-Instruct-q4f16_1-MLC` («Større, bedre tekst») | ca. 1 GB | ca. 1,7 GB |

Krav hos kunden:

- Nettleser med WebGPU: Chrome eller Edge 113+ på PC/Mac, Safari 26, eller nyere Firefox på Windows.
- Siden må åpnes over **HTTPS** (eller `localhost`). Over vanlig `http://<IP>` slår nettleseren av WebGPU og modellagringen.
- Uten WebGPU vises en forklaring, og kunden kan fortsatt se pakkene som passer budsjettet, uten AI-tekst.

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

Åpne `http://localhost:5173/assistent`. `localhost` regnes som sikker tilkobling, så WebGPU fungerer uten HTTPS.

## Avgrensninger for prototypen

- Utkast deles ikke mellom brukere eller maskiner.
- Godkjent/avvist-statusen er kun lokal og betyr ikke at Elefun har kvalitetssikret produktpakken.
- Produktbeskrivelser og priser er prosjektets lokale katalogdata og kan være utdaterte.
- Modellen kan skrive feil i begrunnelsen, særlig den minste. Kontroller alle påstander og delene før godkjenning.
- Prompten viser modellen maks 8 alternativer (én pakke per modell) for å passe i modellens kontekstvindu. Alle pakker innenfor budsjettet kan likevel velges på godkjenningssiden.
- Ikke legg inn ekte kunders personopplysninger. Teksten sendes til prototypens server for å bygge prompten, men ikke til Hugging Face.
