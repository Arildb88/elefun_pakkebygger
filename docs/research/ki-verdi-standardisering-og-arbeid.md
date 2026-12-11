# Hvor gir KI verdi, hva kan standardiseres, og hva krever det å bygge og drive

Svar på tilbakemeldingen til 005 og tidligere (se `specs/007-feedback-changes/`). Tallene om arbeid er **våre anslag** ut fra dette repoet, ikke målinger. De bør sjekkes av gruppa og Elefun.

## 1. Slik er det bygd i dag
| Del | Hvem avgjør | Hvor |
| --- | --- | --- |
| Hva som passer sammen (kompatibilitet) | Regler og manuelt gjennomgåtte data med kilde | `lib/compatibility.ts`, `data/model-accessories.json` (33 modeller), `data/compatibility-evidence.json` |
| Pris, batteriantall, flytid/kjøretid | Kode og katalogdata | `lib/battery-plan.ts`, `lib/flight-time.ts`, katalogen |
| Rangering (1.–3. plass) og forskjeller mellom pakker | Kode, fast sorteringsregel | `lib/package-candidates.ts`, `lib/package-compare.ts` |
| Forklaring av hvorfor 1. plass passer kunden | Språkmodell i kundens nettleser | `lib/browser-llm.ts`, `lib/package-prompt.ts` |

Språkmodellen får bare én ferdig valgt pakke og skriver to setninger. Den avgjør hverken pris, kompatibilitet eller rangering.

## 2. Hvor KI gir verdi
| Bruk | Verdi | Vurdering |
| --- | --- | --- |
| Forklare i kundens egne ord hvorfor pakken passer («du er nybegynner og vil kjøre en monstertruck») | Middels. Gjør svaret personlig. | Fungerer, men små modeller skriver svakt norsk og må leses av en person (`/admin/pakkeforslag`). |
| Lese fritekst («fly langt», «4 batterier», «noe til sønnen min») og gjøre det om til valg | Høy for fritekst vi ikke har regler for | I dag gjør enkle regler dette for noen få ord. En modell ville dekt flere formuleringer, men må få svare i et fast format som serveren sjekker. |
| Stille oppfølgingsspørsmål når beskrivelsen er uklar | Høy for nybegynnere som ikke vet hva de trenger | Ikke bygd. Trenger en samtaleflyt og tester. |
| Foreslå nye koblinger mellom modell og tilbehør | Lav og risikabel | Bør ikke brukes. Constitution 2 krever kilde, og feil kobling gir ødelagt utstyr eller sikkerhetsproblem. KI kan bare hjelpe en person å lese produktsider. |
| Pris, lager, kompatibilitet, rangering | Ingen | Skal være regler og data. |

**Konklusjon:** KI er best som oversetter mellom kundens ord og våre regler, og som forklarer. Regler og data skal avgjøre.

## 3. Hva kan standardiseres
| Standardiseres | Hvordan | Gevinst |
| --- | --- | --- |
| Pakkens oppbygging: modell, batteri, lader, kabler, sender | Ett skjema per modell i `model-accessories.json` | Nye modeller følger samme mal |
| Forklaringene av batterivalg og nivåer | Faste tekster i `lib/package-compare.ts` og `lib/store.ts` | Lik tekst, ingen KI-kostnad |
| Begrepsforklaringer (RTR, BNF, 3S, mAh …) | `lib/guidance.ts` | Vises bare når begrepet er i pakken |
| Statusnivåer (bekreftet, vurdert, med forbehold) | `STATUS_LABELS` | Samme ord overalt |
| Rangeringsregel | Én funksjon, `rankPackages` | Kan forklares og testes |
| Typer i fritekst | Liste med ord → type i `lib/assistant-categories.ts` | Enkelt å utvide |

Standardiseres **ikke** uten Elefun: hva som regnes som «nybegynner», hva et «premium»-nivå skal være, og pakkerabatten. Disse er i dag studentforslag.

## 4. Arbeid med å bygge og vedlikeholde
Antall i repoet nå: 33 modeller med regler, 22 kildelenker i evidensfilen, 9 FPV-droner med spesifikasjoner, 116 produkter i katalogen, ca. 800 linjer logikk for kompatibilitet, pakker, batteri og tid.

| Oppgave | Anslag | Merknad |
| --- | --- | --- |
| Legge til én modell med tilbehør og kilder | ca. 1–3 timer | Det meste er å lese Elefun- og produsentsider og velge batterier og kabler. Kode endres sjelden. |
| Tidsanslag for en ny modell | ca. 0,5–1 time | Trenger vekt og batteri fra kilde. Uten kilde vises ingen tid. |
| Oppdatere priser og lager | I dag manuelt, ca. 1–2 timer per runde | Katalogen er et øyeblikksbilde. I en ekte løsning hentes dette fra Elefuns system. |
| Gjennomgå KI-tekstene | ca. 15 min per uke ved lav bruk | Gjøres på adminsiden. Øker med bruk. |
| Bytte språkmodell | ca. 0,5–1 dag med test | Nettlesermodellene er 0,4–1 GB og endrer seg raskt. |
| Drift | Lav | Ingen modell kjører på serveren. |

**Hva som tar mest tid over tid:** å holde data riktige når Elefun endrer sortiment, pris eller tilbehør. Det er ikke koden eller KI-en. En ekte løsning bør hente produktdata fra Elefun og holde kompatibilitetsreglene som en liten, gjennomgått datafil per modell.

## 5. Anbefaling
1. Behold regler og data som eneste kilde til kompatibilitet, pris og rangering.
2. Bruk KI til fritekst og forklaring, med fast svarformat og sjekk i serveren.
3. Standardiser forklaringene (fast tekst) og la KI bare personliggjøre.
4. Avklar med Elefun: nivådefinisjoner, hvem som eier koblingsdata, og hvordan produktdata skal oppdateres.
