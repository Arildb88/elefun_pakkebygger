# Kjør pakkebyggeren på en Docker-server

Denne veiledningen viser hvordan du starter pakkebyggeren og den lokale Ollama-modellen på en server med Docker Compose, og hvordan du åpner nettsiden fra en annen PC.

## Adressene du skal bruke

Oppsettet har to forskjellige nettverksadresser:

| Fra | Adresse | Bruk |
|---|---|---|
| Nettleseren på en annen PC | `http://<SERVER-IP>:18085/assistent` | Åpner pakkekonsulenten på serveren |
| Web-containeren til Ollama-containeren | `http://ollama:11434` | Intern forbindelse mellom Docker-tjenestene |
| Nettleser på selve serveren | `http://localhost:18085/assistent` | Fungerer bare når nettleseren kjører på serveren |
| Utviklingsserver startet med `corepack pnpm dev` | Vanligvis `http://localhost:5173` | Lokal utvikling på PC-en, ikke Docker-installasjonen |

**Viktig:** Ikke sett `OLLAMA_BASE_URL` til `http://localhost:11434` i web-containeren. Der betyr `localhost` web-containeren selv. Docker Compose setter derfor adressen til `http://ollama:11434`, der `ollama` er tjenestenavnet.

Når en person sitter på en annen PC, skal nettleseren bruke serverens IP-adresse eller domenenavn – ikke `localhost`. Eksempel: `http://192.168.1.50:18085/assistent`.

## Første installasjon

Installer Docker Engine og Docker Compose på serveren. Klon deretter pakkebygger-grenen som inneholder pakkekonsulenten:

```sh
git clone --branch feature/lokal-pakkekonsulent-test --single-branch https://github.com/Arildb88/elefun_pakkebygger.git
cd elefun_pakkebygger
docker compose up -d --build
```

Last ned språkmodellen én gang:

```sh
docker compose exec ollama ollama pull qwen2.5:1.5b
```

Når nedlastingen er ferdig, åpne fra en annen PC:

```text
http://<SERVER-IP>:18085/assistent
```

Godkjenningssiden er:

```text
http://<SERVER-IP>:18085/assistent/godkjenning
```

Finn serverens IP-adresse med `hostname -I` på Linux. Bytt ut `<SERVER-IP>` med adressen du finner. PC-en som åpner siden, må kunne nå serveren over nettverket.

## Oppdater installasjonen

Gå til prosjektmappen på serveren og hent siste versjon av grenen:

```sh
git switch feature/lokal-pakkekonsulent-test
git pull
docker compose up -d --build
```

Modellen og lokal webtilstand lagres i Docker-volumer. Vanlig `docker compose down` stopper tjenestene uten å slette volumene. **Ikke bruk `docker compose down -v`** hvis modellnedlastingen og tilstanden skal beholdes.

## Slik er portene koblet

Compose-oppsettet kobler serverens port `18085` til web-containerens port `8787`:

```text
Server:18085  ->  web-container:8787
web-container ->  http://ollama:11434
```

Port `11434` publiseres ikke på serveren. Ollama er bare tilgjengelig internt for Docker-tjenestene. Ikke legg til en portmapping som `11434:11434` med mindre dere har et særskilt behov for å gjøre Ollama tilgjengelig fra vertsmaskinen.

Hvis port `18085` allerede er i bruk, kan vertsporten endres i `docker-compose.yml`, for eksempel:

```yaml
ports:
  - "18086:8787"
```

Da åpner nettleseren `http://<SERVER-IP>:18086/assistent`. Web-containerens interne port forblir `8787`, og Ollama-adressen forblir `http://ollama:11434`.

## Brannmur og tilgang

Hvis serveren bruker UFW, kan port `18085` åpnes slik:

```sh
sudo ufw allow 18085/tcp
```

Åpne porten i eventuell brannmur eller nettverksregel hos serverleverandøren også. For en server som er tilgjengelig fra internett bør dere bruke HTTPS og begrense hvem som får tilgang, for eksempel gjennom VPN eller en sikret reverse proxy. Ikke eksponer Ollamas port `11434` offentlig.

## Kontroll og feilsøking

Se om tjenestene kjører:

```sh
docker compose ps
```

Kontroller at modellen er installert:

```sh
docker compose exec ollama ollama list
```

Test forbindelsen fra web-containeren til Ollama:

```sh
docker compose exec web node -e "fetch('http://ollama:11434/api/tags').then(async r => console.log(r.status, await r.text())).catch(console.error)"
```

Et svar med HTTP `200` betyr at web-containeren når Ollama. Følg loggene mens du prøver å lage et forslag:

```sh
docker compose logs -f web ollama
```

Vanlige årsaker til feil:

- **Nettsiden åpner ikke fra en annen PC:** bruk serverens IP eller domenenavn, kontroller at TCP-port `18085` er åpnet, og sjekk at PC-en og serveren har nettverkstilgang til hverandre.
- **Du ser `localhost:5173`:** det er lokal utvikling startet med `corepack pnpm dev`. På Docker-serveren bruker du port `18085` (eller vertsporten dere valgte).
- **Appen bruker `localhost:11434`:** inne i web-containeren peker dette på web-containeren selv. Bruk Docker-tjenesteadressen `http://ollama:11434`.
- **Modellen mangler:** kjør `docker compose exec ollama ollama pull qwen2.5:1.5b` og prøv igjen.
- **Endret Compose-fil ser ikke ut til å gjelde:** kjør `docker compose up -d --build --force-recreate web`.
