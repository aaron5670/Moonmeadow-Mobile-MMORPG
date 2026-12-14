import { randomUUID } from "node:crypto";
import type { Appearance } from "@rpg/protocol";
import { guests } from "./guest.ts";

export function previewMode(
  { DATABASE_URL, NODE_ENV, MOONFALL_TEST_MODE }: NodeJS.ProcessEnv,
  host: string,
  dev: boolean
) {
  if (host !== "127.0.0.1" || NODE_ENV === "production") {
    return;
  }
  if (NODE_ENV === "test" && MOONFALL_TEST_MODE === "memory") {
    return "test";
  }
  return dev && DATABASE_URL === undefined ? "dev" : undefined;
}

export function previewAccounts(mode: "dev" | "test") {
  const users = new Map<
    string,
    {
      id: string;
      look: Appearance;
      hash: string;
      password: string | null;
      verifier?: string | null;
    }
  >();
  const find = (hash: string) =>
    Array.from(users.values()).find((user) => user.hash === hash);
  return guests(
    {
      issue(hash, look, password) {
        const key = look.name.toLowerCase();
        if (users.has(key)) {
          return Promise.resolve(false);
        }
        users.set(key, { id: randomUUID(), look, hash, password });
        return Promise.resolve(true);
      },
      session(hash) {
        const user = find(hash);
        return Promise.resolve(
          user
            ? {
                id: user.id,
                look: user.look,
                registered: Boolean(user.password),
              }
            : undefined
        );
      },
      credentials(name) {
        const user = users.get(name);
        return Promise.resolve(
          user?.password
            ? { id: user.id, look: user.look, password: user.password }
            : undefined
        );
      },
      setRecovery(previous, expected, verifier) {
        const user = find(previous);
        if (!user || user.password !== expected) {
          return Promise.resolve(false);
        }
        user.verifier = verifier;
        return Promise.resolve(true);
      },
      recover(name, verifier, password) {
        const user = users.get(name);
        if (!user?.password || user.verifier !== verifier) {
          return Promise.resolve(undefined);
        }
        user.password = password;
        user.hash = "";
        user.verifier = null;
        return Promise.resolve(user.id);
      },
      rotate(id, hash, expected) {
        for (const user of users.values()) {
          if (user.id === id && user.password === expected) {
            user.hash = hash;
            return Promise.resolve(true);
          }
        }
        return Promise.resolve(false);
      },
      upgrade(previous, hash, password) {
        const user = find(previous);
        if (!user || user.password) {
          return Promise.resolve(false);
        }
        user.hash = hash;
        user.password = password;
        return Promise.resolve(true);
      },
      logout(hash) {
        const user = find(hash);
        if (user) {
          user.hash = "";
        }
        return Promise.resolve();
      },
    },
    undefined,
    mode
  );
}
