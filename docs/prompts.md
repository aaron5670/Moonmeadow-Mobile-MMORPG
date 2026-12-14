# Working with agents

For the proposed MMO sequence, start with the [roadmap](mmo-roadmap.md), choose [one build card](mmo-steps.md) and use the [handoff prompt and log](mmo-handoff.md).

Open the whole repository and start Codex or Hermes at the project root. Cursor also reads the persistent rule in `.cursor/rules/mobile-rpg.mdc`. Use the starter prompt if an agent misses the project instructions.

Run `pnpm install --frozen-lockfile` and `pnpm skills:setup` to make 40 skills available locally. The repository includes three project skills. The other 37 come from pinned versions of Phaser, PXL, PixelFX, Pixelcore and Ultracite. Agents can open each `SKILL.md` directly without global installs or MCP keys.

Hermes can also scan [external skill directories](https://hermes-agent.nousresearch.com/docs/user-guide/features/skills). To make the skills available more widely, append the absolute path to `.agents/skills` to `skills.external_dirs` in your Hermes profile. Keep the existing entries. To keep the skills specific to this project, read them directly from the repository.

## Starter prompt

> Read AGENTS.md and docs/architecture.md. Keep all game content in English, even when the prompt is in Dutch. Check git status and open only the relevant `.agents/skills/<name>/SKILL.md` files. My goal is [goal]. Acceptance criteria include [visible behavior] and [failure case]. Briefly describe which components own the change. Implement the smallest playable step, test it and report exact results. Preserve other work and use local tools only. Do not commit, push or deploy.

## Jump regression test

> Use rpg-feature and rpg-network. Test jumping with the touch button and the space bar. The server controls gravity, ground contact and height. A second player must see the entire jump. A second jump in midair and forged heights must have no effect. Test two clients, a late join and button release. Preserve horizontal controls. Check portrait and landscape.

## New pixel art

> Read rpg-art-direction and pxl-pixel-art. Design three original 16 × 16 forest plants for Moonmeadow. Use a shared palette, a transparent background and a fixed ground anchor. Show the variants next to the scout. Save the PXL sources under art and make the PNGs reproducible with `pnpm generate:assets`. Inspect them at actual size and show the preview. Use no external models or APIs.

## Adding an effect

> Use rpg-art-direction and pixelfx. Design a short, subtle sequence of golden sparks when a player appears. Save the source, atlas, timing and pivot. Play the effect once per new character. Check that subsequent state patches do not restart it and that departing players leave no objects behind.

## World and content

> Design one small forest zone with 16 × 16 tiles that can be reproduced from a seed. Document the collision data the server needs and what the client draws independently. Show that two clients see the same ground and that decoration leaves collisions unchanged. Keep the current test room accessible. Discuss any database or new service before adding it.

## Research and review

> Conduct a read-only review of [change]. Trace one action from touch input to the server and back to the other client. Check invalid input, duplicate rewards, latency, disconnects, protocol compatibility, memory usage and missing tests. Report concrete findings with file, line, impact and reproduction steps. Separate measured problems from hypotheses.

## Handoff

> Summarize the work for the next agent. Include the goal, changed behavior, relevant files, commands used, verified results, open risks and the next testable step. Omit secrets, internal logs and irrelevant context.
