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
