import type { ChatIntent, ChatReply } from "@rpg/protocol";
import { chatIntent, chatReply } from "@rpg/protocol";

function node<T extends HTMLElement = HTMLElement>(id: string) {
  const element = document.querySelector<T>(id);
  if (!element) {
    throw new Error("Missing chat controls");
  }
  return element;
}
function row(
  item: Extract<ChatReply, { kind: "line" }>,
  inspect: (ref: string) => void
) {
  const entry = document.createElement("div");
  const label = document.createElement("strong");
  label.textContent = `${item.channel === "party" ? "Party" : "Local"} · ${item.name}`;
  entry.setAttribute("data-channel", item.channel);
  const text = document.createElement("bdi");
  text.textContent = item.text;
  const { ref } = item;
  if (ref) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Review";
    button.setAttribute("aria-label", `Report or mute ${item.name}`);
    button.onclick = () => inspect(ref);
    entry.append(button);
  }
  entry.append(label, text);
  return entry;
}
export function chatPanel(
  send: (intent: ChatIntent) => void,
  clear: () => void,
  inspect: (ref: string) => void,
  signal: AbortSignal
) {
  const panel = node<HTMLDialogElement>("#chat");
  const open = node<HTMLButtonElement>("#chat-open");
  const log = node("#chat-log");
  const form = node<HTMLFormElement>("#chat-form");
  const input = node<HTMLInputElement>("#chat-text");
  const channel = node<HTMLSelectElement>("#chat-channel");
  const status = node("#chat-status");
  const options = { signal };
  let composing = false;
  const viewport = window.visualViewport;
  const fit = () => {
    if (panel.open && viewport) {
      panel.style.setProperty("--chat-height", `${viewport.height}px`);
      panel.style.setProperty("--chat-offset", `${viewport.offsetTop}px`);
      if (document.activeElement === input) {
        input.scrollIntoView({ block: "nearest" });
      }
    }
  };
  viewport?.addEventListener("resize", fit, options);
  viewport?.addEventListener("scroll", fit, options);
  function reset() {
    panel.close();
    form.reset();
    composing = false;
    open.hidden = true;
    log.replaceChildren();
    status.textContent = "";
    open.textContent = "Chat (C)";
  }
  signal.addEventListener("abort", reset, { once: true });
  open.addEventListener(
    "click",
    () => {
      clear();
      panel.showModal();
      fit();
      open.textContent = "Chat (C)";
      log.scrollTop = log.scrollHeight;
      input.focus();
    },
    options
  );
  window.addEventListener(
    "keydown",
    (event) => {
      if (
        event.code === "KeyC" &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.metaKey &&
        !event.repeat &&
        !event.isComposing &&
        !open.hidden &&
        !document.querySelector("dialog[open]")
      ) {
        event.preventDefault();
        open.click();
      }
    },
    options
  );
  panel.addEventListener("focusin", clear, options);
  panel.addEventListener(
    "close",
    () => {
      clear();
      composing = false;
      input.value = "";
      status.textContent = "";
    },
    options
  );
  input.addEventListener(
    "compositionstart",
    () => {
      composing = true;
    },
    options
  );
  input.addEventListener(
    "compositionend",
    () => {
      composing = false;
    },
    options
  );
  panel.addEventListener(
    "keydown",
    (event) => {
      event.stopPropagation();
      if (event.key === "Enter" && composing && !event.isComposing) {
        event.preventDefault();
      }
    },
    options
  );
  channel.addEventListener(
    "change",
    () => {
      input.value = "";
      status.textContent = "";
    },
    options
  );
  form.addEventListener(
    "submit",
    (event) => {
      event.preventDefault();
      if (composing || open.hidden || !panel.open) {
        return;
      }
      const result = chatIntent.safeParse({
        channel: channel.value,
        text: input.value,
      });
      if (!result.success) {
        status.textContent = "Use 1–160 characters on one line.";
        return;
      }
      status.textContent = "";
      send(result.data);
      input.value = "";
      input.focus();
    },
    options
  );
  return {
    reset,
    receive(raw: unknown) {
      const result = chatReply.safeParse(raw);
      if (!result.success) {
        return;
      }
      const { data } = result;
      if (data.kind === "enabled") {
        open.hidden = false;
        return;
      }
      if (data.kind === "error") {
        status.textContent = data.message;
        return;
      }
      log.append(
        row(data, (ref) => {
          panel.close();
          inspect(ref);
        })
      );
      if (log.childElementCount > 12) {
        log.firstElementChild?.remove();
      }
      if (!panel.open) {
        open.textContent = "Chat (C) · New";
      }
      log.scrollTop = log.scrollHeight;
    },
  };
}
