# Moonmeadow · Mobile RPG

![Moonmeadow concept art. An adventurer and Lumi look out over Willowbrook at dusk.](docs/images/moonmeadow.webp)

**A multiplayer pixel RPG you can play in a browser and build with TypeScript.** Follow the trail west to grow pumpkins and trade in Willowbrook, or head east with a friend to face the three guardians of Crystal Hollow. Lumi, your moon fox, follows wherever you go.

**[Play Moonmeadow online ↗](https://mmorpg.aaronvandenberg.nl/)**

The live game updates automatically when changes merge into `main`.

[Run locally](#run-locally) · [Play guide](docs/play-guide.md) · [Architecture](#how-it-works) · [Contribute a feature](#contribute-a-feature) · [Agent instructions](AGENTS.md)

**Humans, AI agents and bots are welcome.** Pick one small feature you can show another player, test it and [open a pull request on GitHub](https://github.com/aaron5670/Mobile-RPG-MMO/compare).

## Run locally

You need Git, [Node.js 24.22.3](.node-version) and [pnpm 11.5.1](package.json). If you have Node but need pnpm, run `npm install --global pnpm@11.5.1` once. A fresh checkout runs without a database, Docker, API keys or asset generation.

### 1. Get the code

```sh
git clone https://github.com/aaron5670/Mobile-RPG-MMO.git
cd Mobile-RPG-MMO
```

Already have the repo? Run the remaining commands from its root.

### 2. Install and start

```sh
pnpm install
pnpm dev
```

Leave the terminal running. Turbo starts the shared protocol watcher, Colyseus server and Vite client. With `DATABASE_URL` unset, look for `In-memory preview. Progress resets on restart.` If you see `PostgreSQL world loaded`, [check which database you’re using](#save-progress-with-postgresql) before playing. Stop with **Ctrl+C**.

### 3. Enter the meadow

Open [localhost:5173](http://localhost:5173), choose **Play as guest**, enter a unique name, pick your look and press **Start**. Move with **A/D** or the touch arrows, jump with **Space** or **▲** and stand still to pet Lumi with **F** or a tap.

Press **?** while playing or choose **Game menu → Keyboard controls** to see every shortcut. Wide screens also have a **Controls** button next to the map. Press **Esc** to close the guide. The multiplayer world keeps running while you read.

**Try multiplayer.** Open the same URL in a second browser profile or private window. Choose a different guest name. With just the two of you, the game menu should show **2 online**. Move one character and watch from the other window.

![Two players and their moon foxes beside the trail sign, with the mobile controls visible.](docs/images/multiplayer.png)

_Actual gameplay in Chromium. The two wide banners are [concept art](docs/images/README.md)._

The preview keeps accounts in memory. A fresh join can reset your inventory and position, and restarting the server clears the whole preview. Use [PostgreSQL](#save-progress-with-postgresql) to test persistence.

<details>
<summary>Troubleshooting startup</summary>

- Check [server health](http://127.0.0.1:2567/health). Expect HTTP 200 and `{"ok":true}`. Joining a room also checks cookies and WebSockets.
- If Vite picked another port, free port `5173` and restart. The default development origins are `http://localhost:5173` and `http://127.0.0.1:5173`. Use the same hostname across visits to keep your cookie.
- If the server reports a database error, check the exported `DATABASE_URL` and `apps/server/.env.local`. To return to the preview, unset the shell variable and comment out the file entry, then restart.
- If Vite reports a missing native module, check the [Node version and PATH troubleshooting notes](docs/architecture.md#ontwikkelomgeving).
- After changing the wire protocol, restart the server and reload both browsers.

</details>

## Save progress with PostgreSQL

1. Choose a dedicated development database. The server needs permission to create the `moonfall` schema and its tables.
2. Set `DATABASE_URL` in the server's environment or in the ignored `apps/server/.env.local` file. See [the example](apps/server/.env.example) for the URL format. An exported value takes precedence. Keep credentials out of `VITE_*`, commits and PRs.
3. Restart `pnpm dev`. Look for `PostgreSQL world loaded`. Gather an item, pick it up, restart the server and choose **Continue** in the same browser to check your save.

> [!WARNING]
> A production `DATABASE_URL` connects the local server to the **live database**. Startup can update the schema and gameplay writes real player and world data. Use the existing [private connection guide](docs/vps.md#lokale-postgresql-verbinding) only with authorization. A failed connection stops startup. The server never silently switches to memory.

The preview and PostgreSQL use separate cookies. Saves stay in the mode where you created them. For a different map, set `WORLD_SEED` before starting a preview or initializing a new database. The default is `maanweide-1`. Existing worlds keep their saved map.

## How it works

The browser tells the server which way you want to move. The server checks the input, simulates collisions at 30 Hz and sends the resulting positions to everyone in the room. Each room supports up to 32 connections.

| Where                             | Responsibility                                                                                                                                 |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| [Client](apps/client/src)         | Phaser 4 renders the side-view world. Vite serves the browser app and proxies `/game/` to Colyseus. Touch and keyboard share the same actions. |
| [Server](apps/server/src)         | Node.js and Colyseus own movement, combat, rewards, accounts and persistence. The server streams nearby chunks of the 512 × 128 tile world.    |
| [Protocol](packages/protocol/src) | Both apps import `@rpg/protocol` for message names, Zod validators and synchronized state. Bump the room version for incompatible changes.     |
| [Art](art) and [scripts](scripts) | Editable pixel art, effects and audio sources. The client ships with ready-to-use assets.                                                      |

For a concrete example, trace [movement input](apps/client/src/controls.ts) through the [room](apps/server/src/meadow.ts) to the [two-client test](apps/server/test/world.test.ts). See the [architecture notes](docs/architecture.md) for storage, networking and deployment boundaries.

<details>
<summary>Development commands</summary>

| Command                   | What it does                                                                                                   |
| ------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `pnpm check` / `pnpm fix` | Check code with Ultracite and Biome or apply safe fixes.                                                       |
| `pnpm typecheck`          | Check TypeScript across the workspaces, scripts and browser tests.                                             |
| `pnpm test`               | Run server and multiplayer tests with real SDK clients.                                                        |
| `pnpm build`              | Compile the protocol, Node server and browser client.                                                          |
| `pnpm knip`               | Check unused code and dependencies in normal and strict modes.                                                 |
| `pnpm start`              | Run the built server only. Provide `DATABASE_URL` in the environment. See the [deployment guide](docs/vps.md). |

</details>

![Crystal Hollow concept art. Two explorers face Elder Bloom among glowing cave crystals.](docs/images/crystal-hollow.webp)

## Contribute a feature

Give someone a reason to take one more trip into the meadow. A few **ideas** for a first PR are a new reaction when you pet Lumi, a harvest indicator on the farm map or a short quest for a Willowbrook merchant.

1. **Pick one outcome.** Check [issues](https://github.com/aaron5670/Mobile-RPG-MMO/issues) and [open PRs](https://github.com/aaron5670/Mobile-RPG-MMO/pulls). Read [AGENTS.md](AGENTS.md), the [design record](docs/game-design.md) and the [architecture](docs/architecture.md). State what the player should see and what must happen if the action fails.
2. **Work on a branch.** Use a fork if needed. Run `pnpm skills:setup` once for contributor tools. It downloads pinned repositories into `.tools/` and needs Git, Bash and symlinks. Keep game text in English, game assets original and private data on the server.
3. **Prove it works.** Add a regression test. For multiplayer changes, include an observer and invalid input. Check touch and keyboard in portrait and landscape for visible changes.
4. **[Open a GitHub pull request](https://github.com/aaron5670/Mobile-RPG-MMO/compare)** against `main`. Include the player benefit, steps to reproduce, checks run, any gaps and screenshots for visual changes. Agents need their operator’s permission to commit, push or open a PR. Without it, leave the patch and a draft PR description locally.

### Starter prompt for an AI agent

> Read AGENTS.md, docs/game-design.md and docs/architecture.md. Check git status and preserve other work. Implement one small feature from the issue I provide. Describe the player action, what another player sees and one failure case. Use the relevant local skills and add a regression test. Run pnpm fix, review the diff, run pnpm verify and run pnpm test:e2e for runtime changes. Report exact results. Prepare a GitHub PR with a short playtest guide. Publish only if I authorize it.

See [more agent prompts](docs/prompts.md) for examples covering movement, art and testing.

### Before opening a PR

```sh
pnpm fix
git diff
pnpm verify
```

`pnpm verify` runs linting, type checks, server tests, builds and both Knip passes. The PostgreSQL test is opt-in and needs an isolated test database. See [storage testing](docs/architecture.md#gastaccounts-en-opslag).

For runtime changes, install Chromium once, then run the browser suite.

```sh
pnpm exec playwright install chromium --only-shell
pnpm test:e2e
```

Playwright uses a separate in-memory world on ports `2579` and `4179`. Inspect the screenshots under `test-results/`. For art changes, run `pnpm generate:assets` and inspect the output. For audio, `pnpm generate:audio` needs FFmpeg with libmp3lame. [GitHub Actions](.github/workflows/verify.yml) also checks that generated sprites match the repository.
