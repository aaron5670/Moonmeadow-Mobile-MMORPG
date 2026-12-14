# Architecture and boundaries

## First playable milestone

| Directory                | Responsibility                                                                   |
| ------------------------ | -------------------------------------------------------------------------------- |
| apps/client/src          | Phaser 4.3 with Vite, input, camera, scenery, HUD and Colyseus SDK               |
| apps/server/src          | Colyseus 0.18 on Node 24, WebSocket transport, health check, room and simulation |
| packages/protocol/src    | Schema 5, Zod 4, room and message names, world constants                         |
| art and scripts          | Editable pixel art, local generation and pinned skill versions                   |
| apps/server/test and e2e | Network contract and visible interactions                                        |
| deploy                   | Example configuration for a single server                                        |

Both apps import `@rpg/protocol`. Turbo builds it before its consumers. After a schema change, restart the server and browsers if an old session is still active. For incompatible changes, bump the room version and plan how older clients can sign out or reload.

1. The title screen requests the current session via `POST /guest`. The server handles `session`, `guest`, `register`, `login`, `upgrade` and `logout` through the shared `access` schema. Phaser starts when play begins. The server checks the session on entry to `meadow_v22`.
2. On a direction change or jump, the client sends `move` with `axis` (−1, 0 or 1), `jump` (boolean) and `seq` (1–65535). It repeats a held direction as a number every 100 ms. A separate `jump` message with `true` also works. Only grounded players can jump.
3. The server accepts up to 30 messages per second per client and WebSocket messages up to 4096 bytes. Input expires after 400 ms. The server alone determines position, time and collisions. Sequence numbers acknowledge processed input and never grant extra movement.
4. Both rooms run at 30 Hz. Immediately after each simulation step, the server sends changes with elapsed room time `simulationMs`, the last processed sequence number `moveId` and vertical velocity `vy`. Movement runs at 72 world pixels per second, capped at 100 ms per step with substeps of at most 10 ms.
5. The local player and camera respond on the next frame. The client computes a separate display position using shared movement logic and received tiles. After acknowledgement, it replays pending input and gradually corrects small deviations. Players can walk, jump, reverse direction and stop during a short network stall. If a jump acknowledgement arrives late, the client advances vertical movement separately. Prediction stops after about 467 ms without updates (the input timeout plus two simulation steps). If updates arrive without acknowledgement, old input expires after the same interval. After a rendering pause longer than 200 ms, the client restarts from the server position. The HUD, interactions and combat use confirmed state.
6. Other players, their foxes and slimes follow a timeline two simulation steps behind. Only the newest timestamp per frame adjusts the clock. When the buffer empties, moving players and their foxes can continue horizontally for up to five steps and at most twelve pixels. The client never predicts other players’ jumps or attacks. The camera preserves fractional world pixels. Phaser uses Canvas for recognized software drivers and automatic renderer selection otherwise. The local name appears in mint green. The count covers only the current room. Leaving removes the player and their input.

See [Colyseus prediction and reconciliation](https://docs.colyseus.io/netcode/client-prediction), [server reconciliation](https://gabrielgambetta.com/client-side-prediction-server-reconciliation.html) and [snapshot interpolation](https://gafferongames.com/post/snapshot_interpolation/). The tests in `e2e/motion.spec.ts` check displacement per frame at 30, 60 and 120 Hz with delayed and batched messages.

Each meadow room allows 32 connections and each homestead allows eight. Meadow rooms in one Node process share the map and lanterns. Each room simulates its players independently.

## Mobile controls and installation

HTML controls sit above the Phaser world. The play area blocks text selection and the iOS context menu. Only the movement and action button groups explicitly intercept default touch gestures. Arrows capture pointers per finger. Touching Attack immediately triggers its existing click handler. The server checks the attack and cooldown. Dialogs scroll vertically and the name field supports selection and paste.

Serve `apps/client/dist` from the root of one HTTPS origin, including `manifest.webmanifest`, `sw.js` and the icons. The manifest’s `fullscreen` mode falls back to `standalone` where needed. Applying the Fullscreen API to the whole document keeps HTML controls visible. The service worker registers only in production builds and handles only navigation to `/`. On network failure, it shows an English retry page. It stores no game versions, guest data or actions. Regenerate icons from `art/mobile.px.js` with `pnpm generate:assets`.

The layout follows [Apple Game Controls](https://developer.apple.com/design/human-interface-guidelines/game-controls) and [Albion Online’s contextual menus](https://forum.albiononline.com/index.php/Thread/122751-Mobile-Beta-Changelog-Queen-Update/). See also [WebKit on installation from other browsers](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/), [guest cookies during installation](https://webkit.org/blog/14787/webkit-features-in-safari-17-2/) and [MDN on display modes](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest/Reference/display).

## Music and sound

The client uses Phaser’s sound manager. Effects load after scene startup. The first touch or keypress loads music for the current area only. The two tracks crossfade briefly. Moonmeadow music continues in shops. Muting, hiding the tab or losing the connection pauses music. The browser stores volume and mute settings locally.

The first sync after connection establishes a baseline. Footsteps, jumps and landings follow local movement. The client compares received values for combat, loot and Lumi. Only changes affecting the local player and nearby events produce sound. Trade, travel, workshop and farm sounds wait for server confirmation. Audio leaves gameplay rules and network messages unchanged.

Original scores and instruments live in `scripts/music.mjs` and effects in `scripts/sound-effects.mjs`. Run `pnpm generate:audio` to have Node write the WAV files and FFmpeg with libmp3lame encode the two MP3s in `apps/client/public/audio`. The browser and normal build use the included files.

## Guest accounts and storage

- The server checks `Origin` and uses a random 32-byte secret in an `HttpOnly` cookie with `SameSite=Strict`. Production adds `Secure` and the `__Host-` prefix. The server stores a SHA-256 session hash and, when needed, a separately salted [scrypt](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) password hash (N=32768, r=8, p=3). Signing in or adding a password replaces the session. Only guests lose access if they lose the cookie. The server limits concurrent requests and login attempts per name.
- Each guest has one active session. A new session takes over and a writer ID prevents stale sessions from overwriting progress. The server saves changed grounded positions every three seconds and on departure. It checks support and clearance on restore. A crash can lose the latest movement.
- After a disconnect, the seat stays reserved for 12 seconds. The browser tries to restore the socket first, then sign in again. The server resends nearby chunks.
- `moonfall.worlds` stores the seed, version, tiles, decoration, light state and revision. For toggle requests, the server checks grounded position, distance, revision and session. A conditional update prevents duplicate changes. Players see the new state only after persistence succeeds.
- Set `MOONFALL_TEST_DATABASE` only for a separate, empty test database. From the project root, run `pnpm verify` for storage tests and `pnpm --filter @rpg/server bench:homes` for the search benchmark. Each trial creates a unique schema in a transaction that rolls back.

## Gathering and backpack

- The client sends `gather` with a tile index and `drop` (`null` to harvest, otherwise the loot UUID). The server checks ground contact, matching foot height and a maximum horizontal distance of 24 pixels. Each player can have one action in flight, with a 250 ms cooldown per action type.
- On the saved map, T and P yield wood, G yields crystal and B, F and M yield plant fiber. Loose stones replace fiber plants in columns where division by seven leaves a remainder of one. Collisions use the original tiles.
- Rooms in a process share harvested locations. For each tile, `World.harvested` holds the drop UUID or an empty string after pickup. Regrowth removes the entry and expires any remaining loot. Plants take 6 seconds, trees 15, stone 18 and crystal 24.
- PostgreSQL stores the latest UUID and deadline per location in `moonfall.harvests`. On pickup, the server locks the guest row and checks the writer ID. One SQL statement clears the valid UUID and increments the stack in `moonfall.inventory`. Only the owner receives `inventory` at startup, after pickup and on reconnect. Keys 1–4 open the corresponding backpack row. The screen shows only occupied slots when space permits.

## Crafting and placement

- The client sends `work` with `craft` and a recipe, `place` and an item, or `pack` alone. The server uses the tile under the player, checks ground contact and allows one inventory action at a time. Each work type has a 250 ms cooldown. The matching tool doubles wood or fiber pickups to two units.
- The server locks the guest row and compares stored inventory with expected stacks. One transaction covers recipe costs and output, placement or packing. The primary key of `moonfall.buildings` prevents double placement on a tile. Only the owner can pack an item.
- Rooms in one process share placed objects. `World.buildings` maps floor tiles to types. Ownership stays on the server. These objects leave collisions unchanged. Campfires and moon lamps emit a local glow.

## Living world

- Every 100 ms the server derives the phase of a 40-minute cycle from Unix time. Rooms and restarts share the same clock. The local clock for the sun, moon, pollen, fireflies and light levels keeps running between updates and gradually corrects small deviations. A light source’s glow disappears with the object.
- For each strip of sixteen columns, the server selects a continuous grass path for a hare or moth. The client computes movement from the shared path and time. These animals are decorative.
- Each player has one moon fox. The client uses the same calculation as the server for the local fox’s following position and resting pose. The `pet` message accepts only `true` for the player’s own resting fox. The room sees the reaction for 1.8 seconds. The fox leaves with its player. The atlas comes from `art/life.px.js`.

## Characters and animation

- Players choose a name and appearance once at registration or guest creation. The client shows a local preview. The protocol checks all ranges and allows 2–12 characters after normalization. Names start with a letter and may then contain letters, digits, hyphens or underscores.
- The unique PostgreSQL column `name_key` holds the normalized lowercase name. The old `dress` action cannot change a profile. Guests add a password to the same row and keep their inventory, position and progress.
- The server determines direction and frame from actual displacement, vertical velocity, ground contact and room time. The local player uses the same animation function with local movement and frame time. The first 24 pixels of ground movement show walking steps, followed by a run animation. Speed and collisions stay the same. Idle characters alternate between two poses every 560 ms.
- Running `pnpm generate:assets` on `art/adventurers.px.js` produces one atlas with 17 columns and 39 rows of 24 × 20 pixel frames. Keep body, hair, clothing and scarf rows aligned with the offsets in `apps/client/src/avatar.ts`. The editor and game share this layout. Check foot anchors and all combinations after changes.
- Phaser hides offscreen characters and keeps nameplates at a fixed screen size. The local name takes priority. If all four vertical positions are occupied, an overlapping nameplate disappears until space opens up.

## World generation

On first startup, the server uses `WORLD_SEED` (default `maanweide-1`) to generate one 512 × 128 map of 16 × 16 pixel tiles. The same seed and generator version produce the same terraces, shafts, tunnels, ore veins and decorations. The saved map takes precedence if the seed changes. Players can walk past each other. When moving from v15 to v17, update the server and browser together and reload old tabs.

- The browser registers its `terrain` handler before sending `ready` with `true` once. The server ignores other values and repeats. Only the simulated player position determines which chunks a player receives.
- The server keeps the entire map and builds a shared cache per room. Each of the 64 chunks contains 32 × 32 tiles. Players receive up to a 3 × 3 window around them, starting with six chunks. After a boundary crossing, `keep` contains all active keys and `added` contains only new chunks. The player list remains visible room-wide.
- Each chunk uses local row-major order. In `tiles`, 0 means air, c open cave, 1–2 grass, 3–4 dirt, 5–6 stone, 7 ore and 9 a wooden platform that collides only on landing. Props also determine harvest locations. Each movement step checks only relevant tiles along the character’s edge.
- Phaser stores nearby chunks as text and draws a 512 × 512 pixel texture only on approach. Extra margin keeps treetops visible at screen edges. The client releases offscreen textures and objects. Camera, parallax, glow and pixel rendering are local.
- This version excludes tile editing. Lantern Walk supports travel between rooms. Tests cover every chunk boundary, 32 seeds, descending and jumping back up, a late join and invalid input.

## Next steps toward an MMO

1. Design server-controlled tile editing with checks for reach, visibility and simultaneous actions.
2. Add recovery and account linking across devices.
3. Test crash recovery and backups before storing real player data.
4. Divide the world into zones with one server owner per entity. Design handoff and visibility. Measure tick duration, latency, memory and bytes per player under load before adding processes.

## Development environment

- TypeScript checks project code strictly. `skipLibCheck` skips internal checks of external declaration files. Public types remain checked at their points of use.
- If an editor injects another Node binary, compare `node -p process.execPath` with `pnpm exec node -p process.execPath`. Put the usual Node 24 binary first in that shell with `export PATH="$(dirname "$(node -p 'process.execPath')"):$PATH"`. This avoids native module errors in Vite and Knip on macOS.
- Vite reports the Phaser bundle size. Measure time to first frame and memory on real phones before further optimization.
- Development defaults to localhost. For a separate server, set `VITE_SERVER_URL` in `apps/client/.env.local`. The URL is public and fixed at build time.
- Vite proxies `/game/` locally to port 2567. Without `DATABASE_URL`, `pnpm dev` starts on `127.0.0.1` with temporary accounts and a separate cookie. A new join starts with an empty character profile. Restarting the server clears accounts too. Playwright explicitly selects test mode.
- For persistent storage, the server reads `DATABASE_URL` from the shell or `apps/server/.env.local`. The shell takes precedence. Use a separate development database because the server writes directly to the selected database. Connection failures stop the server. `pnpm start` requires PostgreSQL.
- Skills live in `.agents/skills`. Three project skills are checked in. External tools live in `.tools` and can be traced through `scripts/setup-skills.sh` and `pnpm-lock.yaml`. Keep your own work outside that directory. Before upgrading, review changes, licenses and scripts, then update the pin and retest.

[Colyseus TypeScript SDK](https://docs.colyseus.io/getting-started/typescript) · [Server](https://docs.colyseus.io/server) · [Phaser 4](https://github.com/phaserjs/phaser/tree/v4.3.0/skills)

## Combat

Each room simulates slimes on the grass plateaus east of spawn. The browser sends only `attack` or `heal` with `true`. The server selects a target and rechecks distance, facing and ground contact at impact. A 550 ms warning gives players time to jump. HP, cooldowns, slimes and unclaimed loot exist only in the room.

Moonstep uses the same `attack` message and 600 ms cooldown. Within 32 px the hit follows after 140 ms. Beyond 32 and up to 64 px, the server first checks support and clearance along the entire path to the target. After a 50 ms windup the player moves up to 32 px in 90 ms. The hit lands at 200 ms. Jumping, losing the target, defeat or disconnection cancels movement and any pending hit. The player remains vulnerable.

In `meadow_v22`, `Player` shares the sequence number `attackId`, starting position `dashFrom` and confirmed impact coordinates `impactX` and `impactY`. Zero indicates a missing start or impact point. Timers and target selection stay on the server. Phaser uses the last five atlas columns for attack poses. Two blue afterimages follow the distance traveled. Only confirmed hits trigger impact effects. See the [PixelFX research](pixelfx-combat.md).

The player closest to the drop receives one crystal and 10 XP, or a Moon core and 30 XP for a crowned slime. A unique token in `moonfall.rewards` ties XP and inventory changes to the active guest in one SQL statement. On load, the server sums that guest’s XP. Attack, impact and healing effects use locally generated PixelFX spritesheets. Rebuild them with `pnpm skills:setup` followed by `pnpm generate:assets`.

## Equipment and progression

The server also accepts `equip` (`item` and `wear`) and `upgrade` (`stat`) through `work`. The shared crafting and gathering queue prevents simultaneous changes per player. Each action has a 250 ms cooldown. The server checks ownership and computes available points from stored XP. Each level from 2 through 10 grants one point. Level n requires 5 × n × (n − 1) XP.

The optional JSONB field `profile` in `moonfall.guests` holds equipment and selected attributes. The active writer saves weapon, armor, strength and vitality before the room shares the change. Inventory stays private. The server determines attack power at the start of a strike and checks the target at impact. Armor applies when taking damage. Both Moon sword strikes count as one attack.

## Villagers and quests

The client draws three villagers at fixed protocol positions. The server accepts only the quest and action, checks distance and footing, and tracks both milestones from the simulation. The two cave quests check the player’s own items, including equipped items. Only the owner receives the journal on initial sync, recovery and changes. Other players see XP and the star through `laureate`.

The journal lives in `guests.journal` (JSONB). A null value starts an empty journal. One SQL statement checks the writer, validity and previous contents, replaces the journal and adds one XP reward on turn-in. The server publishes the change after confirmation and waits for pending saves on departure.

## Travel and farming

The server sends 512 heights for Moonmeadow’s skyline. The `route` message selects a fixed destination, including Lantern Walk at X 3432, the signpost at X 4104 and Crystal Hollow at X 4376. The server determines position and footing. Travel requires a living, grounded player outside shops and the dungeon, with no attack or inventory action in progress. Travel has a 350 ms cooldown.

Each account can create one homestead. A fresh schema uses `moonfall.homes` with a unique owner, UUID, world, layout, access, motif and garden. Repeated requests preserve the original choice. Access defaults to Public. Private is available from the first save. The game skips legacy plot migration and ignores old inventory receipts. Use matching client and server versions in a clean game environment.

The separate `homestead_v5` room has two shared 32 × 32 chunks, its own players, a garden and placeable objects. The room closes once players leave and reservations expire. Empty gardens have no timer. Moonmeadow does not sync gardens. Each directory request returns up to twelve public addresses with name, motif and favorite status. The walk lists favorites first, then picks remaining addresses from a starting point in the index that rotates daily. Expired guests without passwords drop off the list.

Within one process, `Housing` manages active rooms, reservations and writer handoff. Each reservation lasts ten seconds for one account, source and destination. Up to seven guests share a home with the owner, counting reservations and reconnect slots. The server checks session, writer, access and revision, saves outdoor position and journal, and transfers HP, meal and cooldowns. On success, the client clears the old map. On failure, the source stays active or the player recovers through Moonmeadow. Leaving a home returns the player to Lantern Walk. Home coordinates are never saved as world positions.

The owner controls access and motif. Switching to Private removes favorites, hides the address from displayed lists, disconnects visitors and invalidates earlier reservations and reconnect attempts. Visitors can move and pet Lumi. Only the owner can tend the garden or place objects. The server checks reach, ground contact and a 200 ms cooldown. One transaction compares the writer, previous inventory and garden revision, then saves garden and inventory together. The room publishes only confirmed changes.

The server shares `epoch` in whole Unix seconds. Watered crops grow and fruit replenishes while players are away. Each 40-minute day starts the next season. Prepared meals stay in inventory until eaten. Their attack or defense bonus lasts up to 120 seconds in the active session.

### Cottages, storage and animals

The garden and three interiors share one Colyseus room and access policy. The server handles `door` with origin and destination, checking ground contact, HP, actual location, unlocked rooms and travel cooldown. From the garden, the gardening distance limit applies. The server moves the player and fox to the new floor. Interiors sit on row 10 with their own side walls. Phaser draws only occupants of the current space.

The JSONB field `homes.garden` also contains `cottage`. For older personal gardens, the schema supplies a furnished Hearth with no animals and an empty chest. The next successful change persists these defaults. New `farm` actions require the expected revision. The same transaction handles materials, expansion, storage or production alongside inventory. Only the owner receives `household` with chest contents and feeding times on entry, recovery and after saving. The public garden exposes only room furnishings and animal presence for the cottage. The server calculates yield at collection from the saved time.

Restart both apps together and reload old tabs for the new shared schema versions. The PXL source is `art/cottage.px.js`. Running `pnpm generate:assets` also generates the PixelFX animation for entry and decorating.

## Shops and trade

Players enter a shop through its villager. The server checks distance, saves the return position in the session and moves the player into one of three shared interiors on row 126. The simulation clears ten columns per shop on rows 120–125 in the map copy. Players can move and jump. Building, gathering and checkpoints are disabled. After signing in again, players start at their last outdoor checkpoint.

The strict `trade` schema accepts `enter`, `leave`, `buy`, `sell`, `forge`, `drink` or `gift`. Each player has a 200 ms cooldown and one inventory action at a time. The server selects stock by position and calculates prices. The workshop transaction locks the guest and compares the entire inventory before replacing it. Gold, potions, friendship per villager and both forge ranks use existing stacks in `moonfall.inventory`. The owner receives `inventory` and `traded`. Other players see position and both forge ranks through `Player`.

A third gift to the same villager completes the friendship and reduces purchase prices there by one gold. Each villager accepts up to three gifts. After saving, a potion restores up to 55 HP to a living player. Its four-second cooldown is independent of `heal`.

## Crystal Hollow

The room opens columns 240–271 on rows 120–125 in a map copy for collisions and streaming. The stored world stays intact. Players send `hollow` with `gate` at an entrance or `open` at an unlocked chest. The server checks position, ground contact, HP, cooldown and pending actions. Building and new checkpoints are disabled here.

Each room uses `stage`, `foeHp`, `tell`, `aim` and `pulse` to determine the current opponent, warning and impact. The server locks the passage and checks who remains in range at impact. The sequence resets after 30 seconds without living players. One SQL statement grants loot and XP per guest and unique equipment item. Only a new inventory row grants XP. These items cannot be traded or consumed. Allowing their removal later would require a separate record of opened chests.

The original title image in `art/moonmeadow.png` was made with ImageGen on request. Export it with `ffmpeg -i art/moonmeadow.png -q:v 2 -pix_fmt yuvj444p apps/client/public/assets/title.jpg`. CSS animations respect reduced motion preferences.

## The First Moonfall

The room versions are `meadow_v22` and `homestead_v5`. Update server and client together. In the map copy, the server clears columns 64–127 on rows 120–125 for Whispering Forest, with a platform on row 124. Players travel via the map and keep the last checkpoint outside the forest. Reaching the bell requires the player’s own Echo and a completed bridge.

Players in the same room see each other and their companions. Each character builds all three bridge sections individually. Private inventory tracks installed sections in `built` and the carried beam in `timber`. The server uses this state for collisions, actions and access to the bell. The map and bridge use the same `inventory` message. Existing accounts keep their own completed sections and rewards. The legacy `worlds.bridge` column remains untouched and unused.

The `moonfall` message accepts one protocol action. Server checks include position, ground contact, phase and a 300 ms cooldown. For a bridge section, one transaction checks the writer and previous inventory, deducts materials and saves the new state. Private inventory also stores the bond with Lumi, Echo, moon shards, last star collection time and decoration unlocks. These values cannot be traded or stored in chests.

Each player has an individual Moonfall. Only that player receives `moonState` updates with phase, start time, Starwarden HP and shockwave warning. The server determines target and damage per fighter. Each shockwave can hit only the corresponding grounded player within 84 pixels, once per attack. Only a personal victory unlocks fragment collection. The timer continues through brief disconnects and homestead visits. A new session or server restart ends the active fight.

Editable sources live in `art/forest.px.js` and `art/gear.px.js`. Running `pnpm generate:assets` also generates the recolored PixelFX effect `arcane/star-fall`. Only spritesheets and license files ship to the browser.
