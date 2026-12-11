# 006 – Oppgaver

Branch: `feat/006-prototype-clean-up`. Én oppgave om gangen. Kjør tester, typesjekk og build før neste.

- [x] T-01 Finn modelltype i beskrivelsen og rangér tre pakker (FR-01–FR-03, FR-07)
  - `subcategoryFromText` i `lib/assistant-categories.ts`; brukes i `parseCustomer`.
  - `findPackages` i `lib/package-candidates.ts` brukes av begge API-rutene.
  - Tester i `tests/package-candidates.test.cjs` og `tests/package-suggestions.test.cjs`.
- [x] T-02 Tre rangerte kort og enkelt språk (FR-04–FR-06)
  - Plass-merke på `PackageCard`, `PackageList` uten «Vis flere», språkmodellen skriver bare for 1. plass.
  - Gjennomgang av tekstene på `/assistent` og i ledeteksten.
