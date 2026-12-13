# Lantern Walk · A homestead for every player

Design proposal · 13 December 2026 · [Research and sources](housing-research.md) · [Current play guide](play-guide.md#farming-and-homesteads)

**Confirmed direction.** No player should lose the chance to own a home because other people got there first. Owners choose **Public** or **Private**. Public is the default.

**Recommendation.** Give each character a permanent **homestead** reached through a Moonstone in Willowbrook or the travel map. Each homestead has its own small, side-view map. Its first arrival wakes one shared multiplayer room. When the last player leaves and outstanding reservations expire, the room goes away. The home, furniture and growing crops remain saved. Moonmeadow stays the shared [Home World](game-design.md#q19).

Everything below is proposed for playtesting. The current game still uses 13 plots.

## A walk through Willowbrook

Imagine coming back from Crystal Hollow at dusk. On the way to Mira's market you spot a lantern with a little pumpkin carved into it. It belongs to Fern. You step through and find a cottage under a pink orchard, two growing beds and a bench facing the same sunset you just left. Fern is offline. When Fern signs in and comes home, you both see the same ripe pumpkin. Fern picks it, and you see the empty bed. Only Fern gets the produce.

Turn the western trail into **Lantern Walk**. Let the old plot sites become places to discover people. Start with one gate beside the existing sign. Later, scatter small groups of lanterns among the orchards. Each points to a public homestead and shows a tiny motif chosen by its owner. No vacant signs. No address depends on getting featured.

- Keep familiar neighbors by letting players pin a few favorites. Fill the remaining lanterns from a rotating selection of public homes, including newcomers. Prefer stable choices for a shared day so two people walking together can follow the same light. Replace revoked entries immediately. Never interpret a lantern as an online indicator.
- Give people a reason to return. After a discovery, an owner could display one keepsake, such as a softly glowing shard from Crystal Hollow. Visitors could walk a short trail of three Echoes picked by the owner, or leave a preset firefly thank-you. Make reactions optional, capped and purely cosmetic. No free text, currency, buffs or daily chore.
- Keep shared life in town. Sell harvests at the market, meet other players on the trail and contribute to a common orchard. A solo player can enjoy the whole farming loop in Private mode. No progression depends on receiving visits.

These ideas build on [settlements](game-design.md#q7), [Moonways and Echoes](game-design.md#q17) and [fair play](game-design.md#q18). The first release needs only the gate, travel, the existing farming loop and safe visiting.

## What changes on the screen

Keep the illustrated travel map, shop links and Eastern trail. Replace the plot picker with two actions. The map icon and **M** open the same dialog. The gate offers the same choices by touch or **G**. Keep focus inside the dialog and restore it on close. Support Enter, Escape, scrolling, 44 px targets and rotation without losing the selection.

| Where            | English controls and feedback                                                                                                                                                                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| First visit      | **Start my homestead** → **Public** selected · **Private** available → **Create and travel**. Explain “Anyone can visit, even when you’re away. Only you can make changes.” Save the selected setting at creation so a private choice never flashes publicly. |
| Returning owner  | **My homestead** · Spring orchard · Public → arrive beside the gate with Lumi. **Tend farm** retains Garden, Kitchen and Workshop. **Home settings** changes access.                                                                                          |
| Visiting         | **Visit homes** → search by exact player name or browse a short page of public homes → **Visit**. Inside, show “Visiting Fern’s farm” and **Return to Willowbrook**. Hide editing, combat and collection prompts.                                             |
| Closing the gate | **Make private** → “Current visitors will return to Willowbrook.” → **Confirm**. On success, visitors see “This visit has ended. Returning to Willowbrook.” Show the owner the saved setting.                                                                 |
| Missed trip      | Private, unknown or stale destination → “This home is unavailable.” A full public home → “This home is full. Try again later.” Keep the player where they are when admission fails before departure.                                                          |

### What public means

| Capability                                               | Owner              | Visitor to Public                | Other player when Private         |
| -------------------------------------------------------- | ------------------ | -------------------------------- | --------------------------------- |
| Enter, walk, jump, see the yard and other occupants      | Yes                | Yes, even when the owner is away | No                                |
| Garden, harvest, cook, eat, place, pack or change access | Yes                | No                               | No                                |
| Find the home                                            | My homestead       | Public directory                 | No results, including saved links |
| See private inventory, journal or account data           | Own game data only | Own game data only               | Own game data only                |

Start with **one owner and seven visitors** as a test setting. Count pending visitor reservations and reconnect holds against those seven. Reserve the owner’s place even if the owner is offline. A popular home can fill up without creating another copy. Later, add owner controls to remove or block an individual visitor before promoting stranger discovery widely.

## Why this scales

| Approach                              | What grows with population                                         | Cost for Moonfall                                                                                                           |
| ------------------------------------- | ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| Extend the current fields             | Land, global registry and replicated garden data                   | Every player carries other people's farms. Private gardens need a different replication model anyway.                       |
| Add neighborhoods of 13 on demand     | Number of streets and assignments                                  | Natural neighbors, but finding friends across streets, handling abandoned plots and hiding private lots remain complicated. |
| **Individual maps plus Lantern Walk** | Stored homes, occupied rooms and a bounded set of public summaries | Travel needs a reliable room handoff. The walk and market preserve spontaneous encounters.                                  |

For example, with 100,000 saved homes and 200 distinct homes in use, the target steady state is **200 home simulations**, plus short-lived joins and reconnect holds. Idle homes incur storage and index costs. Twenty people trying to visit the same home still share its visitor limit. A million active solo owners would need a million active simulations with this model. There is no claim of infinite hardware capacity.

### Keep the server work proportional to visits

1. **Store a home.** One stable home ID, unique owner referencing the durable guest row, world affiliation, access setting defaulting to public, access revision, garden revision, garden data and versioned layout. Create once on explicit request. Handle simultaneous requests with a [unique constraint and conflict handling](https://www.postgresql.org/docs/current/sql-insert.html), returning the existing home on retry without resetting its privacy. Guest upgrades keep the same owner. Preserve expired guests’ saves. Suppress abandoned unregistered guests from discovery and visits after expiry. Registered players can log out and still host public visits.
2. **Find a home.** Resolve exact names using the existing normalized name key. Browse with a stable indexed cursor over eligible public summaries, at most 12 per page. Return only display name, approved motif and opaque destination reference. Keep account IDs, seats, room IDs, inventory, occupancy and crop timers out of the directory. Query on demand. No scan of every garden, no global broadcast, no random sort over the whole population. Invalidate visible entries on privacy changes and check again on use.
3. **Wake a home.** Start on one Node process. Serialize first arrivals per home, including room creation in progress. Resolve one live room, reserve there and clean up failed creations and empty entries by room generation. A late disposal must never remove a newer room. The room holds one compact layout, garden and occupants. Share immutable templates. Skip meadow enemies, shops, resource spawning and full-world caches. Derive fruit, season and crop readiness from existing server timestamps. No timer or tick per sleeping home.
4. **Change a home.** The active room serializes edits and access changes. Check the actor, active writer, current room, ground, range, inventory and expected revision. Keep the existing transaction that saves inventory and garden together. Publish only committed results. Hide raw deadlines where a rendered growth stage suffices. Separate the access revision so watering a carrot cannot cancel a valid visit.
5. **Grow only after measuring.** When a process approaches its measured capacity, distribute different homes across workers with shared matchmaking and presence, routing sockets to the right worker. Add an exclusive, expiring ownership lease with a monotonically increasing generation checked on every write. A worker losing its lease must stop admissions, updates and writes. Coordinate player handoff across workers too. Exercise failover before enabling this. Scaling homes alone leaves the meadow's own room capacity and shared world writes to solve separately.

## The first technical risk is travel

The current [meadow entry path](../apps/server/src/meadow.ts) creates a fresh character body with full HP and an empty meal. [Ownership](../apps/server/src/saves.ts) retires the previous session before claiming the next writer. The [client](../apps/client/src/main.ts) treats replacement as playing elsewhere. A trip needs its own outcome and recovery path.

Use one server **home travel module** for starting a home, visiting, returning and changing visibility. Test it through normal SDK clients. Keep the map, sign and future favorites on the same path. See [Colyseus research](housing-research.md#what-colyseus-guarantees) for the distinction between room visibility and player access.

1. **Request.** Version incompatible changes in [the public protocol](../packages/protocol/src/index.ts). Accept strict intents for creation with visibility, own home, visit by opaque reference, return, discovery and access change. Derive actor, owner, coordinates, server time and active session on the server. Keep 30 messages per second overall, 350 ms between travel requests and 200 ms between farm actions. Start with two lookups per second, one settings change per second and one pending trip per player. Rate-limit failed attempts and cap concurrent cold starts. Reject unexpected fields, foreign IDs and stale requests.
2. **Reserve before departing.** Require the current safe surface travel conditions, outside shops and the dungeon, alive, grounded, free of attacks and outstanding work. Recheck at departure. Gate ordinary client creation and direct matchmaking for the home room. The server alone resolves and reserves the exact destination. Bind a short-lived single-use transfer to the actor, session, current writer, destination, access revision and expiry. Send the reservation privately. No raw session secrets in synchronized state, URLs or logs.
3. **Transfer once.** Serialize admission with privacy changes. Revalidate the actual connection and access before exposing state. Freeze source input and combat, drain outstanding saves, verify the outdoor checkpoint succeeded and transfer exclusive player authority. Abort on a failed flush. Preserve current HP, unexpired meals and cooldowns using server deadlines across both legs. Clear movement, jumps and attacks. Use a distinct travel outcome so old socket callbacks cannot trigger replacement or an extra meadow join. Commit one presence only. Return through a protected Willowbrook landing, allowing another meadow room if the original filled.
4. **Recover.** Before handoff, release the reservation and resume the source on failure. After source retirement, use a server-held recovery record for a safe meadow return, even if the destination failed. Never save home coordinates as meadow checkpoints. Hold a dropped seat for at most the current 12 seconds and recheck session, writer, current access and its revision on reconnect before state delivery. After expiry or process loss, restore the last valid outdoor checkpoint under the game's normal restart rules. A superseded session cannot take the character back.
5. **Close the gate.** On a committed switch, increment the access revision, invalidate pending passes and reconnect holds, and stop visitor replication before the next patch. Return visitors safely even if a normal trip would be on cooldown. Close revoked connections if necessary and let the client recover in the meadow. On save failure show an error and retain the prior policy. Reopening requires a fresh pass. Data a visitor already saw cannot be recalled.

### A small map with room to grow

Try a 64 × 32 tile clearing on the existing 16 px grid, two 32 × 32 chunks. Put the gate, cottage, beds, orchard and bench on a safe path. Keep the gate and landing clear of construction. Expand later with a greenhouse or loft earned through exploration. Keep the same usable growing space for every theme.

- Parameterize the [server movement bounds](../apps/server/src/physics.ts), terrain addressing, spawn checks and camera for the smaller map. Keep collisions on the server. Reuse the current movement feel, avatar poses, fox, day cycle and garden assets. Keep interiors and general terrain editing out of the first slice.
- Swap the Phaser view only after the destination is ready. Scope terrain keys and subscriptions by map, release old textures, listeners, timers, sounds, pointer capture and held keys, then reset camera bounds and focus. Ignore late packets from previous maps. Verify repeated trips with touch, keyboard, portrait, landscape and a backgrounded tab.
- Use timber silhouettes, amber lights and a mint crescent for open gates. Pair symbols with words. Keep the ground legible without WebGL lighting. Play a short travel cue on confirmed arrival, preserve mute and reduced motion. For later artwork use editable PXL props, offline Pixelcore backgrounds and a restrained PixelFX arrival effect. Keep tools out of the client.

## Delivery plan

Build behind a local test switch with isolated data. Each step should be independently demonstrable. Keep legacy play working until cutover.

| Step                                | Depends on | What to demonstrate                                                                                                                                                                                                                                                                                         |
| ----------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 · Round trip                      | None       | A 14th player with all 13 legacy plots occupied can create a home, choose visibility, enter and return. A meadow observer sees departure and return exactly once, with no farm state. A failed transfer leaves one playable character. Verify HP and meal time. Keep visitor entry closed during this test. |
| 2 · Working orchard                 | 1          | Plant, water, leave, let the room dispose, return, harvest once, cook, eat and sell remaining produce at Mira's. Reopen after restart. Place and pack one item. Reject stale or forged actions.                                                                                                             |
| 3 · Safe visits                     | 1          | Two clients from different meadow rooms find the same public home by name while its owner is offline. The owner joins, switches to Private and both visitors return. Reject a stale pass, direct join and reconnect. Verify a new public visit after reopening.                                             |
| 4 · Shared experience               | 2, 3       | Visitors see the owner's changes but cannot edit. Browse a bounded page, use the Willowbrook gate, test the eighth visitor and reserved owner seat. Exercise privacy during pending joins. Retire plot prompts and legacy replication in the new version.                                                   |
| 5 · Migration rehearsal and cutover | 4          | Rehearse on isolated copies, compare saves, test rollback, measure load and verify both orientations. Require separate authorization for any real data or deployment work.                                                                                                                                  |

### Move existing farms without losing work

- Add storage alongside the legacy table. During a controlled write freeze, copy by durable owner, keeping title, both beds, watering and fruit deadlines, bench, planter and revision. Default migrated homes to Public, matching current public farms. Preserve the old plot number in a migration ledger. Compare each deed with its owner and pause on conflicts. Re-running the copy must never overwrite newer saves or privacy.
- The [building store](../apps/server/src/workshop.ts) separately keys placed objects by meadow tile. Inventory all placements on former farmland. Map verified owner placements to valid home slots or return each item once to its actual owner with a reconciliation record. Resolve ambiguous items before release. Leave unrelated meadow buildings, terrain and valid checkpoints untouched.
- Reconcile old deeds, inventories and totals before retiring numeric deed checks. If retaining legacy inventory rows temporarily, exclude them consistently from both inventory reads and comparisons. Disable the old room version before accepting new writes. Require a client reload. Prevent old clients from exposing gardens or editing the same data.
- Keep backups, legacy records and the movement ledger. Rehearse rollback before opening writes. After new writes, pause and reconcile forward with the new storage intact. A player beyond plot 13 cannot be represented by the old model. Never silently revert to a stale snapshot.

### Release evidence to collect

Extend [farm](../apps/server/test/farm.test.ts), [multiplayer](../apps/server/test/world.test.ts), [storage](../apps/server/test/storage.test.ts) and [browser](../e2e/meadow.spec.ts) coverage. Use real SDK clients plus an unrelated observer. Test a guest upgrade, duplicate creation, concurrent first arrival, an expired writer, takeover during travel, failed saves, active and dropped visitors during revocation, and no private data on the wire. Verify English copy and keyboard focus. Use isolated PostgreSQL schemas with rollback. Browser preview accounts need stable identity across rooms.

Compare 13, 10,000 and 100,000 synthetic saved homes at fixed occupancy. Check startup reads, memory, directory query plans and meadow join bytes. Then compare one crowded home, many solo homes and repeated open/close bursts at equal player counts. Record p95 and p99 entry times, tick duration against the 33 ms step, event-loop lag, memory per room, database waits, bytes per player and remaining rooms after holds expire. Treat duplicate authorities, unauthorized state, lost items or permanent room leaks as release blockers. Agree on capacity from measured headroom before setting public limits.

Run the repository checks, inspect mobile screenshots and separately test real phones and the target host before claiming readiness. No capacity numbers in this proposal are benchmark results.
