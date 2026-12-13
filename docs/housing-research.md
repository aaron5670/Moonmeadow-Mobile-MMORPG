# Personal home maps in Moonfall

Research note · 13 December 2026 · Planning only

**Design brief.** Each player gets a separate home map. Anyone playing can visit by default. The owner can switch it to private. A personal home sits within a [Home World](game-design.md#q19), alongside the [protected settlements](game-design.md#q7).

## What exists today

The [farm protocol](../packages/protocol/src/farm.ts) maps 13 plot numbers to fixed meadow coordinates. [PostgreSQL](../apps/server/src/storage.ts) enforces one owner per plot and one plot per owner. The [workshop](../apps/server/src/workshop.ts) loads every plot at startup and the [farm registry](../apps/server/src/farm.ts) copies gardens into the shared [world state](../packages/protocol/src/index.ts). Enlarging that list would keep every garden in memory and visible to meadow clients.

The [client](../apps/client/src/main.ts) uses `joinOrCreate` for the meadow. On arrival, the [server](../apps/server/src/saves.ts) retires the player's previous session before claiming a new database writer. The [meadow](../apps/server/src/meadow.ts) holds a dropped player's seat for 12 seconds and checks that writer again on reconnect. Handoffs are serialized within one process.

## What Colyseus guarantees

Checked the 0.18 documentation against the installed [core 0.18.30](../apps/server/package.json) and [SDK 0.18.10](../apps/client/package.json). The source references below are relative to each package's `src/` directory.

- **Lifetime.** [Rooms](https://docs.colyseus.io/room) default to automatic disposal. Core `Room.ts` (`hasReachedMaxClients`, `#_disposeIfEmpty`) counts reserved seats toward capacity and waits for reservations and pending departures to clear before disposing an empty room.
- **Full homes.** [Matchmaking](https://docs.colyseus.io/matchmaker) skips locked and private rooms in the ordinary search. Core `MatchMaker.ts` (`joinOrCreate`) coordinates concurrent creation per filter, but can create another room when no candidate is available. A full room locks automatically. Filtering by home ID alone can therefore split visitors across copies.
- **Duplicate IDs.** Core `MatchMaker.ts` (`recordRoom`) runs after `onCreate`. With a driver implementing `insert`, such as `matchmaker/LocalDriver/LocalDriver.ts`, a duplicate room ID loses the insert and the extra instance is discarded. Older drivers can overwrite the entry. Even with duplicate detection, both initializers may have run. Check the chosen [driver](https://docs.colyseus.io/server/driver) before relying on this behavior.
- **Privacy.** The [visibility rules](https://docs.colyseus.io/matchmaker/visibility) still allow `joinById` for an unlocked private room. [Authentication](https://docs.colyseus.io/auth/room) can skip instance `onAuth` when custom static authentication supplies a payload. [Reconnection](https://docs.colyseus.io/room/reconnection) follows its own path through `onReconnect` in core `Room.ts` (`_onJoin`).
- **Routing.** The [server](https://docs.colyseus.io/matchmaker) can reserve a seat in a specific room with `reserveSeatFor`. The [SDK](https://docs.colyseus.io/sdk) accepts it via `consumeSeatReservation` (`Client.ts`). In the documented [multi-process setup](https://docs.colyseus.io/scalability), processes share presence and a matchmaking driver. Each room runs on one process and its WebSockets must reach that process.

## Two examples from other MMOs

[The Elder Scrolls Online's Homestead release](https://forums.elderscrollsonline.com/en/discussion/318838/pc-mac-patch-notes-v2-7-5) allowed permitted visits while the owner was offline, separated visiting from decorating and removed visitors immediately when access was revoked. [Final Fantasy XIV's Island Sanctuary guide](https://na.finalfantasyxiv.com/lodestone/playguide/contentsguide/island_sanctuary/) allows owners to grant visits while keeping crafting and gathering unavailable to visitors. These examples inform permission choices. Neither establishes Moonfall's server capacity.

## Recommendations to test

1. Keep one durable home per player in PostgreSQL. Load its map and garden on the first authorized visit, even with the owner offline. Save each accepted change before broadcasting. Derive growth from stored deadlines so empty homes need no running simulation.
2. Resolve a home on the server. Serialize creation per home, share one active room and reserve a seat there before transferring the player. Keep one place for the owner. When visitor capacity is reached, leave the visitor in the meadow. Block generic client creation and direct entry for homes while preserving meadow matchmaking.
3. Give visitors movement and viewing rights only. Check the current session, destination and access again at admission and reconnect, before sending state. After a private switch commits, stop updates to visitors, return them to the meadow and reject pending visits and reconnects. If a handoff fails after departure, restore a safe outdoor checkpoint.
4. Test two simultaneous first visits, a full home, a privacy change during a dropped connection and reopening after disposal. Measure cold entry latency, memory per occupied home and tick time under load. Before adding processes, coordinate home ownership across them and prove a replaced process can no longer write.

This review covers documentation and source code. Runtime behavior, load limits and process failure recovery remain untested.
