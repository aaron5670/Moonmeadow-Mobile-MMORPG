import type { AuthContext, Client } from "@colyseus/core";
import { Room, ServerError } from "@colyseus/core";
import type {
  Direction,
  HomeIntent,
  Inventory,
  WorldState,
} from "@rpg/protocol";
import {
  ATTACK,
  advance,
  animateMovement,
  CHAT,
  DOOR,
  doorIntent,
  EVICTED,
  FARM,
  FARMED,
  FRIENDS,
  farmIntent,
  followFox,
  foodSeconds,
  HOME,
  HOME_WIDTH,
  HOME_X,
  HOME_Y,
  HOUSEHOLD,
  homeIntent,
  INVENTORY,
  indoorGround,
  JOURNAL,
  JUMP,
  jump,
  MOVE,
  PARTY,
  PEOPLE,
  PET,
  Player,
  Plot,
  READY,
  REPLACED,
  ROOM_Y,
  roomAt,
  roomCenter,
  SAFETY,
  SIGNAL,
  STEP_MS,
  STREAM,
  standingTile,
  TRAVELLED,
  villagers,
  WORK,
  WORKED,
  World,
  workIntent,
} from "@rpg/protocol";
import { z } from "zod";
import { clearing, clearingSky, ground } from "./clearing.ts";
import { contents, displayCottage } from "./cottage.ts";
import type { GardenData } from "./farm.ts";
import { cultivate, furnish } from "./farm.ts";
import type { HomeRecord } from "./home-storage.ts";
import type { Departure, Housing, Journey } from "./housing.ts";
import { reject, reply, unavailable } from "./housing.ts";
import { dayTick } from "./life.ts";
import { acceptMove } from "./physics.ts";

interface Resident {
  axis: Direction;
  cancelHold: (() => void) | undefined;
  client: Client;
  connected: boolean;
  expires: number;
  happyUntil: number;
  nextFarm: number;
  nextRoute: number;
  nextSettings: number;
  player: InstanceType<typeof Player>;
  ready: boolean;
  retire: () => Promise<void>;
  revoked: boolean;
  stride: number;
  task: Promise<void> | undefined;
  trip: Journey;
  vy: number;
}

function arrive(trip: Journey, spawn: number) {
  const { account, hp, meal, fedUntil } = trip;
  return new Player({
    ...account.look,
    ...account.profile,
    hp,
    meal,
    fedUntil,
    x: spawn,
    y: HOME_Y,
    grounded: true,
    left: false,
    frame: 0,
    foxX: spawn - 18,
    foxY: HOME_Y,
    foxRest: false,
    happy: false,
    xp: account.xp,
    laureate: villagers.every((id) => account.journal[id] === "done"),
    edge: account.inventory.edge ?? 0,
    lining: account.inventory.lining ?? 0,
    swing: 0,
    attackId: 0,
    dashFrom: 0,
    impactX: 0,
    impactY: 0,
    moveId: 0,
    vy: 0,
    healWait: 0,
  });
}
function unpack(resident: Resident): Journey {
  return {
    ...resident.trip,
    meal: resident.player.meal,
    fedUntil: resident.player.fedUntil,
  };
}

export function homeRoom(housing: Housing) {
  return class Homestead extends Room<{ state: WorldState }> {
    override state = new World({
      area: "home",
      lights: 0,
      revision: 0,
      tick: dayTick(Date.now()),
      simulationMs: 0,
      crossing: 0,
      hillPhase: "quiet",
      hillWave: "",
      hillHp: 0,
      hillMax: 0,
      hillLit: false,
      hillVictory: 0,
      epoch: Math.floor(Date.now() / 1000),
      skyline: clearingSky,
      stage: 0,
      foeHp: 0,
      tell: "",
      aim: 0,
      pulse: 0,
    });
    override maxClients = 8;
    override maxMessagesPerSecond = 30;

    override seatReservationTimeout = 10;

    private readonly residents = new Map<string, Resident>();
    private record: HomeRecord | undefined;

    // Client matchmaking (including by ID) cannot reserve here. The server issues seats
    // directly without auth data, so instance auth validates the actual socket cookie.
    static override onAuth() {
      return Promise.resolve(false);
    }
    override onAuth(_client: Client, _options: unknown, context: AuthContext) {
      if (!this.record) {
        return Promise.resolve(false);
      }
      return housing.authenticate(context.headers).catch(() => false);
    }
    override async onCreate(options: unknown) {
      const { id } = z.object({ id: z.uuid() }).parse(options);
      await this.setPrivate(true);
      this.record = await housing.store.get(id);
      if (!this.record) {
        throw new ServerError(403, unavailable);
      }
      this.publish(this.record);
      housing.evictions.set(this.roomId, (visitor) =>
        this.evictVisitors(visitor)
      );
      this.onMessage(PARTY, (client, raw: unknown) =>
        housing.parties.receive(housing.identity(client.sessionId), client, raw)
      );
      this.onMessage(FRIENDS, (client, raw: unknown) =>
        housing.friends.receive(
          this.state,
          client,
          this.residents.get(client.sessionId)?.trip.account,
          raw
        )
      );
      this.onMessage(PEOPLE, (client, raw: unknown) =>
        housing.people.receive(
          this.state,
          client,
          this.residents.get(client.sessionId)?.trip.account,
          raw,
          this.record
        )
      );
      this.onMessage(CHAT, (client, raw: unknown) =>
        housing.chat?.receive(client, raw)
      );
      this.onMessage(SAFETY, (client, raw: unknown) =>
        housing.moderation?.receive(
          housing.identity(client.sessionId),
          client,
          raw
        )
      );
      this.onMessage(SIGNAL, (client, raw: unknown) =>
        housing.signals.relay(
          this.state,
          this.residents,
          client,
          this.residents.get(client.sessionId)?.trip.account.id,
          raw
        )
      );
      this.onMessage(READY, (client, raw: unknown) => {
        const resident = this.residents.get(client.sessionId);
        if (resident?.connected && !resident.ready && raw === true) {
          this.sync(resident);
        }
      });
      this.onMessage(MOVE, (client, raw: unknown) => {
        const actor = this.residents.get(client.sessionId);
        if (actor?.connected && actor.player.hp) {
          acceptMove(actor, raw, this.clock.elapsedTime);
        }
      });
      this.onMessage(JUMP, (client, raw: unknown) => {
        const actor = this.residents.get(client.sessionId);
        if (actor?.connected && raw === true) {
          jump(actor);
        }
      });
      this.onMessage(PET, (client, raw: unknown) => {
        const actor = this.residents.get(client.sessionId);
        if (
          actor?.connected &&
          raw === true &&
          actor.player.foxRest &&
          actor.happyUntil <= this.clock.elapsedTime
        ) {
          actor.happyUntil = this.clock.elapsedTime + 1800;
        }
      });
      this.onMessage(ATTACK, () => undefined);
      this.onMessage(HOME, (client, raw: unknown) => this.home(client, raw));
      this.onMessage(DOOR, (client, raw: unknown) => this.door(client, raw));
      this.onMessage(FARM, (client, raw: unknown) =>
        this.change(client, raw, false)
      );
      this.onMessage(WORK, (client, raw: unknown) =>
        this.change(client, raw, true)
      );
      this.setTimestep((dt) => {
        this.step(dt);
        this.state.simulationMs = this.clock.elapsedTime;
        this.broadcastPatch();
      }, STEP_MS);
      // Disable the independent patch timer after installing the simulation clock.
      this.patchRate = null;
    }
    private step(dt: number) {
      const now = Date.now();
      this.state.tick = dayTick(now);
      this.state.epoch = Math.floor(now / 1000);
      for (const actor of this.residents.values()) {
        if (!actor.connected) {
          continue;
        }
        const old = actor.player.x;
        if (actor.player.meal && actor.player.fedUntil <= this.state.epoch) {
          actor.player.meal = "";
          actor.player.fedUntil = 0;
        }
        const terrain = roomAt(actor.player) ? indoorGround : ground;
        advance(
          actor,
          this.clock.elapsedTime < actor.expires ? actor.axis : 0,
          dt,
          terrain,
          HOME_WIDTH
        );
        actor.player.vy = actor.vy;
        animateMovement(actor, old, this.clock.elapsedTime);
        followFox(actor.player, terrain, dt, old, HOME_WIDTH);
        actor.player.happy = this.clock.elapsedTime < actor.happyUntil;
      }
    }
    private publish(home: HomeRecord) {
      const { buildings, cottage, ...yard } = home.garden;
      const garden = { ...yard, ...displayCottage(cottage) };
      const previous = this.state.gardens.get("yard");
      if (previous) {
        Object.assign(previous, garden, { revision: home.revision });
      } else {
        this.state.gardens.set(
          "yard",
          new Plot({ ...garden, revision: home.revision })
        );
      }
      const base = standingTile({ x: 0, y: HOME_Y });
      for (const key of this.state.buildings.keys()) {
        if (!buildings[Number(key) - base]) {
          this.state.buildings.delete(key);
        }
      }
      for (const [column, item] of Object.entries(buildings)) {
        this.state.buildings.set(String(base + Number(column)), item);
      }
    }
    private info(actor: Resident) {
      const home = this.record;
      if (home) {
        reply(actor.client, {
          action: "info",
          info: {
            owner: home.owner === actor.trip.account.id,
            visibility: home.visibility,
            motif: home.motif,
          },
        });
      }
    }
    private sync(actor: Resident) {
      housing.chat?.enable(actor.client);
      housing.parties.sync(actor.trip.account.id, actor.client);
      housing.friends.bind(actor.trip.account.id, actor.client);
      actor.ready = true;
      housing.resume(actor.trip.account.id);
      this.info(actor);
      this.sendHousehold(actor);
      actor.client.send(INVENTORY, actor.trip.account.inventory);
      actor.client.send(JOURNAL, { book: actor.trip.account.journal });
      actor.client.send(STREAM, clearing);
    }
    override async onJoin(client: Client, _options: unknown, auth: unknown) {
      const home = this.record;
      if (!home || typeof auth !== "string") {
        throw new ServerError(403, unavailable);
      }
      await housing.serial(home.id, async () => {
        const fresh = await housing.store.get(home.id);
        if (!fresh || fresh.accessRevision !== home.accessRevision) {
          throw new ServerError(403, unavailable);
        }
        await housing.accept(
          client,
          auth,
          this.roomId,
          home,
          (trip) => () => this.enter(client, home, trip)
        );
      });
    }
    private enter(client: Client, home: HomeRecord, trip: Journey) {
      const taken = new Set(
        Array.from(this.residents.values(), (item) => item.player.x)
      );
      const offset =
        home.owner === trip.account.id
          ? -64
          : ([-32, 0, 32, 64, 96, -96, 128].find(
              (delta) => !taken.has(HOME_X + delta)
            ) ?? 0);

      const actor: Resident = {
        client,
        trip,
        player: arrive(trip, HOME_X + offset),
        axis: 0,
        expires: 0,
        happyUntil: 0,
        vy: 0,
        stride: 0,
        nextSettings: 0,
        nextRoute: trip.routeAt - Date.now() + this.clock.elapsedTime,
        nextFarm: 0,
        connected: true,
        ready: false,
        task: undefined,
        revoked: false,
        cancelHold: undefined,
        retire: async () => {
          const active = actor.connected;
          this.remove(actor, home);
          if (active) {
            actor.client.leave(REPLACED);
          }
          await actor.task;
          housing.remember(actor.trip.account);
        },
      };
      this.bind(actor, home, client);
      this.residents.set(client.sessionId, actor);
      this.state.players.set(client.sessionId, actor.player);
      return actor.retire;
    }
    private remove(actor: Resident, home: HomeRecord) {
      actor.connected = false;
      housing.unbind(actor.client);
      const id = actor.client.sessionId;
      this.residents.delete(id);
      this.state.players.delete(id);
      housing.left(home.id, id);
      actor.cancelHold?.();
    }
    private home(client: Client, raw: unknown) {
      const actor = this.residents.get(client.sessionId);
      const intent = homeIntent.safeParse(raw);
      const home = this.record;
      if (!(actor?.connected && home && intent.success) || actor.task) {
        reject(client);
        return;
      }
      const { account } = actor.trip;
      if (intent.data.action === "settings") {
        if (
          account.id !== home.owner ||
          this.clock.elapsedTime < actor.nextSettings
        ) {
          reject(client);
          return;
        }
        actor.nextSettings = this.clock.elapsedTime + 1000;
        actor.task = this.settings(home, actor, intent.data)
          .catch(() => reject(client, "Home settings could not be saved."))
          .finally(() => {
            actor.task = undefined;
          });
        return;
      }
      if (
        intent.data.action !== "return" ||
        actor.nextRoute > this.clock.elapsedTime
      ) {
        reject(client);
        return;
      }
      housing
        .request(this.departure(actor, home, client), intent.data)
        .catch(() => reject(client));
    }
    private bind(actor: Resident, home: HomeRecord, client: Client) {
      housing.bind(client, actor.trip.account, this.state, (destination) => {
        if (
          destination !== "walk" ||
          actor.nextRoute > this.clock.elapsedTime
        ) {
          return;
        }
        return this.departure(actor, home, client);
      });
    }
    private departure(
      actor: Resident,
      home: HomeRecord,
      client: Client
    ): Departure {
      actor.nextRoute = this.clock.elapsedTime + 350;
      actor.trip.routeAt = Date.now() + 350;
      return {
        account: actor.trip.account,
        client,
        retire: actor.retire,
        ready: () =>
          actor.connected &&
          !actor.revoked &&
          actor.client === client &&
          !actor.task &&
          actor.player.grounded,
        prepare: () => Promise.resolve(() => unpack(actor)),
        finish: () => {
          this.remove(actor, home);
          client.leave(TRAVELLED);
        },
      };
    }
    private evictVisitors(visitor?: string) {
      for (const actor of this.residents.values()) {
        if (
          actor.trip.account.id === this.record?.owner ||
          (visitor && actor.trip.account.id !== visitor)
        ) {
          continue;
        }
        actor.revoked = true;
        housing.recover(unpack(actor));
        this.state.players.delete(actor.client.sessionId);
        if (actor.connected) {
          actor.connected = false;
          reply(actor.client, { action: "ended" });
          actor.client.leave(EVICTED);
        } else {
          actor.cancelHold?.();
        }
      }
    }
    private settings(
      home: HomeRecord,
      owner: Resident,
      intent: Extract<HomeIntent, { action: "settings" }>
    ) {
      return housing.serial(home.id, async () => {
        const next = {
          ...home,
          visibility: intent.visibility,
          motif: intent.motif,
        };
        if (!(await housing.store.settings(owner.trip.account, next))) {
          reject(owner.client, "Home settings could not be saved.");
          return;
        }
        home.visibility = next.visibility;
        home.motif = next.motif;
        home.accessRevision += 1;
        if (home.visibility === "private") {
          housing.hide(home.id);
          this.evictVisitors();
        }
        this.info(owner);
      });
    }
    private sendHousehold(actor: Resident) {
      if (this.record?.owner === actor.trip.account.id) {
        actor.client.send(HOUSEHOLD, contents(this.record.garden.cottage));
      }
    }
    private door(client: Client, raw: unknown) {
      const actor = this.residents.get(client.sessionId);
      const home = this.record;
      if (
        !(actor?.connected && home) ||
        actor.task ||
        actor.nextRoute > this.clock.elapsedTime
      ) {
        reject(client, "Wait a moment before changing rooms.");
        return;
      }
      actor.nextRoute = this.clock.elapsedTime + 350;
      const intent = doorIntent.safeParse(raw);
      const { player } = actor;
      if (
        !(intent.success && player.hp && player.grounded) ||
        intent.data.from !== roomAt(player) ||
        intent.data.to > home.garden.cottage.rooms.length ||
        intent.data.from === intent.data.to
      ) {
        reject(client, "That room is unavailable.");
        return;
      }
      const { to, from } = intent.data;
      if (!from && (to !== 1 || Math.abs(player.x - HOME_X) > 144)) {
        reject(client, "Stand beside the cottage first.");
        return;
      }
      const center = to ? roomCenter(to) : HOME_X - 10;
      const y = to ? ROOM_Y : HOME_Y;
      const x =
        home.owner === actor.trip.account.id
          ? center
          : visitorSpot(this.residents, center, to);
      actor.axis = 0;
      actor.expires = 0;
      actor.vy = 0;
      actor.stride = 0;
      Object.assign(player, { x, y, foxX: x - 13, foxY: y, frame: 0 });
      reply(client, { action: "door" });
    }
    private change(client: Client, raw: unknown, building: boolean) {
      const actor = this.residents.get(client.sessionId);
      const home = this.record;
      const channel = building ? WORKED : FARMED;
      if (!(actor?.connected && home) || actor.trip.account.id !== home.owner) {
        client.send(channel, "Only the owner can tend this farm.");
        return;
      }
      if (actor.task || this.clock.elapsedTime < actor.nextFarm) {
        client.send(channel, "Try again in a moment.");
        return;
      }
      actor.nextFarm = this.clock.elapsedTime + (building ? 250 : 200);
      if (
        !(actor.player.grounded && actor.player.hp) ||
        (building && roomAt(actor.player)) ||
        (!(building || roomAt(actor.player)) &&
          Math.abs(actor.player.x - HOME_X) > 144)
      ) {
        client.send(channel, "Stand beside the cottage first.");
        return;
      }
      const result = propose(home, actor, raw, building);
      if (typeof result === "string") {
        client.send(channel, result);
        return;
      }
      actor.task = this.commit(home, actor, result)
        .then((saved) => {
          if (actor.connected) {
            if (saved) {
              client.send(INVENTORY, actor.trip.account.inventory);
              this.sendHousehold(actor);
            }
            client.send(
              channel,
              saved ? "" : "Farm save rejected. Reconnect and try again."
            );
          }
        })
        .catch(() => client.send(channel, "Farm save failed. Try again."))
        .finally(() => {
          actor.task = undefined;
        });
    }
    private async commit(
      home: HomeRecord,
      actor: Resident,
      result: { garden: GardenData; bag: Inventory; meal: string }
    ) {
      const { account } = actor.trip;
      if (
        !(await housing.store.save(account, account.inventory, result.bag, {
          ...home,
          garden: result.garden,
        }))
      ) {
        return false;
      }
      account.inventory = result.bag;
      home.garden = result.garden;
      home.revision += 1;
      if (result.meal) {
        actor.player.meal = result.meal;
        actor.player.fedUntil = Math.floor(Date.now() / 1000) + foodSeconds;
      }
      this.publish(home);
      return true;
    }
    override onDrop(client: Client) {
      const actor = this.residents.get(client.sessionId);
      if (!actor?.connected) {
        return;
      }
      housing.parties.drop(client);
      housing.friends.unbind(actor.trip.account.id, client);
      actor.connected = false;
      actor.axis = 0;
      this.state.players.delete(client.sessionId);
      const hold = this.allowReconnection(client, 12);
      actor.cancelHold = () => hold.reject?.();
      hold.catch(() => undefined);
    }
    override async onReconnect(client: Client) {
      const actor = this.residents.get(client.sessionId);
      const home = this.record;
      if (!(actor && home)) {
        client.leave(EVICTED);
        return;
      }
      await housing
        .serial(home.id, async () => {
          const current = await housing.store.get(home.id);
          const valid = await housing.valid(actor.trip.account);
          if (!valid || this.residents.get(client.sessionId) !== actor) {
            client.leave(REPLACED);
            return;
          }
          if (
            !current ||
            actor.revoked ||
            housing.store.blocks.denied(current.owner, actor.trip.account.id) ||
            (current.owner !== actor.trip.account.id &&
              current.visibility !== "public")
          ) {
            client.leave(EVICTED);
            return;
          }
          actor.client = client;
          this.bind(actor, home, client);
          actor.connected = true;
          actor.cancelHold = undefined;
          this.state.players.set(client.sessionId, actor.player);
          this.sync(actor);
        })
        .catch(() => client.leave(EVICTED));
    }
    override async onLeave(client: Client) {
      const actor = this.residents.get(client.sessionId);
      if (!actor) {
        return;
      }
      actor.connected = false;
      await housing.sessions.leave(actor.trip.account.id, actor.retire);
    }
    override onDispose() {
      if (this.record) {
        housing.dispose(this.record.id, this.roomId);
      }
    }
  };
}

function visitorSpot(
  residents: Map<string, Resident>,
  center: number,
  room: number
) {
  const taken = Array.from(residents.values(), ({ player }) => player).filter(
    (player) => roomAt(player) === room
  );
  for (const offset of [-24, 24, -48, 48, -72, 72, 96]) {
    const x = center + offset;
    if (taken.every((player) => Math.abs(player.x - x) >= 18)) {
      return x;
    }
  }
  return center - 24;
}
function propose(
  home: HomeRecord,
  actor: Resident,
  raw: unknown,
  building: boolean
) {
  const { account } = actor.trip;
  const { garden } = home;
  if (building) {
    const work = workIntent.safeParse(raw);
    if (
      !work.success ||
      work.data.action === "equip" ||
      work.data.action === "upgrade"
    ) {
      return "Use equipment in the meadow.";
    }
    const result = furnish(
      garden,
      account.inventory,
      work.data,
      actor.player.x,
      account.id
    );
    return typeof result === "string" ? result : { ...result, meal: "" };
  }
  const intent = farmIntent.safeParse(raw);
  if (!intent.success) {
    return "Try again in a moment.";
  }
  if (("room" in intent.data ? intent.data.room : 0) !== roomAt(actor.player)) {
    return "Go to the right room first.";
  }
  if ("revision" in intent.data && intent.data.revision !== home.revision) {
    return "Your home has changed. Try again.";
  }
  const meal = intent.data.action === "eat" ? intent.data.item : "";
  if (meal && actor.player.meal) {
    return "Finish your current meal first.";
  }
  const result = cultivate(
    garden,
    account.inventory,
    intent.data,
    Math.floor(Date.now() / 1000)
  );
  return typeof result === "string" ? result : { ...result, meal };
}
