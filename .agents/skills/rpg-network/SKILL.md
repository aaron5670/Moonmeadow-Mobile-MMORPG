---
name: rpg-network
description: Change Colyseus rooms, authoritative simulation, client intents and synchronized state in Mobile RPG. Use for multiplayer behavior, joins, schema migration or disconnect bugs.
---

Trace packages/protocol/src/index.ts → apps/server/src/meadow.ts → apps/client/src/main.ts and the reverse input path. Read docs/architecture.md for current scope.

- Specify payload type, rate, authority, rejection behavior and state visibility. Parse unknown data with a bounded schema. Derive actor from client.sessionId and time from the server clock.
- Store only public replicated fields on World. Keep raw input and deadlines on the room. Keep persistent identity separate from transient session IDs.
- Cap movement per simulation step. Never move once per packet. Clear intent on release, expiry and leave. Check rapid input and an idle background tab.
- Update the shared schema first. Keep field order stable. Version incompatible rooms and test deployment ordering. Never import server runtime into the browser.
- Test with actual SDK clients on an ephemeral loopback port. Assert agreement, invalid input handling and cleanup. Register shutdown before joining. Avoid arbitrary sleeps except where the absence of an event over time is the behavior.
- For scaling changes, state the single writer for each entity and how ownership transfers. Separate measured capacity from configured limits.
