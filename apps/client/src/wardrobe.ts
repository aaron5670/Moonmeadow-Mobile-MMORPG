import type { Appearance } from "@rpg/protocol";
import { appearance } from "@rpg/protocol";
import { rows } from "./avatar";

function required<T extends Element>(selector: string) {
  const node = document.querySelector<T>(selector);
  if (!node) {
    throw new Error(`Missing ${selector}`);
  }
  return node;
}
const dialog = required<HTMLDialogElement>("#wardrobe");
const trigger = required<HTMLButtonElement>("#edit");
const save = required<HTMLButtonElement>("#save");
const input = required<HTMLInputElement>("#nickname");
const feedback = required<HTMLElement>("#feedback");
const form = required<HTMLFormElement>("#look");
const preview = required<HTMLElement>("#preview");
const swatches = ["Coral", "Jade", "Violet", "Amber", "Azure"];
const options = {
  skin: ["Honey", "Copper", "Chestnut", "Peach"],
  hair: ["Quiff", "Spikes", "Braid"],
  hairColor: swatches,
  outfit: ["Tunic", "Armor", "Cloak"],
  fabric: swatches,
  scarf: swatches,
};
const titles = {
  skin: "Skin tone",
  hair: "Hairstyle",
  hairColor: "Hair color",
  outfit: "Outfit",
  fabric: "Fabric color",
  scarf: "Scarf",
};
type Option = keyof typeof options;
const colors = ["#f05b46", "#329b9a", "#9462c6", "#ed9d39", "#5183cd"];
const skin = ["#f1a767", "#c3744d", "#92503e", "#ffcca0"];
function portrait(container: HTMLElement) {
  const layers = Array.from({ length: 4 }, () => {
    const layer = document.createElement("span");
    container.append(layer);
    return layer;
  });
  return (look: Appearance) => {
    for (const [i, row] of rows(look).entries()) {
      layers[i]?.style.setProperty("background-position", `0 -${row * 20}px`);
    }
  };
}
const show = portrait(preview);
export const showIcon = portrait(required<HTMLElement>("#icon"));
function choices(key: Option) {
  const group = document.createElement("fieldset");
  const legend = document.createElement("legend");
  legend.textContent = titles[key];
  group.append(legend);
  const buttons = options[key].map((name, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-label", name);
    button.title = name;
    const palette = key === "skin" ? skin : colors;
    if (key === "hair" || key === "outfit") {
      button.textContent = name;
    } else {
      button.style.setProperty("--color", palette[index] ?? "");
    }
    button.onclick = () => {
      draft[key] = index;
      refresh();
    };
    group.append(button);
    return button;
  });
  required("#choices").append(group);
  return () =>
    buttons.forEach((button, index) => {
      button.setAttribute("aria-pressed", String(index === draft[key]));
    });
}
let draft: Appearance;
const controls = (
  ["skin", "hair", "hairColor", "outfit", "fabric", "scarf"] as const
).map(choices);
function refresh() {
  for (const update of controls) {
    update();
  }
  show(draft);
}

export function wardrobe(
  current: () => Appearance | undefined,
  send: (look: Appearance) => void
) {
  trigger.disabled = false;
  trigger.onclick = () => {
    const player = current();
    if (!player) {
      return;
    }
    const {
      name,
      skin: skinIndex,
      hair,
      hairColor,
      outfit,
      fabric,
      scarf,
    } = player;
    draft = { name, skin: skinIndex, hair, hairColor, outfit, fabric, scarf };
    input.value = name;
    feedback.textContent = "";
    refresh();
    dialog.showModal();
  };
  required<HTMLButtonElement>("#cancel").onclick = () => dialog.close();
  input.oninput = () => {
    if (!save.disabled) {
      feedback.textContent = "";
    }
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    const result = appearance.safeParse({ ...draft, name: input.value });
    if (!result.success) {
      feedback.textContent =
        "Start with a letter. Use 2–12 letters, numbers, hyphens or underscores.";
      return;
    }
    save.disabled = true;
    feedback.textContent = "Saving…";
    send(result.data);
  };
  return (error: string) => {
    save.disabled = false;
    feedback.textContent = error;
    if (!error) {
      const player = current();
      if (player) {
        showIcon(player);
      }
      dialog.close();
    }
  };
}
