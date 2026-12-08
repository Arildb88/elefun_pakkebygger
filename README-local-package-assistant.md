# Lokal pakkekonsulent og manuell gjennomgang

## Hva som er lagt til

- `/assistent`: velg hovedkategori (bil, båt, fly, kameradrone eller FPV-drone), en tilgjengelig underkategori og budsjett. Ollama velger deretter en konkret modell og pakke blant de kompatibilitetskontrollerte alternativene.
- `/api/pakkekonsulent`: lager bare alternativer fra gjennomgåtte kompatibilitetsregler, sender modellbeskrivelser og disse alternativene til Ollama, og kontrollerer at svaret peker på et av de tillatte alternativene.
- `/assistent/godkjenning`: egen side der utkast kan leses, redigeres, velge et annet kontrollert pakkealternativ, godkjennes, avvises eller slettes.
- Utkast og godkjenningsstatus lagres i `localStorage` i nettleseren. Dette er en enkel prototype for én nettleser, ikke et delt administrasjonssystem.
- Godkjenning endrer ikke katalogen og legger ikke pakken inn i pakkegeneratoren.

Språkmodellen lager tittel og begrunnelse og velger mellom pakker som allerede har bestått kompatibilitetskontrollen. Den kan ikke introdusere andre produkter eller endre kompatibiliteten. Menneskelig gjennomgang er fortsatt nødvendig.

## Kjør med Docker Compose

Compose-filen starter webappen og Ollama på samme interne Docker-nettverk. Ollama-porten eksponeres ikke eksternt.

```sh
docker compose up -d --build
docker compose exec ollama ollama pull qwen2.5:1.5b
```

Vent til modellnedlastingen er ferdig. Åpne `http://localhost:18085/assistent`, velg hovedkategori og eventuelt underkategori, og lag et utkast. Les, endre eller godkjenn det på `http://localhost:18085/assistent/godkjenning`.

Compose bruker `qwen2.5:1.5b` som standard. Modellen kan endres i argumentene `OLLAMA_MODEL` i `docker-compose.yml`; for en mindre nedlasting kan `qwen2.5:0.5b` brukes, men svarene kan bli svakere. Ollama beholder modellfilene i Docker-volumet `ollama-models`.

## Lokal utvikling uten Compose

Start Ollama lokalt, last ned modellen, og start deretter prosjektet med Wrangler-variablene:

```sh
ollama pull qwen2.5:1.5b
OLLAMA_BASE_URL=http://localhost:11434 OLLAMA_MODEL=qwen2.5:1.5b pnpm dev
```

Om utviklingsserveren ikke videreformidler disse variablene til Worker-runtime, kjør appen gjennom Docker Compose, som setter dem som Wrangler bindings.

## Avgrensninger for prototypen

- Utkast deles ikke mellom brukere eller maskiner.
- Godkjent/avvist-statusen er kun lokal og betyr ikke at Elefun har kvalitetssikret produktpakken.
- Produktbeskrivelser og priser er prosjektets lokale katalogdata og kan være utdaterte.
- Modellen kan skrive feil i begrunnelsen. Kontroller alle påstander og delene før godkjenning.
- Ikke legg inn ekte kunders personopplysninger. Teksten sendes til Ollama-tjenesten på den lokale serveren.
