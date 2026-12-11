# 007 – Tilbakemeldinger fra 005 og tidligere

Status: utkast, ikke godkjent av gruppa.

## Tilbakemeldingen (ordrett)
> Forklar forskjeller mellom alternativer, særlig hva kunden får eller gir avkall på ved ulike batterivalg. Gjør det tydelig hva nivåvalgene betyr, og vurder vurderinger eller rangeringer som beslutningsstøtte. Avklar hvor KI gir verdi, hva som kan standardiseres, og hvor mye arbeid bygging og vedlikehold krever.

## Vurdering: hva kan gjøres nå
| Punkt | Vurdering | Her |
| --- | --- | --- |
| Forskjeller mellom alternativer | Kan gjøres fra data vi har (pris, celler, mAh, antall, anslått tid). Ingen KI trengs. | FR-01–FR-03 |
| Batterivalg: får / gir avkall på | Kan gjøres for modeller med flere dokumenterte batterier (i dag 14 av 33). Tidsanslag finnes for FPV og biler med skala i navnet. Der tid mangler, sier vi det. | FR-02 |
| Hva nivåvalgene betyr | To ulike «nivå»: Budsjett/Medium/Premium på forsiden og Nybegynner/Erfaren i begge flatene. Begge mangler forklaring. Kan gjøres med fast tekst. | FR-05, FR-06 |
| Vurderinger / rangeringer som beslutningsstøtte | Rangeringen (1.–3. plass) finnes fra 006. Elefuns egne kundevurderinger finnes bare for noen modeller, og ofte med 1–5 anmeldelser. Vi viser dem med antall og sier fra når grunnlaget er lite. Vi lager ingen egne poeng eller stjerner. | FR-04 |
| Hvor KI gir verdi, standardisering, arbeid | Analyse, ikke kode. | `docs/research/ki-verdi-standardisering-og-arbeid.md` |

Ikke gjort: egne poengsummer for modellene (ville blitt oppfunnet, constitution 1), og bytte av batteri direkte i pakkekortet (krever egen oppgave, se «Videre»).

## Funksjonelle krav
- FR-01: Hvert kort viser batteriet i pakken på én linje: celler, mAh, antall og anslått tid per lading («anslag»). Uten dokumentert vekt/skala vises ingen tid.
- FR-02: Har modellen flere dokumenterte batterier, viser kortet under «Se innhold» opptil tre andre batterier, hver med pris- og tidsforskjell mot batteriet i pakken, som «+ 400 kr dyrere» og «− ca. 3 min kortere kjøretid per lading». Fordel og avkall merkes med tegn og ord, ikke bare farge.
- FR-03: 2.- og 3.-plass viser «Sammenlignet med 1. plass»: prisforskjell, tid per lading, antall batterier og om kunden må sjekke noe selv. Bare tall fra pakkene.
- FR-04: Finnes Elefuns egen kundevurdering for modellen, vises den («4 av 5, 8 anmeldelser hos Elefun»). Under 5 anmeldelser står det at grunnlaget er lite. Mangler vurdering, vises ingenting. Rangeringen endres ikke av vurderingene.
- FR-05: «Erfaring med RC» i pakkekonsulenten og «Velg nivå» i pakkebyggeren forklarer hva valget gjør, i en setning under valget.
- FR-06: Hvert nivå på forsiden (Budsjett, Medium, Premium) viser «Du får» og «Du gir avkall på».
- FR-07: En lukket forklaring «Slik velger du batteri» står over de tre pakkene: større batteri, flere batterier og at tidene er anslag.

## Akseptansekriterier
- AC-01: Gitt en bil med to dokumenterte batterier, så viser pakken det andre batteriet med prisforskjell mot batteriet i pakken.
- AC-02: Gitt et batteri der tid ikke kan anslås, så står det «vi kan ikke anslå …» og ingen tid er funnet på.
- AC-03: Gitt 2. plass, så viser kortet prisforskjell mot 1. plass. 1. plass har ingen slik seksjon.
- AC-04: Gitt en modell uten Elefun-vurdering, så vises ingen stjerner. Gitt én med færre enn 5 anmeldelser, så står det at det sier lite.
- AC-05: Gitt `/assistent` og forsiden, så står det en forklaring av nivåvalgene ved valgene.
- AC-06: Ingen pris, tid eller vurdering er laget av språkmodellen.

## Videre
- Bytt batteri direkte i pakkekortet og regn ut pakken på nytt (egen oppgave).
- Tidsanslag for båter og fly (trenger vekt- og forbruksdata med kilde).
