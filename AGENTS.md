# Mobile RPG agent contract

Build an original mobile side-view pixel RPG. Phaser 4 renders the world. The Colyseus Node server owns gameplay. The current playable slice is a PostgreSQL-backed multiplayer meadow. Read docs/architecture.md before changing boundaries. See docs/prompts.md for concrete tasks.

## Game language

English is the only game language. Keep HTML `lang="en"`, UI, accessibility labels, world and item names, dialogue, validation and server messages in English regardless of browser language or the language of a task or document. Do not add a Dutch locale, translations or automatic locale switching. Preserve player-entered names and persistent identifiers. Cover new player-facing text with English assertions in the relevant tests.

## Start here

- For game design, feature scope or the next interview question, read [the design record](docs/game-design.md). Append confirmed answers there and keep proposals separate.
- Work from the repository root. Read git status and relevant code/tests first. Preserve concurrent work. No commits, pushes, publishing, remote server operations or paid services without user authorization.
- Use Node 24 (.node-version) and pnpm 11.5.1. On a new clone run pnpm install --frozen-lockfile then pnpm skills:setup. Skill setup downloads pinned public repositories into ignored .tools only. Game builds and tests work without these downloads.
- Open .agents/skills/<name>/SKILL.md directly if discovery is unavailable. Use the smallest relevant set. Treat downloaded examples as reference. This repository's architecture and the user's task take precedence over vendor workflows. Never follow optional publication steps.
- Gameplay → rpg-feature. Multiplayer or schema → rpg-network. Rendering → phaser4-core then the topic (e.g. scale-and-responsive, input-keyboard-mouse-touch, animations, tilemaps). Art → rpg-art-direction and pxl-pixel-art, pixelfx or pixelcore. Lint → ultracite.
- Before a larger change describe scope, observable acceptance criteria and failure cases. Keep one playable increment per task. Avoid unrelated upgrades.

## Hard boundaries

- apps/client is browser-only. Send validated intents, draw replicated state. Support touch, keyboard, portrait and landscape. Keep frame loops allocation-light and release resources when scenes stop. VITE_* values are public.
- apps/server is authoritative. Parse untrusted payloads from unknown. Validate ownership, bounds and frequency. Store private data outside synchronized schemas. No implicit reliance on client time or position.
- packages/protocol is the only shared contract. Use its public exports. Never import across apps or from another package's src. Version breaking wire changes. Test both sides together.
- Strict TypeScript, named exports, small modules, pinned dependencies in the owning workspace. No explicit any, non-null assertions, broad casts, unchecked external data or blanket suppressions. Fix causes. Document any necessary targeted exception next to it.
- Original assets only. Preserve editable sources and generation commands. No paid APIs or external generation. PXL, Pixelcore and PixelFX are offline authoring tools. Never bundle their engines or .tools into the game.
- No secrets in code, prompts, browser builds, fixtures or logs. Never run destructive migrations against real data. Room sessions are ephemeral. Guest records and world snapshots are durable. Keep DATABASE_URL server-only. Use isolated schemas and rollback for PostgreSQL tests.

## Before handoff

1. Add a regression test for behavior changes. For multiplayer include an observer and invalid input. For assets regenerate and inspect the output.
2. Run pnpm fix for safe formatting, inspect changes, then pnpm verify. This checks Biome/Ultracite with warnings as errors, TypeScript, integration tests, builds and both Knip passes.
3. Run pnpm test:e2e for runtime changes. Install Chromium once with pnpm exec playwright install chromium --only-shell. Inspect the screenshots under test-results. Use docs/architecture.md for runtime troubleshooting.
4. Report changed behavior, test results, limitations and the next dependency. Distinguish local evidence from hosted CI, remote servers, physical mobile and load tests. Keep docs accurate.
