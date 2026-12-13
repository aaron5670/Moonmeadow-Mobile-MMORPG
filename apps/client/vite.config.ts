import { defineConfig } from "vite";

// Keep the HttpOnly guest cookie same-origin for HTTP and WebSocket requests.
export default defineConfig({
  server: {
    proxy: {
      "/game/": {
        target: "http://127.0.0.1:2567",
        ws: true,
        rewrite: (path) => path.slice(5),
      },
    },
  },
});
