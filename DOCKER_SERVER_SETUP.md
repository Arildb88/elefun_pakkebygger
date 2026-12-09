# Kjør pakkebyggeren på en Docker-server (f.eks. Synology DS220+)

Denne veiledningen viser hvordan du starter pakkebyggeren på en server eller NAS med Docker Compose, og hvordan du åpner nettsiden fra en annen PC.

Serveren kjører bare webappen. Språkmodellen i pakkekonsulenten kjører i hver kundes nettleser (se [README-local-package-assistant.md](README-local-package-assistant.md)), så en NAS med to kjerner holder.

## Adressene du skal bruke

| Fra | Adresse | Bruk |
|---|---|---|
| Kunder og testere | `https://<DOMENE>/assistent` (via reverse proxy) | Pakkekonsulenten med språkmodell i nettleseren |
| Nettleser på lokalt nett | `http://<SERVER-IP>:18085/` | Butikk og pakkebygger. **Språkmodellen virker ikke her** (krever HTTPS). |
| Nettleser på selve serveren | `http://localhost:18085/assistent` | Fungerer, `localhost` regnes som sikker |
| Utviklingsserver startet med `corepack pnpm dev` | Vanligvis `http://localhost:5173` | Lokal utvikling på PC-en |

### HTTPS er påkrevd for språkmodellen

Nettlesere tillater WebGPU, flertrådet WebAssembly og modellagring bare over HTTPS eller `localhost`. Pek reverse proxyen (nginx på VPS-en, eller Synologys innebygde reverse proxy med Let's Encrypt-sertifikat) mot `<SERVER-IP>:18085`.

Hvis proxyen setter en Content-Security-Policy, må den tillate at nettleseren henter modellen:

```text
connect-src 'self' https://huggingface.co https://*.huggingface.co https://*.hf.co https://raw.githubusercontent.com https://cdn.jsdelivr.net;
```

Appen setter ingen CSP selv. `cdn.jsdelivr.net` brukes av CPU-modellen på nettlesere som trenger en kompatibel WebAssembly-versjon (f.eks. Safari).

Proxyen må sende videre headerne `Cross-Origin-Opener-Policy` og `Cross-Origin-Embedder-Policy` som appen setter på `/assistent`. Uten dem fungerer CPU-modellen fortsatt, men med én prosessorkjerne. Sjekk med `curl -sI https://<DOMENE>/assistent | grep -i cross-origin`.

Hurtigtest uten proxy: lag en SSH-tunnel fra PC-en (`ssh -L 18085:localhost:18085 <bruker>@<SERVER-IP>`) og åpne `http://localhost:18085/assistent` på PC-en.

## Første installasjon

Installer Docker (på Synology: **Container Manager**) og aktiver SSH. Klon deretter grenen:

```sh
git clone --branch feat/004-nettlesermodell-og-budsjett --single-branch https://github.com/Arildb88/elefun_pakkebygger.git
cd elefun_pakkebygger
docker compose up -d --build
```

Første build tar en stund på en NAS. Det trengs ingen modellnedlasting på serveren.

DS220+ har x86-64-prosessor, så Docker-imaget (`node:22-bookworm-slim`) kjører uten endringer.

## Bytte fra Ollama-oppsettet (`feature/lokal-pakkekonsulent-test`)

```sh
cd elefun_pakkebygger
docker compose down
git fetch
git switch feat/004-nettlesermodell-og-budsjett
docker compose up -d --build --remove-orphans
```

`--remove-orphans` fjerner den gamle `elefun-ollama`-containeren. Docker-volumet med Ollama-modellen blir liggende. Slett det når dere ikke skal tilbake (finn navnet med `docker volume ls`):

```sh
docker volume rm elefun_pakkebygger_ollama-models
```

Tilbake til Ollama-oppsettet: `docker compose down`, `git switch feature/lokal-pakkekonsulent-test`, `docker compose up -d --build`.

## Oppdater installasjonen

```sh
git pull
docker compose up -d --build
```

Lokal webtilstand lagres i Docker-volumet `wrangler-state`. Det gjelder også pakkene fra pakkekonsulenten som vises på `/admin/pakkeforslag`. Vanlig `docker compose down` beholder volumet. **Ikke bruk `docker compose down -v`** hvis tilstanden skal beholdes.

## Portene

```text
Server:18085  ->  web-container:8787
```

Hvis port `18085` allerede er i bruk, endre vertsporten i `docker-compose.yml`, for eksempel `"18086:8787"`, og pek proxyen dit.

## Brannmur og tilgang

Porten `18085` trenger bare være åpen for reverse proxyen (f.eks. over WireGuard). For en server som er tilgjengelig fra internett bør dere bruke HTTPS og begrense hvem som får tilgang.

## Kontroll og feilsøking

```sh
docker compose ps
docker compose logs -f web
```

Test at serveren finner pakker og håndhever budsjettet:

```sh
# For lavt budsjett: forvent "status":"over-budget" og minimumTotal
curl -s -X POST http://localhost:18085/api/pakkekonsulent -H 'content-type: application/json' \
  -d '{"vehicleType":"car","subcategory":"","budget":100}'
# Høyt budsjett: forvent "status":"ok" og pakker med total <= budsjett
curl -s -X POST http://localhost:18085/api/pakkekonsulent -H 'content-type: application/json' \
  -d '{"vehicleType":"car","subcategory":"","budget":20000}'
```

Vanlige årsaker til feil:

- **«Siden må åpnes over en sikker tilkobling»:** siden er åpnet over `http://<IP>`. Bruk HTTPS-adressen via proxyen, eller en SSH-tunnel til `localhost`.
- **Modellen kjører på prosessoren og er treg:** maskinen eller nettleseren mangler WebGPU. Det er forventet på rimelige PC-er. Står det «én prosessorkjerne», mangler COOP/COEP-headerne (se over).
- **Nedlastingen stopper eller feiler:** sjekk at nettleseren når `huggingface.co` og `raw.githubusercontent.com`, og at en eventuell CSP i proxyen tillater dem.
- **Nettsiden åpner ikke fra en annen PC:** kontroller proxyen, at TCP-port `18085` er åpen for den, og nettverkstilgangen.
- **Endret Compose-fil ser ikke ut til å gjelde:** kjør `docker compose up -d --build --force-recreate web`.
