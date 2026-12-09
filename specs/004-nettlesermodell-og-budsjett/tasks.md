# 004 – Oppgaver

Branch: `feat/004-nettlesermodell-og-budsjett` (grenen `feature/lokal-pakkekonsulent-test` beholdes uendret som fungerende lokal test).
Én oppgave om gangen. Kjør tester, typesjekk og build før neste.

- [x] T-01 Budsjett som absolutt grense på serveren (FR-01, FR-02, FR-07)
  - Flytt kandidatgenerering fra `app/api/pakkekonsulent/route.ts` til `lib/package-candidates.ts` (bruker kun funksjoner fra `lib/compatibility.ts`).
  - `splitByBudget(candidates, budget)` → `{ within, cheapest }`.
  - Flytt prompten til `lib/package-prompt.ts`; fjern «velg det rimeligste hvis ingen passer».
  - Ruten svarer `status: "ok"` med kandidater innenfor budsjett og ferdig prompt, eller `status: "over-budget"` med `minimumTotal` og `cheapest`. Ingen Ollama-kall.
  - Tester: `tests/package-candidates.test.cjs`.
- [x] T-02 Nettlesermodell med WebLLM (FR-03, FR-04, FR-06)
  - `@mlc-ai/web-llm`, `lib/browser-llm.ts`: WebGPU-sjekk, cache-sjekk, nedlasting med fremdrift, generering med JSON-svar.
- [x] T-03 Kundeflate i `/assistent` (FR-02, FR-04, FR-05, FR-06)
  - Modellkort med samtykke og fremdrift, budsjettvarsel med «Vis rimeligste pakke» og «Bruk … kr som budsjett», validering av modellsvar, lagring av utkast.
- [x] T-04 Drift på Synology DS220+ (AC-07)
  - Fjern Ollama fra `docker-compose.yml`, oppdater `DOCKER_SERVER_SETUP.md` og `README-local-package-assistant.md` (HTTPS-krav, nettleserkrav).
- [x] T-05 Retting etter NAS-test (FR-08–FR-11)
  - Budsjettfeltet godtar hele kronebeløp (feil: `min=1 step=100` ga bare 4 901 / 5 001).
  - «Legg pakken i handlevogn» i pakkekonsulenten og på godkjenningssiden; «Send til godkjenning» for pakker uten AI-tekst.
- [x] T-06 Færre pakker og roligere farger (FR-12, FR-13)
  - `sortByClosestToBudget` i `lib/package-candidates.ts` med test.
  - Felles pakkekort i `components/assistant-package.tsx`; 3 pakker + «Vis flere pakker».
  - Fargene i `/assistent` og `/assistent/godkjenning` etter DESIGN.md.
- [x] T-07 Språkmodell på CPU for maskiner uten WebGPU (FR-14, FR-15)
  - `@wllama/wllama` med Qwen2.5-0.5B-Instruct Q4_0 (GGUF fra Hugging Face, ca. 429 MB).
  - Felles motor-grensesnitt i `lib/browser-llm.ts` (WebGPU via WebLLM, CPU via wllama), JSON-skjema med tillatte ID-er for CPU.
  - COOP/COEP-headere bare for `/assistent` i `next.config.ts`.
  - Modellkortet viser CPU-valg og forventet ventetid; dokumentasjon og CSP oppdateres.
- [x] T-08 Skille kundeside og adminside (FR-09, FR-10, FR-16)
  - Fjern godkjenningslenker, «Lagret til godkjenning» og «Send til godkjenning» fra `/assistent`.
  - Flytt godkjenningssiden til `/admin/pakkeforslag`, merket som intern side, uten handlevognknapp.
  - Fjern lenken fra bunnmenyen; oppdater dokumentasjonen.
- [x] T-09 Lagre ferdige pakker på NAS-en (FR-17, FR-18)
  - Tabell `package_suggestions` i D1 (`lib/package-store.ts`), opprettes automatisk.
  - Rene valideringsfunksjoner i `lib/package-suggestions.ts` med tester.
  - API: `/api/pakkeforslag` (GET, POST) og `/api/pakkeforslag/[id]` (PATCH, DELETE). POST regner pakkene på nytt fra katalogen.
  - Pakkekonsulenten lagrer AI-forslag og handlevognpakker via API; adminsiden leser og endrer via API i stedet for localStorage.
- [x] T-10 Betingede pakker i pakkekonsulenten (FR-19)
  - `makeModelCandidates` tar med `CONDITIONAL` og lagrer forbeholdene (`cautions`) på kandidaten.
  - `sortByClosestToBudget`: kontrollerte før betingede.
  - Pakkekortet viser varselmerke og forbehold; prompten merker betingede pakker.
- [x] T-11 Tinyhawk III Plus som whoop (FR-20)
  - `fpv:whoop` i `data/catalog-snapshot.json` og `class: whoop` i `data/fpv-specs.json`; ny katalogrevisjon i `lib/catalog.ts` så databasen på NAS-en oppdateres.
- [x] T-12 Flere FPV-modeller (FR-21)
  - Produkter, bilder og kilder i `catalog-snapshot.json`, `product-image-sources.json`, `fpv-specs.json`; regler og kildelenker i `model-accessories.json` og `compatibility-evidence.json`; kilder i `docs/research/elefun-sources.md`; ny katalogrevisjon.
- [x] T-13 Rette Air75 II-lader og Nazgul F5-batteri (FR-22)
  - Forbehold om hovedlader på 73850; 72405 byttes med 67444 på 70433. Tester oppdateres.
