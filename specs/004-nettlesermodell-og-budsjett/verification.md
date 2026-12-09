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
