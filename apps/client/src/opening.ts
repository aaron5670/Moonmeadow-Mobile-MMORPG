import type { Access, Identity } from "@rpg/protocol";
import { access, identity } from "@rpg/protocol";
import { recovery } from "./recovery";
import { wardrobe } from "./wardrobe";

function node<T extends HTMLElement = HTMLElement>(id: string) {
  const element = document.querySelector<T>(id);
  if (!element) {
    throw new Error(`Missing ${id}`);
  }
  return element;
}
const errors = new Map([
  [400, "Check your username and use a password of 12–128 characters."],
  [401, "Incorrect username or password."],
  [403, "Session expired. Reload to try again."],
  [409, "That username is already taken."],
  [429, "Too many attempts. Try again in a minute."],
]);
async function post(endpoint: string, input: Access): Promise<unknown> {
  const parsed = access.safeParse(input);
  if (!parsed.success) {
    throw new Error(errors.get(400));
  }
  const response = await fetch(`${endpoint}/guest`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(parsed.data),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => undefined);
  if (!response?.ok) {
    throw new Error(
      errors.get(response?.status ?? 0) ?? "Cannot reach the server. Try again."
    );
  }
  return await response.json().catch(() => undefined);
}
async function request(endpoint: string, input: Access) {
  const result = identity.nullable().safeParse(await post(endpoint, input));
  if (!result.success) {
    throw new Error("Cannot load this session. Try again.");
  }
  return result.data;
}

export function opening(endpoint: string, launch: () => void) {
  const welcome = node("#welcome");
  const resume = node("#continue");
  const signout = node("#switch");
  const action = node("#account-action");
  const info = node("#account-message");
  const dialog = node<HTMLDialogElement>("#access");
  const form = node<HTMLFormElement>("#credentials");
  const secret = node<HTMLInputElement>("#secret");
  const name = node<HTMLInputElement>("#login-name");
  const submit = node<HTMLButtonElement>("#confirm-access");
  const error = node("#access-error");
  let player: Identity | null = null;
  function describe(user: Identity) {
    player = user;
    node("#manage-code").hidden = !user.registered;
    action.textContent = user.registered ? "Sign out" : "Add password";
    info.textContent = user.registered
      ? `Signed in as ${user.name}`
      : `Guest · ${user.name} · Saved in this browser only`;
  }
  function play(user: Identity | null) {
    if (!user) {
      throw new Error("Session expired. Reload to try again.");
    }
    describe(user);
    node("#title-screen").remove();
    node("#play").hidden = false;
    launch();
  }
  async function logout() {
    try {
      await request(endpoint, { action: "logout" });
      location.reload();
    } catch {
      (document.querySelector("#options[open]") ? info : welcome).textContent =
        "Sign out failed. Try again.";
    }
  }
  function show(upgrade: boolean) {
    form.reset();
    node("#recover-account").hidden = upgrade;
    name.disabled = upgrade;
    node("#login-label").hidden = upgrade;
    secret.autocomplete = upgrade ? "new-password" : "current-password";
    submit.textContent = upgrade ? "Add password" : "Sign in";
    node("#access-heading").textContent = submit.textContent;
    node("#hint").textContent = upgrade
      ? `Keep ${player?.name} and all progress. Use 12–128 characters. Then get a recovery code in the game menu.`
      : "";
    error.textContent = "";
    dialog.showModal();
  }
  dialog.oncancel = (event) => {
    if (submit.disabled) {
      event.preventDefault();
    }
  };
  dialog.onclose = () => form.reset();
  node("#dismiss").onclick = () => {
    if (!submit.disabled) {
      dialog.close();
    }
  };
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (submit.disabled) {
      return;
    }
    submit.disabled = true;
    try {
      if (name.disabled) {
        const user = await request(endpoint, {
          action: "upgrade",
          password: secret.value,
        });
        if (user) {
          describe(user);
        }
      } else {
        play(
          await request(endpoint, {
            action: "login",
            name: name.value,
            password: secret.value,
          })
        );
      }
      dialog.close();
    } catch (reason) {
      error.textContent =
        reason instanceof Error ? reason.message : "Try again.";
    } finally {
      submit.disabled = false;
    }
  };
  recovery(
    (input) => post(endpoint, input),
    node,
    () => {
      show(false);
      node("#hint").textContent =
        "Password reset. Sign in with your new password.";
    }
  );
  action.onclick = () => (player?.registered ? logout() : show(true));
  signout.onclick = logout;
  node("#signin").onclick = () => show(false);
  node("#guest").onclick = () =>
    wardrobe(false, async (look) =>
      play(await request(endpoint, { action: "guest", look }))
    );
  node("#register").onclick = () =>
    wardrobe(true, async (look, password) =>
      play(await request(endpoint, { action: "register", look, password }))
    );
  resume.onclick = () => play(player);
  node("#retry").onclick = () => location.reload();
  request(endpoint, { action: "session" })
    .then((user) => {
      player = user;
      welcome.textContent = user ? `Welcome back, ${user.name}` : "";
      node("#start-new").hidden = Boolean(user);
      resume.hidden = !user;
      signout.hidden = !user?.registered;
    })
    .catch(() => {
      welcome.textContent = "Cannot reach the server.";
      node("#retry").hidden = false;
    });
}
