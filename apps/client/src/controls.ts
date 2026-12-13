import type { Direction } from "@rpg/protocol";

function protectGameplay(signal: AbortSignal) {
  const prevent = (event: Event) => event.preventDefault();
  const play = document.querySelector("#play");
  play?.addEventListener("contextmenu", prevent, { signal });
  play?.addEventListener("selectstart", prevent, { signal });

  // WebKit can still zoom on rapid taps, including on a disabled Attack.
  // Reserve only these pads. Dialogs and the name field keep native gestures.
  for (const pad of document.querySelectorAll<HTMLElement>(".pad")) {
    pad.addEventListener(
      "touchstart",
      (event) => {
        event.preventDefault();
        // Cancelling touchstart also suppresses the synthesized click. Move and
        // Jump use pointerdown, Attack shares its normal keyboard/click path.
        if (
          event.target instanceof HTMLButtonElement &&
          event.target.id === "attack"
        ) {
          event.target.click();
        }
      },
      { passive: false, signal }
    );
    pad.addEventListener("touchend", prevent, { passive: false, signal });
  }
}

export function controls(jump: () => void, signal: AbortSignal) {
  protectGameplay(signal);
  const options = { signal };
  const dialogs = Array.from(document.querySelectorAll("dialog"));
  const held = new Map<string | number, Direction>();
  const keys = new Map<string, Direction>([
    ["ArrowLeft", -1],
    ["ArrowRight", 1],
    ["KeyA", -1],
    ["KeyD", 1],
  ]);
  window.addEventListener(
    "keydown",
    (event) => {
      if (document.querySelector("dialog[open]")) {
        return;
      }
      if (
        event.code === "Space" ||
        event.code === "ArrowUp" ||
        event.code === "KeyW"
      ) {
        event.preventDefault();
        if (!event.repeat) {
          jump();
        }
        return;
      }
      const axis = keys.get(event.code);
      if (axis && !event.repeat) {
        held.set(event.code, axis);
      }
    },
    options
  );
  window.addEventListener("keyup", (event) => held.delete(event.code), options);
  window.addEventListener("blur", () => held.clear(), options);
  document.addEventListener("visibilitychange", () => held.clear(), options);
  function bind(id: string, axis: Direction) {
    const button = document.querySelector<HTMLButtonElement>(id);
    button?.addEventListener(
      "pointerdown",
      (event) => {
        button.setPointerCapture(event.pointerId);
        held.set(event.pointerId, axis);
      },
      options
    );
    const release = (event: PointerEvent) => held.delete(event.pointerId);
    button?.addEventListener("lostpointercapture", release, options);
    button?.addEventListener("pointercancel", release, options);
    button?.addEventListener("pointerup", release, options);
  }
  const button = document.querySelector<HTMLButtonElement>("#jump");
  button?.addEventListener("pointerdown", jump, options);
  button?.addEventListener(
    "click",
    (event) => {
      if (event.detail === 0) {
        jump();
      }
    },
    options
  );
  bind("#left", -1);
  bind("#right", 1);
  function clear() {
    for (const id of held.keys()) {
      if (typeof id !== "number") {
        continue;
      }
      for (const pad of document.querySelectorAll(".pad button")) {
        if (pad.hasPointerCapture(id)) {
          pad.releasePointerCapture(id);
        }
      }
    }
    held.clear();
  }
  signal.addEventListener("abort", clear, { once: true });
  function read(): Direction {
    if (dialogs.some((dialog) => dialog.open)) {
      clear();
      return 0;
    }
    let last: Direction = 0;
    for (const axis of held.values()) {
      last = axis;
    }
    return last;
  }
  return { read, clear };
}
