import { createHash, randomBytes } from "node:crypto";
import type { Store } from "./storage.ts";

const safe = /^[A-Za-z0-9_-]{43}$/u;
const local = /^http:\/\/(?:localhost|127\.0\.0\.1):5173$/u;
function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function guests(store: Store, origin: string | undefined) {
  const secure = origin?.startsWith("https://") ?? false;
  const key = secure ? "__Host-moonfall" : "moonfall_dev";
  const trusted = (headers: Headers) => {
    const from = headers.get("origin") ?? "";
    return origin ? from === origin : local.test(from);
  };
  function token(headers: Headers) {
    const cookie = headers
      .get("cookie")
      ?.split(";")
      .map((item) => item.trim())
      .find((item) => item.startsWith(`${key}=`));
    return cookie?.slice(key.length + 1);
  }
  let budget = 60;
  let reset = Date.now();
  return {
    trusted,
    async authenticate(headers: Headers) {
      const secret = token(headers);
      if (!(trusted(headers) && secret && safe.test(secret))) {
        return;
      }
      return await store.identify(digest(secret));
    },
    async start(headers: Headers) {
      if (!trusted(headers)) {
        return new Response(null, { status: 403 });
      }
      const response = new Headers({ "Cache-Control": "no-store" });
      try {
        const secret = token(headers);
        if (
          secret &&
          safe.test(secret) &&
          (await store.identify(digest(secret)))
        ) {
          return new Response(null, { status: 204, headers: response });
        }
        if (Date.now() - reset > 60_000) {
          budget = 60;
          reset = Date.now();
        }
        if (budget <= 0) {
          return new Response(null, { status: 429 });
        }
        budget -= 1;
        const value = randomBytes(32).toString("base64url");
        await store.issue(digest(value));
        response.set(
          "Set-Cookie",
          `${key}=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=7776000${secure ? "; Secure" : ""}`
        );
        return new Response(null, { status: 204, headers: response });
      } catch {
        return new Response(null, { status: 503 });
      }
    },
  };
}
