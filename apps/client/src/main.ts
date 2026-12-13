import { Client } from "@colyseus/sdk";
import type {
  Direction,
  Inventory,
  JournalUpdate,
  WindowUpdate,
  WorldState,
} from "@rpg/protocol";
import {
  DRESS,
  DRESSED,
  FARM,
  FARMED,
  GATHER,
  HOLLOW,
  INVENTORY,
  inside,
  JOURNAL,
  JUMP,
  LAMP,
  lampOn,
  MOVE,
  nearLamp,
  PET,
  QUEST,
  READY,
  REPLACED,
  ROOM,
  ROUTE,
  ROUTED,
  ROWS,
  SAVING,
  STREAM,
  shopAt,
  shops,
  standingTile,
  TILE,
  TRADE,
  TRADED,
  TREASURE,
  villagers,
  WORK,
  WORKED,
  WORLD_WIDTH,
  World,
} from "@rpg/protocol";
import Phaser from "phaser";
import { atlas } from "./atlas";
import type { Nameplate } from "./avatar";
import { Avatar } from "./avatar";
import { combatHud, loadCombat } from "./combat";
import { controls } from "./controls";
import { displayOptions } from "./display";
import { loadFarm } from "./fields";
import { gameAudio } from "./game-audio";
import { hollowView } from "./hollow";
import { loadShops } from "./interiors";
import { inventoryHud } from "./inventory";
import { Landscape } from "./landscape";
import { livingWorld } from "./life";
import { marketHud } from "./market";
import { questHud } from "./quests";
import { scenery } from "./scenery";
import { showIcon, wardrobe } from "./wardrobe";

function element(selector: string) {
  const node = document.querySelector(selector);
  if (!node) {
    throw new Error(`Missing HUD element ${selector}`);
  }
  return node;
}
const status = element("#status");
const connection = element("#connection");
function disconnected(message: string) {
  status.textContent = message;
  connection.textContent = message;
}
const position = element("#position");
const notice = element("#notice");
const lamp = element("#lamp");

const endpoint =
  import.meta.env.VITE_SERVER_URL ||
  (import.meta.env.DEV ? `${location.origin}/game` : location.origin);
async function join() {
  const response = await fetch(`${endpoint}/guest`, {
    method: "POST",
    credentials: "include",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    throw new Error("Cannot open guest session");
  }
  return new Client(endpoint).joinOrCreate<WorldState>(ROOM, {}, World);
}

class MeadowScene extends Phaser.Scene {
  private readonly avatars = new Map<string, Avatar>();
  private readonly placed: Nameplate[] = [];
  private room: undefined | Awaited<ReturnType<typeof join>>;
  private readonly lifetime = new AbortController();
  private readonly axis = controls(
    () => this.room?.send(JUMP, true),
    this.lifetime.signal
  );
  private readonly inventory = inventoryHud(
    (node, drop) => this.room?.send(GATHER, { node, drop }),
    () => this.audio?.play("gather"),
    (work) => {
      if (!this.room) {
        return false;
      }
      this.room.send(WORK, work);
      return true;
    },
    this.lifetime.signal
  );
  private targetX = Number.NaN;
  private targetY = Number.NaN;
  private targetGrounded = false;
  private retry = 0;
  private connection: undefined | Awaited<ReturnType<typeof join>>;
  private lastSent = 0;
  private lastAxis: Direction = 0;

  private atlas?: ReturnType<typeof atlas>;
  private audio?: ReturnType<typeof gameAudio>;
  private combat?: ReturnType<typeof combatHud>;
  private life?: ReturnType<typeof livingWorld>;
  private background?: ReturnType<typeof scenery>;
  private terrain?: Landscape;
  private market?: ReturnType<typeof marketHud>;
  private quests?: ReturnType<typeof questHud>;
  private hollow?: ReturnType<typeof hollowView>;
  private focus: number | undefined;
  preload() {
    this.audio = gameAudio(this, this.lifetime.signal);
    this.events.once(Phaser.Scenes.Events.DESTROY, () => this.lifetime.abort());
    displayOptions(this.lifetime.signal);
    loadCombat(this);
    loadFarm(this);
    loadShops(this);
    for (const id of villagers) {
      this.load.image(id, `/assets/${id}.png`);
    }
    this.load.spritesheet("life", "/assets/life.png", {
      frameWidth: 24,
      frameHeight: 16,
    });
    this.load.image("terrain", "/assets/terrain.png");
    this.load.spritesheet("workshop", "/assets/workshop.png", {
      frameWidth: 16,
      frameHeight: 16,
    });
    this.load.spritesheet("materials", "/assets/materials.png", {
      frameWidth: 16,
      frameHeight: 16,
    });
    this.load.spritesheet("adventurers", "/assets/adventurers.png", {
      frameWidth: 24,
      frameHeight: 20,
    });
  }
  create() {
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, ROWS * TILE);
    this.background = scenery(this);
    this.combat = combatHud(
      this,
      (action) => this.room?.send(action, true),
      this.lifetime.signal
    );
    this.atlas = atlas(
      this,
      (route) => this.room?.send(ROUTE, route),
      (intent) => this.room?.send(FARM, intent),
      this.lifetime.signal
    );
    this.market = marketHud(
      this,
      (deal) => this.room?.send(TRADE, deal),
      this.lifetime.signal
    );
    this.quests = questHud(
      this,
      this.market.enter,
      (intent) => this.room?.send(QUEST, intent),
      this.lifetime.signal
    );
    this.life = livingWorld(this);
    this.hollow = hollowView(
      this,
      (action) => this.room?.send(HOLLOW, action),
      this.lifetime.signal
    );
    this.terrain = new Landscape(this, this.life.add);
    window.addEventListener(
      "keydown",
      (event) => {
        if (
          event.code === "KeyF" &&
          !event.repeat &&
          !document.querySelector("dialog[open]")
        ) {
          this.room?.send(PET, true);
        }
      },
      { signal: this.lifetime.signal }
    );
    lamp.addEventListener("click", () =>
      this.room?.send(LAMP, this.room.state.revision)
    );
    window.addEventListener("pagehide", () => {
      this.lifetime.abort();
      this.connection?.leave().catch(() => undefined);
    });
    window.addEventListener("pageshow", (event) => {
      if (event.persisted) {
        location.reload();
      }
    });
    this.inventory.items({});
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.lifetime.abort();
      this.connection?.leave().catch(() => undefined);
    });
    this.start();
  }
  private start() {
    if (this.lifetime.signal.aborted) {
      return;
    }
    this.connect().catch(() => this.retryJoin());
  }
  private retryJoin() {
    if (this.lifetime.signal.aborted) {
      return;
    }
    disconnected("Reconnecting…");
    this.retry = Math.min(8000, this.retry * 2 || 600);
    window.setTimeout(() => this.start(), this.retry);
  }
  private async connect() {
    const room = await join();
    if (this.lifetime.signal.aborted) {
      await room.leave();
      return;
    }
    this.connection = room;
    room.reconnection.minUptime = 0;
    room.reconnection.maxRetries = 4;
    room.reconnection.maxDelay = 1800;
    room.reconnection.maxEnqueuedMessages = 0;
    room.onMessage<WindowUpdate>(STREAM, (update) => {
      this.terrain?.apply(update);
      this.targetX = Number.NaN;
      position.setAttribute("data-chunks", update.keep.join(" "));
    });
    const reply = wardrobe(
      () => this.room?.state.players.get(room.sessionId),
      (look) => {
        if (this.room === room) {
          room.send(DRESS, look);
        } else {
          reply("No connection.");
        }
      }
    );
    room.onMessage<string>(DRESSED, reply);
    room.onMessage<string>(FARMED, (err) => {
      const action = this.atlas?.farmed(err);
      if (action) {
        this.audio?.farm(action);
      }
    });
    room.onMessage<string>(ROUTED, (err) => {
      this.atlas?.routed(err);
      if (!err) {
        this.audio?.play("travel");
      }
    });
    room.onMessage<string>(TRADED, (error) => {
      const action = this.market?.reply(error);
      if (action) {
        this.audio?.trade(action);
      }
    });
    room.onMessage<JournalUpdate>(JOURNAL, (update) =>
      this.quests?.sync(update)
    );
    room.onMessage<Inventory>(INVENTORY, (items) => {
      this.audio?.items(items);
      this.inventory.items(items);
      this.hollow?.items(items);
      this.quests?.items(items);
      this.market?.items(items);
      this.atlas?.items(items);
    });
    room.onMessage<unknown>(TREASURE, (item) => this.hollow?.prize(item));
    room.onMessage<string>(WORKED, (message) => {
      this.inventory.reply(message);
      if (!message) {
        this.audio?.play("craft");
      }
    });
    room.onStateChange((world) => {
      const self = world.players.get(room.sessionId);
      if (self) {
        this.audio?.sync(world, self);
        this.inventory.sync(self);
      }
      this.inventory.location(
        self?.grounded
          ? world.buildings.get(String(standingTile(self)))
          : undefined
      );
      if (this.terrain?.setChanges(world.harvested, world.buildings)) {
        this.targetX = Number.NaN;
      }
    });
    room.onMessage<boolean>(SAVING, (failed) => {
      notice.textContent = failed ? "Save failed · Check your connection" : "";
    });
    const resume = () => {
      connection.textContent = "";
      this.retry = 0;
      notice.textContent = "";
      this.room = room;
      this.lastAxis = 0;
      status.textContent = `${room.state.players.size} online`;
      const self = room.state.players.get(room.sessionId);
      if (self) {
        showIcon(self);
      }
    };
    room.onStateChange.once(resume);
    room.onDrop(() => {
      this.room = undefined;
      this.audio?.reset();
      this.hollow?.reset();
      this.quests?.reset();
      this.market?.reset();
      this.atlas?.reset();
      this.combat?.reset();
      this.inventory.target(undefined);
      this.inventory.reply("No connection.");
      disconnected("Reconnecting…");
      lamp.setAttribute("hidden", "");
      reply("Reconnecting…");
    });
    room.onReconnect(() => {
      this.terrain?.clear();
      room.onStateChange.once(resume);
    });
    room.onLeave((code) => {
      this.room = undefined;
      this.audio?.reset();
      this.hollow?.reset();
      this.quests?.reset();
      this.market?.reset();
      this.atlas?.reset();
      this.combat?.reset();
      this.inventory.target(undefined);
      this.inventory.reply("No connection.");
      this.connection = undefined;
      this.terrain?.clear();
      this.focus = undefined;
      lamp.setAttribute("hidden", "");
      reply("Disconnected");
      if (code === REPLACED) {
        disconnected("Playing elsewhere");
        notice.textContent = "Reload to keep playing here.";
        return;
      }
      this.retryJoin();
    });
    room.send(READY, true);
  }
  private lighting(world: WorldState, near: number) {
    this.terrain?.setLights(world.lights);
    if (lamp.hasAttribute("hidden") === Boolean(near)) {
      lamp.toggleAttribute("hidden", !near);
    }
    const label = lampOn(world.lights, near) ? "Turn off" : "Turn on";
    if (near && lamp.textContent !== label) {
      lamp.textContent = label;
    }
  }
  private follow(
    player: { x: number; y: number; grounded: boolean },
    world: WorldState,
    time: number
  ) {
    const camera = this.cameras.main;
    const { zoom } = camera;
    const yLabel = String(Math.round(player.y));
    if (position.getAttribute("data-y") !== yLabel) {
      position.setAttribute("data-y", yLabel);
    }
    const grounded = String(player.grounded);
    if (position.getAttribute("data-grounded") !== grounded) {
      position.setAttribute("data-grounded", grounded);
    }
    const height = camera.height / zoom;
    const target = player.y - height * 0.115;
    const interior = shopAt(player);
    const underground = inside(player) || interior;
    if (this.focus === undefined || Math.abs(this.focus - target) > 400) {
      this.focus = target;
      camera.setBounds(
        0,
        0,
        WORLD_WIDTH,
        ROWS * TILE + (underground ? 180 : 0)
      );
    }
    if (player.grounded || Math.abs(this.focus - target) > height * 0.21) {
      this.focus += (target - this.focus) * 0.22;
    }
    const width = camera.width / zoom;
    camera.centerOn(
      interior && width >= 160 ? shops[interior].x : player.x,
      Math.round(this.focus)
    );
    const x = Math.round(
      Math.max(width / 2, Math.min(WORLD_WIDTH - width / 2, player.x))
    );
    const y = Math.round(
      Math.max(height / 2, Math.min(ROWS * TILE - height / 2, this.focus))
    );
    if (this.life) {
      this.life.clock(world.tick, time);
      this.background?.(
        x,
        y,
        width,
        height,
        this.life.phase,
        this.life.brightness
      );
      this.life.update(world, x, y, time);
    }
    this.terrain?.show(x, y, width, height);
    const label = `X ${Math.round(player.x)}`;
    if (position.textContent !== label) {
      position.textContent = label;
    }
  }
  private avatar(id: string, local: boolean) {
    let avatar = this.avatars.get(id);
    if (!avatar) {
      avatar = new Avatar(this, local, () => this.room?.send(PET, true));
      this.avatars.set(id, avatar);
    }
    return avatar;
  }
  override update(time: number) {
    const { room } = this;
    if (!room) {
      return;
    }
    const camera = this.cameras.main;
    const zoom = Math.max(camera.width / 408, camera.height / 352);
    if (camera.zoom !== zoom) {
      camera.setZoom(zoom);
    }
    const { players } = room.state;
    if (players.size !== this.avatars.size) {
      status.textContent = `${players.size} online`;
    }
    for (const [id, image] of this.avatars) {
      if (!players.has(id)) {
        image.destroy();
        this.avatars.delete(id);
      }
    }
    this.placed.length = 0;
    const self = players.get(room.sessionId);
    if (self) {
      if (
        self.x !== this.targetX ||
        self.y !== this.targetY ||
        self.grounded !== this.targetGrounded
      ) {
        this.targetX = self.x;
        this.targetY = self.y;
        this.targetGrounded = self.grounded;
        this.inventory.target(
          shopAt(self) ? undefined : this.terrain?.target(self)
        );
      }
      this.lighting(room.state, nearLamp(self));
      this.follow(self, room.state, time);
      this.combat?.draw(room.state, self, time);
      this.hollow?.draw(room.state, self, time);
      this.quests?.draw(self, time, this.placed, room.state.skyline);
      this.atlas?.draw(room.state, self, time);
      this.market?.draw(self, time);
      this.avatar(room.sessionId, true).sync(self, camera, this.placed);
    }
    players.forEach((player, id) => {
      if (id !== room.sessionId) {
        this.avatar(id, false).sync(player, camera, this.placed);
      }
    });
    const value = this.axis();
    if (
      value !== this.lastAxis ||
      (value !== 0 && time - this.lastSent >= 100)
    ) {
      room.send(MOVE, value);
      this.lastSent = time;
      this.lastAxis = value;
    }
  }
}

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  pixelArt: true,
  roundPixels: true,
  scale: { mode: Phaser.Scale.RESIZE },
  scene: MeadowScene,
});

import.meta.hot?.dispose(() => game.destroy(true));
