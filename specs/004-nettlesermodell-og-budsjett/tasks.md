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
- [ ] T-04 Drift på Synology DS220+ (AC-07)
  - Fjern Ollama fra `docker-compose.yml`, oppdater `DOCKER_SERVER_SETUP.md` og `README-local-package-assistant.md` (HTTPS-krav, nettleserkrav).
