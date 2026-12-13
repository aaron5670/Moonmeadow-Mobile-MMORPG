import type { Direction } from "@rpg/protocol";

export function controls(jump: () => void) {
  const dialogs = Array.from(document.querySelectorAll("dialog"));
  const held = new Map<string, Direction>();
  const keys = new Map<string, Direction>([
    ["ArrowLeft", -1],
    ["ArrowRight", 1],
    ["KeyA", -1],
    ["KeyD", 1],
  ]);
  window.addEventListener("keydown", (event) => {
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
    if (axis) {
      held.set(event.code, axis);
    }
  });
  window.addEventListener("keyup", (event) => held.delete(event.code));
  window.addEventListener("blur", () => held.clear());
  document.addEventListener("visibilitychange", () => held.clear());
  function bind(id: string, axis: Direction) {
    const button = document.querySelector<HTMLButtonElement>(id);
    button?.addEventListener("pointerdown", (event) => {
      button.setPointerCapture(event.pointerId);
      held.set(id, axis);
    });
    button?.addEventListener("lostpointercapture", () => held.delete(id));
  }
  const button = document.querySelector<HTMLButtonElement>("#jump");
  button?.addEventListener("pointerdown", jump);
  button?.addEventListener("click", (event) => {
    if (event.detail === 0) {
      jump();
    }
  });
  bind("#left", -1);
  bind("#right", 1);
  document
    .querySelector("#edit")
    ?.addEventListener("click", () => held.clear());
  return (): Direction => {
    if (dialogs.some((dialog) => dialog.open)) {
      held.clear();
      return 0;
    }
    let last: Direction = 0;
    for (const axis of held.values()) {
      last = axis;
    }
    return last;
  };
}
