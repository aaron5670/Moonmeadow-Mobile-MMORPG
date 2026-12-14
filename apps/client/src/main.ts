import { Client } from "@colyseus/sdk";
import type {
  Direction,
  Inventory,
  JournalUpdate,
  Player,
  WindowUpdate,
  WorldState,
} from "@rpg/protocol";
import {
  BELL_REPLY,
  CHAT,
  CHRONICLE,
  CROSSING,
  DOOR,
  EVICTED,
  FARM,
  FARMED,
  FRIENDS,
  GATHER,
  HILL_BELL,
  HILL_CREDIT,
  HILL_LIGHT,
  HILL_ROOM,
  HOLLOW,
  HOME,
  HOME_REPLY,
  HOME_ROOM,
  HOME_WIDTH,
  HOME_X,
  HOUSEHOLD,
  homeReply,
  household,
  INVENTORY,
  inCrossing,
  indoorGround,
  inForest,
  inside,
  JOURNAL,
  LAMP,
  lampOn,
  limitCrossing,
  MOON_STATE,
  MOONFALL,
  MOVE,
  moonState,
  nearLamp,
  PARTY,
  PEOPLE,
  PET,
  QUEST,
  READY,
  REPLACED,
  ROOM,
  ROOM_Y,
  ROOMS,
  ROUTE,
  ROUTED,
  ROWS,
  roomAt,
  roomCenter,
  SAFETY,
  SAVING,
  SIGNAL,
  SPAN,
  STREAM,
  sealBook,
  shopAt,
  shops,
  standingTile,
  TILE,
  TRADE,
  TRADED,
  TRAIL,
  TRANSFER,
  TRAVELLED,
  TREASURE,
  transferSeat,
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
import { chatPanel } from "./chat";
import { combatHud, flash, loadCombat } from "./combat";
import { controls } from "./controls";
import { displayOptions } from "./display";
import { loadFarm } from "./fields";
import { loadForest } from "./forest";
import { gameAudio } from "./game-audio";
import { hollowView } from "./hollow";
import { loadShops } from "./interiors";
import { inventoryHud } from "./inventory";
import { Landscape } from "./landscape";
import { livingWorld } from "./life";
import { marketHud } from "./market";
import { moonfallView } from "./moonfall";
import { opening } from "./opening";
import { peoplePanel } from "./people";
import { Playback } from "./playback";
import { Prediction } from "./prediction";
import { questHud } from "./quests";
import { scenery } from "./scenery";
import { signals } from "./signals";
import { showIcon } from "./wardrobe";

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
const visitEnded = "This visit has ended. Returning to Willowbrook.";
const lamp = element("#lamp");

const endpoint =
  import.meta.env.VITE_SERVER_URL ||
  (import.meta.env.DEV ? `${location.origin}/game` : location.origin);
function join() {
  return new Client(endpoint).joinOrCreate<WorldState>(ROOM, {}, World);
}

type GameRoom = Awaited<ReturnType<typeof join>>;

// Keep both ends of the pasture in frame on wide phones near the cottage.
function yardFocus(x: number, width: number) {
  const margin = Math.max(0, (width - 270) / 2);
  return Math.min(x + margin, Math.max(x - margin, HOME_X));
}
function coordinates(player: { x: number; y: number; grounded: boolean }) {
  const label = `X ${Math.round(player.x)}`;
  if (position.textContent !== label) {
    position.textContent = label;
  }
  const yLabel = String(Math.round(player.y));
  if (position.getAttribute("data-y") !== yLabel) {
    position.setAttribute("data-y", yLabel);
  }
  const grounded = String(player.grounded);
  if (position.getAttribute("data-grounded") !== grounded) {
    position.setAttribute("data-grounded", grounded);
  }
}
class MeadowScene extends Phaser.Scene {
  private readonly avatars = new Map<string, Avatar>();
  private readonly placed: Nameplate[] = [];
  private room: GameRoom | undefined;
  private readonly lifetime = new AbortController();
  private readonly people = peoplePanel(
    (intent) => this.room?.send(PEOPLE, intent),
    (intent) => this.room?.send(PARTY, intent),
    (intent) => this.room?.send(FRIENDS, intent),
    (intent) => this.room?.send(SAFETY, intent),
    () => this.partyBurst(),
    this.lifetime.signal
  );
  private readonly prediction = new Prediction();
  private playback = new Playback();
  private cues: ReturnType<typeof signals> | undefined;
  private leap = false;
  private bond = 0;
  private readonly axis = controls(() => {
    this.leap = Boolean(this.room && !this.switching);
  }, this.lifetime.signal);
  private readonly chat = chatPanel(
    (intent) => this.room?.send(CHAT, intent),
    () => {
      this.axis.clear();
      this.leap = false;
    },
    this.people.safety.inspect,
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
  private online = -1;
  private indoors = 0;

  private retry = 0;
  private connection: GameRoom | undefined;
  private switching: GameRoom | undefined;
  private arrivalNotice: string | undefined;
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
  private eventView?: ReturnType<typeof moonfallView>;
  private hollow?: ReturnType<typeof hollowView>;
  private focus: number | undefined;
  preload() {
    this.audio = gameAudio(this, this.lifetime.signal);
    this.events.once(Phaser.Scenes.Events.DESTROY, () => this.lifetime.abort());
    loadCombat(this);
    loadFarm(this);
    loadForest(this);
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
    // Keep nearest-neighbor textures without flooring world coordinates in Canvas.
    this.cameras.main
      .setRoundPixels(false)
      .setBounds(0, 0, WORLD_WIDTH, ROWS * TILE);
    this.background = scenery(this);
    this.cues = signals(
      this,
      (intent) => this.room?.send(SIGNAL, intent),
      this.lifetime.signal,
      this.axis.clear
    );
    this.combat = combatHud(
      this,
      (action) => this.room?.send(action, true),
      this.lifetime.signal
    );
    this.atlas = atlas(
      this,
      (route) => this.room?.send(ROUTE, route),
      (intent) => this.room?.send(FARM, intent),
      this.lifetime.signal,
      (intent) => this.room?.send(HOME, intent),
      (intent) => this.room?.send(DOOR, intent)
    );
    this.market = marketHud(
      this,
      (deal) => this.room?.send(TRADE, deal),
      this.lifetime.signal
    );
    this.quests = questHud(
      this,
      this.market,
      (intent) => this.room?.send(QUEST, intent),
      (event) => this.room?.send(CHRONICLE, event),
      (pitch) => this.audio?.play("chime", pitch),
      this.lifetime.signal
    );
    this.life = livingWorld(this);
    this.eventView = moonfallView(
      this,
      () => this.room?.send(HILL_BELL, true),
      () => this.room?.send(HILL_LIGHT, true),
      (action) => this.room?.send(MOONFALL, action),
      (revision) =>
        this.room?.send(CROSSING, { revision, requestId: crypto.randomUUID() }),
      (action) => this.room?.send(HOME, { action }),
      () => this.audio?.play("chime"),
      this.lifetime.signal
    );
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
    this.bind(room, false);
  }
  private clearMap() {
    this.prediction.reset();
    this.leap = false;
    this.playback = new Playback();
    this.bond = 0;
    this.room = undefined;
    this.axis.clear();
    this.cues?.reset();
    this.chat.reset();
    this.people.reset();
    this.audio?.reset();
    this.hollow?.reset();
    this.eventView?.reset();
    this.quests?.reset();
    this.market?.reset();
    this.atlas?.reset();
    this.combat?.reset();
    this.inventory.target(undefined);
    this.inventory.reply("No connection.");
    this.inventory.access(true, false);

    this.indoors = 0;
    this.terrain?.clear();
    this.focus = undefined;
    this.targetX = Number.NaN;
    lamp.setAttribute("hidden", "");
    for (const avatar of this.avatars.values()) {
      avatar.destroy();
    }
    this.avatars.clear();
  }
  private partyBurst() {
    const self = this.room?.state.players.get(this.room.sessionId);
    if (
      self &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      flash(this, "collect-burst", self.x, self.y - 18);
    }
  }
  private async transfer(source: GameRoom, raw: unknown) {
    if (this.switching || source !== this.connection) {
      return;
    }
    const seat = transferSeat.safeParse(raw);
    if (!seat.success) {
      this.atlas?.home({
        action: "error",
        message: "This home is unavailable.",
      });
      return;
    }
    const partyTrip = this.people.party.travelling();
    this.switching = source;
    this.axis.clear();
    const { name, roomId, sessionId, processId } = seat.data;
    const target = await new Client(endpoint)
      .consumeSeatReservation<WorldState>(
        { name, roomId, sessionId, ...(processId ? { processId } : {}) },
        World
      )
      .catch(() => undefined);
    if (this.switching === source) {
      this.switching = undefined;
    }
    if (this.lifetime.signal.aborted || source !== this.connection) {
      await target?.leave();
      return;
    }
    if (!target) {
      if (this.room === source) {
        if (partyTrip) {
          return;
        }
        if (name === HILL_ROOM || source.name === HILL_ROOM) {
          this.eventView?.travelError("Travel failed. Try again at the gate.");
          return;
        }
        this.atlas?.home({
          action: "error",
          message: "This home is unavailable.",
        });
      } else {
        this.connection = undefined;
        this.retryJoin();
      }
      return;
    }
    this.clearMap();
    if (partyTrip) {
      document.querySelector<HTMLDialogElement>("#options")?.close();
    }
    this.atlas?.arrived();
    this.bind(target, true, partyTrip);
  }
  private bind(room: GameRoom, arrived: boolean, partyTrip = false) {
    this.connection = room;
    let travelCue = arrived;
    const current = () =>
      this.connection === room && !this.lifetime.signal.aborted;
    const listen = <T>(type: string, handler: (value: T) => void) => {
      room.onMessage<T>(type, (value) => {
        if (current()) {
          handler(value);
        }
      });
    };
    room.reconnection.minUptime = 0;
    room.reconnection.maxRetries = 4;
    room.reconnection.maxDelay = 1800;
    room.reconnection.maxEnqueuedMessages = 0;
    listen<unknown>(PARTY, (raw) => {
      if (current()) {
        this.people.party.receive(raw);
      }
    });
    listen<unknown>(CHAT, this.chat.receive);
    listen<unknown>(SAFETY, (raw) => this.people.safety.receive(raw));
    listen<unknown>(FRIENDS, (raw) => this.people.friends.receive(raw));
    listen<unknown>(PEOPLE, (raw) => {
      if (this.room === room && !this.switching) {
        this.people.receive(raw);
      }
    });
    listen<unknown>(SIGNAL, (raw) => {
      if (this.room === room && !this.switching) {
        this.cues?.receive(raw, room.state, room.sessionId);
      }
    });
    listen<unknown>(TRANSFER, (value) => {
      this.transfer(room, value).catch(() => undefined);
    });
    listen<unknown>(HOUSEHOLD, (value) => {
      const parsed = household.safeParse(value);
      if (parsed.success) {
        this.atlas?.storage(parsed.data);
      }
    });
    listen<unknown>(HOME_REPLY, (value) => {
      const parsed = homeReply.safeParse(value);
      if (!parsed.success) {
        return;
      }
      const reply = parsed.data;
      if (
        reply.action === "error" &&
        this.eventView?.travelError(reply.message)
      ) {
        return;
      }
      if (reply.action === "info") {
        this.inventory.access(
          room.name === HOME_ROOM,
          reply.info.owner && !this.indoors
        );
      }
      if (reply.action === "door") {
        this.axis.clear();
        this.audio?.play("chime");
      }
      if (reply.action === "ended") {
        this.arrivalNotice = visitEnded;
      }
      this.atlas?.home(reply);
    });
    listen<WindowUpdate>(STREAM, (update) => {
      this.terrain?.apply(update);
      this.targetX = Number.NaN;
      position.setAttribute("data-chunks", update.keep.join(" "));
    });
    listen<unknown>(MOON_STATE, (value) => {
      const parsed = moonState.safeParse(value);
      if (parsed.success) {
        this.eventView?.encounter(parsed.data);
      }
    });
    listen<string>(TRAIL, (text) => this.eventView?.notice(text));
    listen<string>(FARMED, (err) => {
      const action = this.atlas?.farmed(err);
      if (action) {
        this.audio?.farm(action);
      }
    });
    listen<string>(ROUTED, (err) => {
      this.atlas?.routed(err);
      if (!err) {
        this.audio?.play("travel");
      }
    });
    listen<string>(TRADED, (error) => {
      const action = this.market?.reply(error);
      if (action) {
        this.audio?.trade(action);
      }
    });
    listen<unknown>(CHRONICLE, (raw) => {
      const parsed = sealBook.safeParse(raw);
      if (parsed.success) {
        this.quests?.seals(parsed.data);
      }
    });
    listen<unknown>(HILL_CREDIT, (raw) => {
      if (typeof raw === "boolean") {
        this.eventView?.credited(raw);
      }
    });
    listen<unknown>(BELL_REPLY, (value) => {
      if (value === true) {
        this.quests?.ring();
      }
    });
    listen<JournalUpdate>(JOURNAL, (update) => this.quests?.sync(update));
    listen<Inventory>(INVENTORY, (items) => {
      this.bond = items.bond ?? 0;
      this.audio?.items(items);
      this.inventory.items(items);
      this.hollow?.items(items);
      this.eventView?.items(items);
      this.quests?.items(items);
      this.market?.items(items);
      this.atlas?.items(items);
    });
    listen<unknown>(TREASURE, (item) => this.hollow?.prize(item));
    listen<string>(WORKED, (message) => {
      this.inventory.reply(message);
      if (!message) {
        this.audio?.play("craft");
      }
    });
    room.onStateChange((world) => {
      if (!current()) {
        return;
      }
      const now = performance.now();
      this.quests?.victory(world.area === "meadow" ? world.hillVictory : 0);
      this.playback.receive(world.simulationMs, now);
      this.cues?.sync(world, room.sessionId);
      for (const [id, avatar] of this.avatars) {
        const player = world.players.get(id);
        if (player) {
          avatar.record(player, world.simulationMs);
        }
      }
      const self = world.players.get(room.sessionId);
      if (self) {
        this.prediction.confirm(self, world.simulationMs, now);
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
    listen<boolean>(SAVING, (failed) => {
      notice.textContent = failed ? "Save failed · Check your connection" : "";
    });
    const resume = () => {
      if (!current()) {
        return;
      }
      connection.textContent = "";
      this.retry = 0;
      notice.textContent = this.arrivalNotice ?? "";
      if (this.arrivalNotice) {
        this.time.delayedCall(5000, () => {
          if (current() && notice.textContent === visitEnded) {
            notice.textContent = "";
          }
        });
      }
      this.arrivalNotice = undefined;
      this.room = room;
      this.cues?.resume();
      this.axis.clear();
      if (travelCue) {
        this.audio?.play("travel");
        if (partyTrip) {
          this.partyBurst();
        }
        travelCue = false;
      }
      this.lastAxis = 0;
      // Announce the connection on the first frame with working controls.
      this.online = -1;
      const self = room.state.players.get(room.sessionId);
      if (self) {
        showIcon(self);
      }
    };
    room.onStateChange.once(resume);
    room.onDrop(() => {
      if (!current()) {
        return;
      }
      this.clearMap();
      disconnected("Reconnecting…");
    });
    room.onReconnect(() => {
      if (current()) {
        room.onStateChange.once(resume);
      }
    });
    room.onLeave((code) => {
      if (!current()) {
        return;
      }
      if (this.switching === room && code === TRAVELLED) {
        this.room = undefined;
        return;
      }
      this.switching = undefined;
      this.connection = undefined;
      this.clearMap();
      if (code === EVICTED || this.arrivalNotice) {
        this.arrivalNotice = visitEnded;
        this.start();
        return;
      }
      if (code === REPLACED) {
        document.querySelector<HTMLDialogElement>("#rescue")?.close();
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
    player: { x: number; y: number },
    grounded: boolean,
    view: Avatar["motion"],
    world: WorldState,
    time: number,
    delta: number,
    insideRoom: number
  ) {
    const camera = this.cameras.main;
    const { zoom } = camera;
    const mapWidth = world.area === "home" ? HOME_WIDTH : WORLD_WIDTH;
    const mapHeight = world.area === "home" ? SPAN : ROWS * TILE;
    const height = camera.height / zoom;
    if (insideRoom) {
      const center = roomCenter(insideRoom);
      const pan = Math.max(0, 120 - camera.width / (2 * zoom));

      camera.centerOn(
        Math.min(center + pan, Math.max(center - pan, view.x)),
        ROOM_Y - Math.min(35, height * 0.19)
      );
      return;
    }
    const target = view.y - height * 0.115;
    const interior = shopAt(player);
    const underground =
      inside(player) || interior || inCrossing(player) || inForest(player);
    if (this.focus === undefined || Math.abs(this.focus - target) > 400) {
      this.focus = target;
      camera.setBounds(0, 0, mapWidth, mapHeight + (underground ? 180 : 0));
    }
    if (grounded || Math.abs(this.focus - target) > height * 0.21) {
      this.focus += (target - this.focus) * (1 - 0.78 ** (delta * 0.06));
    }
    const width = camera.width / zoom;
    const center = world.area === "home" ? yardFocus(view.x, width) : view.x;
    camera.centerOn(
      interior && width >= 160 ? shops[interior].x : center,
      this.focus
    );
    const x = Math.max(width / 2, Math.min(mapWidth - width / 2, center));
    const y = Math.max(
      height / 2,
      Math.min(mapHeight - height / 2, this.focus)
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
  }
  private avatar(
    id: string,
    local: boolean,
    player: InstanceType<typeof Player>,
    stamp: number
  ) {
    let avatar = this.avatars.get(id);
    if (!avatar) {
      avatar = new Avatar(this, local, () => this.room?.send(PET, true));
      avatar.record(player, stamp);
      this.avatars.set(id, avatar);
    }
    return avatar;
  }
  private prepareView(room: GameRoom) {
    const camera = this.cameras.main;
    const { players } = room.state;
    const self = players.get(room.sessionId);
    const insideRoom = room.state.area === "home" && self ? roomAt(self) : 0;
    if (insideRoom !== this.indoors) {
      this.indoors = insideRoom;
      camera.setBounds(0, 0, HOME_WIDTH, SPAN);
      this.focus = undefined;
      this.inventory.access(true, Boolean(this.atlas?.isOwner) && !insideRoom);
      this.axis.clear();
    }
    const zoom = insideRoom
      ? Math.max(camera.width / 374, camera.height / 296)
      : Math.max(camera.width / 408, camera.height / 352);
    if (camera.zoom !== zoom) {
      camera.setZoom(zoom);
    }
    for (const [id, image] of this.avatars) {
      const other = players.get(id);
      if (
        !other ||
        (room.state.area === "home" && roomAt(other) !== insideRoom) ||
        (self && inForest(other) !== inForest(self))
      ) {
        image.destroy();
        this.avatars.delete(id);
      }
    }

    return insideRoom;
  }
  private positionLocal(
    self: InstanceType<typeof Player>,
    view: Avatar["motion"],
    world: WorldState,
    time: number,
    playTime: number,
    insideRoom: number
  ) {
    if (!self.hp || self.dashFrom || !this.terrain?.ready(self.x, self.y)) {
      this.prediction.reset();
      view.sample(playTime);
      return self;
    }
    const pose = this.prediction.draw(
      view,
      self,
      time,
      insideRoom ? indoorGround : this.terrain.tile,
      world.area === "home" ? HOME_WIDTH : WORLD_WIDTH,
      this.bond
    );
    const foe = ROOMS[world.stage];
    if (foe && inside(self)) {
      view.x = Math.min(view.x, foe.x - 20);
    }
    if (inCrossing(self)) {
      view.x = limitCrossing(view.x, world.crossing);
    }
    if (inForest(self)) {
      view.x = this.eventView?.limit(view.x) ?? view.x;
    }
    return pose;
  }
  override update(time: number, delta: number) {
    const { room } = this;
    if (!room) {
      return;
    }
    const { players } = room.state;
    const self = players.get(room.sessionId);
    const camera = this.cameras.main;
    const insideRoom = this.prepareView(room);
    const playTime = this.playback.at(time);
    this.move(room, time);
    this.placed.length = 0;
    if (self) {
      if (
        self.x !== this.targetX ||
        self.y !== this.targetY ||
        self.grounded !== this.targetGrounded
      ) {
        coordinates(self);
        this.targetX = self.x;
        this.targetY = self.y;
        this.targetGrounded = self.grounded;
        this.inventory.target(
          room.state.area !== "meadow" || shopAt(self) || inForest(self)
            ? undefined
            : this.terrain?.target(self)
        );
      }
      const local = this.avatar(
        room.sessionId,
        true,
        self,
        room.state.simulationMs
      );
      const view = local.motion;
      const pose = this.positionLocal(
        self,
        view,
        room.state,
        time,
        playTime,
        insideRoom
      );
      this.audio?.footsteps(view.x, pose, self.hp);
      this.follow(
        self,
        pose.grounded,
        view,
        room.state,
        time,
        delta,
        insideRoom
      );
      this.combat?.draw(room.state, self, time, playTime);
      if (room.state.area === "meadow") {
        this.lighting(room.state, nearLamp(self));
        this.hollow?.draw(room.state, self, time);
        this.market?.draw(self, time);
      }
      this.quests?.draw(
        self,
        time,
        this.placed,
        room.state.skyline,
        room.state.stage,
        room.state.area !== "meadow"
      );
      this.atlas?.draw(room.state, self, time);
      this.eventView?.draw(self, time, view, room.state);

      if (players.size !== this.online) {
        this.online = players.size;
        status.textContent = `${players.size} online`;
      }
      local.sync(self, camera, this.placed, playTime, pose);
    }
    players.forEach((player, id) => {
      if (
        id !== room.sessionId &&
        self &&
        inForest(player) === inForest(self) &&
        (room.state.area !== "home" || roomAt(player) === insideRoom)
      ) {
        const other = this.avatar(id, false, player, room.state.simulationMs);
        other.motion.sample(
          playTime,
          player.grounded && !player.dashFrom && player.hp > 0
        );
        other.sync(player, camera, this.placed, playTime);
      }
    });
  }
  private move(room: GameRoom, time: number) {
    const value = this.switching === room ? 0 : this.axis.read();
    // After travel, a dash or a suspended tab, re-anchor a still-held direction.
    const refresh = value !== 0 && time - this.lastSent >= 100;
    if (
      value !== this.lastAxis ||
      this.leap ||
      (refresh && this.prediction.direction !== value)
    ) {
      room.send(MOVE, this.prediction.input(value, this.leap, time));
      this.lastSent = time;
      this.lastAxis = value;
      this.leap = false;
    } else if (refresh) {
      room.send(MOVE, value);
      this.lastSent = time;
    }
  }
}

// Software WebGL can miss entire frames even when the scene update takes
// under 1 ms. Keep Phaser AUTO on real GPUs and when the driver is unknown.
const softwareDriver = /swiftshader|llvmpipe|softpipe/iu;
function rendererType() {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { failIfMajorPerformanceCaveat: true });
  if (!gl) {
    return Phaser.CANVAS;
  }
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const driver: unknown = info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return typeof driver === "string" && softwareDriver.test(driver)
    ? Phaser.CANVAS
    : Phaser.AUTO;
}

// The install prompt can arrive while the player is still on the title screen.
const displayLifetime = new AbortController();
displayOptions(displayLifetime.signal);
import.meta.hot?.dispose(() => displayLifetime.abort());

opening(endpoint, () => {
  const game = new Phaser.Game({
    type: rendererType(),
    parent: "game",
    pixelArt: true,
    failIfMajorPerformanceCaveat: true,
    scale: { mode: Phaser.Scale.RESIZE },
    scene: MeadowScene,
  });

  import.meta.hot?.dispose(() => game.destroy(true));
});
