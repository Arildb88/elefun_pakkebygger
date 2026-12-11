# 006 – Opprydding i pakkekonsulenten: riktig modelltype, tre rangerte pakker, enkelt språk

Status: utkast, ikke godkjent av gruppa. Endrer visningen fra 004 (FR-12, AC-11).

## Mål
Kunden skriver «monstertruck» i «Beskriv behovet» og får monstertrucker. Kunden får alltid tre pakker, tydelig rangert som 1.-, 2.- og 3.-plass, og språket er skrevet for en som kjøper RC for første gang.

## Funnet årsak
Beskrivelsen gikk bare til språkmodellen. Bare underkategori-menyen filtrerte pakkene, og med «Alle» valgte modellen blant én pakke per modell. Sortimentet har i dag én monstertruck (ARRMA Mini Kraton 72438, 3 795 kr), så en «kraftigere modell» finnes ikke i katalogen. Vi finner ikke opp modeller (constitution 1).

## Funksjonelle krav
- FR-01: Står underkategorien på «Alle», og beskrivelsen nevner en kjent type (f.eks. «monstertruck», «monster truck», «kraton», «crawler», «buggy», «truggy», «whoop», «freestyle»), brukes den typen som underkategori. Menyvalget går alltid foran teksten. Gjelder både `/api/pakkekonsulent` og `/api/pakkeforslag`.
- FR-02: Kunden får høyst tre pakker, alle innenfor budsjettet (FR-01 i 004 gjelder). Rekkefølgen er 1., 2. og 3. plass. Rangering: pakker som oppfyller batteriønsket (FR-25 i 004) først, så fullt kontrollerte før pakker med forbehold (FR-19 i 004), og så laveste pris først. Uten andre ønsker er pakkene altså de rimeligste som passer.
- FR-03: Pakkene er helst tre ulike modeller. Finnes det færre enn tre modeller i typen, fylles det opp med andre pakker i typen (f.eks. et annet batteri), og til slutt med de rimeligste pakkene i samme kategori. Pakker fra den typen kunden ba om står alltid foran. Når det er fylt opp med andre typer, står det en kort forklaring over listen, f.eks. «Vi har bare 1 monstertruck-pakke innenfor budsjettet. De andre er de nærmeste alternativene.»
- FR-04: Hvert kort er merket «1. plass – best for deg», «2. plass» eller «3. plass». Plassen er tekst, ikke bare farge. Første plass har blå ramme. «Vis flere pakker» fjernes.
- FR-05: Språkmodellen skriver bare begrunnelsen for 1. plass. Rangeringen og prisene kommer fra serveren (FR-24 i 004 gjelder uendret). Uten språkmodell vises de tre pakkene uten begrunnelse.
- FR-06: Kundeteksten på `/assistent` og pakkekortene er på enkelt bokmål for nybegynnere: korte setninger, ingen fagord uten forklaring (f.eks. «3S», «RTR», «LiPo», «lader» forklares eller byttes ut), og ingen interne ord som «kandidat», «språkmodell» eller «kompatibilitet» i kundevendt tekst der et hverdagsord finnes. Det gjelder også ledeteksten til språkmodellen.
- FR-07: Adminsiden viser de tre pakkene i samme rekkefølge som kunden så dem.

- FR-08: Rangeringen tar hensyn til «Erfaring med RC». Modeller Elefun-katalogen merker for kundens nivå (`experience:beginner` for «Nybegynner», `experience:experienced` for «Erfaren») rangeres foran andre; «Litt erfaring» snevrer ikke inn. Nivå kommer etter batteriønsket og før forbehold og pris.
- FR-09: Beskrivelsen kan også peke ut type i andre kategorier: «fly langt», «rekkevidde» og «long range» gir Long range (FPV); «warbird» og «skala» gir Skala-/warbirdfly. Er det ingen pakker i typen innenfor budsjettet, vises laveste pris for typen (ikke en annen type).

## Akseptansekriterier
- AC-01: Gitt «monstertruck» i beskrivelsen, underkategori «Alle», kategori RC-bil og budsjett 5 000 kr, så er 1. plass pakken med ARRMA Mini Kraton.
- AC-02: Gitt AC-01, så er det tre pakker, 2. og 3. plass er andre RC-bil-pakker innenfor budsjettet, og en forklaring sier at bare én monstertruck finnes.
- AC-03: Gitt underkategori «Crawler» i menyen og «monstertruck» i teksten, så vinner menyen.
- AC-04: Gitt et budsjett der minst tre modeller passer, så er det tre ulike modeller i stigende pris (etter batteriønske og forbehold, jf. FR-02).
- AC-05: Ingen pakke koster mer enn budsjettet.
- AC-06: Gitt «Finn pakker», så har kortene teksten «1. plass», «2. plass» og «3. plass», og ingen «Vis flere pakker».
- AC-07: Gitt batteriønsket «4 batterier» sammen med «monstertruck», så beholder pakkene batteriantall og totalpris (FR-24 i 004).
- AC-08: Gitt kundesiden, så finnes ikke ordene «kandidat», «CONDITIONAL» eller «RULE_DERIVED» i teksten kunden ser.
- AC-09: Gitt FPV-drone, «Jeg vil fly langt», nivå Erfaren og budsjett 20 000 kr, så er 1. plass iFlight CineLR (ikke en whoop). Gitt budsjett 5 000 kr, så vises over-budsjett-varselet med laveste pris for Long range.
- AC-10: Gitt nivå Nybegynner, så er alle tre pakker laget for nybegynnere; gitt Erfaren, for erfarne.
