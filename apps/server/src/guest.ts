import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type { Access, Identity } from "@rpg/protocol";
import { access } from "@rpg/protocol";
import type { Store } from "./storage.ts";

type Directory = Pick<
  Store,
  | "issue"
  | "session"
  | "credentials"
  | "upgrade"
  | "rotate"
  | "logout"
  | "setRecovery"
  | "recover"
>;
const safe = /^[A-Za-z0-9_-]{43}$/u;
const local = /^http:\/\/(?:localhost|127\.0\.0\.1):5173$/u;
const testOrigin = /^http:\/\/127\.0\.0\.1:\d+$/u;
function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(
      password,
      salt,
      32,
      { N: 32_768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (err, key) => (err ? reject(err) : resolve(key))
    )
  );
}
async function encode(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${(await derive(password, salt)).toString("hex")}`;
}
function reply(
  status: number,
  body: Identity | { code: string } | null = null,
  cookie?: string
) {
  const headers = new Headers({ "Cache-Control": "no-store" });
  if (cookie) {
    headers.set("Set-Cookie", cookie);
  }
  return Response.json(body, { status, headers });
}

function sessionReply(user: Awaited<ReturnType<Directory["session"]>>) {
  return reply(
    200,
    user ? { name: user.look.name, registered: user.registered } : null
  );
}
export function guests(
  store: Directory,
  origin: string | undefined,
  preview?: "dev" | "test"
) {
  const secure = origin?.startsWith("https://") ?? false;
  const localKey = preview ? "moonfall_preview" : "moonfall_dev";
  const key = secure ? "__Host-moonfall" : localKey;
  const trusted = (headers: Headers) => {
    const from = headers.get("origin") ?? "";
    if (preview === "test") {
      return testOrigin.test(from);
    }
    return origin ? from === origin : local.test(from);
  };
  function token(headers: Headers) {
    const value = headers
      .get("cookie")
      ?.split(";")
      .map((item) => item.trim())
      .find((item) => item.startsWith(`${key}=`))
      ?.slice(key.length + 1);
    return value && safe.test(value) ? digest(value) : undefined;
  }
  async function current(headers: Headers) {
    const hash = token(headers);
    return trusted(headers) && hash ? await store.session(hash) : undefined;
  }
  function cookie(value: string) {
    return `${key}=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${value ? 7_776_000 : 0}${secure ? "; Secure" : ""}`;
  }
  async function addPassword(
    previous: string,
    value: string,
    name: string,
    password: string
  ) {
    if (
      !(await store.upgrade(previous, digest(value), await encode(password)))
    ) {
      return reply(403);
    }
    return reply(200, { name, registered: true }, cookie(value));
  }
  let retire: ((id: string) => Promise<void>) | undefined;

  async function verify(name: string, password: string) {
    const account = await store.credentials(name.toLowerCase());
    const [salt, expected] = account?.password.split(":") ?? [];
    const attempt = await derive(
      password,
      salt ?? randomBytes(16).toString("hex")
    );
    return account &&
      expected &&
      timingSafeEqual(attempt, Buffer.from(expected, "hex"))
      ? account
      : undefined;
  }

  async function changeCode(
    previous: string | undefined,
    existing: Awaited<ReturnType<Directory["session"]>>,
    input: Extract<Access, { action: "issueCode" | "revokeCode" }>
  ) {
    if (!(previous && existing?.registered)) {
      return reply(401);
    }
    const account = await verify(existing.look.name, input.password);
    if (!account || account.id !== existing.id) {
      return reply(401);
    }
    const code =
      input.action === "issueCode"
        ? Array.from({ length: 4 }, () => randomBytes(4).toString("hex"))
            .join("-")
            .toUpperCase()
        : undefined;
    if (
      !(await store.setRecovery(
        previous,
        account.password,
        code ? digest(code) : null
      ))
    ) {
      return reply(401);
    }
    return reply(200, code ? { code } : null);
  }

  async function recover(input: Extract<Access, { action: "recover" }>) {
    const id = await store.recover(
      input.name.toLowerCase(),
      digest(input.code),
      await encode(input.password)
    );
    if (!id) {
      return reply(401);
    }
    await retire?.(id);
    return reply(200);
  }
  async function handle(headers: Headers, input: Access) {
    if (input.action === "recover") {
      return recover(input);
    }
    const previous = token(headers);
    const existing = previous ? await store.session(previous) : undefined;
    if (input.action === "issueCode" || input.action === "revokeCode") {
      return changeCode(previous, existing, input);
    }
    if (input.action === "session") {
      return sessionReply(existing);
    }
    if (input.action === "logout") {
      if (!(previous && existing?.registered)) {
        return reply(403);
      }
      await store.logout(previous);
      return reply(200, null, cookie(""));
    }
    return open(input, existing, previous);
  }
  function open(
    input: Extract<
      Access,
      { action: "upgrade" | "login" | "register" | "guest" }
    >,
    existing: Awaited<ReturnType<Directory["session"]>>,
    previous: string | undefined
  ) {
    const value = randomBytes(32).toString("base64url");
    const hash = digest(value);
    if (input.action === "upgrade") {
      if (!(previous && existing) || existing.registered) {
        return reply(403);
      }
      return addPassword(previous, value, existing.look.name, input.password);
    }
    if (existing) {
      return reply(409);
    }
    return createOrLogin(input, value, hash);
  }
  async function createOrLogin(
    input: Extract<Access, { action: "login" | "guest" | "register" }>,
    value: string,
    hash: string
  ) {
    if (input.action === "login") {
      const account = await verify(input.name, input.password);
      if (
        !(account && (await store.rotate(account.id, hash, account.password)))
      ) {
        return reply(401);
      }
      return reply(
        200,
        { name: account.look.name, registered: true },
        cookie(value)
      );
    }
    const password =
      input.action === "register" ? await encode(input.password) : null;
    if (!(await store.issue(hash, input.look, password))) {
      return reply(409);
    }
    return reply(
      201,
      { name: input.look.name, registered: password !== null },
      cookie(value)
    );
  }
  let reset = Date.now();
  let budget = 60;
  let pending = 0;
  const attempts = new Map<string, number>();
  function allow(input: Access) {
    if (Date.now() - reset > 60_000) {
      budget = 60;
      attempts.clear();
      reset = Date.now();
    }
    if (budget <= 0 || pending >= 3) {
      return false;
    }
    if (input.action === "login" || input.action === "recover") {
      const name = `${input.action}:${input.name.toLowerCase()}`;
      const count = attempts.get(name) ?? 0;
      if (count >= 8) {
        return false;
      }
      attempts.set(name, count + 1);
    }
    budget -= 1;
    pending += 1;
    return true;
  }
  return {
    trusted,
    current,
    onRecovery(handler: (id: string) => Promise<void>) {
      retire = handler;
    },
    async authenticate(headers: Headers) {
      return (await current(headers))?.id;
    },
    async start(headers: Headers, raw: unknown) {
      if (!trusted(headers)) {
        return reply(403);
      }
      const parsed = access.safeParse(raw);
      if (!parsed.success) {
        return reply(400);
      }
      const input = parsed.data;
      const limited = input.action !== "session" && input.action !== "logout";
      if (limited && !allow(input)) {
        return reply(429);
      }
      try {
        return await handle(headers, input);
      } catch {
        return reply(503);
      } finally {
        if (limited) {
          pending -= 1;
        }
      }
    },
  };
}
