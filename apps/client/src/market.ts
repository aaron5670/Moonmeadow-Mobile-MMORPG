import type { Goods, Inventory, Player, Trade, Villager } from "@rpg/protocol";
import {
  guides,
  MATERIALS,
  maxHealth,
  potionHp,
  price,
  produce,
  resale,
  shopAt,
  shops,
} from "@rpg/protocol";
import type Phaser from "phaser";
import { storefronts } from "./interiors";

type Hero = InstanceType<typeof Player>;
type Submit = (deal: Trade) => void;
const materials: readonly Goods[] = MATERIALS;
const labels = {
  egg: "Egg",
  wool: "Wool",
  carrot: "Carrot",
  pumpkin: "Pumpkin",
  apple: "Apple",
  pear: "Pear",
  peach: "Peach",
  cherry: "Cherry",
  wood: "Wood",
  fiber: "Fiber",
  stone: "Stone",
  crystal: "Crystal",
  potion: "Potion",
};
const bonds = ["Visitor", "Neighbor", "Friend", "Close friend"];
function node(tag: string, text: string) {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
}
function control(label: string, click: () => void, disabled = false) {
  const el = document.createElement("button");
  el.type = "button";
  el.textContent = label;
  el.disabled = disabled;
  el.onclick = click;
  return el;
}
function stock(id: Villager, item: Goods, bag: Inventory, submit: Submit) {
  const row = node("div", "");
  row.className = "goods";
  const cost = price(item, id, bag);
  const icon = node("span", "");
  if (item === "potion") {
    icon.className = "vial";
  } else if (produce.some((key) => key === item)) {
    icon.className = "vial";
    icon.style.backgroundImage = `url("/assets/${item}.png")`;
  } else {
    icon.className = "material-icon";
    icon.style.backgroundPositionX = `${-32 * materials.indexOf(item)}px`;
  }
  const info = node("strong", `${labels[item]} ×${bag[item] ?? 0}`);
  if (item === "potion") {
    info.append(node("small", `+${potionHp} HP`));
  }
  const buy = control(
    `Buy ${cost}g`,
    () => submit({ action: "buy", item }),
    (bag.gold ?? 0) < cost
  );
  const sell = control(
    `Sell ${resale[item]}g`,
    () => submit({ action: "sell", item }),
    !bag[item]
  );
  buy.setAttribute("aria-label", `Buy ${labels[item]}`);
  sell.setAttribute("aria-label", `Sell ${labels[item]}`);
  row.append(icon, info);
  if (!produce.some((key) => key === item)) {
    row.append(buy);
  }
  row.append(sell);
  return row;
}
function forge(
  item: "edge" | "lining",
  hero: Hero,
  bag: Inventory,
  submit: Submit
) {
  const row = node("div", "");
  row.className = "smith";
  const level = bag[item] ?? 0;
  const weapon = item === "edge";
  const equipped = weapon ? hero.weapon : hero.armor;
  const name = weapon ? "Sword" : "Armor";
  const title = node("strong", `${name} · ${level}/3`);
  let hint = weapon ? "+1 ATK for all swords" : "+2 DEF for all armor";
  if (!equipped) {
    hint = `Equip ${name.toLowerCase()} first`;
  }
  if (level === 3) {
    hint = "Fully upgraded";
  }
  title.append(node("small", hint));
  row.append(title);
  const cost = price(item, "bram", bag);
  if (level < 3) {
    row.append(
      control(
        `Upgrade ${cost}g`,
        () => submit({ action: "forge", item }),
        !equipped || (bag.gold ?? 0) < cost
      )
    );
  }
  return row;
}
function friendship(id: Villager, bag: Inventory, submit: Submit) {
  const { gift } = shops[id];
  const level = bag[id] ?? 0;
  const row = node("div", "");
  row.className = "friendship";
  const title = node("strong", `${guides[id].name} · ${bonds[level]}`);
  title.append(
    node(
      "small",
      level === 3
        ? "Thanks, friend! Save 1g here."
        : `${"♥".repeat(level)}${"♡".repeat(3 - level)} · Fill for 1g off`
    )
  );
  row.append(title);
  if (level < 3) {
    row.append(
      control(`Gift 1 ${gift}`, () => submit({ action: "gift" }), !bag[gift])
    );
  }
  return row;
}
function required<T extends HTMLElement>(selector: string) {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Missing ${selector}`);
  }
  return element;
}
export function marketHud(
  scene: Phaser.Scene,
  send: Submit,
  signal: AbortSignal
) {
  const show = storefronts(scene);
  const dialog = required<HTMLDialogElement>("#market");
  const shop = required<HTMLButtonElement>("#shop");
  const leave = required<HTMLButtonElement>("#leave-shop");
  const drink = required<HTMLButtonElement>("#drink");
  const alert = required("#trade-error");
  const wallet = required("#wallet");
  const status = required("#receipt");
  const panel = required("#wares");
  let hero: Hero | undefined;
  let current: Villager | undefined;
  let pending: Trade | undefined;
  let bag: Inventory = {};
  let cooldown = 0;
  let ready = 0;
  let lastWait = -1;
  let messageUntil = 0;
  const busy = () => Boolean(pending) || scene.time.now < ready;
  const submit = (deal: Trade) => {
    if (busy()) {
      alert.textContent = "Wait a moment and try again.";
      messageUntil = scene.time.now + 1200;
      return;
    }
    pending = deal;
    send(deal);
  };
  function render() {
    if (!(current && hero)) {
      return;
    }
    const id = current;
    const { title, stock: goods } = shops[id];
    const bar = node("div", "");
    bar.className = "topline";
    bar.append(
      node("h1", title),
      node("strong", `${bag.gold ?? 0} gold`),
      control("Close", () => dialog.close())
    );
    const list = node("section", "");
    for (const item of goods) {
      list.append(stock(id, item, bag, submit));
    }
    const services = node("section", "");
    if (id === "bram") {
      services.append(
        forge("edge", hero, bag, submit),
        forge("lining", hero, bag, submit)
      );
    }
    if (id !== "bram") {
      for (const crop of produce) {
        if (bag[crop]) {
          services.append(stock(id, crop, bag, submit));
        }
      }
    }
    services.append(friendship(id, bag, submit));
    panel.replaceChildren(bar, list, services);
  }
  function open() {
    if (!current || document.querySelector("dialog[open]")) {
      return;
    }
    render();
    const welcomes = [
      "Sell materials to earn gold.",
      "Welcome back, neighbor. What do you need?",
      "Good to see you, friend. Take a look around.",
      "For you, a gold off every purchase.",
    ];
    status.textContent = welcomes[bag[current] ?? 0] ?? "";
    dialog.showModal();
  }
  function items(next: Inventory) {
    bag = next;
    wallet.textContent = `${bag.gold ?? 0} gold · ${bag.potion ?? 0} ${bag.potion === 1 ? "potion" : "potions"}`;
    lastWait = -1;
    if (dialog.open) {
      render();
    }
  }
  function change(id?: Villager) {
    current = id;
    show(id);
    dialog.close();
    shop.hidden = !id;
    leave.hidden = !id;
    if (id) {
      shop.textContent = shops[id].title;
    }
  }
  function reset() {
    change();
    alert.textContent = "";
    hero = undefined;
    pending = undefined;
    drink.hidden = true;
    cooldown = 0;
    ready = 0;
    items({});
  }
  function reply(error: string) {
    const deal = pending;
    pending = undefined;
    ready = scene.time.now + 210;
    if (!deal) {
      return;
    }
    if (error) {
      status.textContent = error;
      if (!dialog.open) {
        alert.textContent = error;
        messageUntil = scene.time.now + 2200;
      }
      return;
    }
    if (deal.action === "drink") {
      cooldown = scene.time.now + 4000;
    }
    if (deal.action === "gift") {
      status.textContent = "Thank you! I’ll remember this.";
    }
    if (deal.action === "forge") {
      status.textContent = "Upgrade complete. Check Gear for your new stats.";
    }
    if (deal.action === "buy" || deal.action === "sell") {
      const verb = deal.action === "buy" ? "Bought" : "Sold";
      status.textContent = `${verb} 1 ${labels[deal.item]}.`;
    }
    return deal.action;
  }
  const use = () => {
    if (!(drink.hidden || drink.disabled)) {
      submit({ action: "drink" });
    }
  };
  const exit = () => {
    if (current) {
      submit({ action: "leave" });
    }
  };
  const options = { signal };
  shop.addEventListener("click", open, options);
  leave.addEventListener("click", exit, options);
  drink.addEventListener("click", use, options);
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.repeat || document.querySelector("dialog[open]")) {
        return;
      }
      if (event.code === "KeyB") {
        open();
      }
      if (event.code === "KeyP") {
        use();
      }
      if (event.code === "KeyX") {
        exit();
      }
    },
    options
  );
  signal.addEventListener("abort", () => dialog.close(), { once: true });
  return {
    busy,
    items,
    reply,
    reset,
    enter: (id: Villager) => submit({ action: "enter", id }),
    draw(player: Hero, time: number) {
      hero = player;
      const id = shopAt(player);
      if (id !== current) {
        change(id);
      }
      if (messageUntil && time >= messageUntil) {
        messageUntil = 0;
        alert.textContent = "";
      }
      const wait = Math.max(0, Math.ceil((cooldown - time) / 1000));
      if (wait !== lastWait) {
        lastWait = wait;
        drink.hidden = !bag.potion;
        drink.textContent = wait ? `${wait}s` : `×${bag.potion ?? 0}`;
      }
      const blocked = !player.hp || player.hp >= maxHealth(player) || wait > 0;
      if (drink.disabled !== blocked) {
        drink.disabled = blocked;
      }
      const trading = busy();
      if (panel.inert !== trading) {
        panel.inert = trading;
      }
      if (leave.disabled !== trading) {
        leave.disabled = trading;
      }
    },
  };
}
