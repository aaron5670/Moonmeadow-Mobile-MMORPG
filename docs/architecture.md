# Architectuur en grenzen

## De eerste speelbare stap

| Map                     | Verantwoordelijkheid                                                          |
| ----------------------- | ----------------------------------------------------------------------------- |
| apps/client/src         | Phaser 4.3 met Vite, invoer, camera, landschap, HUD en Colyseus SDK           |
| apps/server/src         | Colyseus 0.18 op Node 24, WebSocket-transport, healthcheck, room en simulatie |
| packages/protocol/src   | Schema 5, Zod 4, roomnaam, berichtnamen en wereldconstanten                   |
| art en scripts          | Bewerkbare pixelart, lokale generatie en vastgezette skillversies             |
| apps/server/test en e2e | Netwerkcontract en zichtbare interacties                                      |
| deploy                  | Voorbeelden voor één VPS                                                      |

Beide apps importeren @rpg/protocol. Turbo bouwt dat pakket vóór zijn afnemers. Start na een schemawijziging server en browsers opnieuw als een oude sessie nog actief is. Wijzig bij een incompatibele wijziging de roomversie en plan hoe oudere clients kunnen uitloggen of herladen.

1. De browser opent met POST /guest een gastsessie en gebruikt joinOrCreate voor meadow_v10. De server wijst een sessie toe en voegt een publieke speler toe.
2. De client verstuurt move met -1, 0 of 1 bij verandering en herhaalt een actieve richting om de 100 ms.
3. De server accepteert maximaal 30 berichten per seconde per client en WebSocket-berichten van maximaal 4096 bytes. Alleen geldige richtingen veranderen de invoer. Invoer verloopt na 400 ms.
4. De simulatie draait op 30 Hz met deelstappen van maximaal 10 ms. De snelheid is 72 wereldpixels per seconde, met maximaal 100 ms beweging per stap. De server verwerkt jump alleen bij true en grondcontact. Hij berekent zwaartekracht, x, y, grondcontact en botsingen met het tegelraster en synchroniseert de spelers via MapSchema.
5. Phaser tekent de laatst ontvangen posities. Het eigen naamplaatje is mintgroen. De teller toont alleen de huidige room. Vertrekken verwijdert de speler en diens invoer.

De limiet is 32 verbindingen per room. Alle rooms binnen één Node-proces delen de kaart en lantaarns. De simulatie van spelers blijft per room gescheiden.

## Gastaccounts en opslag

- De server controleert de Origin en gebruikt een willekeurig geheim van 32 bytes in een HttpOnly-cookie met SameSite=Strict (in productie Secure en __Host-). Alleen de SHA-256-hash staat in moonfall.guests. De cookie vervalt na 90 dagen. Wissen of verlopen betekent verlies van toegang. Er is nog geen koppeling aan een ander apparaat.
- Eén actieve sessie per gast. Een nieuwe sessie neemt de vorige over. Een schrijf-ID voorkomt dat oude sessies alsnog voortgang overschrijven. De server bewaart gewijzigde grondposities elke drie seconden en bij vertrek. Bij herstel controleert hij steun en vrije ruimte. Bij een crash kan de laatste beweging verloren gaan.
- Na een netwerkbreuk blijft de plaats 12 seconden gereserveerd. De browser probeert eerst de socket te herstellen en daarna opnieuw in te loggen. De server stuurt de omliggende chunks opnieuw.
- moonfall.worlds bevat de seed, versie, tegels, decoratie, lichtstatus en revisie. De server controleert bij een schakelverzoek de grondpositie, afstand, revisie en sessie. Een voorwaardelijke update voorkomt dubbele wijzigingen. Pas na opslag zien spelers de nieuwe stand.
- Voor de optionele opslagtest voer je vanuit apps/server `MOONFALL_TEST_DATABASE="$DATABASE_URL" pnpm test` uit met een geëxporteerde test-URL. De test gebruikt een uniek schema en draait de transactie terug.

## Verzamelen en rugzak

- De client stuurt gather met een tegelindex en drop (null voor oogsten, anders de unieke UUID van de buit). De server controleert grondcontact, gelijke voethoogte en maximaal 24 pixels horizontale afstand. Per speler geldt 250 ms wachttijd per actietype en één lopende actie.
- Op de opgeslagen kaart leveren T en P hout, G kristal en B, F en M plantenvezel. Waar de kolom bij deling door zeven rest één geeft, vervangen losse stenen de vezelplanten. Botsingen blijven op de oorspronkelijke tegels gebaseerd.
- De rooms delen binnen één proces een overzicht van geoogste plekken. World.harvested bevat per tegel de UUID van de buit of een lege tekst na ophalen. Bij hergroei verdwijnt de vermelding en vervalt eventuele buit. Dit duurt 6 seconden voor planten, 15 voor bomen, 18 voor steen en 24 voor kristal.
- PostgreSQL bewaart per plek de laatste UUID en deadline in moonfall.harvests. Bij ophalen vergrendelt de server de gastregel en controleert het schrijf-ID. Eén SQL-statement wist de geldige UUID en verhoogt de stapel in moonfall.inventory. Alleen de eigenaar krijgt het inventory-bericht bij de start, na ophalen en bij verbindingsherstel. De vier vaste vakken tonen de stapels en openen de bijbehorende rij in de rugzak.

## Maken en plaatsen

- De client stuurt work met craft en een recept, place en een voorwerp of alleen pack. De server gebruikt de tegel onder de speler, controleert grondcontact en laat één inventarisactie tegelijk toe. De wachttijd per soort werk is 250 ms. Bij het ophalen van hout of vezels geeft het bijpassende gereedschap twee stuks.
- De server vergrendelt de gastregel en vergelijkt de opgeslagen voorraad met de verwachte stapels. Receptkosten en opbrengst, plaatsing of inpakken vallen binnen één transactie. De primaire sleutel van moonfall.buildings beschermt de tegel tegen dubbele plaatsing. Alleen de eigenaar mag inpakken.
- Alle rooms in hetzelfde proces delen de geplaatste voorwerpen. World.buildings koppelt de vloertegel aan het type. De eigenaar blijft op de server. Deze voorwerpen veranderen de botsingen niet. Kampvuur en maanlamp geven een lokale gloed.

## Levende wereld

- De server berekent elke 100 ms de fase van een cyclus van 40 minuten uit de Unix-tijd. Rooms en herstarts delen dezelfde tijd. De client interpoleert hoogstens één interval en tekent zon, maan, stuifmeel, vuurvliegjes en de veranderende lichtsterkte. De gloed van een lichtbron verdwijnt met het bijbehorende object.
- De server kiest per strook van zestien kolommen een aaneengesloten grasroute voor een haas of mot. De client berekent de beweging uit de gedeelde route en tijd. De dieren zijn decoratief.
- Elke speler heeft één maanvos. De server berekent de volgpositie en rusthouding. Het bericht pet accepteert alleen true voor de eigen rustende vos. De reactie is 1,8 seconde zichtbaar voor de room. De vos verdwijnt bij vertrek met zijn speler. De atlas komt uit art/life.px.js.

## Personages en animatie

- De client toont een lokaal voorbeeld. Bij opslaan stuurt hij dress met uitsluitend name, skin, hair, hairColor, outfit, fabric en scarf. Het protocol controleert alle bereiken en staat na normalisatie 2 tot 12 tekens toe. De naam begint met een letter en mag verder letters, cijfers, een liggend streepje of een underscore bevatten.
- De server gebruikt de sessie als eigenaar. Hij controleert maximaal één wijziging per 350 ms, reserveert Scout met volgnummer voor de standaardnamen en weigert dubbele namen in de database zonder onderscheid tussen hoofdletters en kleine letters. Het antwoord dressed bevat een lege tekst bij succes of een fout voor de afzender. Alleen geaccepteerde keuzes gaan via de spelerstatus naar alle deelnemers.
- De server bepaalt richting en frame op basis van werkelijke verplaatsing, verticale snelheid, grondcontact en roomtijd. De eerste 24 pixels op de grond tonen stappen, daarna een renanimatie. De bewegingssnelheid en botsingen blijven gelijk. Stilstand wisselt iedere 560 ms tussen twee houdingen.
- De PXL-bron art/adventurers.px.js levert via pnpm generate:assets één atlas van 12 kolommen en 39 rijen met frames van 24 × 20 pixels. Houd de rijen voor lichaam, haar, kleding en sjaal gelijk aan de offsets in apps/client/src/avatar.ts. De editor en het spel delen deze indeling. Controleer voetankers en alle combinaties bij wijzigingen.
- Phaser verbergt personages buiten beeld en houdt naamplaatjes op vaste schermgrootte. De lokale naam heeft voorrang. Als vier verticale posities bezet zijn, verdwijnt een overlappend naamplaatje totdat er weer ruimte is.

## Wereldgeneratie

De server genereert bij de eerste start één kaart van 512 × 128 tegels van 16 × 16 pixels met WORLD_SEED (standaard maanweide-1). Dezelfde seed en generatorversie leveren dezelfde terrassen, schachten, gangen, ertsaders en decoratie. De opgeslagen kaart blijft leidend bij een gewijzigde seed. Spelers kunnen daarna langs elkaar lopen. Voor een overstap van v9 naar v10 moeten server en browser samen bijgewerkt worden. Herlaad oude tabbladen.

- De browser registreert eerst de ontvanger voor terrain en stuurt eenmalig ready met true. De server negeert andere waarden en herhalingen. Alleen de gesimuleerde spelerpositie bepaalt welke chunks een speler krijgt.
- De server bewaart de volledige kaart en maakt een gedeelde cache per room. De 64 chunks bevatten elk 32 × 32 tegels. Rond de speler ligt een venster van maximaal 3 × 3 chunks. Bij de start zijn dat er zes. Na een grensovergang bevat keep alle actieve sleutels en added alleen de nieuwe chunks. De spelerslijst blijft voor de hele room zichtbaar.
- Elke chunk heeft lokale rijvolgorde. In tiles is 0 lucht, c een open grot, 1–2 gras, 3–4 aarde, 5–6 steen, 7 erts en 9 een houten platform dat alleen bij het landen botsingen geeft. Props bepalen ook de oogstplekken. De server controleert voor elke bewegingsstap alleen de relevante tegels aan de rand van het personage.
- Phaser bewaart naburige chunks als tekst en tekent pas bij nadering een textuur van 512 × 512 pixels. Een extra marge voorkomt dat boomtoppen aan de schermrand verdwijnen. Buiten beeld geeft de client texturen en objecten vrij. De camera, parallax, lichtgloed en pixels zijn lokale presentatie.
- Tegelbewerkingen en overdracht tussen rooms vallen buiten deze versie. De tests controleren alle chunkranden, 32 seeds, afdalen en weer omhoog springen, een late deelnemer en ongeldige invoer.

## Volgende stappen richting MMO

1. Ontwerp servergestuurde tegelbewerkingen met validatie van bereik, zichtbaarheid en gelijktijdige acties.
2. Voeg herstel en accountkoppeling tussen apparaten toe.
3. Test crashherstel en backups vóór echte spelersdata.
4. Verdeel de wereld in zones met één servereigenaar per entiteit. Ontwerp overdracht en zichtbaarheid. Meet tickduur, latency, geheugengebruik en bytes per speler onder belasting voordat je meer processen toevoegt.

## Ontwikkelomgeving

- TypeScript controleert eigen code strikt. skipLibCheck slaat de interne controle van externe declaratiebestanden over. Publieke typen bij gebruik blijven gecontroleerd.
- Als een editor een andere Node-binary injecteert, vergelijk `node -p process.execPath` met `pnpm exec node -p process.execPath`. Zet in die shell de normale Node 24-binary vooraan met `export PATH="$(dirname "$(node -p 'process.execPath')"):$PATH"`. Dit voorkomt macOS-fouten bij native modules van Vite en Knip.
- Vite meldt de omvang van de Phaser-bundel. Meet tijd tot eerste frame en geheugengebruik op echte telefoons voor verdere optimalisatie.
- De client gebruikt in development standaard localhost. Gebruik voor een aparte server VITE_SERVER_URL in apps/client/.env.local. Een URL is openbaar en wordt tijdens de build vastgelegd.
- Colyseus vereist de [PostgreSQL-verbinding via Coolify](vps.md#lokale-postgresql-verbinding). Vite stuurt /game/ lokaal naar poort 2567. `DATABASE_URL` hoort in `apps/server/.env.local`. De meadowsimulatie gebruikt geheugen.
- Skills staan in .agents/skills. Drie projectskills zijn ingecheckte bronbestanden. Externe tools staan in .tools en zijn herleidbaar via scripts/setup-skills.sh en pnpm-lock.yaml. Bewaar eigen werk erbuiten. Bij upgrades eerst de wijzigingen, licenties en scripts beoordelen, dan de pin bijwerken en opnieuw testen.

[Colyseus TypeScript SDK](https://docs.colyseus.io/getting-started/typescript) · [Server](https://docs.colyseus.io/server) · [Phaser 4](https://github.com/phaserjs/phaser/tree/v4.3.0/skills)

## Gevechten

De server simuleert slimes per kamer op de grasplateaus. De browser stuurt alleen attack of heal met waarde true. De server kiest het doel en controleert afstand, richting en grondcontact opnieuw bij de slag. Een waarschuwing van 550 ms geeft spelers tijd om te springen. HP, afkoeltijden, slimes en nog niet opgepakte buit bestaan alleen in de kamer.

De dichtstbijzijnde speler bij de buit krijgt één kristal en 10 XP. Een uniek token in moonfall.rewards koppelt de XP en de inventariswijziging in één SQL-statement aan de actieve gast. Bij het laden telt de server de XP van die gast op. De effecten voor de slag, de treffer en het genezen zijn lokaal gegenereerde PixelFX-spritesheets. Draai pnpm skills:setup en daarna pnpm generate:assets om ze opnieuw te maken.
