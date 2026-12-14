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

1. Het titelscherm vraagt de huidige sessie op via POST /guest. De server verwerkt session, guest, register, login, upgrade en logout via het gedeelde schema access. Phaser start pas bij spelen. De server controleert de sessie bij toegang tot meadow_v22.
2. Bij een richtingswijziging of sprong verstuurt de client `move` met `axis` (-1, 0 of 1), `jump` (boolean) en `seq` (1–65535). Een ingedrukte richting wordt elke 100 ms als getal herhaald. Ook het losse bericht `jump` met waarde true blijft geldig. Alleen een speler op de grond kan springen.
3. De server accepteert maximaal 30 berichten per seconde per client en WebSocket-berichten van maximaal 4096 bytes. Invoer verloopt na 400 ms. Alleen de server bepaalt positie, tijd en botsingen. Het volgnummer bevestigt welke invoer is verwerkt en geeft geen recht op extra beweging.
4. Beide rooms draaien op 30 Hz. De server stuurt de wijzigingen direct na elke simulatiestap met de verstreken roomtijd `simulationMs`, het laatst verwerkte volgnummer `moveId` en de verticale snelheid `vy`. De snelheid is 72 wereldpixels per seconde, met maximaal 100 ms beweging per stap en deelstappen van maximaal 10 ms.
5. De lokale speler en camera reageren in het eerstvolgende beeld. De client gebruikt de gedeelde beweging en de ontvangen tegels om een aparte positie voor de weergave te berekenen. Na bevestiging speelt hij de resterende invoer opnieuw af en corrigeert kleine afwijkingen geleidelijk. Lopen, springen, omkeren en stoppen blijven ook tijdens een korte netwerkpauze mogelijk. Bij een late bevestiging van een sprong rekent de client de verticale beweging apart door. De voorspelling stopt na ongeveer 467 ms zonder updates (de invoertermijn plus twee simulatiestappen). Bij inkomende updates zonder bevestiging vervalt oude invoer na dezelfde termijn. Na een onderbreking van de weergave van meer dan 200 ms begint de client opnieuw op de serverpositie. De HUD, interacties en gevechten blijven de bevestigde toestand gebruiken.
6. Andere spelers, hun vossen en slimes volgen een tijdlijn die twee simulatiestappen achterloopt. Alleen de nieuwste tijdstempel per beeld stuurt de klok bij. Bij een lege buffer mogen lopende spelers en hun vossen horizontaal maximaal vijf stappen en twaalf pixels doorbewegen. Sprongen en aanvallen worden bij anderen niet voorspeld. De camera behoudt de fracties van wereldpixels. Phaser gebruikt Canvas bij een herkende softwaredriver en anders de automatische renderer. De eigen naam is mintgroen. De teller toont alleen de huidige room. Vertrekken verwijdert de speler en diens invoer.

Zie [Colyseus over voorspelling en correctie](https://docs.colyseus.io/netcode/client-prediction), [server reconciliation](https://gabrielgambetta.com/client-side-prediction-server-reconciliation.html) en [snapshot interpolation](https://gafferongames.com/post/snapshot_interpolation/). De tests in `e2e/motion.spec.ts` controleren de verplaatsing per frame op 30, 60 en 120 Hz bij vertraagde en gebundelde berichten.

De limiet is 32 verbindingen per meadow-room en acht per homestead. Alle meadow-rooms binnen één Node-proces delen de kaart en lantaarns. De simulatie van spelers blijft per room gescheiden.

## Mobiele bediening en installatie

De bediening staat in HTML boven de Phaser-wereld. Het spelvlak blokkeert tekstselectie en het iOS-contextmenu. Alleen de twee groepen met bewegings- en actieknoppen onderscheppen de standaard aanraakgebaren expliciet. De pijlen gebruiken pointer capture per vinger. Attack activeert bij het begin van de aanraking de bestaande klikhandler. De server blijft de aanval en wachttijd controleren. Dialoogvensters blijven verticaal scrollbaar en het naamveld ondersteunt selecteren en plakken.

Serveer de inhoud van `apps/client/dist` vanaf de hoofdmap van één HTTPS-origin, inclusief `manifest.webmanifest`, `sw.js` en de iconen. De manifestmodus `fullscreen` valt terug op `standalone` waar nodig. De Fullscreen API op het volledige document houdt ook de HTML-bediening zichtbaar. De serviceworker registreert alleen in de productiebuild en behandelt uitsluitend navigaties naar `/`. Bij een netwerkfout toont hij een Engelstalige pagina met een nieuwe poging. Hij bewaart geen spelversies, gastgegevens of acties. Maak de iconen opnieuw met `pnpm generate:assets` uit `art/mobile.px.js`.

De indeling volgt [Apple Game Controls](https://developer.apple.com/design/human-interface-guidelines/game-controls) en de [contextuele menu's van Albion Online](https://forum.albiononline.com/index.php/Thread/122751-Mobile-Beta-Changelog-Queen-Update/). Zie ook [WebKit over installatie vanuit andere browsers](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/), [gastcookies bij installatie](https://webkit.org/blog/14787/webkit-features-in-safari-17-2/) en [MDN over weergavemodi](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest/Reference/display).

## Muziek en geluid

De client gebruikt de geluidsmanager van Phaser. De effecten laden na het opstarten van de scène. Na de eerste aanraking of toetsaanslag laadt alleen de muziek voor de huidige omgeving. De twee stukken wisselen met een korte overvloeiing. In winkels blijft de muziek van Moonmeadow spelen. Bij dempen, een verborgen tabblad of een verbroken verbinding pauzeert de muziek. Het volume en de dempstand blijven lokaal in de browser.

De eerste synchronisatie na verbinden vormt het uitgangspunt. Voetstappen, sprongen en landingen volgen de lokale beweging. De client vergelijkt de ontvangen waarden voor gevechten, buit en Lumi. Alleen veranderingen bij de eigen speler en gebeurtenissen in de buurt geven geluid. Voor handel, reizen, de werkplaats en de boerderij telt de bevestiging van de server. Geluid verandert geen spelregels of netwerkberichten.

De originele partituren en instrumenten staan in `scripts/music.mjs`, de geluidseffecten in `scripts/sound-effects.mjs`. Met `pnpm generate:audio` schrijft Node de WAV-bestanden en codeert FFmpeg met libmp3lame de twee MP3-bestanden in `apps/client/public/audio`. De browser en de normale build gebruiken de meegeleverde bestanden.

## Gastaccounts en opslag

- De server controleert de Origin en gebruikt een willekeurig geheim van 32 bytes in een HttpOnly-cookie met SameSite=Strict (in productie Secure en __Host-). De server bewaart de SHA-256-hash van de sessie en zo nodig een apart gezouten wachtwoord met [scrypt](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) (N=32768, r=8, p=3). Aanmelden en een wachtwoord toevoegen vervangen de sessie. Alleen gasten verliezen toegang bij verlies van de cookie. De server beperkt het aantal gelijktijdige aanvragen en aanmeldpogingen per naam.
- Eén actieve sessie per gast. Een nieuwe sessie neemt de vorige over. Een schrijf-ID voorkomt dat oude sessies alsnog voortgang overschrijven. De server bewaart gewijzigde grondposities elke drie seconden en bij vertrek. Bij herstel controleert hij steun en vrije ruimte. Bij een crash kan de laatste beweging verloren gaan.
- Na een netwerkbreuk blijft de plaats 12 seconden gereserveerd. De browser probeert eerst de socket te herstellen en daarna opnieuw in te loggen. De server stuurt de omliggende chunks opnieuw.
- moonfall.worlds bevat de seed, versie, tegels, decoratie, lichtstatus en revisie. De server controleert bij een schakelverzoek de grondpositie, afstand, revisie en sessie. Een voorwaardelijke update voorkomt dubbele wijzigingen. Pas na opslag zien spelers de nieuwe stand.
- Gebruik een aparte, lege testdatabase en stel uitsluitend daarvoor MOONFALL_TEST_DATABASE in. Vanuit de projectmap draaien `pnpm verify` en `pnpm --filter @rpg/server bench:homes` de opslagtests respectievelijk de meting van de zoekfunctie. Elke proef maakt een uniek schema in een transactie die wordt teruggedraaid.

## Verzamelen en rugzak

- De client stuurt gather met een tegelindex en drop (null voor oogsten, anders de unieke UUID van de buit). De server controleert grondcontact, gelijke voethoogte en maximaal 24 pixels horizontale afstand. Per speler geldt 250 ms wachttijd per actietype en één lopende actie.
- Op de opgeslagen kaart leveren T en P hout, G kristal en B, F en M plantenvezel. Waar de kolom bij deling door zeven rest één geeft, vervangen losse stenen de vezelplanten. Botsingen blijven op de oorspronkelijke tegels gebaseerd.
- De rooms delen binnen één proces een overzicht van geoogste plekken. World.harvested bevat per tegel de UUID van de buit of een lege tekst na ophalen. Bij hergroei verdwijnt de vermelding en vervalt eventuele buit. Dit duurt 6 seconden voor planten, 15 voor bomen, 18 voor steen en 24 voor kristal.
- PostgreSQL bewaart per plek de laatste UUID en deadline in moonfall.harvests. Bij ophalen vergrendelt de server de gastregel en controleert het schrijf-ID. Eén SQL-statement wist de geldige UUID en verhoogt de stapel in moonfall.inventory. Alleen de eigenaar krijgt het inventory-bericht bij de start, na ophalen en bij verbindingsherstel. De sneltoetsen 1–4 openen de bijbehorende rij in de rugzak. Op het scherm staan alleen gevulde vakken als er ruimte is.

## Maken en plaatsen

- De client stuurt work met craft en een recept, place en een voorwerp of alleen pack. De server gebruikt de tegel onder de speler, controleert grondcontact en laat één inventarisactie tegelijk toe. De wachttijd per soort werk is 250 ms. Bij het ophalen van hout of vezels geeft het bijpassende gereedschap twee stuks.
- De server vergrendelt de gastregel en vergelijkt de opgeslagen voorraad met de verwachte stapels. Receptkosten en opbrengst, plaatsing of inpakken vallen binnen één transactie. De primaire sleutel van moonfall.buildings beschermt de tegel tegen dubbele plaatsing. Alleen de eigenaar mag inpakken.
- Alle rooms in hetzelfde proces delen de geplaatste voorwerpen. World.buildings koppelt de vloertegel aan het type. De eigenaar blijft op de server. Deze voorwerpen veranderen de botsingen niet. Kampvuur en maanlamp geven een lokale gloed.

## Levende wereld

- De server berekent elke 100 ms de fase van een cyclus van 40 minuten uit de Unix-tijd. Rooms en herstarts delen dezelfde tijd. De lokale klok voor zon, maan, stuifmeel, vuurvliegjes en lichtsterkte loopt door tussen updates en corrigeert kleine afwijkingen geleidelijk. De gloed van een lichtbron verdwijnt met het bijbehorende object.
- De server kiest per strook van zestien kolommen een aaneengesloten grasroute voor een haas of mot. De client berekent de beweging uit de gedeelde route en tijd. De dieren zijn decoratief.
- Elke speler heeft één maanvos. De client gebruikt dezelfde berekening voor de eigen vos als de server voor de volgpositie en rusthouding. Het bericht pet accepteert alleen true voor de eigen rustende vos. De reactie is 1,8 seconde zichtbaar voor de room. De vos verdwijnt bij vertrek met zijn speler. De atlas komt uit art/life.px.js.

## Personages en animatie

- De speler kiest naam en uiterlijk eenmalig tijdens registratie of het aanmaken van een gast. De client toont een lokaal voorbeeld. Het protocol controleert alle bereiken en staat na normalisatie 2 tot 12 tekens toe. De naam begint met een letter en mag verder letters, cijfers, een liggend streepje of een underscore bevatten.
- De unieke PostgreSQL-kolom name_key bevat de genormaliseerde naam in kleine letters. De oude dress-actie kan geen profiel wijzigen. Een gast voegt een wachtwoord toe aan dezelfde rij en behoudt inventaris, positie en voortgang.
- De server bepaalt richting en frame op basis van werkelijke verplaatsing, verticale snelheid, grondcontact en roomtijd. De eigen speler gebruikt dezelfde animatiefunctie met de lokale beweging en beeldtijd. De eerste 24 pixels op de grond tonen stappen, daarna een renanimatie. De bewegingssnelheid en botsingen blijven gelijk. Stilstand wisselt iedere 560 ms tussen twee houdingen.
- De PXL-bron art/adventurers.px.js levert via pnpm generate:assets één atlas van 17 kolommen en 39 rijen met frames van 24 × 20 pixels. Houd de rijen voor lichaam, haar, kleding en sjaal gelijk aan de offsets in apps/client/src/avatar.ts. De editor en het spel delen deze indeling. Controleer voetankers en alle combinaties bij wijzigingen.
- Phaser verbergt personages buiten beeld en houdt naamplaatjes op vaste schermgrootte. De lokale naam heeft voorrang. Als vier verticale posities bezet zijn, verdwijnt een overlappend naamplaatje totdat er weer ruimte is.

## Wereldgeneratie

De server genereert bij de eerste start één kaart van 512 × 128 tegels van 16 × 16 pixels met WORLD_SEED (standaard maanweide-1). Dezelfde seed en generatorversie leveren dezelfde terrassen, schachten, gangen, ertsaders en decoratie. De opgeslagen kaart blijft leidend bij een gewijzigde seed. Spelers kunnen daarna langs elkaar lopen. Voor een overstap van v15 naar v17 moeten server en browser samen bijgewerkt worden. Herlaad oude tabbladen.

- De browser registreert eerst de ontvanger voor terrain en stuurt eenmalig ready met true. De server negeert andere waarden en herhalingen. Alleen de gesimuleerde spelerpositie bepaalt welke chunks een speler krijgt.
- De server bewaart de volledige kaart en maakt een gedeelde cache per room. De 64 chunks bevatten elk 32 × 32 tegels. Rond de speler ligt een venster van maximaal 3 × 3 chunks. Bij de start zijn dat er zes. Na een grensovergang bevat keep alle actieve sleutels en added alleen de nieuwe chunks. De spelerslijst blijft voor de hele room zichtbaar.
- Elke chunk heeft lokale rijvolgorde. In tiles is 0 lucht, c een open grot, 1–2 gras, 3–4 aarde, 5–6 steen, 7 erts en 9 een houten platform dat alleen bij het landen botsingen geeft. Props bepalen ook de oogstplekken. De server controleert voor elke bewegingsstap alleen de relevante tegels aan de rand van het personage.
- Phaser bewaart naburige chunks als tekst en tekent pas bij nadering een textuur van 512 × 512 pixels. Een extra marge voorkomt dat boomtoppen aan de schermrand verdwijnen. Buiten beeld geeft de client texturen en objecten vrij. De camera, parallax, lichtgloed en pixels zijn lokale presentatie.
- Tegelbewerkingen vallen buiten deze versie. Reizen tussen rooms kan via Lantern Walk. De tests controleren alle chunkranden, 32 seeds, afdalen en weer omhoog springen, een late deelnemer en ongeldige invoer.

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
- Vite stuurt `/game/` lokaal naar poort 2567. Zonder `DATABASE_URL` start `pnpm dev` op `127.0.0.1` met tijdelijke accounts en een aparte cookie. Een nieuwe deelname begint met een leeg personageprofiel en bij een serverherstart verdwijnen ook de accounts. Playwright kiest de testvariant expliciet.
- Voor blijvende opslag leest de server `DATABASE_URL` uit de shell of `apps/server/.env.local`. De shell heeft voorrang. Gebruik een aparte ontwikkelomgeving. Ook via de [privéverbinding](vps.md#lokale-postgresql-verbinding) schrijft de server direct in de gekozen database. Bij verbindingsproblemen stopt de server. `pnpm start` vereist PostgreSQL.
- Skills staan in .agents/skills. Drie projectskills zijn ingecheckte bronbestanden. Externe tools staan in .tools en zijn herleidbaar via scripts/setup-skills.sh en pnpm-lock.yaml. Bewaar eigen werk erbuiten. Bij upgrades eerst de wijzigingen, licenties en scripts beoordelen, dan de pin bijwerken en opnieuw testen.

[Colyseus TypeScript SDK](https://docs.colyseus.io/getting-started/typescript) · [Server](https://docs.colyseus.io/server) · [Phaser 4](https://github.com/phaserjs/phaser/tree/v4.3.0/skills)

## Gevechten

De server simuleert slimes per kamer op de grasplateaus ten oosten van het startpunt. De browser stuurt alleen attack of heal met waarde true. De server kiest het doel en controleert afstand, richting en grondcontact opnieuw bij de slag. Een waarschuwing van 550 ms geeft spelers tijd om te springen. HP, afkoeltijden, slimes en nog niet opgepakte buit bestaan alleen in de kamer.

Moonstep gebruikt hetzelfde attack-bericht en dezelfde wachttijd van 600 ms. Tot en met 32 px volgt de slag na 140 ms. Tussen 32 en 64 px controleert de server eerst de volledige strook tot het doel op steun en vrije ruimte. Na 50 ms aanloop schuift de speler in 90 ms maximaal 32 px op. De slag volgt na 200 ms. Een sprong, het wegvallen van het doel, een nederlaag of het verbreken van de verbinding onderbreekt de beweging en de nog niet uitgevoerde slag. De speler blijft kwetsbaar.

In meadow_v22 deelt Player het volgnummer attackId, het vertrekpunt dashFrom en het bevestigde raakpunt impactX en impactY. Nul betekent dat het vertrekpunt of raakpunt ontbreekt. De timers en het gekozen doel blijven op de server. Phaser gebruikt de laatste vijf kolommen van de atlas voor aanvalshoudingen. De twee blauwe schaduwen volgen de afgelegde afstand. Alleen een bevestigde treffer krijgt een inslageffect. Zie [het PixelFX-onderzoek](pixelfx-combat.md).

De dichtstbijzijnde speler bij de buit krijgt één kristal en 10 XP of, bij een gekroonde slijm, een Moon core en 30 XP. Een uniek token in moonfall.rewards koppelt de XP en de inventariswijziging in één SQL-statement aan de actieve gast. Bij het laden telt de server de XP van die gast op. De effecten voor de slag, de treffer en het genezen zijn lokaal gegenereerde PixelFX-spritesheets. Draai pnpm skills:setup en daarna pnpm generate:assets om ze opnieuw te maken.

## Uitrusting en voortgang

De server accepteert via work ook equip (item en wear) en upgrade (stat). Dezelfde wachtrij als voor maken en verzamelen voorkomt gelijktijdige wijzigingen per speler. Per actie geldt 250 ms wachttijd. De server controleert bezit en berekent beschikbare punten uit de opgeslagen XP. Per niveau vanaf 2 is één punt beschikbaar tot niveau 10. De drempel voor niveau n is 5 × n × (n − 1) XP.

Het optionele JSONB-veld profile in moonfall.guests bevat uitrusting en gekozen eigenschappen. De actieve schrijver slaat wapen, pantser, kracht en vitaliteit op voordat de kamer de wijziging deelt. De inventaris blijft privé. De server bepaalt de aanvalskracht bij het begin van de slag en controleert het doel bij de treffer. Het pantser geldt bij ontvangst van schade. De twee slagen van het Moon sword vormen samen één aanval.

## Dorpsbewoners en opdrachten

De client tekent de drie bewoners op vaste posities uit het protocol. De server verwerkt alleen de opdracht en actie, controleert afstand en ondergrond en telt de twee meetpunten vanuit de simulatie. De twee grotmissies lezen het eigen bezit van de speler, ook na uitrusten. Alleen de eigenaar ontvangt het dagboek bij de eerste synchronisatie, bij herstel en na een wijziging. Andere spelers zien XP en de ster via het veld laureate.

Het dagboek staat in guests.journal (jsonb). Bij null begint de speler met een leeg dagboek. Eén SQL-statement controleert schrijver, geldigheid en vorige dagboekinhoud, vervangt het dagboek en voegt bij inlevering één XP-beloning toe. De server publiceert de wijziging na bevestiging en wacht bij vertrek op lopende opslag.

## Reizen en boeren

De server stuurt 512 hoogtes als skyline voor Moonmeadow. Het bericht route kiest een vaste bestemming, waaronder Lantern Walk bij X 3432, de wegwijzer bij X 4104 en Crystal Hollow bij X 4376. De server bepaalt positie en ondergrond. Een speler kan alleen levend en op de grond reizen, buiten winkels en de kerker, zonder aanval of lopende inventarisactie. Tussen reizen geldt 350 ms wachttijd.

Een account kan één homestead aanmaken. Het schone schema gebruikt moonfall.homes met een unieke eigenaar, UUID, wereld, indeling, toegang, motief en tuin. Een herhaald verzoek behoudt de oorspronkelijke keuze. De standaard is Public. Private is vanaf de eerste opslag mogelijk. Het spel migreert geen oude percelen en leest geen oude inventarisbewijzen. Installeer client en server van dezelfde versie en gebruik een schone spelomgeving.

De aparte room homestead_v5 gebruikt twee gedeelde chunks van 32 × 32 tegels, eigen spelers, een tuin en plaatsbare voorwerpen. Na vertrek en het verlopen van reserveringen sluit de room. Lege tuinen krijgen geen timer. Moonmeadow synchroniseert geen tuinen. De lijst toont maximaal twaalf openbare adressen per verzoek met naam, motief en favorietstatus. De wandeling toont eerst favorieten en kiest de overige adressen vanaf een dagelijks wisselend punt in de index. Verlopen gastaccounts zonder wachtwoord verdwijnen uit de lijst.

Housing beheert binnen één proces de actieve rooms, de reserveringen en de wisseling van schrijver. Een reservering geldt tien seconden, voor één account, bron en doel. Maximaal zeven gasten inclusief reserveringen en herstelplaatsen delen een huis met de eigenaar. De server controleert sessie, schrijver, toegang en revisie, slaat de buitenpositie en het dagboek op en draagt HP, maaltijd en wachttijden over. De client wist de oude kaart bij een geslaagde wissel. Bij een mislukte overstap blijft de bron actief of herstelt de speler via Moonmeadow. Na vertrek uit een huis komt de speler bij Lantern Walk terug. Huiscoördinaten worden nooit als wereldpositie opgeslagen.

De eigenaar bepaalt de toegang en het motief. Private verwijdert favorieten, haalt het adres uit getoonde lijsten, sluit bezoekers af en maakt eerdere reserveringen en herstelpogingen ongeldig. Een gast kan bewegen en Lumi aaien. Alleen de eigenaar mag de tuin bewerken of voorwerpen plaatsen. De server controleert bereik, grondcontact en een wachttijd van 200 ms. Eén transactie vergelijkt de schrijver, de vorige voorraad en de tuinrevisie, en schrijft tuin en voorraad samen weg. De room publiceert alleen bevestigde wijzigingen.

De server deelt epoch in hele Unix-seconden. Groei na water geven en het herstel van fruit lopen door tijdens afwezigheid. Elk etmaal van 40 minuten begint het volgende seizoen. Bereide maaltijden blijven in de inventaris tot consumptie. Het effect op aanval of verdediging duurt maximaal 120 seconden in de actieve sessie.

### Huisjes, opslag en dieren

De tuin en de drie interieurs delen één Colyseus-room en dezelfde toegangscontrole. De server verwerkt `door` met vertrek en bestemming, controleert grondcontact, HP, de werkelijk bezochte ruimte, de vrijgespeelde kamers en de reiswachttijd. Vanuit de tuin geldt dezelfde afstand als voor tuinieren. De server verplaatst speler en vos naar de nieuwe vloer. De kamers liggen op rij 10 met eigen zijwanden. Phaser tekent alleen de aanwezigen in de huidige ruimte.

Het JSONB-veld `homes.garden` bevat ook `cottage`. Bij oudere persoonlijke tuinen levert het schema een gemeubileerde Hearth zonder dieren en met een lege kist. De eerstvolgende geslaagde wijziging bewaart deze gegevens. De nieuwe acties via `farm` vereisen de verwachte revisie. Dezelfde transactie verwerkt materiaalverbruik, uitbreiding, opslag of productie en de inventaris. Alleen de eigenaar krijgt `household` met kistinhoud en voertijden bij binnenkomst, herstel en na opslag. De openbare tuin bevat alleen de inrichting per ruimte en de aanwezigheid van de dieren. De server berekent de opbrengst bij ophalen aan de hand van de opgeslagen tijd.

Start beide apps samen opnieuw en herlaad oude tabbladen vanwege de nieuwe versies van het gedeelde schema. De PXL-bron staat in `art/cottage.px.js`. Het commando `pnpm generate:assets` maakt ook de PixelFX-animatie voor binnenkomst en inrichting.

## Winkels en handel

De speler betreedt een winkel via de bijbehorende bewoner. De server controleert de afstand, bewaart de terugkeerpositie in de sessie en verplaatst de speler naar een van drie gedeelde interieurs op rij 126. De simulatie maakt hiervoor in de kaartkopie per winkel tien kolommen vrij op rij 120–125. Bewegen en springen blijven mogelijk. Bouwen, verzamelen en checkpoints zijn er uitgeschakeld. Na opnieuw inloggen start de speler bij het laatste buiten opgeslagen checkpoint.

De server leest trade met een strikt schema voor enter, leave, buy, sell, forge, drink of gift. Per speler geldt een wachttijd van 200 ms en één lopende inventarisactie. De server kiest het assortiment op basis van de positie en berekent de prijs. De transactie voor de werkplaats vergrendelt de gast en vergelijkt de hele voorraad voordat die wordt vervangen. Goud, drankjes, vriendschap per bewoner en beide smeedrangen gebruiken bestaande stapels in moonfall.inventory. De eigenaar ontvangt inventory en traded. Andere spelers zien de positie en de twee smeedrangen via Player.

De derde gift aan dezelfde bewoner voltooit de vriendschap en verlaagt aankoopprijzen daar met één goudstuk. Per bewoner zijn maximaal drie giften mogelijk. Een drankje herstelt na opslag maximaal 55 HP bij een levende speler. De wachttijd van vier seconden staat los van heal.

## Crystal Hollow

De room opent de cellen in kolommen 240–271, rijen 120–125 in een kopie van de kaart voor botsingen en streaming. De opgeslagen wereld blijft intact. De speler gebruikt hollow met gate bij een ingang of open bij een vrijgespeelde kist. De server controleert positie, grondcontact, HP, wachttijd en lopende acties. Bouwen en nieuwe checkpoints zijn hier uitgeschakeld.

Per room bepalen stage, foeHp, tell, aim en pulse de huidige tegenstander, waarschuwing en inslag. De server vergrendelt de doorgang en bepaalt op het moment van inslag wie nog binnen bereik is. Na 30 seconden zonder levende spelers begint de reeks opnieuw. Een enkele SQL-instructie kent per gast en uniek uitrustingsstuk de buit en XP toe. Alleen een nieuwe inventarisrij levert XP op. Deze voorwerpen zijn niet verhandelbaar of verbruikbaar. Bij toekomstige verwijdering van zulke items is een apart register voor geopende kisten nodig.

Het originele titelbeeld staat in `art/moonmeadow.png` en is op verzoek gemaakt met ImageGen. Exporteer met `ffmpeg -i art/moonmeadow.png -q:v 2 -pix_fmt yuvj444p apps/client/public/assets/title.jpg`. De animaties gebruiken CSS en respecteren verminderde beweging.

## The First Moonfall

De roomversies zijn meadow_v22 en homestead_v5. Werk server en client samen bij. De server maakt in de kaartkopie kolommen 64–127 op rij 120–125 vrij voor Whispering Forest, met een platform op rij 124. Spelers reizen via de kaart. Het laatste controlepunt buiten het bos blijft behouden. De route naar de bel vereist de persoonlijke Echo en een voltooide brug.

Spelers in dezelfde room zien elkaar en hun metgezellen. Elk personage bouwt zelf de drie brugdelen. De privévoorraad bevat het aantal geplaatste delen in `built` en de gedragen balk in `timber`. De server gebruikt deze stand voor botsingen, acties en de route naar de bel. De kaart en de brug volgen hetzelfde inventory-bericht. Bij bestaande accounts blijven eerder zelf gebouwde delen en beloningen behouden. De oude kolom `worlds.bridge` blijft ongemoeid en wordt niet meer gelezen.

Het bericht moonfall accepteert één actie uit het protocol. De server controleert onder meer positie, grondcontact, fase en de wachttijd van 300 ms. Voor een brugdeel controleert de server binnen één transactie de schrijver en de vorige voorraad, en slaat hij het verbruik en de nieuwe stand samen op. De band met Lumi, Echo, maanscherven, tijd van de laatst geïnde ster en decoratievrijgaven staan ook in de privévoorraad. Deze waarden zijn uitgesloten van handel en kistopslag.

Elke speler heeft een eigen Moonfall. Alleen die speler ontvangt bij wijzigingen het bericht `moonState` met fase, starttijd, levenspunten van de Starwarden en waarschuwing voor de schokgolf. De server bepaalt het doelwit en de schade per vechter. De schokgolf kan alleen de bijbehorende speler raken, eenmaal per aanval, op de grond binnen 84 pixels. Alleen na eigen winst kan de speler het fragment ophalen. De timer loopt door bij een kort verbindingsverlies en tijdens een bezoek aan een homestead. Een nieuwe sessie of serverherstart beëindigt het actieve gevecht.

De bewerkbare bronnen staan in art/forest.px.js en art/gear.px.js. Met pnpm generate:assets genereer je ook het ingekleurde PixelFX-effect arcane/star-fall. Alleen de spritesheets en licentiebestanden gaan mee naar de browser.
