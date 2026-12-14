import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:4179";
const server = "http://127.0.0.1:2579";
export default defineConfig({
  testDir: "e2e",
  workers: 1,
  use: {
    baseURL,
    trace: "retain-on-failure",
    hasTouch: true,
    viewport: { width: 844, height: 390 },
  },
  webServer: [
    {
      command: "node apps/server/dist/main.js",
      env: {
        MOONFALL_TEST_MODE: "memory",
        MOONFALL_MODERATION: "synthetic",
        MOONFALL_CHAT: "synthetic",
        NODE_ENV: "test",
        WORLD_SEED: "maanweide-1",
        PORT: "2579",
        HOST: "127.0.0.1",
      },
      url: `${server}/health`,
    },
    {
      command:
        "pnpm --filter @rpg/client dev --host 127.0.0.1 --port 4179 --strictPort --bypass-lock",
      env: { VITE_SERVER_URL: server },
      url: baseURL,
    },
  ],
});
