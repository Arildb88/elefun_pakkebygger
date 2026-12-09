# Elefun Pakkebygger 

Prototype for å bygge kompatible RC-pakker med biler, båter, batterier og ladere.

## Kom i gang første gang (Windows PowerShell)

Du trenger Git og Node.js `>=22.13.0`. Sjekk Node-versjonen med `node --version`. Installer eller oppdater Node.js hvis versjonen er eldre.

Åpne PowerShell-terminalen i Visual Studio Code, og kjør:

```powershell
git clone https://github.com/Arildb88/elefun_pakkebygger.git
cd elefun_pakkebygger
corepack pnpm install
corepack pnpm dev
```

Når serveren viser at den kjører, åpne adressen som står i terminalen. Utviklingsserveren starter vanligvis på [http://localhost:5173](http://localhost:5173). La terminalen stå åpen mens du bruker nettsiden. Stopp serveren med `Ctrl+C`.

Prosjektet bruker pnpm og låser pakkebehandleren til versjonen i `package.json`. Bruk derfor `corepack pnpm install` ved første installasjon (ikke `npm install`), og ikke kjør `pnpm self-update` gjennom Corepack.

Hvis du allerede har klonet prosjektet, hopp over `git clone` og bruk `cd` til prosjektmappen før installasjon. Hvis installasjonen er ferdig fra før, kan du starte nettsiden direkte med `corepack pnpm dev`.

Ved lokal innlogging i utviklingsmiljøet kan du bruke `seedy@sites.test`.

## Lokal AI-test med pakkeforslag

AI-testen ligger i grenen `feat/004-nettlesermodell-og-budsjett`. Språkmodellen kjører i nettleseren din, på grafikkortet (WebGPU) eller prosessoren, ikke på serveren. Det eldre Ollama-oppsettet ligger i `feature/lokal-pakkekonsulent-test`. Hent grenen én gang:

```sh
git fetch origin
git switch --track origin/feat/004-nettlesermodell-og-budsjett
```

Start webappen med `corepack pnpm dev` og åpne `http://localhost:5173/assistent`, eller med Docker:

```sh
docker compose up -d --build
```

Første gang trykker du «Last ned modell» på siden (ca. 0,4 GB, lagres i nettleseren). Se [README-local-package-assistant.md](README-local-package-assistant.md) for nettleserkrav. Med Docker åpner du:

- Pakkekonsulenten: [http://localhost:18085/assistent](http://localhost:18085/assistent)
- Admin (AI-forslag og handlevognpakker, ikke lenket fra kundesidene): [http://localhost:18085/admin/pakkeforslag](http://localhost:18085/admin/pakkeforslag)

For installasjon på en Docker-server og tilgang fra andre PC-er, se [Docker-serverveiledningen](DOCKER_SERVER_SETUP.md). localhost-adressene over fungerer bare på maskinen som kjører nettleseren.

AI-forslag og handlevognpakker fra pakkekonsulenten lagres på serveren (Docker-volumet `wrangler-state`) og vises på adminsiden. Godkjenning publiserer ikke pakken og legger den ikke inn i pakkegeneratoren. Stopp tjenestene med `docker compose down`.

## Funksjoner

- Elefun-inspirert grensesnitt med Elefun-logo/banner
- produkter lagret i Cloudflare D1/SQLite
- ekte eksempelmodeller fra Elefun og tydelig lenke til kilden
- batterifilter for kontakttype, celleantall og fysiske mål
- modellutvalg med bryter for nybegynner- og erfarennivå
- forklaring på hvorfor et batteri ikke passer
- automatisk beregning av pakkepris og antall batterier

Produktspesifikasjoner og lagerstatus er prototypedata og må verifiseres mot
Elefuns produktmaster før løsningen tas i produksjon.

## Datamodell

Tabellen `products` inneholder både modeller, batterier og ladere. Modeller
lagrer krav til kontakt, spenning, antall batterier, maksimal størrelse og nivåtagger for pakkebyggerens nybegynner-/erfarenfilter.
Batterier lagrer celleantall, kapasitet, kontakt og mål i millimeter.

---

# Teknisk starterinformasjon

A clean full-stack starter running on [vinext](https://github.com/cloudflare/vinext), with optional Cloudflare D1 and Drizzle support.

## Prerequisites

- Node.js `>=22.13.0`
- Portable: Windows, macOS, or Linux; no Bash required
- Managed Linux: managed Linux runtime with Bash, `flock`, `curl`, `sha256sum`, and GNU `timeout`
- Git is required only for publishing

## Sites Lifecycle

The Sites initializer copies the shared starter and selects managed-linux only when `SITES_MANAGED_LINUX_CONTAINER=1`; otherwise it selects portable. It saves the selection only in ignored `.sites-runtime/execution-profile.json`. Both profiles copy/configure first, then use the plugin's separate `install-dependencies.mjs` step to measure installation independently. Edit source under `app/` and follow the Sites skill for installation, preview, builds, and publishing.

Whenever reopening or moving a checkout, run `node <plugin-root>/scripts/configure-execution-profile.mjs` before project commands. Profile changes do not alter tracked source or require reinstalling otherwise-valid dependencies; restart an existing preview to use the new selection. Do not commit or upload `.sites-runtime/`.

This starter does not use `wrangler.jsonc`.

`install:ci` runs `npm ci` once against the shared lockfile, disables parent-workspace discovery, and includes required dev/optional dependencies despite production/omit settings. Sharp defaults to prebuilt binaries unless explicitly configured otherwise. Do not overlap installers.

- **Portable:** Preserve host HOME, npm cache, registry, proxy, temporary paths, retry/concurrency settings, and lifecycle-script policy. Use `--prefer-offline --no-audit --no-fund`.
- **Managed Linux:** Use the existing project-local HOME/cache/tmp setup and Linux install lock, tarball preflight, and timeout. Restore the image-seeded npm cache only when its lockfile hash matches; retain network fallback. Builds keep their existing timeout. These helpers are not invoked by the portable profile.

`scripts/sites-env.mjs` preserves the caller's HOME, npm cache, proxy, XDG, and temporary-directory configuration while defaulting Wrangler and Miniflare state to the checkout. If npm reports an unwritable cache, select a writable path with `npm_config_cache` for that install. The `dev` and `start` scripts also keep Wrangler logs inside the checkout. Generated `.sites-runtime/` and `.wrangler/` directories are disposable and ignored by Git.

On portable, `npm run dev` uses `vinext dev` with HMR, starting at port 5173. Vinext records the running server in ignored `.vinext/` state, rejects an ordinary duplicate launch, and recovers stale state after a stopped process; exactly simultaneous starts can race. Pass `--port <port>` or `--hostname <host>` after `npm run dev --` when needed; keep portable previews on loopback.

For browser QA on managed Linux, use `sites-preview start`. The project's dev script runs Vite and accepts the supervisor's `--host 0.0.0.0 --port 4173 --strictPort` arguments. The internal browser uses `http://terminal.local:4173/`; it is not a user-facing URL. The supervisor owns the preview lifecycle. The ignored local profile survives the supervisor's cleared process environment.

The portable profile simulates ChatGPT sign-in only for loopback development requests. Visit `/signin-with-chatgpt?return_to=/` to sign in as `local_seedy` (`seedy@sites.test`, display name `Seedy`) and `/signout-with-chatgpt?return_to=/` to sign out. The development cookie preserves that identity across server restarts. Mock auth is disabled in the managed-linux profile and is not included in production builds; hosted authentication remains dispatch-owned.

The Worker uses `vinext/server/fetch-handler`, including Vinext's config-aware image handling. After building, `npm start` runs that Worker locally through Wrangler on `127.0.0.1`, sharing `.wrangler/state` with dev preview and local D1 migrations; it does not deploy the site or simulate sign-in. Use the URL printed by the server. Pass `npm start -- --port <port>` to select a different built-preview port.

Local previews use Miniflare's placeholder `Request.cf` metadata without a network lookup. Set `CLOUDFLARE_CF_FETCH_ENABLED=true` to opt into fetching preview metadata; this setting does not change hosted request metadata.

Local tool usage metrics are disabled by default. Set `WRANGLER_SEND_METRICS=true` to opt in.

## Included Shape

- edit site code under `app/`
- `app/chatgpt-auth.ts` provides optional dispatch-owned ChatGPT sign-in helpers
- `.openai/hosting.json` declares optional Sites D1 and R2 bindings
- `vite.config.ts` simulates declared bindings for local development
- `db/index.ts` reads the D1 binding from the Cloudflare Worker environment
- `db/schema.ts` starts intentionally empty
- `@cloudflare/workers-types` provides Worker types; `cloudflare-env.d.ts` declares optional `DB`/`BUCKET` bindings—update these declarations if binding names change
- `examples/d1/` contains an optional D1 example surface
- `drizzle.config.ts` supports local migration generation when needed

## Workspace Auth Headers

Signed-in visitors receive both `oai-authenticated-user-id` and `oai-authenticated-user-email`. Private Sites require every visitor to sign in; public Sites may also have anonymous visitors, for whom neither header is present.

The user ID is stable for the same user on the same Site and different across Sites. Use it as the durable user key; use email and name for display or contact purposes.

SIWC-authenticated workspace sites may also receive `oai-authenticated-user-full-name` when the user's SIWC profile has a non-empty `name` claim. The full-name value is percent-encoded UTF-8 and is accompanied by `oai-authenticated-user-full-name-encoding: percent-encoded-utf-8`.

Treat the full name as optional and fall back to email when it is absent:

```tsx
import { headers } from "next/headers";

export default async function Home() {
  const requestHeaders = await headers();
  const userId = requestHeaders.get("oai-authenticated-user-id");
  const email = requestHeaders.get("oai-authenticated-user-email");
  const encodedFullName = requestHeaders.get("oai-authenticated-user-full-name");
  const fullName =
    encodedFullName &&
    requestHeaders.get("oai-authenticated-user-full-name-encoding") ===
      "percent-encoded-utf-8"
      ? decodeURIComponent(encodedFullName)
      : null;

  const displayName = fullName ?? email;
  // ...
}
```

## Optional Dispatch-Owned ChatGPT Sign-In

Import the ready-to-use helpers from `app/chatgpt-auth.ts` when the site needs optional or required ChatGPT sign-in:

- Use `getChatGPTUser()` for optional signed-in UI.
- Use the returned `userId` as the stable user key for user-owned records; do not use email as a durable identifier.
- Use `requireChatGPTUser(returnTo)` for server-rendered pages that should send anonymous visitors through Sign in with ChatGPT.
- In a Server Component, start sign-in with `<a href={chatGPTSignInPath(returnTo)} target="_top">`. The auth helper module is server-only; do not import it into a Client Component.
- Do not use `fetch`, XHR, a client-side router, or a framework link that can prefetch the sign-in route. SIWC must start as a top-level navigation.
- Never request the AuthAPI authorization endpoint directly. The dispatch-owned `/signin-with-chatgpt` route must start the SIWC flow.
- Use `chatGPTSignOutPath(returnTo)` for browser sign-out links or actions.
- Pass a same-origin relative `returnTo` path for the destination after sign-in or sign-out. The helper validates and safely encodes it.
- Mark protected pages with `export const dynamic = "force-dynamic"` because they depend on per-request identity headers.

Dispatch owns `/signin-with-chatgpt`, `/signout-with-chatgpt`, `/callback`, the OAuth cookies, and identity header injection. Do not implement app routes for those reserved paths. Routes that do not import and call the helper remain anonymous-compatible.

SIWC establishes identity only; it does not prove workspace membership. Use the Sites hosting platform's access policy controls for workspace-wide restrictions, or enforce explicit server-side membership or allowlist checks.

Use SIWC for account pages, user-specific dashboards, saved records, and write actions tied to the current ChatGPT user. Leave public content anonymous.

## Local D1 migrations

For a D1-backed local preview, generate SQL with `npm run db:generate`. Build once through the Sites skill's build entrypoint (or `npm run build` for standalone use) to generate `dist/server/wrangler.json`, rebuilding if bindings change. From the project root, apply each pending migration in order:

```sh
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_example.sql
```

Replace the filename with the pending migration and `DB` with your D1 binding name if different. Use `.wrangler/state`, not `.wrangler/state/v3`; Wrangler adds the versioned directories. Do not replay migrations already applied locally. This updates only the preview database; publishing applies production migrations separately.

## Diagnostic Commands

- `npm run install:ci`: perform the one locked dependency install
- `npm run dev`: start the Vite/Vinext development server
- `npm run build`: build the deployable Sites artifact
- `npm run start`: preview the built Worker locally with D1/R2 support
- `npm run db:generate`: generate Drizzle migrations after schema changes

When using the Sites plugin, follow its skill instructions for installation, builds, and publishing. These npm commands remain available for standalone use.

The portable build runs Vinext directly without a host `timeout` command. The managed-linux build uses `scripts/build-verified.sh` and its existing `SITES_BUILD_TIMEOUT` setting.

## Learn More

- [vinext Documentation](https://github.com/cloudflare/vinext)
- [Drizzle D1 Guide](https://orm.drizzle.team/docs/get-started/d1-new)

## Katalog og pakkebygger – oktober 2026

Utvalget inneholder nå ni elektrobiler (buggy/truggy), fem elektrobåter, fem kameradroner og fem elektrofly (warbirds). Alle fire modellkategoriene kan filtreres etter erfaringsnivå: nybegynner eller erfaren. Nivåene er kuraterte demotagger basert på ytelse, medfølgende utstyr, stabiliserings-/hjelpemoduser og dokumenterte krav til oppsett. Produktnavn, prisøyeblikksbilder og bilder er hentet fra Elefun. Prisene er ikke sanntidspriser, og prototypen påstår ikke live lagerstatus.

- `data/catalog-snapshot.json`: katalog og kilde-URL per produkt.
- `data/model-accessories.json`: gjennomgåtte modell–batteri–lader-koblinger med nødvendige kabler og forbehold.
- `lib/compatibility.ts`: matching og beregning av pakken, inkludert riktig antall batterier.
- `docs/research/elefun-sources.md`: kilder og vurderinger.
- `data/elefun-menu.json`: Elefuns ekte kategoritre (20 hovedkategorier, 774 kategorier) for megamenyen. Lenkene går til elefun.no. Oppdateres med `node scripts/scrape-elefun-menu.mjs`.
- `data/elefun-shelves.json`: et begrenset, ekte produktutvalg for `/sortiment`-sidene. Opptil 4 underkategorier per hovedkategori og 12 varer i hver, med varer på lager først og spredt på merker. Hentes med `node scripts/scrape-elefun-shelves.mjs` etter menyen. Bilbane og Solenergi mangler, fordi Elefun laster de produktene med JavaScript.

### Kompatibilitet for bilpakker

Første bilversjon vurderer bil, batteri, lader og sender-/mottakersett mot de gjennomgåtte koblingene i `data/model-accessories.json`. `lib/compatibility.ts` returnerer statusene `compatible`, `conditional`, `incompatible` eller `unknown`; ukjente radiooppsett merkes som ukjente og avvises som bekreftede pakker. Tester ligger i `tests/catalog.test.cjs`.

Dette er en regelbasert prototype med katalogøyeblikksbildet i dette repoet. Den er ikke koblet til Elefuns produksjonsdatabase eller en språkmodell. Strukturerte data og et godkjent Elefun-grensesnitt må på plass før løsningen kan gi anbefalinger fra hele den virkelige katalogen.

Kategorimeny, lokalt søk, prissortering, pakkedialog og demo-handlevogn fungerer lokalt. Demo-handlevognen bruker localStorage; ingen ordre sendes til Elefun. BNF/PNP-fly kan kreve sender/mottaker i tillegg, og dette opplyses i pakkedialogen.

Databasen oppdateres én gang per katalogrevisjon i én transaksjon (`D1.batch`). Kun tidligere kjente demovarer deaktiveres. Ved manglende D1 eller databasefeil vises kildeøyeblikksbildet; grensesnittet påstår derfor ikke at database er tilkoblet.

Kontroller: `node --test tests/catalog.test.cjs tests/elefun-menu.test.cjs`, `node node_modules/typescript/bin/tsc --noEmit`, `npm run build`.

Produktbildene hentes fra Elefuns egne bilde-URL-er. DJI 65W-laderen er teknisk kompatibel, men ikke lenger lagerført hos Elefun; historisk pris brukes eksplisitt bare for demo. Siden kan ikke brukes som en oppdatert kjøps- eller lageroversikt.
