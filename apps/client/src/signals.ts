import type { SignalIntent, WorldState } from "@rpg/protocol";
import {
  SIGNAL_MS,
  signalCue,
  signalKind,
  signalNearby,
  signalSpace,
} from "@rpg/protocol";
import type Phaser from "phaser";
import { flash } from "./combat";

const key = "moonmeadow.signals.muted";
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
const labels = {
  help: "! Help here",
  coming: "➜ On my way",
  thanks: "♥ Thanks",
};

function wheel(
  send: (intent: SignalIntent) => void,
  signal: AbortSignal,
  clearAxis: () => void
) {
  const open = document.querySelector<HTMLButtonElement>("#signal-open");
  const panel = document.querySelector<HTMLDialogElement>("#signals");
  const mute = document.querySelector<HTMLInputElement>("#signal-mute");
  const text = document.querySelector<HTMLElement>("#signal-text");
  if (!(open && panel && mute && text)) {
    throw new Error("Missing signal controls");
  }
  try {
    mute.checked = localStorage.getItem(key) === "true";
  } catch {
    // Browser storage may be unavailable.
  }
  const buttons = Array.from(
    panel.querySelectorAll<HTMLButtonElement>("[data-kind]")
  );
  const show = () => {
    if (!(open.hidden || document.querySelector("dialog[open]"))) {
      clearAxis();
      panel.showModal();
    }
  };
  open.addEventListener("click", show, { signal });
  for (const button of buttons) {
    const kind = signalKind.parse(button.getAttribute("data-kind"));
    button.addEventListener(
      "click",
      () => {
        panel.close();
        send(kind);
      },
      { signal }
    );
  }
  window.addEventListener(
    "keydown",
    (event) => {
      if (
        event.repeat ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.isComposing
      ) {
        return;
      }
      if (event.code === "KeyV") {
        show();
      }
      if (panel.open) {
        const choice = buttons[Number(event.key) - 1];
        if (choice) {
          event.preventDefault();
          event.stopImmediatePropagation();
          choice.click();
        }
      }
    },
    { signal, capture: true }
  );
  return { open, panel, mute, text, buttons };
}

function hasNeighbor(world: WorldState, selfId: string) {
  const self = world.players.get(selfId);
  if (!self) {
    return false;
  }
  for (const [id, player] of world.players) {
    if (id !== selfId && signalNearby(world.area, self, player)) {
      return true;
    }
  }
  return false;
}

export function signals(
  scene: Phaser.Scene,
  send: (intent: SignalIntent) => void,
  signal: AbortSignal,
  clearAxis: () => void
) {
  const { open, panel, mute, text, buttons } = wheel(send, signal, clearAxis);
  let from = "";
  let space: string | number = "";
  let until = 0;
  let ready = 0;
  let effect: Phaser.GameObjects.Sprite | undefined;
  let expiry: number | undefined;
  function clear() {
    if (expiry !== undefined) {
      window.clearTimeout(expiry);
    }
    expiry = undefined;
    if (effect?.active) {
      effect.destroy();
    }
    effect = undefined;
    text.textContent = "";
    from = "";
  }
  function reset() {
    clear();
    panel.close();
    open.hidden = true;
  }
  signal.addEventListener("abort", reset, { once: true });
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) {
        reset();
      }
    },
    { signal }
  );
  mute.addEventListener(
    "change",
    () => {
      clear();
      send(mute.checked ? "mute" : "unmute");
      try {
        localStorage.setItem(key, String(mute.checked));
      } catch {
        // Keep the session choice even when local storage is disabled.
      }
    },
    { signal }
  );
  function receive(raw: unknown, world: WorldState, selfId: string) {
    const parsed = signalCue.safeParse(raw);
    if (!parsed.success || document.hidden) {
      return;
    }
    const cue = parsed.data;
    const own = cue.from === selfId;
    const sender = world.players.get(cue.from);
    const self = world.players.get(selfId);
    const remaining = Math.min(SIGNAL_MS, cue.until - world.simulationMs);
    if (
      !(self && sender) ||
      remaining <= 0 ||
      (!own && mute.checked) ||
      !signalNearby(world.area, sender, self)
    ) {
      return;
    }
    clear();
    ({ from, until } = cue);
    space = signalSpace(world.area, self);
    text.textContent = [own ? "You" : sender.name, labels[cue.kind]].join(
      " · "
    );
    if (own) {
      ready = performance.now() + SIGNAL_MS;
      for (const button of buttons) {
        button.disabled = true;
      }
    }
    if (!reduced.matches) {
      effect = flash(scene, "collect-burst", sender.x, sender.y - 18);
    }
    expiry = window.setTimeout(clear, remaining);
  }
  function sync(world: WorldState, selfId: string) {
    const self = world.players.get(selfId);
    if (!self) {
      return;
    }
    const nearby = hasNeighbor(world, selfId);
    if (open.hidden === nearby) {
      open.hidden = !nearby;
    }
    if (!nearby && panel.open) {
      panel.close();
    }
    if (ready && performance.now() >= ready) {
      ready = 0;
      for (const button of buttons) {
        button.disabled = false;
      }
    }
    if (!from) {
      return;
    }
    const sender = world.players.get(from);
    if (
      !sender ||
      world.simulationMs >= until ||
      signalSpace(world.area, self) !== space ||
      !signalNearby(world.area, self, sender)
    ) {
      clear();
    }
  }
  return {
    reset,
    sync,
    receive,
    resume() {
      if (mute.checked) {
        send("mute");
      }
    },
  };
}
