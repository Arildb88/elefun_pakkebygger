# Pakkekonsulent – lokal test

Ruten `/assistent` viser en regelbasert test av pakkeforslag fra katalogen.

## Hva testen gjør

- Leser produktkatalogen som allerede brukes av pakkebyggeren.
- Tar inn modell, budsjett, erfaringsnivå, mottakergruppe og en kort behovstekst.
- Lager pakker kun fra relasjoner i `data/model-accessories.json`.
- Bruker `evaluatePackage` som siste kontroll; ukjente og ikke kompatible forslag filtreres bort.
- Lar en fagperson markere forslaget godkjent eller avvist i nettleserøkten. Dette er bare en UI-demonstrasjon; ingen godkjenning lagres eller publiseres.

## Kjør lokalt

Bruk samme oppstart som resten av prosjektet:

```sh
pnpm install
pnpm dev
```

Åpne `/assistent` i utviklingsserveren. Testen trenger ingen API-nøkkel, ekstern AI-tjeneste eller nedlasting av en modell.

## Avgrensning

Dette er med vilje ikke en språkmodell. Tekstfeltet gir kontekst og kan inneholde et budsjett, men forslaget bygges deterministisk fra godkjente kompatibilitetsregler. Siden tester derfor først dataflyt, pakkeutvelgelse, budsjett og godkjenningssteg. En senere lokal LLM kan brukes til å tolke fritekst og formulere forklaringer, men bør ikke få myndighet til å avgjøre kompatibilitet eller publisere pakker. Kontroller priser og produktdata før reell bruk.
