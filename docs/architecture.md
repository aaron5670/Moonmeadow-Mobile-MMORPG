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

1. The title screen requests the current session via `POST /guest`. The server handles `session`, `guest`, `register`, `login`, `upgrade`, `logout`, `issueCode`, `revokeCode` and `recover` through the shared `access` schema. Phaser starts when play begins. The server checks the session on entry to `meadow_v26`.
2. On a direction change or jump, the client sends `move` with `axis` (−1, 0 or 1), `jump` (boolean) and `seq` (1–65535). It repeats a held direction as a number every 100 ms. A separate `jump` message with `true` also works. Only grounded players can jump.
3. The server accepts up to 30 messages per second per client and WebSocket messages up to 4096 bytes. Input expires after 400 ms. The server alone determines position, time and collisions. Sequence numbers acknowledge processed input and never grant extra movement.
4. All three room types run at 30 Hz. Immediately after each simulation step, the server sends changes with elapsed room time `simulationMs`, the last processed sequence number `moveId` and vertical velocity `vy`. Movement runs at 72 world pixels per second, capped at 100 ms per step with substeps of at most 10 ms.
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
- Set `MOONFALL_TEST_DATABASE` only for a separate, empty test database. From the project root, run `pnpm verify` for storage tests and `pnpm --filter @rpg/server bench:homes` for the search benchmark. Storage fixtures roll back inside unique schemas except for the [recovery race](../apps/server/test/recovery.test.ts). It needs independent connections, so it commits its own disposable schema, exercises rollback and removes only that newly created schema on exit.

### Offline account recovery

[Account access](../apps/server/src/guest.ts) accepts recovery only through the private HTTP endpoint. Registered players, including upgraded guests, need their current session and must enter the password again to issue or revoke a code. The game displays one server-generated 128-bit random code once, with a no-store response. A new code invalidates its predecessor. The browser clears it on dialog close and page departure. Never record request or response bodies, traces or screenshots of populated forms. Only a SHA-256 digest lives in the nullable `guests.recovery_hash` column. No code goes to the room, character record in memory, telemetry or journal.

A reset requires a username, code and new 12–128 character password. Missing accounts and bad codes both go through password derivation and the same conditional update, then return 401 with null. Malformed input returns 400. Each server process allows eight reset attempts per normalized username per minute, independent of the login budget. The existing limit of 60 account actions per minute and three in flight also bounds recovery, issuance and revocation. A 429 means wait one minute. Checks are process-local.

The update consumes the code, replaces the password and expires the session and writer together. Password-based login also checks the verified password hash when rotating the cookie. The [room coordinator](../apps/server/src/housing.ts) cancels active passes, including a pending party trip, before retiring the old connection through the ownership queue. The player signs in normally with the new password, including after a lost success reply. Only committed progress is guaranteed. The original account ID keeps homes, items, journal, blocks and friends. The local memory preview loses everything on server restart.

**Pre-release review.** This is a one-process prototype. A code is valid until use, replacement or revocation and its holder can take over the account. Losing both the password and code leaves no assisted recovery path. Before any public rollout, assign a security owner and review code lifetime, rate limiting across processes, notification and lost-code support, private logging, HTTPS and recovery during deployment. To roll back, disable the three new access actions and hide their controls together. Leave the nullable column, rotated password hashes and expired sessions intact. Existing clients can still sign in. Never restore spent codes or reopen an expired session.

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
2. Review the offline recovery prototype and decide on account linking before public play.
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

In `meadow_v26`, `Player` shares the sequence number `attackId`, starting position `dashFrom` and confirmed impact coordinates `impactX` and `impactY`. Zero indicates a missing start or impact point. Timers and target selection stay on the server. Phaser uses the last five atlas columns for attack poses. Two blue afterimages follow the distance traveled. Only confirmed hits trigger impact effects. See the [PixelFX research](pixelfx-combat.md).

The player closest to the drop receives one crystal and 10 XP, or a Moon core and 30 XP for a crowned slime. A unique token in `moonfall.rewards` ties XP and inventory changes to the active guest in one SQL statement. On load, the server sums that guest’s XP. Attack, impact and healing effects use locally generated PixelFX spritesheets. Rebuild them with `pnpm skills:setup` followed by `pnpm generate:assets`.

## Equipment and progression

The server also accepts `equip` (`item` and `wear`) and `upgrade` (`stat`) through `work`. The shared crafting and gathering queue prevents simultaneous changes per player. Each action has a 250 ms cooldown. The server checks ownership and computes available points from stored XP. Each level from 2 through 10 grants one point. Level n requires 5 × n × (n − 1) XP.

The optional JSONB field `profile` in `moonfall.guests` holds equipment and selected attributes. The active writer saves weapon, armor, strength and vitality before the room shares the change. Inventory stays private. The server determines attack power at the start of a strike and checks the target at impact. Armor applies when taking damage. Both Moon sword strikes count as one attack.

## Villagers and quests

The client draws three villagers at fixed protocol positions. The server accepts only the quest and action, checks distance and footing, and tracks both milestones from the simulation. The two cave quests check the player’s own items, including equipped items. Only the owner receives the journal on initial sync, recovery and changes. Other players see XP and the star through `laureate`.

The journal lives in `guests.journal` (JSONB). A null value starts an empty journal. One SQL statement checks the writer, validity and previous contents, replaces the journal and adds one XP reward on turn-in. The server publishes the change after confirmation and waits for pending saves on departure.

### The Falling Star

A new PostgreSQL or preview character starts with a [version 1 chapter](../packages/protocol/src/quests.ts) in the private journal. A null journal still reads as the original empty book. Old books with no chapter parse unchanged, so their first opt-in compares exactly the previous JSON. No existing row is rewritten at startup. The preview remembers checkpoints only until server shutdown.

The meadow accepts strict `quest` intents with `id: "origin"` and one action, sharing the 200 ms quest throttle and single pending write. **Start** adds the chapter to an older save. **Skip** pauses it at the current step. **Resume** clears the pause. A real grounded jump via either movement input advances the active jump step only at the pond (X 4136 ± 40, Y 384). **Inspect** requires a living, grounded player there after the jump. **Replay** returns a completed opening to the jump step. Rejections and failed writes retain the last committed book. Retry a failed jump after two seconds. There is no XP, pickup, companion or forest state change. Travel and friends remain available throughout.

Only the actor gets the chapter and [PixelFX cues](../apps/client/src/origin.ts), with still artwork under reduced motion. Other players see normal movement. No synchronized schema changes. Update the server first. Older clients can still play their three quests and can reload for the opening. To roll back, hide the controls, stop issuing new chapters and disable origin actions and jump hooks. Keep the optional chapter reader and preserve the field when saving another quest. A pre-chapter server cannot read an extended strict journal.

### Lumi at the pond

The private chapter accepts an optional `lumi` value. The meadow handles a strict `quest` with `id: "lumi"` and action `food`, `wait` or `reflection` under the same 200 ms gate and journal writer as the opening. A living, grounded actor at the pond can choose once, independently of opening progress. An old book without a chapter gains a paused jump step. Replays preserve the choice. A failed write leaves the choice open and triggers no reaction.

The committed choice goes only to the owner's journal. The existing public fox displays the same 1.8 second heart for all three choices. The owner sees silver prints, a figure and a personal greeting. The fox, inventory, Echo, forest bond, shards and XP have no new durable state. The room schema is unchanged. For rollback disable the Lumi action and controls and retain the optional field in the chapter reader. Older clients can reload for the controls.

### Mira’s reflection

After the original survey reward, the private [map comparison](../apps/client/src/reflection.ts) shows a reflection at the east stone. Lumi’s arrow, the static silhouettes and an optional PixelFX halo are local hints. They cannot change progress. A strict `quest` with `id: "reflection"` and action `pine`, `tower` or `arch` uses the 200 ms quest gate and one pending journal save. The meadow checks Mira’s completed quest and the living actor’s grounded position at X 4168 ± 22, Y 384 when the answer arrives.

A wrong answer returns a private hint. A correct answer stores `chapter.landmark: "tower"` once with zero XP. No write on approach, failed guesses, replay or opening the journal. Failed writes leave the clue open. Old completed surveys remain eligible and gain a paused chapter on their first successful answer if needed. Other clues and opening checkpoints survive. No shared schema change. Upgrade the server first and reload older clients for the map. To revert, disable the action and map while keeping the optional journal field readable.

### Bram’s bell

[Bram’s three notes](../apps/client/src/bell.ts) remain local until the third press. No timer. Closing the page or reconnecting drops unfinished input. The strict `quest` payload with `id: "bell"` and a three-element `notes` tuple goes through the 200 ms quest gate and one pending writer. The server requires a living grounded actor by Bram, his original quest completed, a Gloom shell in inventory (equipped counts) and the correct order. A mistake or failed save permits a full retry. Only a successful first answer writes `chapter.bell: true`, preserving all other clues, shell, equipment and XP.

The private journal carries the result. A successful commit also sends a one-shot `bell-reply` with only `true` to connected players in the same room within 160 horizontal pixels of Bram and Y ≤ 480. Clients group overlapping reactions for two seconds. The chime uses the existing mixer and the static caption works with motion reduced or audio muted. No replicated fields, public identity or replay on join. Update the server first. Older clients can reload for the bell. For rollback disable the controls and action but keep the optional reader for saved clues.

### Elara’s compass

The meadow checks a strict `quest` with `id: "sprout"` and action `examine`, `garden` or `window`. The 200 ms quest throttle, pending save guard and previous-journal comparison apply. Examination requires a living grounded actor at X 4288 ± 32 on the Hollow floor after stage 3 begins. The alternative is the surface gate with the actor’s own Bloomthorn. Silver pollen there is a permanent environmental clue, even in a fresh room. The non-consumable relic proves a past chest claim. It never advances the chapter on its own.

An examination writes `chapter.sprout: "carried"`. Planting requires that marker, Elara’s completed quest and normal talk range. The committed choice replaces it with `"garden"` or `"window"`. Only the owner sees the plant bend west. No XP, gear changes, home plots, seasonal harvests or synchronized fields. Upgrade the server first and reload the client for the controls. To revert, disable the sprout action and controls and retain the optional field in the chapter reader.

### The lost shore

A strict `quest` with `id: "shore"` and `action: "combine"` uses the 200 ms quest throttle and the existing single journal writer. A living actor must be grounded at the Willowbrook worksite (X 3128 ± 30 on the crossing floor). The private chapter must contain the tower, the bell reply and a planted compass. A carried sprout does not qualify. There is no dependency on the opening, Lumi, forest bridge, Echo or a completed public project.

The server snapshots the public hill victory marker when accepting the intent. A lit Lantern Walk gives `chapter.shore: "aftermath"`, otherwise the player investigates silver sand and records `"traces"`. Only a successful save reveals the answer, destination and new villager dialogue. A later public victory never overwrites the personal account. No XP, seal, inventory, synchronized schema or chronicle change. Deploy the optional chapter reader on the server first and reload clients. For rollback disable the controls and action and retain the optional field in the reader.

## Travel and farming

The server sends 512 heights for Moonmeadow’s skyline. The `route` message selects a fixed destination, including Lantern Walk at X 3432, the signpost at X 4104 and Crystal Hollow at X 4376. The server determines position and footing. Travel requires a living, grounded player outside shops and the dungeon, with no attack or inventory action in progress. Travel has a 350 ms cooldown.

Each account can create one homestead. A fresh schema uses `moonfall.homes` with a unique owner, UUID, world, layout, access, motif and garden. Repeated requests preserve the original choice. Access defaults to Public. Private is available from the first save. The game skips legacy plot migration and ignores old inventory receipts. Use matching client and server versions in a clean game environment.

The separate `homestead_v9` room has two shared 32 × 32 chunks, its own players, a garden and placeable objects. The room closes once players leave and reservations expire. Empty gardens have no timer. Moonmeadow does not sync gardens. Each directory request returns up to twelve public addresses with name, motif and favorite status. The walk lists favorites first, then picks remaining addresses from a starting point in the index that rotates daily. Expired guests without passwords drop off the list.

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

## Nearby signals

The [signal contract](../packages/protocol/src/signals.ts) accepts three fixed choices and two mute settings. [Server routing](../apps/server/src/signals.ts) uses the connected actor’s position, a 160-pixel radius and the same room and space. Doors split each cottage room, garden and shop. The hollow, forest and crossing each have their own space. The three-second rate limit follows the account across trips in the same process, falling back to the session ID for anonymous SDK sessions.

Only the sender and unmuted nearby players get the short-lived message with a session ID and an expiry in room time. There is no broadcast state or history. The browser remembers mute locally and resends it after joining or reconnecting. The [signal wheel](../apps/client/src/signals.ts) clears old text and effects on expiry, loss of proximity, travel, visibility loss or disconnect. A confirmed cue reuses one PixelFX collect burst unless reduced motion is enabled. No sound plays. The message is additive and has no schema or database changes.

## Blocking players

The private [Players panel](../apps/client/src/people.ts) uses the additive `people` channel with strict `list`, `block` and `unblock` requests. The [server](../apps/server/src/people.ts) retains only the last snapshot for that connection for 60 seconds. It resolves a name to an account from the same space within signal range or the current home owner, even if the owner is offline. This lets a player act on a name they saw just before a visitor dropped. Only that player's own block list is returned. Changes are serialized per active account and spaced by 500 ms. A failed write leaves policy unchanged. Refresh before retrying an expired selection.

[Blocks](../apps/server/src/blocks.ts) stores up to 100 outgoing entries per player. PostgreSQL startup adds `blocks(actor,target)` and loads this graph into the single game process. Memory use grows with saved relationships. Preview forgets it on shutdown. The writer transaction locks both existing homes in ID order, adds one directed block and deletes both pins. Pinning takes the shared home lock and rechecks both directions. Directory queries exclude blocked owners before sorting and limiting. After commit, the server invalidates affected rows, passes, visits and reconnect holds. Unblocking deletes only the actor's entry. It restores no pins or passes.

Use `housing.store.blocks.denied(a,b)` with server account IDs before direct contact, including invitations. Public players, shared objectives and other visitors stay visible. A rejected signal carries no message or PixelFX burst. Old clients can continue playing under the server policy without the new controls. To roll back editing, disable the menu entry and mutation handler together. Retain the table and read checks so saved protection remains effective.

## Synthetic moderation

Disabled by default. [Startup](../apps/server/src/main.ts) accepts `MOONFALL_MODERATION=synthetic` exclusively in the loopback in-memory preview or test process without a database. Never use real accounts or real reports. The operator must control the local development terminal. Build with `pnpm build`, then run `env -u DATABASE_URL HOST=127.0.0.1 MOONFALL_MODERATION=synthetic node apps/server/dist/main.js --dev` and start the client separately with `pnpm --filter @rpg/client dev`. Use a private terminal without output capture. Test mode has no interactive review console.

The [private safety channel](../packages/protocol/src/safety.ts) lists only the authenticated player's recent deliveries, mutes, receipt status and own communication decisions. Signals retain their existing PixelFX and wire format. [Delivery](../apps/server/src/signals.ts) records the last 12 received interactions for five minutes by account, each with a fresh recipient-bound reference. Unknown or expired references fail generically. A report copies only server-observed evidence, a fixed reason and the two private account keys into the [in-memory desk](../apps/server/src/moderation.ts). No client evidence, world state, credentials or location. Eight requests per connection per two seconds, one report per reference, three reports per account per minute, 12 per day, 128 cases total. A personal mute filters only that sender for the recipient for up to 24 hours, with 32 mutes per account. Blocks remain separate.

In the server terminal use `queue` for synthetic cases and their timestamped history. Enter `dismiss UUID` or `restrict UUID` for a pending case. A restriction stops outgoing signals across rooms and reconnects for at most 15 minutes. It leaves movement, invitations, group travel and reporting available. The subject can appeal once while restricted. Use `uphold UUID` for an appeal or `restore UUID` to reverse an active restriction. Other active decisions still apply. The game has no privileged command route. The reporter sees only Pending or Reviewed. The subject can refresh to see a restriction, appeal or reversal. Cases including evidence and decision logs expire after 24 hours. A sweep runs every 30 seconds. Restarting without the switch disables the feature and clears all in-memory data.

**Public release blocked.** No real-report reviewer or appeals owner has been assigned. Before enabling public free text the project must appoint a moderation lead, an independent appeal reviewer and coverage for incoming reports. The proposed public retention period is five minutes for unreported interactions and 24 hours for reported evidence and decision history, pending policy review, durable storage, restricted access, deletion verification and an appeal service window.

## Synthetic chat

Free text is off by default. To test with invented data only, add `MOONFALL_CHAT=synthetic` to the **synthetic moderation** launch command above. Both switches are required. No database or production path enables chat. Remove either flag and restart for rollback. The optional [chat channel](../packages/protocol/src/chat.ts) adds no synchronized fields or persistent records. The menu button and C shortcut are unavailable until the server announces the channel. The existing signals work independently.

The [server](../apps/server/src/chat.ts) accepts only a channel and a single line of up to 160 UTF-16 code units, with at most five attempts in four seconds per account across rooms. It resolves the sender, name, live sessions, current party or ten-tile local signal range synchronously. A party message never falls back to local delivery. Every other recipient passes the block, personal mute and communication checks and gets an individual moderation reference. Only the sender gets an echo without a reference. There are no delivery counts, message history requests or private text in World. The review desk retains evidence as above.

The [dialog](../apps/client/src/chat.ts) renders text literally, labels each audience and keeps 12 lines locally until travel, disconnect or shutdown. Opening or focusing clears held controls and pending jumps. Native text composition stays inside the dialog. Reviewing a line selects its reference in the safety panel, with no free-form evidence. See [SDK tests](../apps/server/test/chat.test.ts) and [browser checks](../e2e/chat.spec.ts). Public free text remains blocked on the moderation requirements above.

## Player friendships

The private [friends channel](../apps/server/src/friends.ts) accepts ten requests per active client per two seconds. A new request resolves only a nearby player in the same space. It lasts one minute, with at most four pending requests each way. A recipient can accept or decline using the current one-use token. Crossed requests count as mutual consent. Restarting clears unanswered requests. The [Players panel](../apps/client/src/friends.ts) uses a local PixelFX collect burst on confirmation unless reduced motion is enabled.

PostgreSQL adds `friends(a,b)` with one ordered pair per friendship and `hidden_presence(id)` for the opt-out. The [store](../apps/server/src/friend-storage.ts) enforces a trial cap of 50 contacts per player. Friendships and visibility use the active writer. Edits involving either account run in order inside this single server process. Blocking deletes the pair in the same transaction as the pins. After commit, pending requests end. Unblocking restores no consent. Ordinary friendship changes never affect favorites, access rights or existing party membership. The process loads saved relationships at startup and keeps a live connection index. Multiple independent processes would need shared coordination and invalidation. In-memory preview resets on restart.

Only accepted friends who both share status receive online presence. Hidden and offline look alike. The private snapshot contains names and availability without account IDs, locations, home IDs or last-seen times. Meeting uses a 30-second party offer with the same visibility and friendship checks at send and acceptance, even across rooms. Removal or hiding cancels outstanding Meet offers. To roll back, remove friend controls and handlers together and keep both tables and the block transaction. Upgrade server before clients start sending the additive channel.

## Private parties

The [party registry](../apps/server/src/parties.ts) belongs to one Housing instance per server process. Each active account maps to one session and at most one ordered set of two to four members. The first member leads. A departure promotes the longest-serving remaining member or closes the party if only one remains. Private `party` messages carry display names, a self flag and readiness only to members. The [Players panel](../apps/client/src/party.ts) reuses the existing PixelFX collect burst locally when the server confirms the player's switch to Ready, unless reduced motion is enabled. No public schema or save changes.

A leader or solo player can invite within signal range. The server allows four outstanding offers per sender and one per recipient. Accept and decline require the current one-use token before its 30-second deadline. Offers reserve no capacity. The server checks same-room presence for ordinary invites or reciprocal friend visibility for Meet, plus membership, capacity and blocks against all members in one synchronous acceptance step. A committed block cancels incompatible invitations and removes the blocker from a shared party. Ten requests per player per two seconds are allowed. Excess requests are ignored.

A short disconnect keeps the party during the room's 12-second reconnect hold. Successful trips rebind the destination before retiring the source, preserving membership and cancelling invitations. A device takeover retires the previous session first and ends membership. Readiness is a social signal and grants no travel, private access, credit or rewards. To disable parties, retire the private channel and controls together and restart the process.

### Party travel

The leader can propose Lantern Walk or Moonstone Hill on the private party channel. Every member must separately confirm the same server token within 30 seconds. Each reply includes the destination, total confirmations and the recipient’s own choice. The party request limit applies. A decline, a drop, another transfer, a block or a roster change invalidates the vote. The leader can propose again once everyone is present. Older clients without these controls cannot consent. They retain solo travel and may need to refresh to see an active vote.

Lantern Walk accepts the same meadow surface, hill return gate and home departure checks as individual trips. Moonstone Hill always requires the open lookout gate in each source meadow. No proposal can target a home. [Housing](../apps/server/src/housing.ts) serializes seat selection per destination, finds a meadow with enough space or starts another one, and requests every seat before sending the first ticket. A full hill leaves the party at source. Abandoned Colyseus reservations count toward capacity until their own timeout.

The [group handoff](../apps/server/src/convoy.ts) waits under each account’s existing ownership queue for all destination sockets. Only then does it check active writers, flush saves and stage all arrivals. A final synchronous check of positions, state and tickets precedes publication. Expiry or a failed check leaves the sources intact. After publication the existing 30-second recovery window covers a missing READY. A successful group arrival reuses the local PixelFX burst unless reduced motion is enabled. No additional storage. To roll back, disable propose, confirm and cancel in the server and Players panel together, then restart to clear in-process reservations.

## Willowbrook crossing

The map route leads to a separate worksite on columns 176–207, rows 120–125. A single server-owned project publishes only its revision in `World.crossing` to every meadow on the next tick. Movement stops at the worksite until all three sections are complete. Preview keeps the project until server shutdown. This assumes one game process.

A `crossing` intent carries a request UUID and expected revision 0–2. The meadow checks the active actor, 300 ms gate, grounded reach, health, combat and bag availability. PostgreSQL startup adds `crossing_parts` without modifying existing saves. In one transaction the active writer locks the bag before locking the world row, verifies the count and inserts one unique socket and request per world and project, spending one wood. Only a successful commit updates the bag and advances the shared revision. A stale write or error triggers a project reread. Repeated requests cannot charge again. Contributor identities stay in storage. For rollback, disable the action by reverting all three room versions and the client together and leave this additive table intact.

## Moonstone Hill

The [guardian](../apps/server/src/guardian.ts) runs only in the hill room. The server accepts `hillBell` with literal `true` at most once per 300 ms from a connected, grounded, living player within 26 pixels of the bell and outside a swing. The first valid ring while quiet assigns a private event UUID. The room clock drives four seconds of gathering, two seconds of falling and at most 120 seconds of combat. HP freezes at 14 plus six per additional living connected traveler at battle start, capped at 56. Confirmed attacks reuse the existing damage, Moonstep, range and facing checks.

`World.hillPhase` also reaches meadow maps through a process-local reference. The hill sends `hillHp`, `hillMax` and `hillWave`. Each four-second wave has a 1.1-second warning, with a jump cue for its final 450 ms. One simulation step checks all connected living grounded players within 90 pixels, applying 28 before mitigation except in the lit shelter. Victory and retreat last ten seconds. Emptying the hill cancels a fight. A process restart clears unfinished combat. Clients skip historical bursts on arrival. The forest timer and rewards stay independent.

During battle, `hillLight` shares the bell throttle. A grounded, living helper within 20 pixels of the beacon can light it once before each wave. `hillLit` marks a 27-pixel shelter. A successful light or confirmed hit adds the authenticated account to a private per-run set, retained when the player leaves. Changes to `hillCredit` go only to that player. The existing PixelFX collect burst plays on a confirmed change to lit after initial sync unless reduced motion is enabled.

A last hit enters `saving`. One PostgreSQL statement records victory in [chronicle](../apps/server/src/chronicle.ts) and grants one seal per event and guest. Every retry uses the same event UUID, timestamp and recipients. A lost acknowledgement or failed refresh leaves the site pending for retry after two seconds while the room lives. A restart restores committed victories. Uncommitted fights have no public result. The public `hillVictory` time lights Lantern Walk and dates the latest story. The meadow Chronicle tab requests a private book on demand. A claim requires an active writer and matching unclaimed entitlement. Repeated claims read back the current total and next available seal. The two tables are additive. Keep them when reverting both client and server.

`World.area` distinguishes `meadow`, `home` and `hill`. Deploy or revert the client and all three rooms together. A grounded player at the completed lookout can request `hill` through the same admission path as a home. A single process serializes creation and seat reservations for one private `moonstone_hill_v3` room. Eight seats include pending reservations. A full hill leaves players in their meadow. Direct matchmaking is disabled. A reserved session needs its original account, active writer and still-eligible source actor at acceptance.

The hill uses meadow movement with an isolated plateau, no slime habitats, no meadow construction or harvesting, and no hill checkpoint. The illuminated gate accepts `return` to Lantern Walk in an available meadow. Crossing the gate carries health, meal deadline, healing, potion and route timers and the personal Moonfall instance. An interrupted handoff before acceptance keeps the original actor. After acceptance and before READY, the existing in-process recovery window gives the next login 30 seconds to resume at Lantern Walk. Hill occupancy and recovery do not survive a process restart. Gate travel itself needs no extra storage.

## The First Moonfall

The room versions are `meadow_v26`, `homestead_v9` and `moonstone_hill_v3`. Update server and client together. In the map copy, the server clears columns 64–127 on rows 120–125 for Whispering Forest, with a platform on row 124. Players travel via the map and keep the last checkpoint outside the forest. Once players build their own three bridge sections, they can walk to the bell at X 1736 and ring it without an Echo. The **Bell Moonstone** map shortcut checks both the completed personal bridge and the waterfall Echo on the server. The Willowbrook crossing and its investigation grant neither.

Players in the same room see each other and their companions. Each character builds all three bridge sections individually. Private inventory tracks installed sections in `built` and the carried beam in `timber`. The server uses this state for collisions, actions and access to the bell. The map and bridge use the same `inventory` message. Existing accounts keep their own completed sections and rewards. The legacy `worlds.bridge` column remains untouched and unused.

The `moonfall` message accepts one protocol action. Server checks include position, ground contact, phase and a 300 ms cooldown. For a bridge section, one transaction checks the writer and previous inventory, deducts materials and saves the new state. Private inventory also stores the bond with Lumi, Echo, moon shards, last star collection time and decoration unlocks. These values cannot be traded or stored in chests.

Each player has an individual Moonfall. Only that player receives `moonState` updates with phase, start time, Starwarden HP and shockwave warning. The server determines target and damage per fighter. Each shockwave can hit only the corresponding grounded player within 84 pixels, once per attack. Only a personal victory unlocks fragment collection. The timer continues through brief disconnects and homestead visits. A new session or server restart ends the active fight.

Editable sources live in `art/forest.px.js` and `art/gear.px.js`. Running `pnpm generate:assets` also generates the recolored PixelFX effect `arcane/star-fall`. Only spritesheets and license files ship to the browser.
