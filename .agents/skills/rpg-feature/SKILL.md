---
name: rpg-feature
description: Plan, implement and hand off a playable Mobile RPG feature across Phaser, Colyseus and the shared protocol. Use for mechanics, UI and gameplay regressions.
---

Start at AGENTS.md. Find the smallest observable change and define what both the active player and another connected player should see. Record one failure case. For single-player UI, define a touch and keyboard path instead.

1. Locate the state owner. For shared actions use rpg-network. Keep presentation-only changes under apps/client. Load phaser4-core and the focused Phaser topic for rendering or input.
2. Add the smallest test that demonstrates the missing behavior. Prefer extending apps/server/test/world.test.ts for room changes and e2e/meadow.spec.ts for input. Keep each integration server in a separate process or reuse it because Colyseus has process-global matchmaking.
3. Build the change end to end. Preserve the existing controls and scene on unrelated work. For art, use rpg-art-direction.
4. Run pnpm verify and pnpm test:e2e. Look at both screenshots for HUD overlap, camera bounds and readable silhouettes. Report what you actually tested and any gap. Never label Chromium emulation as physical device evidence.
