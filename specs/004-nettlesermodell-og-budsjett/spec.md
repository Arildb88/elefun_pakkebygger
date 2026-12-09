# 004 – Språkmodell i nettleseren og budsjett som absolutt grense

Status: utkast, ikke godkjent av gruppa.

## Mål
Pakkekonsulenten (`/assistent`) skal kunne kjøre på en Synology DS220+ (2 kjerner) uten at serveren kjører språkmodellen. Modellen lastes ned til og kjøres på kundens egen maskin. Budsjettet kunden oppgir er en absolutt øvre grense: kunden får aldri foreslått en pakke som koster mer.

Utenfor scope: kundens egen Ollama-installasjon, delte utkast mellom maskiner, endringer i kompatibilitetsreglene.

## Funksjonelle krav
- FR-01: Budsjettet er en absolutt øvre grense. Ingen pakke med totalpris over budsjettet foreslås eller vises som alternativ i utkastet.
- FR-02: Finnes ingen kompatibel pakke innenfor budsjettet, varsles kunden tydelig. Varselet viser laveste totalpris for valgt kategori og underkategori, med en knapp som viser den rimeligste pakken (deler, priser, kompatibilitetsstatus) og en knapp som bruker denne prisen som nytt budsjett. Språkmodellen brukes ikke i dette tilfellet.
- FR-03: Språkmodellen kjører i kundens nettleser (WebGPU). Serveren kjører og leverer ingen modell. Modellfilene hentes fra modellens offentlige nedlastingskilde (Hugging Face).
- FR-04: Før nedlasting får kunden vite modellens omtrentlige størrelse og at den kjører lokalt på maskinen, og må selv starte nedlastingen. Fremdrift vises. Modellen lagres i nettleseren og lastes ikke ned på nytt ved neste besøk.
- FR-05: Mangler nettleseren sikker tilkobling (HTTPS) eller WebAssembly, får kunden en forklaring på norsk. Pakker innenfor budsjettet kan likevel vises uten AI-tekst.
- FR-06: Språkmodellen velger kun blant pakke-ID-er som serveren har kontrollert. Svar med ukjent ID, pakke over budsjettet eller manglende tittel/begrunnelse avvises.
- FR-07: Kompatibilitet avgjøres fortsatt bare i `lib/compatibility.ts`. Priser kommer bare fra katalogdata.
- FR-08: Budsjettet kan være et hvilket som helst helt kronebeløp (f.eks. 5 000 kr).
- FR-09: Hver pakke innenfor budsjettet kan legges i demo-handlevognen fra pakkekonsulenten (utkastet og listen uten AI-tekst) og fra godkjenningssiden. Pakken legges inn uten pakkerabatt.
- FR-10: Pakker som vises uten AI-tekst kan sendes til godkjenning som utkast uten språkmodell. Utkastet merkes «Uten språkmodell», og alternativene er de samme pakkene innenfor budsjettet.
- FR-11: Rimeligste pakke over budsjettet (FR-02) kan ikke legges i handlevogn eller sendes til godkjenning direkte; kunden bruker «Bruk … kr som budsjett».
- FR-12: Pakkelister viser de 3 pakkene som ligger nærmest budsjettet (høyest totalpris innenfor budsjettet) øverst. Knappen «Vis flere pakker» viser 3 til om gangen. Pakkealternativene på godkjenningssiden har samme rekkefølge.
- FR-13: Pakkekonsulenten og godkjenningssiden følger DESIGN.md: grønt bare på «Legg i handlevogn», gult på hovedhandlingen, rolige nøytraler, varsler i warn-fargene, ingen etiketter over overskrifter, priser i Play med tabelltall.
- FR-14: Har nettleseren ikke WebGPU (f.eks. en rimelig bærbar PC uten egnet grafikkort), kjører språkmodellen på prosessoren (CPU) med WebAssembly (wllama/llama.cpp). Kunden får vite at det går tregere (ofte 1–2 minutter). Kunden kan også velge CPU-modellen selv om WebGPU finnes. CPU-modellen tvinges med JSON-skjema til å svare med en av de tillatte pakke-ID-ene.
- FR-15: For å bruke flere CPU-kjerner sender serveren `Cross-Origin-Opener-Policy: same-origin` og `Cross-Origin-Embedder-Policy: require-corp` bare på `/assistent`. Uten disse kjører CPU-modellen med én tråd.

## Akseptansekriterier
- AC-01: Gitt budsjett 100 kr i en kategori der rimeligste pakke koster mer, når kunden ber om forslag, så vises varsel med laveste pris, og språkmodellen kalles ikke.
- AC-02: Gitt varselet i AC-01, når kunden trykker «Vis rimeligste pakke», så vises delene, prisene og totalprisen som tilsvarer laveste pris.
- AC-03: Gitt varselet i AC-01, når kunden trykker «Bruk … kr som budsjett», så settes budsjettet til laveste pris og et forslag lages.
- AC-04: Gitt et budsjett der minst én pakke passer, så har alle alternativer i utkastet totalpris ≤ budsjettet.
- AC-05: Gitt en nettleser uten sikker tilkobling (HTTPS) eller uten WebAssembly, så vises en norsk forklaring, og ingen nedlasting starter. (Uten WebGPU gjelder AC-12.)
- AC-06: Gitt at modellen er lastet ned én gang, når siden lastes på nytt, så lastes modellen fra nettleserens lager uten ny nedlasting.
- AC-07: Docker Compose-oppsettet starter bare webappen, ingen Ollama-tjeneste.
- AC-08: Gitt budsjettfeltet, når kunden skriver 5000, så godtar skjemaet verdien.
- AC-09: Gitt et AI-utkast eller en pakke i listen uten AI-tekst, når kunden trykker «Legg pakken i handlevogn», så ligger pakken med alle deler og samme totalpris i handlevognen.
- AC-10: Gitt pakker uten AI-tekst, når kunden trykker «Send til godkjenning», så vises utkastet på godkjenningssiden med valgt pakke og status «Venter på godkjenning».
- AC-11: Gitt budsjett 20 000 kr for bil (12 pakker), så vises 3 pakker, den dyreste innenfor budsjettet øverst. Når kunden trykker «Vis flere pakker», vises 6.
- AC-12: Gitt en nettleser uten WebGPU over HTTPS, så tilbys CPU-modellen (ca. 0,4 GB), og et forslag kan lages uten grafikkort.
- AC-13: Gitt `/assistent`, så har svaret COOP/COEP-headerne. Gitt `/` eller en produktside, så har svaret dem ikke.

## Beslutninger gruppa må ta stilling til
1. Kunden laster ned 0,4–1 GB fra Hugging Face. Ingen kundetekst sendes dit, men nedlastingen avslører IP-adressen for Hugging Face.
2. Små modeller (0,5B/1,5B) skriver svakere norsk. Begrunnelsen må fortsatt gjennomgås manuelt på godkjenningssiden.
3. WebGPU krever nyere nettleser (Chrome/Edge 113+, Safari 26, nyere Firefox på Windows) og HTTPS.
