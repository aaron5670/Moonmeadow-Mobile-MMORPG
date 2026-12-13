---
name: rpg-art-direction
description: Produce and verify original side-view pixel sprites, terrain, backgrounds and visual effects locally for Mobile RPG with PXL, Pixelcore or PixelFX.
---

Read art/scout.px.js and apps/client/src/landscape.ts. Keep the side-on view, cool moonlit distance, teal foliage, warm amber points of light and a high-contrast outline. Keep the local scout warm and guests cool. Treat game references as mood only. Design original silhouettes and motifs.

- Start with a 16 px tile grid. The current scout is 16×17 including outline, origin (0.5, 1). Keep feet aligned across frames. No smoothing. Check legibility at native resolution.
- Choose one tool. Read its linked SKILL.md under .agents/skills. Run pnpm skills:setup if absent. No paid services, image models or uploading.
- Sprites and items use PXL. Edit tracked art/*.px.js. Extend scripts/generate-assets.mjs for new files and names. Run pnpm generate:assets. Inspect .tools/rendered/_preview and the in-game result.
- Background studies use Pixelcore offline. Keep editable scene source in art and export layers. Ship only rendered assets to Phaser.
- Effects use the existing .tools/pixelfx checkout. From there run node tools/render.mjs fire/torch --sheet as a smoke test. Inspect records/fire/torch. Track the source of custom effects outside .tools and retain applicable LICENSE and NOTICE when redistributing third-party work. Never publish to Patch.
- Check every frame for clipping, palette drift, seams and anchor jitter. Size textures for mobile memory (width × height × 4 bytes before mipmaps). Keep previews out of the web bundle.
