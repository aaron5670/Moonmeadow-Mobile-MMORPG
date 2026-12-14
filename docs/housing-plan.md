# Personal Homesteads and Lantern Walk

13 December 2026 · [Research](housing-research.md) · [Play guide](play-guide.md#farming-and-homesteads) · [Server architecture](architecture.md#travel-and-farming)

**Decision.** Every character can start one homestead on a separate map. Public is selected by default. Owners can choose Private before the home exists or change the setting later. The pre-launch reset supersedes the earlier migration proposal. The new schema starts clean. There is no plot import, deed conversion or compatibility path.

## A walk through Willowbrook

Come back from Crystal Hollow at dusk and follow the lights west of town. Tap a cherry lantern to visit its owner's orchard. The owner can be away. If they arrive and pick a pumpkin, everyone sees the bed empty and only the owner receives the harvest. Lumi travels with each player. Sell the produce back in Willowbrook.

- **Start my homestead** opens the choice of access before **Create and travel**. A retry preserves the saved choice. **My homestead** takes the owner back.
- **Visit homes** offers exact name search, browsing, favorites and a random discovery. Up to six pinned homes lead the daily selection on Lantern Walk. A lantern signals an open home, even when nobody is there.
- **Home settings** offers pumpkin, cherry and spire motifs. Making a home private requires confirmation. Visitors return to Willowbrook. The address disappears from listings and favorites. Reopening requires a fresh visit.
- The owner can tend two beds, pick seasonal fruit, decorate, cook and eat. Visitors can explore and watch changes. They cannot use the owner's inventory, collect items or edit the garden. There is no progression requirement to receive visitors.

### Cottages

The Hearth, Sunroom and Loft share the garden’s visitor list and access setting. Friends can find a public cottage by exact name or through Favorites and explore every unlocked room while its owner is offline. The owner can change the furniture, walls and floors independently in each room. The room’s chest contents stay private. A hen and a sheep live outdoors. Their next collection times are saved with the garden. See the [play guide](play-guide.md#inside-your-cottage) for controls and costs.

## What scales with population

The old meadow replicated all gardens and ran out of land at thirteen. Adding streets would still require assigning land and routing people across neighborhoods. A permanent address now belongs to a character. A server room exists only during a visit, reservation or reconnect hold.

| Resource      | Bound in this release                                                                                       |
| ------------- | ----------------------------------------------------------------------------------------------------------- |
| Saved home    | One row per owner, one world, a versioned layout, access and garden revisions, and the saved yard           |
| Directory     | At most 12 public summaries per page, indexed UUID cursor, no player IDs or occupancy                       |
| Lantern Walk  | Pinned neighbors followed by a daily range in the public index, wrapping at the end                         |
| Occupied home | One room on one Node process, shared 64 × 32 terrain, garden, decorations, players and foxes                |
| Seats         | Owner plus seven guests, counting pending passes and reconnect holds                                        |
| Travel        | One outstanding trip per player, ten-second pass, 12-second reconnect hold, up to 16 concurrent room starts |
| Sleeping home | No room or timers. Server timestamps determine crop and animal readiness on return                          |

The [housing coordinator](../apps/server/src/housing.ts) serializes cold starts and admissions by home. The [room](../apps/server/src/homestead.ts) denies direct matchmaking. A reservation is single-use and bound to the source session, authenticated account, intended room and access revision. The server verifies the active writer, safe departure and saved checkpoint before moving authority. A rejected trip leaves the source playable. A short-lived recovery record covers interruption between transfer and arrival. Home coordinates never replace outdoor checkpoints.

Journey state carries HP, active food and server deadlines for healing, potions and travel. Leaving clears motion and attack state. A private settings change commits before visitors are removed. A failed save keeps the previous policy. The [store](../apps/server/src/home-storage.ts) updates inventory and the garden together, with ownership and revision checks. Expired unregistered accounts retain their saves but leave discovery. Adding a password preserves the owner's identity.

## Verification

| Area                      | Evidence                                                                                                                                                                                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Round trips and admission | [SDK tests](../apps/server/test/homes.test.ts) exercise 14 simultaneous owners, a meadow observer, duplicate creation, private creation, room disposal, offline visits from two meadows, capacity, takeover, forged requests, stale passes and reconnects    |
| Farming and saves         | [Game rules](../apps/server/test/farm.test.ts), [PostgreSQL storage](../apps/server/test/home-storage.test.ts) and [account persistence](../apps/server/test/storage.test.ts) cover failed writes, repeat harvests, guest upgrades and reopening saved homes |
| Mobile controls           | [Lantern Walk](../e2e/homestead.spec.ts) and [meadow](../e2e/meadow.spec.ts) exercise keyboard and touch, rotation, placement, packing, visiting, eviction, crops, cooking and trade                                                                         |

Use an isolated PostgreSQL instance and set MOONFALL_TEST_DATABASE for the database checks. Run `pnpm verify`, `pnpm test:e2e` and `pnpm --filter @rpg/server bench:homes`. The [benchmark](../apps/server/test/home-load.ts) measures 13, 10,000 and 100,000 synthetic saved homes inside a rolled-back transaction. It checks startup reads and reports query plans, heap and timings.

### Local observations and limits

In a local run at 100,000 saved homes and zero occupants, startup read zero homes. Browse and Lantern Walk took 0.14 ms and 0.48 ms at p95. A separate loopback preview test with eight clients measured p95 arrival at 16.0 ms across solo homes and 15.3 ms in one shared home. Empty rooms closed after each cycle. Twenty rapid bursts of eight arrivals reached 53.8 ms p99 event-loop lag, above the 33 ms simulation step. These results cover different workloads. They cannot establish production capacity.

A second local run with starter cottages and zero occupants also read zero homes at startup for 13, 10,000 and 100,000 saved homes. At 100,000, p95 was 0.16 ms for browsing, 5.30 ms for Lantern Walk and 0.22 ms for exact search. Browser tests were running concurrently. These figures measure directory reads only.

Before increasing concurrency, repeat with real network latency and the target database. Measure database waits, resident memory per live room, bytes per player and p99 simulation time during reconnects and bursts. Test physical phones. Multiple workers would require shared matchmaking, exclusive leases with fencing on writes, coordinated travel and failover tests. The meadow still has its own 32-player limit per room.

### Ideas for later

Keep a spot by the door for a discovery from Crystal Hollow. Let visitors follow three owner-selected Echoes or leave a preset firefly thank-you. Keep these optional, cosmetic and capped. Individual visitor blocking and new themes are separate design work.
