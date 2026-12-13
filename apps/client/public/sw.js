// The multiplayer client must match the live protocol. Never cache the game,
// intercept guest requests or replay actions when a device comes back online.
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.mode !== "navigate" || request.method !== "GET") {
    return;
  }
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname !== "/") {
    return;
  }
  event.respondWith(
    fetch(request).catch(
      () =>
        new Response(
          `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Moonmeadow · Offline</title>
    <style>body{background:#161531;color:#fff6ce;text-align:center;font:16px monospace;margin:20vh 8vw}a{display:inline-block;padding:16px;color:#92dec4}</style>
    <h1>Moonmeadow</h1><p>Connect to the internet to play.</p><a href="/">Try again</a></html>`,
          {
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "no-store",
            },
          }
        )
    )
  );
});
