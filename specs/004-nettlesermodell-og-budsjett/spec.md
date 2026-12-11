# 004 – Språkmodell i nettleseren og budsjett som absolutt grense

Status: utkast, ikke godkjent av gruppa.

## Mål
Pakkekonsulenten (`/assistent`) skal kunne kjøre på en Synology DS220+ (2 kjerner) uten at serveren kjører språkmodellen. Modellen lastes ned til og kjøres på kundens egen maskin. Budsjettet kunden oppgir er en absolutt øvre grense: kunden får aldri foreslått en pakke som koster mer.

Utenfor scope: kundens egen Ollama-installasjon, innlogging i appen (tilgangen styres av HTTPS-innloggingen i proxyen), endringer i kompatibilitetsreglene.

## Funksjonelle krav
- FR-01: Budsjettet er en absolutt øvre grense. Ingen pakke med totalpris over budsjettet foreslås eller vises som alternativ i utkastet.
- FR-02: Finnes ingen kompatibel pakke innenfor budsjettet, varsles kunden tydelig. Varselet viser laveste totalpris for valgt kategori og underkategori, med en knapp som viser den rimeligste pakken (deler, priser, kompatibilitetsstatus) og en knapp som bruker denne prisen som nytt budsjett. Språkmodellen brukes ikke i dette tilfellet.
- FR-03: Språkmodellen kjører i kundens nettleser (WebGPU). Serveren kjører og leverer ingen modell. Modellfilene hentes fra modellens offentlige nedlastingskilde (Hugging Face).
- FR-04: Før nedlasting får kunden vite modellens omtrentlige størrelse og at den kjører lokalt på maskinen, og må selv starte nedlastingen. Fremdrift vises. Modellen lagres i nettleseren og lastes ikke ned på nytt ved neste besøk.
- FR-05: Mangler nettleseren sikker tilkobling (HTTPS) eller WebAssembly, får kunden en forklaring på norsk. Pakker innenfor budsjettet kan likevel vises uten AI-tekst.
- FR-06: Språkmodellen velger kun blant pakke-ID-er som serveren har kontrollert. Svar med ukjent ID, pakke over budsjettet eller manglende tittel/begrunnelse avvises.
- FR-07: Kompatibilitet avgjøres fortsatt bare i `lib/compatibility.ts`. Priser kommer bare fra katalogdata.
- FR-08: Budsjettet kan være et hvilket som helst helt kronebeløp (f.eks. 5 000 kr).
- FR-09: Hver pakke innenfor budsjettet kan legges i demo-handlevognen fra pakkekonsulenten (AI-forslaget og listen uten AI-tekst). Pakken legges inn uten pakkerabatt. Adminsiden har ingen handlevognknapp.
- FR-10: AI-forslag lagres automatisk som utkast for intern kvalitetskontroll (på serveren, FR-17). Kunden ser ingen godkjenningssteg, knapper eller statuser. (Erstatter «Send til godkjenning» fra T-05.)
- FR-11: Rimeligste pakke over budsjettet (FR-02) kan ikke legges i handlevogn direkte; kunden bruker «Bruk … kr som budsjett».
- FR-12: Pakkelister viser de 3 pakkene som ligger nærmest budsjettet (høyest totalpris innenfor budsjettet) øverst. Knappen «Vis flere pakker» viser 3 til om gangen. Pakkealternativene på adminsiden har samme rekkefølge.
- FR-13: Pakkekonsulenten og adminsiden følger DESIGN.md: grønt bare på «Legg i handlevogn», gult på hovedhandlingen, rolige nøytraler, varsler i warn-fargene, ingen etiketter over overskrifter, priser i Play med tabelltall.
- FR-14: Har nettleseren ikke WebGPU (f.eks. en rimelig bærbar PC uten egnet grafikkort), kjører språkmodellen på prosessoren (CPU) med WebAssembly (wllama/llama.cpp). Kunden får vite at det går tregere (ofte 1–2 minutter). Kunden kan også velge CPU-modellen selv om WebGPU finnes. CPU-modellen tvinges med JSON-skjema til å svare med en av de tillatte pakke-ID-ene.
- FR-15: For å bruke flere CPU-kjerner sender serveren `Cross-Origin-Opener-Policy: same-origin` og `Cross-Origin-Embedder-Policy: require-corp` bare på `/assistent`. Uten disse kjører CPU-modellen med én tråd.
- FR-16: Kundesiden og adminsiden er atskilt. Kundesiden (`/assistent`) viser bare skjema, AI-modell, pakker og handlevogn. Adminsiden (`/admin/pakkeforslag`) er merket som intern side, viser utkastene med godkjenn/avvis/slett og redigering, og lenkes ikke fra kundesidene eller bunnmenyen. Den gamle adressen `/assistent/godkjenning` finnes ikke lenger.
- FR-17: Ferdige pakker lagres på serveren (NAS) i SQLite-databasen (D1 lokalt i wrangler, i volumet `wrangler-state`), ikke i kundens nettleser. Det gjelder hvert AI-forslag og hver pakke kunden legger i handlevognen fra pakkekonsulenten. Legges AI-forslagets pakke i handlevognen, merkes det samme utkastet «lagt i handlevogn» i stedet for å lage en ny rad. Adminsiden leser og endrer utkastene via serveren, så de vises uansett hvilken maskin kunden brukte. Pakker fra pakkebyggeren på forsiden lagres ikke.
- FR-18: Serveren stoler ikke på pakke og pris fra nettleseren. Ved lagring regner den ut pakkene innenfor budsjettet på nytt fra katalogen (`lib/compatibility.ts`) og lagrer bare en pakke-ID som finnes blant dem. Tittel og begrunnelse kortes ned (120 / 1000 tegn).
- FR-19: Pakkekonsulenten tar med pakker med status `CONDITIONAL` (passer med forbehold), ikke bare `CONFIRMED` og `RULE_DERIVED`. `UNKNOWN` og `INCOMPATIBLE` tas aldri med. En betinget pakke vises med varselmerket «Passer med forbehold» og forbeholdene synlige på pakkekortet (ikke skjult under «Se innhold»), både for kunden og på adminsiden. I lister kommer fullt kontrollerte pakker først, deretter betingede, hver gruppe nærmest budsjettet først. Språkmodellen får vite hvilke pakker som har forbehold, foretrekker kontrollerte pakker når de passer like godt, og må nevne i begrunnelsen at kunden må sjekke forbeholdene. Budsjettet er fortsatt en absolutt grense (FR-01).
- FR-20: EMAX Tinyhawk III Plus (61677) er en whoop, ikke en 5-tommers freestyle-drone. Elefun beskriver den som «Analog freestyle-whoop» med to 1S 650 mAh-batterier ([kilde](https://www.elefun.no/vare-61677/fpv-race-drone-emax-tinyhawk-iii-plus-freestyle-bnf-analog-elrs)). Den klassifiseres som whoop i katalogen og i `data/fpv-specs.json`, og vises under Whoop. Freestyle betyr 5-tommers.
- FR-21: Flere FPV-modeller, alle hentet fra Elefuns produktsider med pris, ID, bilde og kildelenke (lest 9. desember 2026): BETAFPV Air65 II (73853, whoop), iFlight Nazgul DC5 Eco V1.1 O4 HD (67561, freestyle) og Happymodel Mobula7 O4 Micro 2S (75066, whoop). Tilbehøret er batterier og kabel Elefun selger og anbefaler for modellene. Åpne punkter i kildene blir forbehold (FR-19). Ikke lagt til: Mobula7 Analog 1S (58029, batterikontakt ikke oppgitt), Mobula7 O4 68567 og Cinelog30 V2 73642 (utgått hos Elefun).
- FR-22: Retting av to eksisterende FPV-oppsett. (a) BETAFPV Air75 II (73850) bruker VIFLY-ladebrettet (61728). Ifølge [Elefun](https://www.elefun.no/vare-61728/lader-lipo-vifly-whoop-series-charging-board-1s) kobles brettet til en lader med balanseledning og XT60-kabel, og den laderen er ikke i pakken. Det blir et forbehold, så pakken er `CONDITIONAL`, som Air65 II. (b) iFlight Nazgul Evoque F5 (70433): Elefun anbefaler 6S 1300–1500 mAh. 6S 2200 mAh (72405), som [Elefun](https://www.elefun.no/vare-72405/batteri-lipo-6s-2200mah-150c-gens-ace-tattu-r-line-5-xt60) beskriver som «perfekt for 7\" droner», fjernes fra dronen og erstattes med Tattu R-Line 5.0 6S 1480 mAh (67444).
- FR-23: Kunden kan oppgi antall batterier og/eller ønsket flytid (kjøretid for biler) totalt, i to valgfrie felt eller i «Beskriv behovet» (f.eks. «4 batterier», «30 min flytid», «1 time»). Feltene går foran teksten. Grenser: 1–20 batterier, 1–300 minutter.
- FR-24: Serveren regner ut antall batterier per pakke, ikke språkmodellen. Antall batterier → så mange batterier (rundet opp til hele sett når modellen bruker flere batterier samtidig). Flytid → antall flyvninger = ønsket tid ÷ anslått tid per batterisett, rundet opp. Anslått tid kommer fra `lib/flight-time.ts` (FPV: oppgitt/beregnet flytid, bil: beregnet kjøretid). Er batteriet en flerpakning («4pk», «5-Pack»), kjøpes nok pakninger til å dekke antallet. Er begge oppgitt, brukes det som gir flest batterier. Prisen og budsjettgrensen (FR-01) gjelder hele pakken med alle batteriene.
- FR-25: Kan tiden ikke anslås (modellen mangler data), eller følger batteriet med modellen uten et dokumentert ekstrabatteri, får pakken ett batterisett og en synlig merknad om hvorfor. Ingen flytid gjettes. Slike pakker vises etter pakkene som oppfyller ønsket. Laveste pris og «Vis rimeligste pakke» (FR-02) gjelder den rimeligste pakken som oppfyller ønsket. Kan ønsket oppfylles, men ingen slik pakke er innenfor budsjettet, vises over-budsjett-varselet med denne prisen, ikke pakker som ikke oppfyller ønsket. Kan ingen pakke oppfylle ønsket, brukes den rimeligste pakken med merknad.
- FR-26: Pakkekortet viser antall batterier og anslått total tid («anslått») når kunden har bedt om det. Språkmodellen får tallene og skal bare gjengi dem, ikke regne selv.

## Akseptansekriterier
- AC-01: Gitt budsjett 100 kr i en kategori der rimeligste pakke koster mer, når kunden ber om forslag, så vises varsel med laveste pris, og språkmodellen kalles ikke.
- AC-02: Gitt varselet i AC-01, når kunden trykker «Vis rimeligste pakke», så vises delene, prisene og totalprisen som tilsvarer laveste pris.
- AC-03: Gitt varselet i AC-01, når kunden trykker «Bruk … kr som budsjett», så settes budsjettet til laveste pris og et forslag lages.
- AC-04: Gitt et budsjett der minst én pakke passer, så har alle alternativer i utkastet totalpris ≤ budsjettet.
- AC-05: Gitt en nettleser uten sikker tilkobling (HTTPS) eller uten WebAssembly, så vises en norsk forklaring, og ingen nedlasting starter. (Uten WebGPU gjelder AC-12.)
- AC-06: Gitt at modellen er lastet ned én gang, når siden lastes på nytt, så lastes modellen fra nettleserens lager uten ny nedlasting.
- AC-07: Docker Compose-oppsettet starter bare webappen, ingen Ollama-tjeneste.
- AC-08: Gitt budsjettfeltet, når kunden skriver 5000, så godtar skjemaet verdien.
- AC-09: Gitt et AI-forslag eller en pakke i listen uten AI-tekst, når kunden trykker «Legg pakken i handlevogn», så ligger pakken med alle deler og samme totalpris i handlevognen.
- AC-10: Gitt at kunden har fått et AI-forslag på én maskin, så vises utkastet på adminsiden på en annen maskin med valgt pakke og status «Venter på godkjenning», uten at kundesiden har nevnt godkjenning.
- AC-11: Gitt budsjett 20 000 kr for bil (12 pakker), så vises 3 pakker, den dyreste innenfor budsjettet øverst. Når kunden trykker «Vis flere pakker», vises 6.
- AC-12: Gitt en nettleser uten WebGPU over HTTPS, så tilbys CPU-modellen (ca. 0,4 GB), og et forslag kan lages uten grafikkort.
- AC-13: Gitt `/assistent`, så har svaret COOP/COEP-headerne. Gitt `/`, en produktside eller adminsiden, så har svaret dem ikke.
- AC-14: Gitt kundesiden `/assistent` og bunnmenyen, så finnes ingen lenke, knapp eller tekst om godkjenning. Gitt adminsiden, så finnes ingen «Legg pakken i handlevogn».
- AC-15: Gitt at kunden legger en pakke uten AI-tekst i handlevognen, så vises den på adminsiden som «Lagt i handlevogn» med kundens valg og pakkens deler. Gitt at kunden legger AI-forslagets pakke i handlevognen, så har adminsiden fortsatt ett utkast, merket «Lagt i handlevogn».
- AC-16: Gitt en lagringsforespørsel med en pakke-ID som ikke finnes innenfor budsjettet, så avviser serveren den (422), og ingenting lagres.
- AC-17: Gitt at containeren bygges på nytt, så finnes de lagrede utkastene fortsatt.
- AC-18: Gitt FPV-drone + Freestyle og et budsjett over rimeligste freestyle-pakke, så vises pakker merket «Passer med forbehold» med forbeholdene synlige, og ingen pakke over budsjettet.
- AC-20: Gitt FPV-drone + Freestyle, så finnes ingen Tinyhawk-pakke. Gitt Whoop, så finnes Tinyhawk III Plus.
- AC-21: Gitt FPV-drone + Freestyle, så finnes pakker med Nazgul DC5 Eco. Gitt Whoop, så finnes pakker med Air65 II og Mobula7 O4. Alle har bare deler fra katalogen og priser fra Elefun.
- AC-23: Gitt Air75 II og «30 min flytid» (7,5 min per batteri oppgitt av Elefun), så har pakken minst 4 batterier, dvs. én 4-pakning, og totalprisen inkluderer dem.
- AC-24: Gitt «4 batterier» for en bil med ett batteri, så har pakken 4 batterier. Gitt en modell med to batterier samtidig og «3 batterier», så har pakken 4.
- AC-25: Gitt ønsket tid for en modell uten flytidsdata, så har pakken ett batterisett og merknaden «kan ikke anslås».
- AC-26: Gitt budsjett som bare dekker pakken med ett batteri, men ikke med ønsket antall, så vises over-budsjett-varselet med minstepris for pakken med ønsket antall.
- AC-27: Gitt FPV + Whoop, «30 min» og budsjett 100 kr, så er rimeligste pakke en med ekstra batterier (ikke Tinyhawk Lite med medfølgende batteri), og laveste pris inkluderer batteriene. Gitt budsjett som bare dekker Tinyhawk Lite, så vises over-budsjett-varselet.
- AC-19: Gitt en liste med både kontrollerte og betingede pakker, så kommer de kontrollerte først. (Etter FR-22 har alle FPV-pakker forbehold.)
- AC-22: Gitt Air75 II, så er pakken «Passer med forbehold» med ladebrett-forbeholdet. Gitt Nazgul Evoque F5, så har alle batterivalg 1300–1500 mAh.

## Beslutninger gruppa må ta stilling til
1. Kunden laster ned 0,4–1 GB fra Hugging Face. Ingen kundetekst sendes dit, men nedlastingen avslører IP-adressen for Hugging Face.
2. Små modeller (0,5B/1,5B) skriver svakere norsk. Begrunnelsen må fortsatt gjennomgås manuelt på adminsiden.
3. Kundens egen tekst («Beskriv behovet»), budsjett og valg lagres på NAS-en uten navn eller kontaktinfo. Gruppa må avgjøre hvor lenge de beholdes; adminsiden kan slette dem.
4. WebGPU krever nyere nettleser (Chrome/Edge 113+, Safari 26, nyere Firefox på Windows) og HTTPS.
