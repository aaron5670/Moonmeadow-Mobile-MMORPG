import type {
  Inventory,
  Journal,
  JournalUpdate,
  Player,
  QuestIntent,
  SealBook,
  Villager,
} from "@rpg/protocol";
import {
  atPond,
  atReflection,
  atWorksite,
  blankJournal,
  crossing,
  DEPTH,
  FLOOR,
  fulfilled,
  guides,
  hasThreeClues,
  inForest,
  landmarks,
  nearby,
  shops,
  sproutSite,
  surfaceY,
  villagers,
} from "@rpg/protocol";
import type Phaser from "phaser";
import type { Nameplate } from "./avatar";
import { bellPage, forgeBell } from "./bell";
import { flash } from "./combat";
import { fitSign } from "./fields";
import { facade } from "./interiors";
import { trailNotes } from "./moonfall";
import { fallingStar, memories } from "./origin";
import { mapComparison, reflection } from "./reflection";
import { reactions, shorePage } from "./shore";
import { compass, sproutPage } from "./sprout";

type Clue = "lumi" | "map" | "bell" | "sprout" | "shore";
type Hero = InstanceType<typeof Player>;
const tales = {
  mira: {
    job: "Cartographer",
    title: "The missing margins",
    place: "Willowbrook · Moon Market",
    offer:
      "Rain washed both edges off my map. Will you walk out to the two survey stones and mark the path for me?",
    hint: "Travel to Moonmeadow. Stand by the gold diamonds on both sides of the trail sign.",
    ready:
      "Two marks, right where the ink ran. Now even a lost Moonfox could find its way home.",
    thanks: "Your trail is on every map I draw now.",
  },
  bram: {
    job: "Blacksmith",
    title: "A lighter shield",
    place: "Willowbrook · Ember Forge",
    offer:
      "My shields weigh more than their owners. How does a Gloomwing fly in all that armor? Let me see a Gloom shell.",
    hint: "Enter Crystal Hollow and defeat Gloomwing. Open the first chest just beyond its perch. You can keep the shell.",
    ready:
      "Hollow ribs! See how they hold the plates apart? Keep that shell. I have a forge to light.",
    thanks:
      "Half the weight and twice the strength. The apprentices are delighted.",
  },
  elara: {
    job: "Herbalist",
    title: "The last bloom",
    place: "Willowbrook · Dew Apothecary",
    offer:
      "The roots here flower only in darkness. Could you show me the Bloomthorn that grows beneath Elder Bloom?",
    hint: "Pass the beetle and watch the ground. Jump the quake, dodge the roots, then open the last chest. Take the exit, then travel back to Willowbrook.",
    ready:
      "Look at that pollen! One grain is enough to start a garden. The Bloomthorn is yours.",
    thanks: "The first shoots are already turning toward the moon.",
  },
};
function textNode(tag: string, text: string) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}
function button(label: string, click: () => void) {
  const node = document.createElement("button");
  node.type = "button";
  node.textContent = label;
  node.onclick = click;
  return node;
}
function objective(book: Journal, id: Villager, met: boolean) {
  if (id === "mira") {
    return `${book.west ? "✓" : "◇"} West stone   ${book.east ? "✓" : "◇"} East stone`;
  }
  return `${met ? "✓" : "◇"} ${id === "bram" ? "Find the Gloom shell" : "Find Bloomthorn"}`;
}
function resident(scene: Phaser.Scene, id: Villager, talk: () => void) {
  const { x, name } = guides[id];
  let y = 0;
  const house = facade(scene, id);
  const sprite = scene.add.image(x, y, id).setOrigin(0.5, 1).setDepth(0.95);
  const label = scene.add
    .text(x, y - 49, "", {
      fontFamily: "monospace",
      fontSize: "13px",
      fontStyle: "bold",
      backgroundColor: "#19172dee",
      padding: { x: 4, y: 2 },
    })
    .setOrigin(0.5, 1)
    .setDepth(2.8);
  const bounds = { x, y: label.y, width: 0 };
  const door = scene.add
    .zone(x, y - 32, 54, 68)
    .setDepth(2.8)
    .setInteractive({ useHandCursor: true })
    .on("pointerup", (pointer: Phaser.Input.Pointer) => {
      // Phaser can also report releases over HTML controls, including Signals.
      if (pointer.upElement === scene.game.canvas) {
        talk();
      }
    });
  return {
    update(book: Journal, bag: Inventory) {
      const status = book[id];
      let mark = "!";
      if (status === "done") {
        mark = "★";
      }
      if (status === "active") {
        mark = fulfilled(book, id, bag) ? "?" : "…";
      }
      label
        .setText(`${mark} ${name}`)
        .setColor(mark === "?" ? "#8affe0" : "#ffdc82");
    },
    draw(time: number, placed: Nameplate[], skyline: string) {
      const floor = surfaceY(skyline, x);
      if (floor !== y) {
        y = floor;
        house.setY(y);
        label.setY(y - 62);
        bounds.y = label.y;
        door.setY(y - 32);
      }
      fitSign(label);
      bounds.width = label.displayWidth;
      placed.push(bounds);
      sprite.setY(y + Math.round(Math.sin(time / 460 + x) * 0.65));
    },
  };
}
function stones(scene: Phaser.Scene) {
  return (["west", "east"] as const).map((side) => {
    const x = landmarks[side];
    const rock = scene.add.graphics().setPosition(x, FLOOR).setDepth(0.91);
    rock
      .fillStyle(0x17_14_2c)
      .fillRect(-5, -10, 10, 10)
      .fillRect(-3, -12, 6, 2);
    rock.fillStyle(0x77_71_95).fillRect(-4, -9, 8, 8).fillRect(-2, -11, 4, 2);
    rock.fillStyle(0xff_df_89).fillRect(-1, -8, 2, 6).fillRect(-3, -6, 6, 2);
    const beacon = scene.add
      .rectangle(x, 0, 6, 6, 0xff_db_70)
      .setStrokeStyle(1, 0x52_25_4c)
      .setAngle(45)
      .setDepth(1.3);
    return (book: Journal, time: number) => {
      const active = book.mira === "active";
      const comparing =
        side === "east" && book.mira === "done" && !book.chapter?.landmark;
      rock.setVisible(active || comparing);
      beacon
        .setVisible(active && !book[side])
        .setY(FLOOR - 20 + Math.round(2 * Math.sin(time / 240)));
    };
  });
}

function chronicle(
  won: number,
  book: SealBook | undefined,
  request: (event: string) => void
) {
  const card = textNode("section", "");
  card.className = "trail-notes";
  const date = (at: number) => new Date(at * 1000).toISOString().slice(0, 10);
  card.append(
    textNode("h2", "Willowbrook Chronicle"),
    textNode("small", `Latest victory · ${date(won)}`),
    textNode("p", "The Starwarden fell. A star now shines above Lantern Walk.")
  );
  if (book?.seals) {
    const icon = document.createElement("img");
    icon.src = "/assets/skyshard.png";
    icon.alt = "";
    card.append(
      icon,
      textNode("strong", `Moonstone seals · ${book.seals}`),
      textNode("small", `Latest seal · ${date(book.last)}`)
    );
  }
  const id = book?.pending;
  if (id) {
    const claim = button("Claim journal seal", () => request(id));
    claim.className = "primary";
    card.append(claim);
  } else if (book && !book.seals) {
    card.append(
      textNode(
        "small",
        "Light the beacon or strike the guardian to earn a seal."
      )
    );
  }
  return card;
}
export function questHud(
  scene: Phaser.Scene,
  market: { busy: () => boolean; enter: (id: Villager) => void },
  send: (intent: QuestIntent) => void,
  request: (event: string) => void,
  play: (pitch: number) => void,
  signal: AbortSignal
) {
  const dialog = document.querySelector<HTMLDialogElement>("#quests");
  const toggle = document.querySelector<HTMLButtonElement>("#journal");
  const talk = document.querySelector<HTMLButtonElement>("#talk");
  if (!(dialog && toggle && talk)) {
    throw new Error("Missing journal");
  }
  let hero: Hero | undefined;
  let book = blankJournal();
  let won = 0;
  let seals: SealBook | undefined;
  let bag: Inventory = {};
  let selected: Villager | undefined;
  let visit: HTMLButtonElement | undefined;
  let showTrail = false;
  let clue: Clue | undefined;
  const bell = forgeBell(scene, play);
  const plant = compass(scene);
  let stage = 0;
  let showChronicle = false;
  let hint = false;
  let available = false;
  let range = "";
  const origin = fallingStar(scene, send, signal);
  const markers = stones(scene);
  const point = reflection(scene);
  const npcs = villagers.map((id) =>
    resident(scene, id, () => {
      if (!dialog?.open) {
        open(id);
      }
    })
  );
  const close = () => dialog.close();
  const canTalk = (id: Villager) => hero && nearby(hero, id);
  function dialogue(id: Villager, ready: boolean) {
    const story = tales[id];
    if (book[id] === "done") {
      return book.chapter?.shore ? reactions[id] : story.thanks;
    }
    if (ready) {
      return story.ready;
    }
    if (hint || book[id] === "active") {
      return story.hint;
    }
    return story.offer;
  }
  function actions(
    cardNode: HTMLElement,
    id: Villager,
    detail: boolean,
    ready: boolean
  ) {
    const { name } = guides[id];
    const story = tales[id];
    const phase = book[id];

    if (!canTalk(id)) {
      cardNode.append(textNode("small", story.place));
    } else if (!detail) {
      cardNode.append(button(`Talk to ${name}`, () => open(id)));
    } else if (phase === "available" || ready) {
      if (!(ready || hint)) {
        cardNode.append(
          button("Any tips?", () => {
            hint = true;
            render();
          })
        );
      }
      const action = button(ready ? "Claim reward" : "Accept quest", () => {
        action.disabled = true;
        send({ id, action: ready ? "claim" : "accept" });
      });
      action.className = "primary";
      cardNode.append(action);
    }
  }
  const clueButton = (label: string, page: Clue) =>
    button(label, () => {
      clue = page;
      selected = undefined;
      render();
      dialog.scrollTo(0, 0);
      dialog.querySelector<HTMLButtonElement>("section button")?.focus();
    });
  const investigation = (node: HTMLElement, id: Villager) => {
    if (id === "mira") {
      node.append(
        clueButton(book.chapter?.landmark ? "Map clue" : "Mira’s map", "map")
      );
    } else if (id === "bram") {
      node.append(
        clueButton(book.chapter?.bell ? "Bell clue" : "Bram’s bell", "bell")
      );
    } else {
      const sprout = book.chapter?.sprout;
      node.append(
        clueButton(
          sprout && sprout !== "carried" ? "Compass clue" : "Elara’s sprout",
          "sprout"
        )
      );
    }
  };
  function card(id: Villager, detail: boolean) {
    const story = tales[id];
    const { name, xp } = guides[id];
    const phase = book[id];
    const done = phase === "done";
    const ready = phase === "active" && fulfilled(book, id, bag);
    const cardNode = document.createElement("article");
    const portrait = document.createElement("img");
    portrait.src = `/assets/${id}.png`;
    portrait.alt = "";
    const title = textNode("h2", story.title);
    const byline = textNode("small", `${name} · ${story.job}`);
    cardNode.append(portrait, title, byline);
    if (detail) {
      cardNode.append(textNode("p", dialogue(id, ready)));
    }
    if (!done) {
      cardNode.append(
        textNode("div", objective(book, id, fulfilled(book, id, bag)))
      );
    }
    const reward = done ? `★ Complete · +${xp} XP` : `+${xp} XP`;
    cardNode.append(textNode("strong", reward));
    actions(cardNode, id, detail, ready);
    if (done) {
      investigation(cardNode, id);
    }
    if (!(detail || done)) {
      let status = "Available";
      if (phase === "active") {
        status = ready ? "Ready to claim" : "In progress";
      }
      byline.textContent = `${name} · ${status}`;
    }
    return cardNode;
  }
  const header = (count: number) => {
    const bar = document.createElement("div");
    bar.className = "topline";

    const title = selected
      ? guides[selected].name
      : `Quest journal · ${count}/3`;
    bar.append(textNode("h1", title));
    if (!(selected || clue)) {
      if (won && !showTrail) {
        bar.append(
          button(showChronicle ? "Quests" : "Chronicle", () => {
            showChronicle = !showChronicle;
            if (showChronicle) {
              request("read");
            }
            render();
            dialog.scrollTo(0, 0);
            dialog.querySelector("button")?.focus();
          })
        );
      }
      if (!showChronicle) {
        bar.append(
          button(showTrail ? "Quests" : "Moonfall", () => {
            showTrail = !showTrail;
            render();
            dialog.scrollTo(0, 0);
            dialog.querySelector("button")?.focus();
          })
        );
      }
    }
    bar.append(button("Close", close));
    return bar;
  };
  const originPage = () => {
    const section = document.createElement("section");
    section.className = "origin-page";
    const { chapter } = book;
    const complete = chapter?.origin === "done";
    const action = chapter?.paused ? "resume" : "skip";
    const control = button(chapter?.paused ? "Resume" : "Skip", () =>
      send({ id: "origin", action })
    );
    section.append(
      textNode("h2", "The Falling Star"),
      textNode(
        "small",
        complete
          ? "The star sank beneath the pond. Lumi stayed to watch."
          : "Travel to Moonmeadow. Jump by the star just east of the trail sign, then inspect the reflection."
      )
    );
    if (!chapter || complete) {
      section.append(
        button(complete ? "Replay" : "Start", () =>
          send({ id: "origin", action: complete ? "replay" : "start" })
        )
      );
    } else {
      section.append(control);
    }
    const lumi = clueButton("Lumi", "lumi");
    lumi.className = "meet-lumi";
    section.append(lumi);
    return section;
  };
  function lumiPage() {
    const section = document.createElement("section");
    section.className = "lumi-page";
    const choice = book.chapter?.lumi;
    section.append(textNode("h2", "Lumi at the pond"));
    if (choice) {
      section.append(
        textNode(
          "small",
          memories[choice] +
            " Lumi points east to a hidden trail of silver prints. Show Mira where they end."
        ),
        textNode(
          "p",
          "A figure in the water asks, “Who still rings the bell in the city beneath the pond?”"
        )
      );
    } else if (hero?.grounded && atPond(hero)) {
      section.append(
        textNode(
          "small",
          "Lumi watches the star. How will you say hello? Lumi will remember."
        )
      );
      const options = [
        ["food", "Offer food"],
        ["wait", "Wait quietly"],
        ["reflection", "Inspect the reflection"],
      ] as const;
      for (const [action, label] of options) {
        section.append(button(label, () => send({ id: "lumi", action })));
      }
    } else {
      section.append(
        textNode(
          "small",
          "Meet Lumi by the pond just east of the Moonmeadow sign."
        )
      );
    }
    section.append(button("All quests", () => open()));
    return section;
  }
  const presentVillager = (id: Villager) => {
    if (canTalk(id)) {
      visit = button(`Enter ${shops[id].title}`, () => {
        close();
        market.enter(id);
      });
      visit.disabled = market.busy();
      visit.className = "visit";
      dialog.append(visit);
    }
    dialog.append(
      card(id, true),
      button("All quests", () => open())
    );
  };
  const shoreLink = () =>
    clueButton(
      book.chapter?.shore ? "The lost shore" : "Willowbrook crossing",
      "shore"
    );
  const presentClue = (page: Clue) => {
    if (page === "shore") {
      dialog.append(
        shorePage(
          book.chapter?.shore,
          Boolean(hero && atWorksite(hero)),
          won,
          send
        ),
        button("All quests", () => open())
      );
      return;
    }
    if (page === "lumi") {
      dialog.append(lumiPage());
      return;
    }
    if (page === "sprout") {
      dialog.append(
        sproutPage(
          book,
          hero && sproutSite(hero, stage),
          Boolean(bag.thorn),
          Boolean(canTalk("elara")),
          send
        ),
        button("All quests", () => open())
      );
      return;
    }
    const content =
      page === "bell"
        ? bellPage(
            Boolean(book.chapter?.bell),
            Boolean(canTalk("bram")),
            Boolean(bag.shell),
            play,
            send
          )
        : mapComparison(book, hero, send);
    dialog.append(
      content,
      button("All quests", () => open())
    );
  };
  const overview = (count: number) => {
    if (hasThreeClues(book.chapter)) {
      dialog.append(shoreLink());
    }
    dialog.append(originPage());
    for (const id of villagers) {
      dialog.append(card(id, false));
    }
    dialog.append(
      textNode(
        "small",
        count === 3
          ? "★ Meadow guide · Star earned"
          : "Complete all three to earn a gold star beside your name."
      )
    );
  };
  const render = (error = "") => {
    const count = villagers.filter((id) => book[id] === "done").length;
    const bar = header(count);
    dialog.classList.toggle("overview", !selected);
    dialog.replaceChildren(bar);
    visit = undefined;
    if (error) {
      dialog.append(textNode("p", error));
    }
    if (clue) {
      presentClue(clue);
      if (clue !== "shore" && hasThreeClues(book.chapter)) {
        dialog.append(shoreLink());
      }
    } else if (showChronicle) {
      dialog.append(chronicle(won, seals, request));
    } else if (showTrail) {
      dialog.append(trailNotes(bag));
    } else if (selected) {
      presentVillager(selected);
    } else {
      overview(count);
    }
  };
  function contacts(player: Hero) {
    if (atWorksite(player)) {
      return "shore";
    }
    const site = sproutSite(player, stage);
    if (site) {
      return site;
    }
    if (atReflection(player)) {
      return "reflection";
    }
    return player.grounded && atPond(player)
      ? "pond"
      : villagers.filter(canTalk).join();
  }
  function open(id?: Villager, page?: Clue) {
    if (
      !(available && hero?.hp) ||
      (!dialog?.open && document.querySelector("dialog[open]"))
    ) {
      return;
    }
    range = contacts(hero);
    selected = id && canTalk(id) ? id : undefined;
    clue = page;
    showTrail = !selected && inForest(hero);
    hint = false;
    showChronicle = false;
    render();
    if (!dialog?.open) {
      dialog?.showModal();
    }
    dialog?.scrollTo(0, 0);
  }
  function refresh(error?: string) {
    for (const npc of npcs) {
      npc.update(book, bag);
    }
    if (dialog?.open) {
      render(error);
    }
  }
  const reset = () => {
    close();
    origin.reset();
    bell.reset();
    talk.hidden = true;
    toggle.disabled = true;
    available = false;
    hero = undefined;
    bag = {};
    book = blankJournal();
    won = 0;
    seals = undefined;
  };
  signal.addEventListener("abort", reset, { once: true });
  toggle.addEventListener("click", () => open(), { signal });
  const siteHere = () => {
    if (!(available && hero)) {
      return;
    }
    if (
      atWorksite(hero) &&
      hasThreeClues(book.chapter) &&
      !book.chapter?.shore
    ) {
      return "shore";
    }
    return !book.chapter?.sprout && sproutSite(hero, stage);
  };
  const labels = {
    shore: "Examine sand",
    pollen: "Silver pollen",
    roots: "Silver sprout",
  };
  const drawContact = () => {
    const site = siteHere();
    if (site) {
      if (talk.hidden) {
        talk.hidden = false;
      }
      if (talk.value !== site) {
        talk.value = site;
        talk.textContent = labels[site];
      }
      return;
    }
    const contact = available ? villagers.find(canTalk) : undefined;
    if (talk.hidden === Boolean(contact)) {
      talk.hidden = !contact;
    }
    if (contact && talk.value !== contact) {
      talk.value = contact;
      talk.textContent = `Talk · ${guides[contact].name}`;
    }
  };
  const conversation = () => {
    const site = siteHere();
    if (site) {
      open(undefined, site === "shore" ? "shore" : "sprout");
      return;
    }
    const contact = villagers.find(canTalk);
    if (contact) {
      open(contact);
    }
  };
  talk.addEventListener("click", conversation, { signal });
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.repeat || document.querySelector("dialog[open]")) {
        return;
      }
      if (event.code === "KeyQ") {
        open();
      }
      if (event.code === "KeyT") {
        origin.interact();
        conversation();
      }
    },
    { signal }
  );
  return {
    reset,
    ring: bell.ring,
    victory(at: number) {
      if (at === won) {
        return;
      }
      won = at;
      seals = undefined;
      if (dialog.open) {
        if (won && showChronicle) {
          request("read");
        }
        render();
      }
    },
    seals(value: SealBook) {
      seals = value;
      if (dialog.open && showChronicle) {
        render();
      }
    },
    items(items: Inventory) {
      bag = items;
      refresh();
    },
    sync(update: JournalUpdate) {
      available = true;
      toggle.disabled = false;
      const accepted =
        selected &&
        book[selected] === "available" &&
        update.book[selected] === "active";
      if (
        book.chapter?.sprout === "carried" &&
        update.book.chapter?.sprout &&
        update.book.chapter.sprout !== "carried"
      ) {
        plant.planted();
      }
      if (
        available &&
        !book.chapter?.shore &&
        update.book.chapter?.shore &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        flash(scene, "moon-halo", crossing.site, DEPTH - 10);
      }
      origin.sync(book.chapter, update.book.chapter, update.error);
      ({ book } = update);
      if (accepted || update.earned) {
        close();
      }
      if (update.earned && hero) {
        flash(scene, "quest-complete", hero.x, hero.y - 51);
      }
      refresh(update.error);
    },
    draw(
      player: Hero,
      time: number,
      placed: Nameplate[],
      skyline: string,
      hollowStage: number,
      home: boolean
    ) {
      hero = player;
      stage = hollowStage;
      plant.draw(book, stage, skyline, home, time, dialog.open);
      const answering = bell.draw(skyline, home, time, placed);
      origin.draw(player, book.chapter, time, home || answering);
      point(player, book, home);
      if (home) {
        return;
      }
      drawContact();
      if (dialog.open) {
        const current = contacts(player);
        if (!player.hp) {
          close();
        } else if (range !== current) {
          range = current;
          render();
        } else if (visit && visit.disabled !== market.busy()) {
          visit.disabled = market.busy();
        }
      }
      for (const npc of npcs) {
        npc.draw(time, placed, skyline);
      }
      for (const marker of markers) {
        marker(book, time);
      }
    },
  };
}
