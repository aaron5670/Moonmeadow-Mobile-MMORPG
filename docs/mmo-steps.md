# Moonmeadow — sequential build cards

[Rationale and playtests](mmo-roadmap.md) · [Copy an agent prompt and record a handoff](mmo-handoff.md)

**One card per agent, in printed order.** The previous card supplies the starting state, including across headings. Each card includes the shared [completion rules](mmo-handoff.md#checks). A card describes a proposed increment, never an authorization to deploy, spend money or rewrite an existing decision. File names below are starting points relative to `packages/protocol/src`, `apps/server/src` and `apps/client/src`. Recheck them at handoff.

[A · Shared event](#a) · [B · Social](#b) · [C · Story](#c) · [D · Combat](#d) · [E · Living world](#e) · [F · Economy](#f) · [G · Scale and recovery](#g)

<a id="a"></a>

## A · A public Moonfall

Start with [the existing forest tests](../apps/server/test/moonfall.test.ts), [the housing coordinator](../apps/server/src/housing.ts), [the workshop](../apps/server/src/workshop.ts) and [the two-meadow visit](../apps/server/test/homes.test.ts). Preserve the solo forest end to end. A world project outlives a room. A fight has one owner and a bounded audience.

### A01 · Build the Willowbrook crossing

**Build.** Give the village a second, visibly distinct crossing with three sockets. A player near the worksite can fit one wood in the next socket. Show the cost, where to gather and progress on the map. Completion opens a small public lookout with a view of the fallen star. Keep the existing street and forest traversable. One person may finish all three.

**Owner.** Add a bounded project intent with expected revision and request ID. The server derives world, actor, reach, materials and socket. One transaction checks the active writer, locks and updates the bag and project in a fixed order, and records the contribution. Use a unique world/project/socket key. Publish the new revision to all local meadows after commit. Reload on gaps. Provide a server-scoped preview equivalent. Keep `built`, `timber`, `lastStar` and legacy `worlds.bridge` untouched.

**Prove.** A and B in different rooms each fit one piece. Race for the last socket. Three wood total leave their bags. Replayed, stale, distant and empty-bag attempts cost zero. A failed write never lights the crossing. C arrives after a PostgreSQL restart and crosses with zero personal sections. Capture both screens. Repeat with 32 SDK clients and a 33rd in the overflow room. Keep this small fixture for A02, B03 and G01. Record baseline tick duration and traffic.

### A02 · Meet at Moonstone Hill

**Build.** Add one route from the lookout to a shared hill with a visible return gate. Give the client an explicit area kind in place of assuming every non-home destination is the meadow. Reuse the home admission pattern and the existing scene where possible. Start with one capped, server-selected destination on one process. Show a clear retry when full.

**Prove.** A and B from different meadows arrive together, see motion and Lumi, then return safely. Repeat with the first and 33rd players from A01. Direct joins, reused passes and stale source sessions fail. Loss before acceptance leaves a playable source. Loss after acceptance recovers one actor. Carry health, food, personal event deadlines and cooldowns. Check both housing directions again.

### A03 · Fight one guardian

**Build.** At the hill, one bell starts one recurring encounter per active site. Give it a server ID, a brief visible gathering period, falling star, shared guardian, aftermath and retry. Show the current phase and destination in town. Nearby arrivals can join mid-fight. Start with one readable shockwave, a solo tuning preset and a bounded group adjustment frozen at battle start. No economic payout yet.

**Prove.** Race two rings. All participants see one HP value and one outcome. Evaluate each wave once per eligible fighter. Two grounded players in range take damage, a jumper and a distant player stay safe. Reversing iteration order changes nothing. A late join receives current HP without replaying prior impacts. Test defeat, empty room, timeout and retry. A crash before any committed outcome cancels the attempt safely. Never share the private `Moonfall.lastWave` guard across fighters.

### A04 · Leave a trace in town

**Build.** Let a non-fighter relight a spent beacon to expose the next safe spot. Either a completed beacon action or a confirmed hit qualifies an account for the run. Show eligibility privately. Commit the terminal outcome, eligible accounts and one public Chronicle entry together. Light a permanent village marker on the first win. Give each eligible player a claimable cosmetic journal seal. Repeat runs can earn dated memories, never stack power. Use a separate unique `(event_id, account_id)` entitlement. A disconnected contributor can collect later in town.

**Prove.** A lights, B fights, C watches. A and B can claim once each regardless of the final blow. C can read the story. Test repeated hits, one light used twice, disconnect before the finish, lost reply after commit and retry after restart. A failed finish remains pending or cancels consistently before publication. No public account IDs or contributor names by default.

### A05 · Ask for help without typing

**Build.** Add a contextual signal wheel with “Help here”, “On my way” and “Thanks”. The server sends a short-lived cue only to nearby players in the same space. Start with one signal per three seconds per player and a personal mute. Show text and an icon together. Use a single confirmed PixelFX cue.

**Prove.** A signals with touch and B responds with keyboard. A visitor in another interior hears and sees nothing. Reject arbitrary strings and floods. Expiry, mute, travel, rotation and reconnect leave no stale cues or stuck input. Run the [A playtest](mmo-roadmap.md#evidence-required-for-each-claim).

<a id="b"></a>

## B · Meet again safely

Extend [access](../apps/server/src/guest.ts), [home privacy](../apps/server/src/home-storage.ts), [travel](../apps/server/src/housing.ts) and [controls](../apps/client/src/controls.ts). Use stable private account keys for relationships. Apply a single server-side block policy to every later communication and discovery feature.

### B01 · Block a person across visits

**Build.** Let a player block and unblock another through a nearby name or visited home. Persist the relationship. Suppress signals, discovery, pins, reservations and future invitations in both directions. Revoke affected visitor access after commit. Keep shared objectives playable without direct contact.

**Prove.** Block while the other player is visiting, reserving or reconnecting. They return safely and cannot re-enter by search, random selection, a favorite or an old pass. Another visitor stays. Unblocking restores no former consent. A failed save keeps the previous policy.

### B02 · Form a small party

**Build.** Offer, decline, accept, leave and disband in one room. Try a four-person cap. The server owns membership and expiring invitations, with one active party per player and an ordered succession rule. Show a compact roster and ready signal. Keep the party through a short reconnect.

**Prove.** Race two invitations for the last place. Test a blocked invite, duplicate acceptance, leader departure, takeover on another device and expiry. A bystander gets neither roster nor private status. Solo players keep the same access to the event.

### B03 · Travel and regroup together

**Build.** Let an existing party reunite after a home trip or a different meadow assignment. Each member confirms the destination. Reserve the entire ready group before departing. If a location is full, wait together or offer another shared destination. Never move an unready player. Preserve a safe return for a failed arrival.

**Prove.** Two players leave different sources for the same hill. Test one remaining seat, a late decline, one expired ticket, lost arrival acknowledgement and a leader disconnect. No silent split or second writer. A party grants no private-home access. Extend the [home travel tests](../apps/server/test/homes.test.ts).

### B04 · Make a lasting friend

**Build.** Add reciprocal requests, accept, remove, visibility controls and a consent-based invitation across rooms. Show coarse online presence to allowed friends only. Reuse B03 to meet. Keep favorites and friendships separate. Expire unseen invitations.

**Prove.** Meet, befriend, sign out, return on another device and reunite. Crossed requests create one relation. A block during acceptance wins. A stranger cannot infer a location, private address or hidden presence from errors or search. Removal ends presence updates.

### B05 · Recover an existing character

**Build.** Extend registration and guest upgrade with a recoverable account option. Prototype one-time offline recovery codes issued after authentication, stored as protected verifiers, revocable and replaceable. Explain the limits of an unlinked guest before switching devices. Use generic responses and bounded attempts. Recovery ends old sessions and tickets and requires normal sign-in.

**Prove.** Recover on a second profile with the original name, home, bag, friends, blocks and journal. Race code reuse and an old writer. A lost cookie alone cannot prove ownership. Keep secrets out of telemetry, snapshots and test output. Review the recovery policy before public use.

### B06 · Give reports an outcome

**Build.** From an observed interaction, submit a reason tied to a server-issued reference. Show a receipt. Provide a restricted local review path with minimal evidence, expiry, a decision log, reversible communication restrictions and appeal handling. Separate a personal mute from a moderator decision. Use synthetic cases only.

**Prove.** A reporter cannot forge an interaction, read another case or impose a sanction. Limit duplicate reports. Test review permissions, expiry, appeal reversal and restrictions after reconnect. Document who reviews real reports and the proposed retention period before enabling free text publicly.

### B07 · Coordinate in local and party chat

**Build.** Start behind a server switch. Add a collapsed local channel and a private party channel with explicit audience labels. Validate bounded plain text, escape output, rate-limit and check membership, blocks and sanctions on delivery. Support reporting by message reference. Keep private messages outside `World`. Free text stays closed to the public until moderation has an owner.

**Prove.** Send across two rooms in a party. Nearby non-members never receive the packet. Leaving, blocking or muting takes immediate effect. Reject oversized messages. Test typing “ad wj rq”, Space, IME composition, touch keyboard and rotation while moving. Clear held controls on focus changes. Disabling chat leaves signals and gameplay available.

<a id="c"></a>

## C · A reason to follow the star

Start with [opening](../apps/client/src/opening.ts), [quest state](../packages/protocol/src/quests.ts), [journal saving](../apps/server/src/storage.ts) and [the existing Echo](../packages/protocol/src/moonfall.ts). Preserve the three old quests. The journal schema is strict and saving compares the previous JSON. Use a versioned chapter record or an explicit compatible migration. Test old empty, partial and completed saves.

### C01 · Give control under falling stars

**Build.** Put a one-line story hook beside the existing title actions. After character choice, a star reflected in a pond leads to one jump and one interaction. Allow immediate travel to town or friends, replay from the journal and checkpoint resume. Existing players can opt in. Keep customization and authentication intact.

**Prove.** Start, skip, resume and reconnect at each checkpoint. The first actionable lead is visible within one minute. No duplicate character, pickup or blocking cinematic. Check slow loading, retry, reduced motion and both orientations. Verify the canonical repository link before any README correction.

### C02 · Let Lumi remember a choice

**Build.** At the pond let the player offer food, wait quietly or inspect the reflection. Record the choice privately. Lumi reacts differently on returning to that spot and points towards a hidden trace. An apparition leaves one question about a city below the water. Give skippers another way to discover it.

**Prove.** The choice survives a restart and does not award forest bond, shards or a second companion. A nearby player sees a reaction without receiving the private answer. An old account with full bond can still play. No choice strands the player.

### C03 · Mira finds a missing landmark

**Build.** Follow the existing survey with a map comparison. Visit a reflection and select the missing landmark using observed shapes. Give a gentle hint on error and mark a new journal lead. Make it legible in portrait.

**Prove.** A correct server-observed visit and choice advances once. Guessing from elsewhere, replaying or opening an old completed journal grants no extra XP. A companion can point at the spot without completing the player's task.

### C04 · Bram hears a reply

**Build.** Let Bram use the Gloom shell to reveal a short bell pattern. Players reproduce the order with three visible symbols and optional audio. Preserve the shell even when equipped. Give a clue for someone who has yet to find it.

**Prove.** Solve with mute, touch and keyboard at a comfortable pace. Out-of-order inputs, reconnect and pre-owned relics work predictably. No replay of the original quest reward. A second player sees the bell react without their journal advancing.

### C05 · Elara grows a compass

**Build.** Examine a sprout near Elder Bloom after the fight and choose where to plant it in town. Have it bend toward the absent shore. Provide a residue clue for players arriving after the group has left. Use a dedicated quest marker, independent of home or seasonal produce.

**Prove.** Owning Bloomthorn alone leaves the new action open. The residue route works after room disposal. Another player's planting, a failed write or a second tap cannot consume gear or duplicate progress.

### C06 · Answer one mystery

**Build.** Combine the three clues at the crossing. Reveal what the bell guides, how Elder Bloom preserved a trace and why the guardian keeps the route open. Let all three villagers react. Leave one specific destination for the next expedition. Accept a public aftermath or a solo investigation of its traces.

**Prove.** Test different quest orders, a missed event, a returning veteran and a new pair. Both can identify the first answer and a destination. The public marker and personal account of events remain distinct. Test walking to the forest bell without an Echo and taking the shortcut with one. Align [architecture](architecture.md#the-first-moonfall) with that behavior.

<a id="d"></a>

## D · Choices that change a fight

Start with [combat](../apps/server/src/combat.ts), [Hollow](../apps/server/src/hollow.ts), [gear math](../packages/protocol/src/progression.ts), [Moonstep tests](../apps/server/test/combat.test.ts) and [effect timing](pixelfx-combat.md). Reuse one deterministic test matrix. Run unarmed, oak, mid-tier, base Bloomthorn and maximum bonus builds. Include defense, healing and meals. Report successful hits, warnings actually seen, time to win, damage taken and recovery use. Include a no-dodge control.

### D01 · Make the mantle worth equipping

**Build.** Give the mantle a visible specialty against lunar impacts. Let the shell remain the stronger physical defense. Show the difference in the gear comparison before equipping. Apply mitigation exactly once on the server. Keep old item IDs and forge ranks.

**Prove.** The same character benefits from switching in both directions across a wave and a physical hit. Repeat with lining and tart. Check the damage floor, old accounts, switching mid-warning and observer consistency. Prevent an equipment change from resetting a cooldown.

### D02 · Give Elder Bloom a counterplay window

**Build.** Tune one fight first. Retain the teaching bosses, roots, quake and accelerated phase. Add a visible bud that redirects the next root if struck in time. Keep a movement-only solution. Limit burst against the active shield and let surplus attack help break it. Update HP ranges, phase ratios and UI together if needed.

**Prove.** Try 20–45 seconds and two distinct decisions for a first mid-tier solo clear. Check beginner viability, veteran advantage and a mixed pair. Test the half-health boundary, simultaneous bud and boss hits, reset, respawn and 255/256 serialization if widening `foeHp`. Report what the matrix supports before reusing tuning.

### D03 · Teach the guardians to respond

**Build.** Take the successful counterplay into the hill battle. If players cluster, mark a safe lane between falling stars. Otherwise use a directed pulse. Telegraph the response with pose, shape and text. Give the personal Starwarden a solo version with the same readable cue and distinct state. Preserve its two-minute fight window and existing claims.

**Prove.** Check one, two, four and a full site, plus mid-phase departures. A late arrival cannot heal the boss or increase its current difficulty. A first-timer can finish inside the deadline. A strong build sees a mechanic and gains an advantage from playing it well. Recheck old personal and public tests side by side.

### D04 · Choose a fighting style

**Build.** Give the Moon sword a way to interrupt a charged lunar attack and Bloomthorn a way to break a rooted guard. Let one creature respond to the element and signal its change. Keep an unarmed escape. Preserve 600 ms Attack/J and the jump-cancelled, vulnerable Moonstep. Try a contextual hold-position option before adding a permanent button.

**Prove.** Show an encounter favoring each style at matched stats. Test attack range, unsafe ground, cooldown spam, switching during windup and a missed impact. The observer sees the same confirmed hit. Check color-independent cues, muted play and simultaneous movement and attack.

### D05 · Earn a classless specialization

**Build.** Discover one alternating pair of masteries through actions, such as a longer interrupt opportunity or a second light pulse. Equip one at camp or in town. Display its trade-off. Let one earned relic alter the chosen action. Keep earned levels and stat allocations. Test flexibility before raising the level cap.

**Prove.** Changing direction does not require a new character. A missing unlock, two equipped options or a mid-fight swap fails. Both options have a useful situation. Reconnect restores the selection without replaying unlocks. Mastery and relics stay account-bound.

### D06 · Reward cooperation on the trail

**Build.** Apply A04 participation rules to one elite encounter. Replace nearest-player-only credit there with a bounded personal claim for verified help. Choose a capped reward budget and record the effect on supply. Preserve ordinary gathering and the unique Hollow chests.

**Prove.** A fighter and an interrupter qualify. A nearby idle account, a distant party member and a late collector do not. Race two final hits and a retry. The current [unique token](../apps/server/src/storage.ts) cannot represent multiple contributors on its own. Verify one grant per encounter and account. Run the [adventure playtest](mmo-roadmap.md#evidence-required-for-each-claim).

<a id="e"></a>

## E · A week in a living world

Start with [day and night](../apps/client/src/day-clock.ts), [seasons](../packages/protocol/src/farm.ts), [farm logic](../apps/server/src/farm.ts), [homes](housing-plan.md) and [checkpoints](../apps/server/src/saves.ts). Inject server time into tests. Separate a historical Echo, a companion memory and a loot-recovery Echo in state and visuals.

### E01 · Give a season a place

**Build.** Trial a seven-real-day season from a fixed UTC world anchor. Retain 40-minute daylight. Show the current fruit, a seasonal landmark and the next change in both meadow and home. Preserve old produce, active food and growing crops. Select fruit at pickup as today. Keep a short cycle available only in test fixtures.

**Prove.** Test one second before, at and after turnover, including year wrap, browser clock skew, a sleeping home, server restart and an account in transit. Both rooms choose the same season. No player needs a particular week's fruit for the main quest.

### E02 · Follow a rare trail

**Build.** Let one regional shower and moon phase reveal tracks to a rare visitor. Use deterministic server windows repeated across time zones. Give the journal a clue, the next opportunity and a persistent sketch. Keep a slower route to the clue outside the window.

**Prove.** Two rooms see matching timing, a late arrival sees the remaining window and a restart cannot spawn a second reward. Show the track with simple shapes even without lighting or sound. Check that the ordinary path stays visible during rain.

### E03 · Change tomorrow's route

**Build.** Give Willowbrook a weekly choice of which trail to illuminate first. Let scouts record a discovery, cooks supply a meal or builders supply wood. Reuse A01 with a new period key. Offer a rotating short task each day, with catch-up actions. Record the community outcome and show its effect in the next period. Keep both paths accessible.

**Prove.** Contributions from different rooms move one total and respect a per-account cap. Test a boundary race, no participants, a tie and low turnout with a fallback. Resolve once even after downtime. The crossing remains intact. Missing a week loses no permanent unlock.

### E04 · Enter a risky side trail

**Build.** Add a marked optional route with one camp and one new kind of unbanked find. Show exactly what is at risk before entry. Store the expedition ID, checkpoint, participant and cargo independently of the bag. For this increment, return cargo safely on defeat. Only banking at the camp converts it into a keepsake.

**Prove.** Enter, turn back, reconnect and bank once. Repeating the banking action, changing devices or transferring to a cottage cannot duplicate cargo or reset an active expedition. Safe areas retain today's respawn. No route changes permanent gear, XP or house contents on death.

### E05 · Recover a lost Echo

**Build.** On this trail only, defeat moves unbanked finds into one owner-only Echo and returns the explorer to camp. Offer retrieval on foot. Keep an unresolved Echo through a second fall. When the instance closes, move it to a camp recovery task. Settle recovery once, free of charge.

**Prove.** A stranger can see a marker without being able to inspect or collect the contents. Race pickup with closure and re-login. Test short and expired reconnects, a second defeat and restart. Exactly one of expedition, Echo, recovery task or bank owns each find.

### E06 · Accept a rescue

**Build.** Give a downed explorer a short opt-in rescue window before E05. A nearby helper channels while exposed. Moving or taking damage interrupts. Include immediate return to camp. A completed rescue gives both players an optional memory and no transfer of property.

**Prove.** Race two rescuers, timeout and the owner's return action. One transition wins, including after a dropped reply. Declined, blocked, dead or distant helpers cannot intervene. Without helpers the solo recovery path remains available.

### E07 · Found a guild around useful work

**Build.** Offer a small guild with invitations, membership roles, leave, removal, succession and one shared trail objective on E03. Start with a preset emblem and moderated name. Publish a voluntary group memory. Keep the public project open to everyone. Defer guild banks and competition.

**Prove.** Members in two rooms see the same goal after restart. A departing officer loses rights immediately. Race final-member departure with an invite. Block, report and name restrictions apply. Players outside the guild can still finish the same route.

### E08 · Return to a changed Hollow

**Build.** Add one optional return expedition. Pick two authored room arrangements from a server seed. A changing route and one environmental clue lead to a new journal discovery and a cosmetic title. Give solo explorers an alternate puzzle action. Keep the original three bosses and one-time rewards available.

**Prove.** Enumerate supported layouts, spawns, camp and exits. A solo player can finish every seed. A party shares one layout, puzzle state and completion. A missing member or a returning client cannot lock a door forever or reopen a unique chest. Start the living-week observation.

<a id="f"></a>

## F · A reason to trade

Start with [inventory](../packages/protocol/src/index.ts), [NPC prices](../packages/protocol/src/market.ts), [shop logic](../apps/server/src/market.ts), [bag writes](../apps/server/src/harvest-storage.ts) and [home storage](../apps/server/src/home-storage.ts). Inventory also holds progression flags, NPC affinity, ranks and unique rewards. Use an explicit allowlist for exchange. Keep relics, quest flags, cosmetics bought for money and all private progression bound.

### F01 · Account for every gold movement

**Build.** Give the player a private receipt for a sale, reward or purchase. Record amount, reason and operation ID in the same transaction as each gold change. Capture a starting balance for old accounts. Compare actual gold per active minute across farming, foraging, combat and crafting, including travel and selling. Record spending by purpose.

**Prove.** Repeat scripted short and long sessions with a new and a fully upgraded character. Reconcile opening gold plus creation minus removal with closing balances. Test retries, failed writes, discounts and a full bag save concurrent with a reward. Record sources and spending by progression band without personal identifiers.

### F02 · Make farming support an expedition

**Build.** Keep one quick first harvest. Use the F01 trips to trial a slower, higher-value batch for returning players. Adjust repeat NPC payouts and animal conversion together. Offer a choice between a sale now and ingredients for the next expedition. Preserve existing readiness timestamps.

**Prove.** Compare real session yields before and after the change, including tending, cooking and off-screen time. Verify old plants, hens, sheep, fruit, discounts, offline collection and clock boundaries. No purchase, conversion and resale cycle produces unlimited profit. A new player can still afford a first potion.

### F03 · Put gold to recurring use

**Build.** Introduce a maker-marked signal lantern using materials and a coin fee at Bram's forge. Spend one on a temporary decorative trail display or keep it for trade. Preview the fee before accepting. Keep the existing basic lantern and required adventure actions free of new fees.

**Prove.** A neighbor sees the result and an optional maker credit. A duplicate request charges once. Expiration removes the display without duplicating a lantern. A maker can withhold their name. Check whether fully upgraded players voluntarily spend across repeated expeditions. Tune from F01 data.

### F04 · Open one physical stall

**Build.** At a public village stall, list one F03 lantern at a bounded integer price. Reserve the actual item in escrow, meaning it leaves the usable bag until sold or returned. Show price, fee and expiration before listing. Enable inspection and cancellation first. Use a distinct item ID with maker history. Hold unfinished trading behind a switch.

**Prove.** Buyers see one item. Owners cannot also display, store, sell to an NPC or list it twice. Expiry and cancellation race for one return entitlement. Exercise owner absence, disconnect, stale bag, invalid price and a forged bound item. A private house remains private.

### F05 · Settle a purchase once

**Build.** Confirm a specific listing version, item and total. In one transaction verify the listing, buyer, funds and writer, debit the buyer, deliver the item, close the listing, record the fee and credit a separate seller balance. The seller withdraws through their own active writer. Make both operations safe to retry. Never write into a remote live bag from a stale copy.

**Prove.** Race two buyers, cancellation and expiration using independent database connections. One wins. Test self-purchase, insufficient funds, a seller in another room, an offline seller, duplicate withdrawal and a lost reply after commit. A sale for 20 with a fee of 2 yields one item, 18 in proceeds and 2 removed. Include pending balances in F01. A disabled market must still return escrow and proceeds.

### F06 · Discover a regional market

**Build.** Add a bounded, paginated regional listing board with price, maker disclosure and directions to the physical stall. Use F05 for every purchase. Give friends the option to reserve an offer for a consenting buyer with an expiry. Keep general gifting and unrestricted inventory exchange out of this trial.

**Prove.** A player from another room can find the stall and complete a sale. Test stale prices, cached pages, owner blocks, reserved offers, a full destination and removal while traveling. Measure fulfillment time, distinct trading partners, price spread and unsold stock before adding another item type.

### F07 · Commission work along a route

**Build.** Let one player post a structured delivery request for a signal lantern between Willowbrook and the hill. Reserve the reward up front. Another player crafts or buys, carries and delivers it. Reuse the ledger and a private receipt. Bind the route to a specific world and offer an explicit way back.

**Prove.** Test two acceptances, failure to deliver, timeout while traveling, route closure, duplicate arrival and same-account fulfillment. The promised item and money each have one owner at every terminal state. A blocked customer cannot re-establish contact. Review the [living-week evidence](mmo-roadmap.md#evidence-required-for-each-claim).

<a id="g"></a>

## G · Prove one connected world under pressure

Use the [room registration](../apps/server/src/server.ts), [runtime](../apps/server/src/runtime.ts), [travel state](../apps/server/src/housing.ts), [writer queue](../apps/server/src/saves.ts), [client transition](../apps/client/src/main.ts) and [storage](../apps/server/src/storage.ts). Start on one process. Keep a working single-process mode throughout. G05 and G06 are conditional. Record a justified deferral in the handoff if distribution is unnecessary at the selected tier.

### G01 · Find the first limit

**Build.** Create a repeatable local SDK workload for an authenticated population of 2, 8, 32, **33**, 64 and 128 active players. Move, gather, fight, signal, trade, visit homes and reconnect. Compare one crowded site with distributed play. Include a login wave separately. Keep real admission limits enabled. Capture hardware, builds, seed, load mix, duration, network conditions and generator CPU.

**Prove.** The 33rd meadow arrival can still contribute to the same project and reunite. Measure each tier after warm-up against the [budgets below](#budgets). [Guest admission](../apps/server/src/guest.ts) currently allows 60 limited requests per minute and three in flight per process. [The pool](../apps/server/src/database.ts) has five connections. Separate their effects from simulation. Stop increasing load on sustained failure. Record the bottleneck and reproduce it.

### G02 · Show the right neighbors

**Build.** Separate nearby, room and world counts. Keep terrain streaming. Compare the current payload with a bounded visibility set for one busy entity class. Use an outer exit margin to avoid flicker at boundaries. Adopt filtering only when measured benefits outweigh encoding cost. Keep party presence coarse and local movement responsive.

**Prove.** Two travelers meet, separate and meet again. A stationary observer sees each enter and leave once. A nearby offscreen danger is announced in time. Compare p95 bytes, encoding CPU, client memory and movement before and after, including a dense gathering. Keep private data outside synchronized schemas regardless of filtering.

### G03 · Cross a real region boundary

**Build.** Give one contiguous stretch beyond the hill a dedicated region owner, bounded interest and explicit party-aware crossing. Meadow, hill, new trail and homes share the calendar, ledger and Chronicle. Assign exactly one owner for each active entity. Use versioned region keys for new edits. Keep the existing world ID and save path compatible.

**Prove.** Meet at a seam, cross in both directions and return after a home trip. Reject forged coordinates and simultaneous transfers. No duplicate enemy, actor or harvest. Test a full neighbor, disconnect at the boundary, safe spawn, a late observer and a different party member arriving first. A blocked crossing leaves a playable source.

### G04 · Recover an interrupted transfer

**Build.** Replace process-bound journey assumptions at the transfer boundary with a versioned data snapshot and expiring single-use ticket. Keep sockets, callback functions and the live `Moonfall` instance local. Persist pending handoff, destination acceptance and writer generation. Restore the last safe checkpoint if neither side can resume. Retain the personal encounter's documented restart policy.

**Prove.** Interrupt before reserve, before acceptance, after acceptance and before source cleanup. Inject delayed writes from the old source. The next sign-in has one authority, one set of claims and valid cooldowns. Test a stale client version, replayed ticket, private home revocation and an abandoned expedition.

### G05 · Coordinate more than one process if needed

**Trigger.** After G01–G04, require a measured process-capacity limit or an explicit availability goal. If database waits, admission policy or phone rendering is the bottleneck, fix that cause and repeat G01. Record the single-process ceiling if this card is deferred.

**Build and prove.** For a justified local trial, coordinate room discovery, seat reservations and presence with shared Colyseus Presence and Driver implementations compatible with the pinned packages. Compare available local infrastructure before introducing a service. Route the second worker to a separate region first. Hold shared mutable features on one owner until G06. Prove a friend can reach the correct process, travel back and survive destination unavailability without losing the source. Never treat a presence message as proof of payment.

### G06 · Survive losing a worker

**Trigger.** Execute only after the two-process route works. Otherwise retain the single-process restart test in G07 and explicitly exclude process failover from the release claim.

**Build and prove.** Give each active region, event and home one time-limited owner with an increasing generation validated on durable writes. Recover committed revisions after missed notifications. Synchronize session replacement, communication restrictions and admission budgets. Let a replacement worker take over one site. Suspend the old worker, expire its ownership, then resume it. Its writes must fail. Concurrent arrivals cannot open two copies of a home. Repeat a purchase, contribution and event finish through this failure. If integrity fails, drain to the single-owner configuration.

### G07 · Rehearse a full place

**Build.** Provide visible admission, queue and cancel behavior for players and parties at the measured capacity. Run G01 again with the declared caps, reconnect bursts, a hot encounter and transfers. Record saturation and the last passing tier. Compare at least one physical iOS and Android device under the same crowded scenario when available.

**Prove.** Check one hour at the target, a four-hour soak at the last passing tier, then arrivals above capacity. Users get a bounded wait or safe return. Record missing devices and any unverified conditions. Use [the budgets](#budgets). Count occupied seats, held seats and active players separately. A [directory benchmark](housing-plan.md#local-observations-and-limits) with 100,000 stored homes cannot certify active population.

### G08 · Restore and roll back safely

**Build.** Rehearse on isolated local data. Back up, restore into a fresh environment and compare character, journal, project, home, friendship, block, escrow and entitlement records. Test additive migration, old-client reload, room drain and a compatible fallback build. Record recovery time, lost interval and acceptance by the operator. Write a runbook with feature switches for text, trading and events.

**Prove.** Inject failure mid-upgrade and mid-sale. Restore the same expected totals and unique claims. Test reconnect storms after recovery. Keep private data and credentials out of evidence. A failed restore or unaccepted loss window blocks a release. Never test a destructive rollback on live accounts.

### G09 · Decide on closed alpha

**Deliver.** Assemble one evidence report with each [release criterion](mmo-roadmap.md#evidence-required-for-each-claim), exact build, outstanding risks, owners, incident response, declared limits, rollback path and a go, restricted pilot or hold recommendation. Use approved human trials only. State exactly which rooms share what, including the cap of one fight.

**Prove.** Replay the first crossing with new and veteran accounts in separate rooms, conclude an event, meet the next day, trade a lantern and show the result to a late visitor after restart. A missing human trial, unreviewed safety operation, missing phone evidence or unproven integrity remains visible in the decision. No automatic release, invitations or second world.

<a id="budgets"></a>

## Proposed measurement budgets

Keep the 30 Hz server simulation. A step has about 33.3 ms of wall time. Compare each scenario against an idle run on the same hardware. These are trial thresholds to refine from evidence.

| Signal                | Proposed pass condition                                                                                                                                                  | If it fails                                                                                                          |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| Integrity and privacy | Zero duplicate grants, missing committed contributions, stale writes accepted, unauthorized deliveries or unreconciled balances                                          | Stop the affected path, preserve evidence and rerun the failing race first.                                          |
| Server work           | p99 simulation work below 25 ms per active room, p99 event-loop lag below 33.3 ms per process, fewer than 1% of tick gaps above 50 ms                                    | Examine CPU, encoding, garbage collection and blocking work separately.                                              |
| Responsiveness        | p95 confirmed ordinary action under 250 ms on an imposed 100 ms round trip. p95 accepted travel under 2 s excluding queue time                                           | Report rejected actions, timeouts, retransmission and p99 separately. Compare the same trip without added delay.     |
| Sustained use         | Report p50/p95/p99 database wait, payload per player per second, resident memory and live entity counts. No steady growth after repeated departures and warm-up          | Isolate one workload. Repeat with the load generator on separate capacity before blaming the server.                 |
| Mobile                | Trial p95 frame interval at most 33.3 ms on each agreed device during the crowded scene. Retain the [movement tests](../e2e/motion.spec.ts) and measure a quiet walk too | Record device, browser, thermal state, orientation, session length and frame stalls. Reduce secondary effects first. |

Future Home Worlds require an explicit migration proposal. The existing storage uses `maanweide` and some resources use node-only keys. Test identical node numbers in two worlds, ownership and export rules for goods, and access to historic saves before adding interworld travel.
