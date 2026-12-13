# Mobile RPG

Moonmeadow is the first playable multiplayer region in this mobile pixel RPG. The game runs in English on all devices. To play together, open two different browser profiles. A second tab in the same profile takes over the existing guest session.

Your name appears in mint green and other players’ names in pale yellow. Tap your portrait at the top right to change your name, skin tone, hair, outfit and scarf. Tap **Save** to share your look with the room. Your character and last position on solid ground are saved. Keep your browser’s guest cookie, which expires after 90 days. Account recovery is unavailable.

Move with the arrow keys, A/D or the touch controls. Jump with ▲, Space, W or Up. Hold a direction as you jump.

Jump onto the first terrace on either side of spawn to find a pink slime. When **!** appears, jump or move away to dodge. Stand within two tiles and tap **Attack** or press **J**. Three unarmed hits at level one defeat a pink slime. The closest grounded player within two tiles automatically collects its crystal and 10 XP. Slimes return after 18 seconds.

Tap **+ Heal** or press **H** for up to 40 HP every eight seconds. At zero HP you return to spawn after three seconds with full health and keep your items and XP. Health lasts for the session. XP and crystals are saved with your guest.

Open **Backpack → Gear** to craft an Oak sword from one wood or a Woven vest from one plant fiber. Tap **Equip** to wear it. You have one weapon slot and one armor slot. Swapping gear keeps the previous item. Gear and stat choices persist with your guest.

Your first 10 XP takes you to level 2. Each level up to 10 earns one permanent choice of **Strength** (+1 damage) or **Vitality** (+15 maximum HP). Look for purple crowned slimes near X 3608 and X 4600. They have 12 HP, deal 32 damage before armor and drop one Moon core and 30 XP. Combine a core with a crystal for a Moon sword or with stone for Scale armor.

A full day and night lasts 40 minutes. Watch for drifting pollen in daylight and fireflies after sunset, when lanterns and campfires glow brighter. Look for hares and moths among the trees. Lumi, your moon fox, follows you. Stand still and tap Lumi or press **F** to pet the fox.

Stand near a plant, tree, loose stone or cave crystal. Tap **Gather** and then **Pick up**, or press **E** twice. Anyone nearby can collect the drop. The first player to pick it up gets the material. Tap one of the four material slots or press **1–4** to inspect that stack. Press **I** to open your backpack and **Esc** to close it.

Open **Backpack → Crafting**. Gather one plant fiber for a banner or two for a gathering basket. The basket doubles plant fiber pickups and the stone axe doubles wood pickups. Both work automatically. Craft a campfire from wood and stone or a moon lantern from wood and crystal. Choose **Place here** on grass or an empty cave floor. Step aside to see what you built. Stand on your own item and open your backpack to pack it up.

Walk up to a lantern and tap **Turn off** or **Turn on**. Other players see the change, which persists across restarts. The map spans 512 × 128 tiles. To explore underground, head right from spawn, jump onto the first terrace and follow the path to the glowing pillar at X 4440. Keep moving until you land on the first lower platform. Alternate left and right to descend. Jump diagonally to climb back up.

## Village shops

Gather and pick up plant fiber near X 4104. Tap Mira or press **T**, choose **Enter Moon Market** and tap the shop button or press **B**. Sell the fiber for 3 gold. Walk around inside, then choose **Leave** or press **X** with the shop menu closed. You return to your original position. Use **Q** to choose a nearby villager if several are close.

| Villager | Shop                                  | Offers                              | Preferred gift |
| -------- | ------------------------------------- | ----------------------------------- | -------------- |
| Mira     | Moon Market                           | Fiber, wood, stone and crystals     | Fiber          |
| Bram     | Ember Forge                           | Wood, stone and equipment upgrades  | Stone          |
| Elara    | Dew Apothecary, inside Crystal Hollow | Fiber, crystals and healing potions | Fiber          |

The Backpack shows your saved gold and potions. Each trade moves one item. Give a villager three gifts to become close friends and save 1 gold on each purchase or upgrade there. Selling prices stay fixed.

- Equip a sword or armor before visiting Bram. Each of three permanent ranks adds 1 ATK to all equipped swords or 2 DEF to all equipped armor. The two tracks cost 12, 24 and 36 gold each before discounts.
- Buy a potion for 4 gold. When hurt, tap the bottle or press **P** to restore up to 55 HP. Potions have a four-second cooldown separate from **Heal**.

## Village quests

Open **Journal** (book icon on small screens, **Q** on keyboard). Tap a villager or press **T** near them to talk. Accept a quest, check progress in the journal and return to the same villager when the marker changes to **?**.

- **Mira** stands left of the meadow gate. Walk to both gold diamonds on the ground for **15 XP**.
- **Bram** stands right of the gate. Show him the Gloom shell for **25 XP**.
- **Elara** waits just inside Crystal Hollow. Show her Bloomthorn for **60 XP**. After the last chest, exit to the meadow and enter again to reach her.

Equipped and previously collected relics count and stay yours. Each reward is permanent for your saved guest and can be claimed once. All three earn a gold star beside your name, visible to other players.

## Crystal Hollow

Near spawn (X 4104), choose **Crystal Hollow** or press **R**. Head right. Defeat Gloomwing, then walk to the first chest and tap **Open chest** or press **R**. Equip the Gloom shell in **Backpack → Gear** for 16 defense. The chest also awards 10 XP.

Shardback shows when to jump. Elder Bloom combines both attacks and speeds up at half health. Move out of the tall red area to escape roots. For a low red shockwave, wait for **Jump now!** before jumping. Attack from the ground between warnings.

The final chest awards 60 XP and Bloomthorn, a blade with 8 base damage. Each guest can collect each chest once. Choose **Return home** at the entrance or far end. Players in the same room share the fight. Encounters reset after 30 seconds without a living player in the dungeon or when the room closes. Fresh sessions resume from the last checkpoint outside.

## Lokaal starten

Gebruik Node 24.22.3, pnpm 11.5.1 en Git. Stel eerst de [PostgreSQL-verbinding](docs/vps.md#lokale-postgresql-verbinding) in. De skillinstaller gebruikt Bash en symlinks.

```sh
pnpm install --frozen-lockfile
pnpm skills:setup
pnpm dev
```

Open [localhost:5173](http://localhost:5173). De [healthcheck](http://127.0.0.1:2567/health) hoort HTTP 200 te geven. De server luistert standaard alleen lokaal. De publieke sprites staan in de repository. Voor spelen en bouwen kun je de skillinstallatie overslaan.

| Commando              | Doel                                                                                 |
| --------------------- | ------------------------------------------------------------------------------------ |
| pnpm dev              | Start Vite, Colyseus en de TypeScript-watcher voor het protocol                      |
| pnpm generate:assets  | Genereer sprites en effecten lokaal met PXL en PixelFX                               |
| pnpm check / pnpm fix | Controleer of corrigeer met Ultracite en Biome                                       |
| pnpm typecheck        | Controleer alle workspaces, scripts en browsertests                                  |
| pnpm test             | Start een tijdelijke server met drie echte SDK-clients                               |
| pnpm build            | Compileer het protocol, de server en de webclient                                    |
| pnpm knip             | Zoek ongebruikte code, ontbrekende en onnodige dependencies, ook in productiemodus   |
| pnpm verify           | Draai alle bovenstaande kwaliteitscontroles en builds zonder bestanden te corrigeren |
| pnpm test:e2e         | Test de gebouwde server en Vite-client in Chromium op poorten 2579 en 4179           |
| pnpm start            | Start de gebouwde Node-server                                                        |

Installeer voor de browsertest eenmalig Chromium met `pnpm exec playwright install chromium --only-shell`.

## Een andere wereld

Dezelfde serverseed geeft na een herstart dezelfde basiskaart. Start bijvoorbeeld met `WORLD_SEED=dennenbos pnpm dev` om een andere kaart te verkennen. De standaardseed is `maanweide-1`. Iedere speler krijgt de kaart van de server. Loop en spring naar links of rechts om de 2.048 pixels brede wereld te verkennen.

## Verder bouwen

- [AGENTS.md](AGENTS.md) is de centrale werkwijze voor Codex, Cursor en Hermes.
- [Prompts en agentinstellingen](docs/prompts.md) bevatten kant-en-klare opdrachten.
- [Architectuur](docs/architecture.md) beschrijft de pakketten, grenzen en vervolgstappen richting MMO.
- [VPS](docs/vps.md) beschrijft een eerste installatie op Linux met systemd en Caddy.
- [CI](.github/workflows/verify.yml) controleert wijzigingen en de reproduceerbaarheid van de sprites.

Elke room ondersteunt maximaal 32 verbindingen. Rooms in hetzelfde proces gebruiken één opgeslagen wereld en delen de lantaarnstand. Spelers zien alleen deelnemers in hun eigen room.
