import type { Access } from "@rpg/protocol";
import { access, recoveryCode } from "@rpg/protocol";

export function recovery(
  post: (input: Access) => Promise<unknown>,
  node: <T extends HTMLElement = HTMLElement>(id: string) => T,
  signIn: () => void
) {
  const dialog = node<HTMLDialogElement>("#rescue");
  const form = node<HTMLFormElement>("#rescue-form");
  const name = node<HTMLInputElement>("#rescue-name");
  const code = node<HTMLInputElement>("#rescue-code");
  const password = node<HTMLInputElement>("#rescue-password");
  const help = node("#rescue-help");
  const submit = node<HTMLButtonElement>("#rescue-submit");
  const revoke = node<HTMLButtonElement>("#revoke-code");
  const result = node("#rescue-result");
  const issued = node("#issued-code");
  const done = node("#rescue-done");

  function clear() {
    form.reset();
    issued.textContent = "";
    issued.hidden = true;
  }
  function show(reset: boolean) {
    clear();
    result.textContent = "";
    done.hidden = true;
    form.hidden = false;
    revoke.hidden = reset;
    name.disabled = !reset;
    code.disabled = !reset;
    node("#rescue-key").hidden = !reset;
    node("#rescue-login").hidden = !reset;
    node("#rescue-title").textContent = reset
      ? "Recover account"
      : "Recovery code";
    node("#rescue-label").textContent = reset
      ? "New password"
      : "Current password";
    password.autocomplete = reset ? "new-password" : "current-password";
    submit.textContent = reset ? "Reset password" : "Create new code";
    help.textContent = reset
      ? "Enter your saved code and a new password of 12–128 characters. This signs you out on all devices."
      : "Confirm your password to get a single-use code. A new code replaces the old one.";
    dialog.showModal();
  }
  const close = () => {
    if (!submit.disabled) {
      dialog.close();
    }
  };
  dialog.onclose = clear;
  dialog.oncancel = (event) => {
    if (submit.disabled) {
      event.preventDefault();
    }
  };
  node("#close-rescue").onclick = close;
  done.onclick = close;
  window.addEventListener(
    "pagehide",
    () => {
      dialog.close();
      clear();
    },
    { once: true }
  );
  node("#recover-account").onclick = () => {
    node<HTMLDialogElement>("#access").close();
    show(true);
  };
  node("#manage-code").onclick = () => show(false);
  function finish(raw: unknown) {
    const key = recoveryCode.safeParse(
      raw && typeof raw === "object" && "code" in raw ? raw.code : null
    );
    if (!key.success) {
      throw new Error("Cannot read the code. Create a new one.");
    }
    clear();
    help.textContent =
      "Keep this code offline and private. Anyone with it can reset your password.";
    form.hidden = true;
    result.textContent = "Shown once. Save it before closing.";
    issued.textContent = key.data;
    issued.hidden = false;
    done.hidden = false;
    done.focus();
  }
  function parse(event: SubmitEvent) {
    return access.safeParse(
      name.disabled
        ? {
            action: event.submitter === revoke ? "revokeCode" : "issueCode",
            password: password.value,
          }
        : {
            action: "recover",
            name: name.value,
            password: password.value,
            code: code.value.trim().toUpperCase(),
          }
    );
  }
  function feedback(error: unknown) {
    if (
      error instanceof Error &&
      error.message !== "Incorrect username or password."
    ) {
      return error.message;
    }
    return name.disabled
      ? "Check your password and try again."
      : "Cannot recover this account. Check the username and code.";
  }
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (submit.disabled) {
      return;
    }
    const input = parse(event);
    if (!input.success) {
      result.textContent = name.disabled
        ? "Enter your current password."
        : "Check the username, recovery code and password length.";
      return;
    }
    submit.disabled = true;
    revoke.disabled = true;
    result.textContent = "Checking…";
    try {
      const response = await post(input.data);
      if (!dialog.open) {
        return;
      }
      if (input.data.action === "issueCode") {
        finish(response);
      } else if (response !== null) {
        result.textContent = "Cannot confirm this change. Try again.";
      } else if (input.data.action === "recover") {
        dialog.close();
        signIn();
      } else {
        clear();
        result.textContent = "Recovery code revoked.";
      }
    } catch (error) {
      result.textContent = feedback(error);
    } finally {
      submit.disabled = false;
      revoke.disabled = false;
    }
  };
}
