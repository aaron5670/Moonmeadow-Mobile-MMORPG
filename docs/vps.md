# Eerste VPS-installatie

Dit is een voorbeeld voor één Linux-VPS met systemd, Caddy en één Node-proces. De demo gebruikt gastcookies en PostgreSQL. Houd de eerste omgeving besloten, bijvoorbeeld achter een VPN. Test netwerktoegang en herstel vóór publieke ingebruikname.

## Voorbereiden

- Gebruik een aparte gebruiker en groep mobile-rpg. Zet de checkout in /srv/mobile-rpg. Pas de paden in [de unit](../deploy/mobile-rpg.service) aan als Node 24 niet op /usr/bin/node staat.
- Gebruik dezelfde Node- en pnpm-versies als lokaal. Bouw op Linux met ontwikkeldependencies. Kopieer geen macOS-node_modules.
- Zorg dat Caddy alleen de statische map kan lezen. Laat de server op 127.0.0.1:2567 luisteren. Stel geen publieke toegang tot de Node-poort in.
- Gebruik standaard hetzelfde domein voor client, matchmaking en WebSockets. Laat VITE_SERVER_URL bij de build leeg. Stel in /etc/mobile-rpg.env (root, 0600) DATABASE_URL en APP_ORIGIN=https://game.example.com in met je eigen domein zonder afsluitende slash. Gebruik de private databaseverbinding. Maak eerst een back-up en controleer herstel. Zorg dat de server het schema moonfall en de tabellen mag aanmaken.

Voer in de checkout uit als ongeprivilegieerde gebruiker.

```sh
pnpm install --frozen-lockfile
pnpm verify
```

Houd de werkruimtes, de gebouwde dist-mappen en de pnpm-links bij elkaar. De server importeert @rpg/protocol uit de workspace. De tekentools zijn op de VPS overbodig.

## Start en controle

1. Controleer de paden en installeer deploy/mobile-rpg.service in /etc/systemd/system op een nieuwe host. Laat systemd de configuratie herladen en start de service.
2. Vervang game.example.com in [het Caddy-voorbeeld](../deploy/Caddyfile) door de eigen hostnaam. Voeg de site toe aan de bestaande configuratie. Valideer de volledige configuratie vóór herladen. Behoud bestaande sites.
3. Controleer de lokale en externe healthcheck. Open daarna twee browsers via HTTPS. Beide moeten elkaar zien bewegen. Controleer in de browser ook de WebSocket-upgrade en de verbinding na herladen.

```sh
sudo systemctl daemon-reload
sudo systemctl enable --now mobile-rpg
curl -fsS http://127.0.0.1:2567/health
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
curl -fsS https://game.example.com/health
journalctl -u mobile-rpg -n 50 --no-pager
```

Een gezonde HTTP-route bewijst alleen dat het proces antwoordt. Houd voor een update de vorige release met lockfile en clientbuild beschikbaar. Bij fouten schakel je client en server samen terug. Een herstart beëindigt de rooms. De browser probeert automatisch opnieuw te verbinden met het laatste opgeslagen checkpoint. Plan daarom eerst een onderhoudsmoment. Gebruik geen cluster-modus zolang room-routering en overdracht niet geregeld zijn.

[Colyseus deployment](https://docs.colyseus.io/deployment) · [Colyseus scaling](https://docs.colyseus.io/scalability)

## Lokale PostgreSQL-verbinding

De PostgreSQL-container in Coolify is privé. Docker geeft poort `5432` alleen door op `127.0.0.1:15432` van de VPS. De aparte SSH-gebruiker `moonfall-tunnel` kan uitsluitend die poort doorsturen. Start op de Mac met de daarvoor ingerichte sleutel en hostverificatie de tunnel opnieuw wanneer die gesloten is.

```sh
ssh -fNT -M -S ~/.ssh/moonfall_dev_tunnel \
  -i ~/.ssh/moonfall_dev_ed25519 -o IdentitiesOnly=yes \
  -o UserKnownHostsFile=~/.ssh/moonfall_dev_known_hosts \
  -o StrictHostKeyChecking=yes -o BatchMode=yes -o ExitOnForwardFailure=yes \
  -o ServerAliveInterval=30 -o ServerAliveCountMax=3 \
  -L 127.0.0.1:15432:127.0.0.1:15432 moonfall-tunnel@31.220.88.217
```

Zet `DATABASE_URL` in het genegeerde `apps/server/.env.local` volgens [het voorbeeld](../apps/server/.env.example). Gebruik voor deze tunnel `127.0.0.1:15432` als host en poort. Een geëxporteerde URL heeft voorrang. Controleer de bestemming, want `pnpm dev` initialiseert het schema moonfall in een transactie en schrijft direct in de gekozen database. Bij succes verschijnt `PostgreSQL world loaded`. Bij een ontbrekende verbinding of onbekende kaartversie stopt de server. Zonder `DATABASE_URL` start `pnpm dev` lokaal met een tijdelijke wereld in het geheugen.

Je kunt de tunnelstatus controleren met `ssh -S ~/.ssh/moonfall_dev_tunnel -O check moonfall-tunnel@31.220.88.217` en de tunnel sluiten met `-O exit`.
