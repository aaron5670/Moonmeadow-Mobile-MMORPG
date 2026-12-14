import type { AuthContext, Client } from "@colyseus/core";
import { Room, ServerError } from "@colyseus/core";
import type {
  Direction,
  Inventory,
  MoonState,
  Work,
  WorldState,
} from "@rpg/protocol";
import {
  ATTACK,
  advance,
  animateMovement,
  BELL_REPLY,
  blankJournal,
  byHillGate,
  CHAT,
  CHRONICLE,
  COLUMNS,
  CROSSING,
  chestAt,
  crossingIntent,
  DRESS,
  DRESSED,
  ELITE_XP,
  FARM,
  FARMED,
  FRIENDS,
  followFox,
  GATHER,
  gatheringIntent,
  guides,
  HEAL,
  HILL_BELL,
  HILL_CREDIT,
  HILL_LIGHT,
  HOLLOW,
  HOME,
  hill,
  homeIntent,
  INVENTORY,
  inCrossing,
  inForest,
  inside,
  JOURNAL,
  JUMP,
  jump,
  LAMP,
  lampOn,
  limitCrossing,
  MOON_STATE,
  MOONFALL,
  MOVE,
  maxHealth,
  moonIntent,
  nearLamp,
  PARTY,
  PEOPLE,
  PET,
  Player,
  profile,
  QUEST,
  quietMoon,
  READY,
  REPLACED,
  ROUTE,
  ROUTED,
  SAFETY,
  SAVING,
  SIGNAL,
  SLIME_XP,
  STEP_MS,
  STREAM,
  sealRequest,
  spans,
  standingTile,
  starter,
  surfaceY,
  TILE,
  TRADE,
  TRADED,
  TRAIL,
  TRAVELLED,
  TREASURE,
  tradeIntent,
  WALK_X,
  WORK,
  WORKED,
  WORLD_WIDTH,
  World,
  workIntent,
} from "@rpg/protocol";
import { z } from "zod";
import { defaults } from "./character.ts";
import { Regions } from "./chunks.ts";
import { cancelAttack, combat, fighter, hurt } from "./combat.ts";
import type { Crossing } from "./crossing.ts";
import { gathering } from "./gathering.ts";
import type { HillNews } from "./guardian.ts";
import { Guardian } from "./guardian.ts";
import { barrier, carve, travel } from "./hollow.ts";
import type { Departure, Housing, Journey } from "./housing.ts";
import { reject } from "./housing.ts";
import { dayTick, habitats } from "./life.ts";
import { applyPurchase, doorway, exchange } from "./market.ts";
import { Moonfall } from "./moonfall.ts";
import type { Body } from "./physics.ts";
import { acceptMove } from "./physics.ts";
import { train } from "./progression.ts";
import { adventures } from "./quests.ts";
import { ride, skyline } from "./routes.ts";
import type { Runtime } from "./runtime.ts";
import { checkpoint, safe } from "./saves.ts";
import type { Point, Store } from "./storage.ts";
import { Subscription } from "./subscription.ts";
import { colliders, generate, hillTerrain, worldSeed } from "./terrain.ts";
import { workshop } from "./workshop.ts";

type Account = Awaited<ReturnType<Store["claim"]>>;
interface Actor extends Body {
  account: Account | undefined;
  axis: Direction;
  client: Client;
  connected: boolean;
  credit: boolean;

  expires: number;
  happyUntil: number;
  inventory: Inventory;
  inventoryTask: Promise<void> | undefined;
  nextBook: number;
  nextGate: number;
  nextGather: number;

  nextList: number;
  nextPickup: number;
  nextPin: number;
  nextPotion: number;
  nextRead: number;
  nextRoute: number;
  nextTrade: number;
  nextWork: Record<Work["action"], number>;
  outside: Point | undefined;
  quests: ReturnType<typeof adventures>;
  retire: () => Promise<void>;
  save: ReturnType<typeof checkpoint> | undefined;
  sentMoon: MoonState;
  slot: number;
  stride: number;
  subscription: Subscription | undefined;
  timers: ReturnType<typeof fighter>;
}

export class Meadow extends Room<{ state: WorldState }> {
  override state = new World({
    lights: 3,
    revision: 0,
    tick: 0,
    simulationMs: 0,
    crossing: 0,
    hillPhase: "quiet",
    hillWave: "",
    hillHp: 0,
    hillMax: 0,
    hillLit: false,
    hillVictory: 0,
    stage: 0,
    foeHp: 0,
    tell: "",
    aim: 0,
    pulse: 0,
    epoch: 0,
    skyline: "",
    area: "meadow",
  });
  override maxClients = 32;
  override maxMessagesPerSecond = 30;

  private readonly bodies = new Map<string, Actor>();
  private readonly level;
  private readonly regions;
  private readonly terrain;
  private readonly combat;
  private readonly housing: Housing;
  private readonly game: Runtime | undefined;
  private nextLight = 0;
  private harvestVersion = -1;
  private readonly harvest;
  private readonly workshop;
  private buildVersion = -1;

  protected readonly guardian: Guardian | undefined;
  private readonly news: HillNews;
  private readonly crossing: Crossing;
  constructor(
    game: Runtime | undefined,
    housing: Housing,
    crossing: Crossing,
    news: HillNews,
    area: "meadow" | "hill" = "meadow"
  ) {
    super();
    this.news = news;
    if (area === "hill") {
      this.guardian = new Guardian(this.state, news.chronicle);
      news.site = this.guardian;
    }
    this.state.area = area;
    this.crossing = crossing;
    this.state.crossing = crossing.revision;
    this.game = game;
    this.housing = housing;
    this.level =
      area === "hill"
        ? hillTerrain()
        : carve(game?.store.level ?? generate(worldSeed));
    this.workshop = game?.workshop ?? workshop(this.level);
    this.harvest = game?.gathering ?? gathering(this.level.props);
    this.regions = new Regions(this.level);
    this.terrain = colliders(this.level.tiles);
    this.state.skyline = skyline(this.terrain);
    this.combat = combat(this.state, this.terrain, this.guardian);
  }
  override onCreate() {
    this.onMessage(PARTY, (client, raw: unknown) =>
      this.housing.parties.receive(
        this.housing.identity(client.sessionId),
        client,
        raw
      )
    );
    this.onMessage(FRIENDS, (client, raw: unknown) =>
      this.housing.friends.receive(
        this.state,
        client,
        this.bodies.get(client.sessionId)?.account,
        raw
      )
    );
    this.onMessage(PEOPLE, (client, raw: unknown) =>
      this.housing.people.receive(
        this.state,
        client,
        this.bodies.get(client.sessionId)?.account,
        raw
      )
    );
    this.onMessage(CHAT, (client, raw: unknown) =>
      this.housing.chat?.receive(client, raw)
    );
    this.onMessage(SAFETY, (client, raw: unknown) =>
      this.housing.moderation?.receive(
        this.housing.identity(client.sessionId),
        client,
        raw
      )
    );
    this.onMessage(SIGNAL, (client, raw: unknown) =>
      this.housing.signals.relay(
        this.state,
        this.bodies,
        client,
        this.bodies.get(client.sessionId)?.account?.id,
        raw
      )
    );
    if (this.state.area === "meadow") {
      habitats(this.state, this.terrain);
    }
    this.onMessage(CHRONICLE, (client, raw: unknown) => this.seal(client, raw));
    for (const action of [HILL_BELL, HILL_LIGHT]) {
      this.onMessage(action, (client, raw: unknown) => {
        const body = this.bodies.get(client.sessionId);
        const now = this.clock.elapsedTime;
        if (
          raw === true &&
          this.guardian &&
          body?.connected &&
          now >= body.nextGate
        ) {
          body.nextGate = now + 300;
          if (action === HILL_BELL) {
            this.guardian.ring(body.player, now);
          } else {
            this.guardian.light(body.player);
          }
        }
      });
    }
    this.onMessage(CROSSING, (client, raw: unknown) =>
      this.contribute(client, raw)
    );
    this.onMessage(MOONFALL, (client, raw: unknown) => this.trail(client, raw));
    this.onMessage(FARM, (client) =>
      client.send(FARMED, "Travel to your homestead first.")
    );
    this.onMessage(HOME, (client, raw: unknown) => this.home(client, raw));
    this.onMessage(ROUTE, (client, raw: unknown) => {
      const body = this.bodies.get(client.sessionId);
      if (!body?.connected) {
        return;
      }
      const now = this.clock.elapsedTime;
      if (
        this.state.area === "hill" ||
        body.inventoryTask ||
        body.outside ||
        now < body.nextRoute
      ) {
        client.send(ROUTED, "Wait a moment before travelling.");
        return;
      }
      body.nextRoute = now + 350;
      client.send(
        ROUTED,
        ride(
          body,
          raw,
          this.state.skyline,
          Boolean(body.inventory.echo) && body.inventory.built === spans
        )
      );
    });
    this.onMessage(TRADE, (client, raw: unknown) => this.trade(client, raw));
    this.onMessage(QUEST, (client, raw: unknown) => {
      const body = this.bodies.get(client.sessionId);
      if (body?.connected) {
        body.quests.act(
          raw,
          body.inventory,
          this.clock.elapsedTime,
          this.state.stage,
          this.state.hillVictory
        );
      }
    });
    this.onMessage(HOLLOW, (client, raw: unknown) => this.explore(client, raw));
    for (const action of [ATTACK, HEAL] as const) {
      this.onMessage(action, (client, raw: unknown) => {
        const body = this.bodies.get(client.sessionId);
        if (body?.connected && raw === true) {
          this.combat[action](body.player, body.timers, this.clock.elapsedTime);
        }
      });
    }
    this.state.tick = dayTick(Date.now());
    this.onMessage(PET, (client, raw: unknown) => {
      const body = this.bodies.get(client.sessionId);
      if (
        raw === true &&
        body?.connected &&
        body.player.hp &&
        body.player.foxRest &&
        this.clock.elapsedTime >= body.happyUntil
      ) {
        body.happyUntil = this.clock.elapsedTime + 1800;
        body.player.happy = true;
      }
    });
    this.onMessage(WORK, (client, raw: unknown) => this.work(client, raw));
    this.onMessage(GATHER, (client, raw: unknown) => this.gather(client, raw));
    this.onMessage(DRESS, (client) =>
      client.send(DRESSED, "Character setup is permanent.")
    );
    this.onMessage(LAMP, (client, raw: unknown) => this.light(client, raw));
    this.onMessage(READY, (client, raw: unknown) => {
      const body = this.bodies.get(client.sessionId);
      if (body && raw === true && !body.subscription) {
        if (body.account) {
          this.housing.chat?.enable(client);
          this.housing.parties.sync(body.account.id, client);
          this.housing.friends.bind(body.account.id, client);
        }
        body.subscription = new Subscription();
        body.quests.sync();
        client.send(INVENTORY, body.inventory);
        this.homeInfo(body);
      }
    });
    this.onMessage(MOVE, (client, raw: unknown) => {
      const actor = this.bodies.get(client.sessionId);
      if (!actor) {
        return;
      }
      if (
        actor.connected &&
        actor.player.hp &&
        acceptMove(actor, raw, this.clock.elapsedTime)
      ) {
        actor.quests.jumped(this.clock.elapsedTime);
      }
    });
    this.onMessage(JUMP, (client, raw: unknown) => {
      const body = this.bodies.get(client.sessionId);
      if (
        body?.connected &&
        body.player.hp &&
        body.player.grounded &&
        raw === true
      ) {
        jump(body);
        body.quests.jumped(this.clock.elapsedTime);
      }
    });
    this.clock.setInterval(() => {
      for (const body of this.bodies.values()) {
        body.save?.flush().catch(() => Meadow.warn(body, true));
      }
    }, 3000);
    this.setTimestep((dt) => {
      this.step(dt);
      this.state.simulationMs = this.clock.elapsedTime;
      this.broadcastPatch();
    }, STEP_MS);
    // Disable the independent patch timer after installing the simulation clock.
    this.patchRate = null;
  }
  private seal(client: Client, raw: unknown) {
    const body = this.bodies.get(client.sessionId);
    const account = body?.account;
    const intent = sealRequest.safeParse(raw);
    const now = this.clock.elapsedTime;
    if (
      !(body?.connected && account) ||
      this.state.area !== "meadow" ||
      !intent.success ||
      body.inventoryTask
    ) {
      return;
    }
    const { chronicle } = this.news;
    const event = intent.data;
    const read = event === "read";
    if (read) {
      if (now < body.nextRead) {
        return;
      }
      body.nextRead = now + 250;
    } else {
      if (now < body.nextBook) {
        return;
      }
      body.nextBook = now + 250;
    }
    const update = read ? Promise.resolve() : chronicle.claim(account, event);
    body.inventoryTask = update
      .then(() => chronicle.book(account.id))
      .then((book) => {
        if (body.connected) {
          body.client.send(CHRONICLE, book);
        }
      })
      .catch(() => Meadow.warn(body, true))
      .finally(() => {
        body.inventoryTask = undefined;
      });
  }
  private limitCrossing(body: Actor) {
    if (inCrossing(body.player)) {
      body.player.x = limitCrossing(body.player.x, this.state.crossing);
    }
  }
  private syncMeadow() {
    if (this.state.area === "meadow") {
      this.state.hillPhase = this.news.site?.phase ?? "quiet";
      this.buildVersion = this.workshop.sync(
        this.buildVersion,
        this.state.buildings
      );
      this.harvestVersion = this.harvest.sync(
        Date.now(),
        this.harvestVersion,
        this.state.harvested
      );
      const level = this.game?.store.level;
      if (level && this.state.revision !== level.revision) {
        this.state.revision = level.revision;
        this.state.lights = level.lights;
      }
    }
  }
  private syncCredit(body: Actor) {
    if (this.guardian && body.account) {
      const credit = this.guardian.credited(body.account.id);
      if (credit !== body.credit) {
        body.credit = credit;
        body.client.send(HILL_CREDIT, credit);
      }
    }
  }
  private step(dt: number) {
    const now = Date.now();
    this.state.crossing = this.crossing.revision;
    this.state.hillVictory = this.news.chronicle.latest;
    this.state.tick = dayTick(now);
    this.state.epoch = Math.floor(now / 1000);

    this.guardian?.step(this.clock.elapsedTime, this.bodies, this.damage);
    this.syncMeadow();
    for (const body of this.bodies.values()) {
      if (!body.connected) {
        continue;
      }
      if (body.player.meal && body.player.fedUntil <= this.state.epoch) {
        body.player.meal = "";
        body.player.fedUntil = 0;
      }
      const previousX = body.player.x;
      const stepping = this.combat.updateHero(
        body.player,
        body.timers,
        this.clock.elapsedTime
      );
      Meadow.updateMoon(body, now / 1000);
      this.syncCredit(body);
      if (!body.player.hp) {
        continue;
      }
      advance(
        body,
        !stepping && body.expires > this.clock.elapsedTime ? body.axis : 0,
        dt,
        this.terrain
      );
      body.player.vy = body.vy;
      barrier(body.player, this.state);
      this.limitCrossing(body);
      body.timers.moon.limit(body, this.state.epoch);
      if (body.timers.moon.shockwave(body.player, now / 1000)) {
        this.damage(body.player, false, 28);
      }
      body.quests.survey(this.clock.elapsedTime);
      animateMovement(body, previousX, this.clock.elapsedTime);
      followFox(
        body.player,
        this.terrain,
        dt,
        previousX,
        WORLD_WIDTH,
        body.inventory.bond
      );
      body.player.happy = this.clock.elapsedTime < body.happyUntil;
      if (
        body.save &&
        body.player.grounded &&
        !inside(body.player) &&
        !inCrossing(body.player) &&
        !inForest(body.player) &&
        !body.outside
      ) {
        body.save.latest.x = body.player.x;
        body.save.latest.y = body.player.y;
      }
      const patch = body.subscription?.update(this.regions, body.player);
      if (patch) {
        body.client.send(STREAM, patch);
      }
    }
    this.combat.dungeon.step(this.clock.elapsedTime, this.dungeonDamage);
    this.combat.step(this.clock.elapsedTime, dt, this.damage, this.collect);
  }
  private static updateMoon(body: Actor, now: number, force = false) {
    const snapshot = body.timers.moon.view(now);
    if (body.subscription && (force || snapshot !== body.sentMoon)) {
      body.client.send(MOON_STATE, snapshot);
      body.sentMoon = snapshot;
    }
  }
  private contribute(client: Client, raw: unknown) {
    const body = this.bodies.get(client.sessionId);
    const intent = crossingIntent.safeParse(raw);
    if (
      !body?.connected ||
      body.inventoryTask ||
      !intent.success ||
      this.clock.elapsedTime < body.nextGate
    ) {
      return;
    }
    body.nextGate = this.clock.elapsedTime + 300;
    const previous = body.inventory;
    body.inventoryTask = this.crossing
      .build(body, intent.data)
      .then((message) => {
        if (body.connected) {
          if (body.inventory !== previous) {
            client.send(INVENTORY, body.inventory);
          }
          client.send(TRAIL, message);
        }
      })
      .catch(() => Meadow.warn(body, true))
      .finally(() => {
        body.inventoryTask = undefined;
      });
  }
  private trail(client: Client, raw: unknown) {
    const body = this.bodies.get(client.sessionId);
    const intent = moonIntent.safeParse(raw);
    const now = this.clock.elapsedTime;
    if (
      !(body?.connected && intent.success) ||
      body.inventoryTask ||
      now < body.nextGate
    ) {
      client.send(TRAIL, "Try again in a moment.");
      return;
    }
    body.nextGate = now + 300;
    const previous = body.inventory;
    body.inventoryTask = body.timers.moon
      .act(body, intent.data, Math.floor(Date.now() / 1000))
      .then((message) => {
        if (!body.connected) {
          return;
        }
        if (previous !== body.inventory) {
          body.client.send(INVENTORY, body.inventory);
          if (
            intent.data === "play" ||
            intent.data === "feed" ||
            intent.data === "echo"
          ) {
            body.happyUntil = this.clock.elapsedTime + 1800;
          }
        }
        body.client.send(TRAIL, message);
      })
      .catch(() => Meadow.warn(body, true))
      .finally(() => {
        body.inventoryTask = undefined;
      });
  }
  private readonly dungeonDamage = (player: Body["player"], power: number) =>
    this.damage(player, false, power);
  private readonly damage = (
    player: Body["player"],
    elite: boolean,
    power?: number
  ) => {
    for (const body of this.bodies.values()) {
      if (body.player === player) {
        hurt(player, body.timers, this.clock.elapsedTime, elite, power);
        if (!player.hp) {
          body.vy = 0;
          body.axis = 0;
        }
        return;
      }
    }
  };
  private homeInfo(body: Actor) {
    if (body.account) {
      this.housing.resume(body.account.id);
      this.housing
        .info(body.account, body.client)
        .catch(() => reject(body.client));
    }
  }
  private home(client: Client, raw: unknown) {
    const body = this.bodies.get(client.sessionId);
    const parsed = homeIntent.safeParse(raw);
    if (!(body?.connected && body.account && parsed.success)) {
      reject(client);
      return;
    }
    const intent = parsed.data;
    const now = this.clock.elapsedTime;
    const atHill = this.state.area === "hill";
    if (
      (atHill && intent.action !== "return") ||
      (!atHill && intent.action === "return")
    ) {
      reject(client, "That route is unavailable.");
      return;
    }
    if (intent.action === "list" || intent.action === "favorite") {
      const key = intent.action === "list" ? "nextList" : "nextPin";
      if (body[key] > now) {
        reject(client, "Wait a moment and try again.");
        return;
      }
      body[key] = now + (key === "nextList" ? 500 : 250);
      this.housing
        .discover(client, body.account, intent)
        .catch(() => reject(client));
      return;
    }
    if (intent.action === "settings") {
      reject(client);
      return;
    }
    if (now < body.nextRoute) {
      reject(client, "Wait a moment before travelling.");
      return;
    }
    body.nextRoute = now + 350;
    this.housing
      .request(
        this.departure(
          body,
          body.account,
          client,
          intent.action === "return" || intent.action === "hill"
        ),
        intent
      )
      .catch(() => reject(client));
  }
  private bind(body: Actor, account: Account, client: Client) {
    const atHill = this.state.area === "hill";
    this.housing.bind(client, account, this.state, (destination) => {
      if (
        (atHill && destination === "hill") ||
        body.nextRoute > this.clock.elapsedTime
      ) {
        return;
      }
      body.nextRoute = this.clock.elapsedTime + 350;
      return this.departure(
        body,
        account,
        client,
        atHill || destination === "hill"
      );
    });
  }
  private departure(
    body: Actor,
    account: Account,
    client: Client,
    viaGate: boolean
  ): Departure {
    const atHill = this.state.area === "hill";
    const { player } = body;
    const ready = () =>
      Boolean(
        body.connected &&
          body.client === client &&
          !body.outside &&
          !body.inventoryTask &&
          player.hp &&
          player.grounded &&
          !player.swing &&
          (viaGate
            ? byHillGate(player, atHill, this.crossing.revision)
            : player.y <= 480 &&
              player.y === surfaceY(this.state.skyline, player.x))
      );
    return {
      account,
      client,
      retire: body.retire,
      ready,
      prepare: async () => {
        if (!ready()) {
          return;
        }
        const { x, y } = player;
        if (body.save) {
          if (!viaGate) {
            Object.assign(body.save.latest, { x, y });
          }
          await body.save.flush();
          if (!body.save.saved() || x !== player.x || y !== player.y) {
            return;
          }
        }
        const journalSaved = await body.quests.flush();
        return () => {
          if (
            journalSaved === false ||
            x !== player.x ||
            y !== player.y ||
            body.quests.flush()
          ) {
            return;
          }
          const offset = Date.now() - this.clock.elapsedTime;
          return {
            account: Meadow.snapshot(body, account),
            hp: player.hp,
            meal: player.meal,
            fedUntil: player.fedUntil,
            moon: body.timers.moon,
            healAt: offset + body.timers.healAt,
            potionAt: offset + body.nextPotion,
            routeAt: offset + body.nextRoute,
          };
        };
      },
      finish: () => {
        body.connected = false;
        this.housing.unbind(client);
        this.bodies.delete(client.sessionId);
        this.state.players.delete(client.sessionId);
        client.leave(TRAVELLED);
      },
    };
  }
  private static snapshot(body: Actor, account: Account): Account {
    const { weapon, armor, strength, vitality, xp } = body.player;
    return {
      ...account,
      xp,
      profile: profile.parse({ weapon, armor, strength, vitality }),
      journal: body.quests.current(),
      inventory: body.inventory,
      position: body.save?.latest ?? account.position,
    };
  }
  private trade(client: Client, raw: unknown) {
    const body = this.bodies.get(client.sessionId);
    if (!body?.connected) {
      return;
    }
    const now = this.clock.elapsedTime;
    const parsed = tradeIntent.safeParse(raw);
    if (!parsed.success || body.inventoryTask || now < body.nextTrade) {
      client.send(TRADED, "Try again in a moment.");
      return;
    }
    const deal = parsed.data;
    body.nextTrade = now + 200;
    if (deal.action === "enter" || deal.action === "leave") {
      client.send(TRADED, doorway(body, deal));
      return;
    }
    if (deal.action !== "drink" && !body.outside) {
      client.send(TRADED, "Enter through the shop door.");
      return;
    }
    if (deal.action === "drink" && now < body.nextPotion) {
      client.send(TRADED, "Potion cooling down.");
      return;
    }
    const result = exchange(body.player, body.inventory, deal);
    if (typeof result === "string") {
      client.send(TRADED, result);
      return;
    }
    const { account } = body;
    const save =
      this.game && account
        ? this.game.store.workshop.save(account, body.inventory, {
            bag: result,
          })
        : Promise.resolve(!this.game);
    const tradeFailed = () => {
      if (body.connected) {
        body.client.send(TRADED, "Trade failed. Please reconnect.");
      }
    };
    body.inventoryTask = save
      .then((ok) => {
        if (!ok) {
          tradeFailed();
          return;
        }
        if (deal.action === "drink") {
          body.nextPotion = this.clock.elapsedTime + 4000;
        }
        body.inventory = result;
        applyPurchase(body.player, result, deal);
        if (body.connected) {
          body.client.send(INVENTORY, result);
          body.client.send(TRADED, "");
        }
      })
      .catch(tradeFailed)
      .finally(() => {
        body.inventoryTask = undefined;
      });
  }
  private explore(client: Client, raw: unknown) {
    const body = this.bodies.get(client.sessionId);
    if (
      !body?.connected ||
      body.inventoryTask ||
      this.clock.elapsedTime < body.nextGate
    ) {
      return;
    }
    const hero = body.player;
    if (!(hero.hp && hero.grounded) || hero.swing) {
      return;
    }
    if (raw === "gate") {
      body.nextGate = this.clock.elapsedTime + 500;
      travel(body);
      return;
    }
    if (raw !== "open" || !inside(hero)) {
      return;
    }
    const chest = chestAt(hero.x, this.state.stage);
    if (!chest || body.inventory[chest.item]) {
      return;
    }
    body.nextGate = this.clock.elapsedTime + 500;
    const owner = body.account;
    const grant =
      this.game && owner
        ? this.game.store.treasure(owner.id, owner.writer, chest)
        : Promise.resolve(true);
    body.inventoryTask = grant
      .then((ok) => {
        if (!ok) {
          return;
        }
        body.inventory[chest.item] = 1;
        hero.xp += chest.xp;
        if (body.connected) {
          client.send(INVENTORY, body.inventory);
          client.send(TREASURE, chest.item);
        }
      })
      .catch(() => Meadow.warn(body, true))
      .finally(() => {
        body.inventoryTask = undefined;
      });
  }
  private readonly collect = async (
    player: Body["player"],
    token: string,
    elite: boolean
  ) => {
    const body = Array.from(this.bodies.values()).find(
      (actor) => actor.player === player
    );
    if (!body?.connected || body.inventoryTask) {
      return false;
    }
    let collected = false;
    const { account } = body;
    const item = elite ? "core" : "crystal";
    const reward = async () => {
      const count =
        this.game && account
          ? await this.game.store.reward(
              account.id,
              account.writer,
              token,
              elite
            )
          : (body.inventory[item] ?? 0) + 1;
      if (!count) {
        return;
      }
      collected = true;
      body.inventory[item] = count;
      player.xp += elite ? ELITE_XP : SLIME_XP;
      if (body.connected) {
        body.client.send(INVENTORY, body.inventory);
      }
    };
    body.inventoryTask = reward()
      .catch(() => Meadow.warn(body, true))
      .finally(() => {
        body.inventoryTask = undefined;
      });
    await body.inventoryTask;
    return collected;
  };
  private static warn(body: Actor, error: boolean) {
    if (body.connected) {
      body.client.send(SAVING, error);
    }
  }
  private applyWork(
    body: Actor,
    work: Work,
    account: { id: string; writer: string }
  ) {
    if (work.action === "equip" || work.action === "upgrade") {
      return train(body.player, body.inventory, work, async (next) =>
        this.game
          ? this.game.store.saveProfile(account.id, account.writer, next)
          : true
      );
    }
    if (
      work.action === "place" &&
      Math.abs(body.player.x - WALK_X) < 48 &&
      body.player.y <= 480
    ) {
      return Promise.resolve("Keep the Moonstone gate clear.");
    }
    if (
      this.state.area === "hill" &&
      (work.action === "place" || work.action === "pack")
    ) {
      return Promise.resolve("Keep Moonstone Hill clear.");
    }
    if (body.outside && (work.action === "place" || work.action === "pack")) {
      return Promise.resolve("Build outside the shop.");
    }
    if (
      (inForest(body.player) || inCrossing(body.player)) &&
      (work.action === "place" || work.action === "pack")
    ) {
      return Promise.resolve(
        inCrossing(body.player)
          ? "Keep the crossing clear."
          : "Keep the forest path clear."
      );
    }
    if (inside(body.player) && work.action === "place") {
      return Promise.resolve("Build outside Crystal Hollow.");
    }
    return this.workshop.apply(
      work,
      standingTile(body.player),
      body.inventory,
      account
    );
  }
  private async work(client: Client, raw: unknown) {
    const body = this.bodies.get(client.sessionId);
    if (!body?.connected) {
      return;
    }
    const intent = workIntent.safeParse(raw);
    if (
      !intent.success ||
      body.inventoryTask ||
      this.clock.elapsedTime < body.nextWork[intent.data.action]
    ) {
      client.send(WORKED, "Try again in a moment.");
      return;
    }
    if (!(body.player.hp && body.player.grounded)) {
      client.send(WORKED, "Land on the ground first.");
      return;
    }
    body.nextWork[intent.data.action] = this.clock.elapsedTime + 250;
    const account = body.account ?? {
      id: client.sessionId,
      writer: client.sessionId,
    };
    body.inventoryTask = this.applyWork(body, intent.data, account)
      .then((result) => {
        if (typeof result === "string") {
          if (body.connected) {
            body.client.send(WORKED, result);
          }
          return;
        }
        body.inventory = result;
        if (body.connected) {
          body.client.send(INVENTORY, result);
          body.client.send(WORKED, "");
        }
      })
      .catch(() => {
        if (body.connected) {
          body.client.send(WORKED, "Save failed. Reconnect to try again.");
        }
      })
      .finally(() => {
        body.inventoryTask = undefined;
      });
    await body.inventoryTask;
  }
  private async gather(client: Client, raw: unknown) {
    const body = this.bodies.get(client.sessionId);
    const now = this.clock.elapsedTime;
    if (
      !(body?.connected && body.player.hp) ||
      body.inventoryTask ||
      body.outside ||
      this.state.area === "hill" ||
      inForest(body.player)
    ) {
      return;
    }
    const result = gatheringIntent.safeParse(raw);
    if (!result.success) {
      return;
    }
    const { node, drop } = result.data;
    const cooldown = drop ? "nextPickup" : "nextGather";
    if (now < body[cooldown]) {
      return;
    }
    const item = this.harvest.target(node, body.player);
    if (!item) {
      return;
    }
    body[cooldown] = now + 250;
    body.inventoryTask = this.harvest
      .act(body, node, drop, item)
      .then(() => Meadow.warn(body, false))
      .catch(() => Meadow.warn(body, true))
      .finally(() => {
        body.inventoryTask = undefined;
      });
    await body.inventoryTask;
    if (drop && body.connected) {
      body.client.send(INVENTORY, body.inventory);
    }
  }
  private async light(client: Client, raw: unknown) {
    const body = this.bodies.get(client.sessionId);
    const now = this.clock.elapsedTime;
    if (
      !(body?.player.grounded && body.player.hp) ||
      now < this.nextLight ||
      raw !== this.state.revision
    ) {
      return;
    }
    const { player, account } = body;
    const bit = nearLamp(player);
    if (!bit) {
      return;
    }
    this.nextLight = now + 500;
    if (this.game && account) {
      try {
        const ok = await this.game.store.switchLamp(
          account.id,
          account.writer,
          bit,
          this.state.revision
        );
        Meadow.warn(body, !ok);
      } catch {
        Meadow.warn(body, true);
      }
    } else {
      this.state.lights += lampOn(this.state.lights, bit) ? -bit : bit;
      this.state.revision += 1;
    }
  }
  private readonly admissions = new WeakMap<Client, Headers>();
  override async onAuth(
    client: Client,
    _options: unknown,
    context: AuthContext
  ) {
    if (!this.housing.auth) {
      return true;
    }
    const id = await this.housing
      .authenticate(context.headers)
      .catch(() => false);
    if (id) {
      this.admissions.set(client, context.headers);
    }
    return id;
  }
  override async onJoin(client: Client, options: unknown, auth: unknown) {
    if (!this.housing.auth) {
      this.stage(client)();
      return;
    }
    const headers = this.admissions.get(client);
    this.admissions.delete(client);
    if (typeof auth !== "string" || !headers) {
      throw new ServerError(401, "Guest required");
    }
    if (
      this.state.area === "hill" ||
      z.object({ transfer: z.literal(true) }).safeParse(options).success
    ) {
      await this.housing.accept(
        client,
        auth,
        this.roomId,
        undefined,
        (trip, index) => this.stage(client, trip.account, trip, index)
      );
      return;
    }
    try {
      // Recheck after queued travel. Recovery may have retired this cookie during admission.
      await this.housing.sessions.join(
        auth,
        async () => (await this.housing.auth?.authenticate(headers)) === auth,
        async () => {
          const account = await this.housing.claim(auth);
          return this.stage(client, account, this.housing.resume(auth))();
        }
      );
    } catch {
      // biome-ignore lint/style/useErrorCause: Keep driver details out of room errors.
      throw new ServerError(503, "Cannot restore guest");
    }
  }
  private spawn(slot: number, account?: Account, trip?: Journey) {
    if (this.state.area === "hill") {
      return { x: hill.gate + slot * 20, y: hill.ground };
    }
    if (trip) {
      return { x: WALK_X, y: surfaceY(this.state.skyline, WALK_X) };
    }
    if (account?.position && safe(account.position, this.terrain)) {
      return account.position;
    }
    const column =
      COLUMNS / 2 + Math.ceil(slot / 2) * (slot % 2 === 0 ? -1 : 1);
    let row = 0;
    while (this.level.tiles[row * COLUMNS + column] === "0") {
      row += 1;
    }
    return { x: column * TILE + TILE / 2, y: row * TILE };
  }
  private stage(client: Client, account?: Account, trip?: Journey, index = 0) {
    const used = new Set(
      Array.from(this.bodies.values())
        .filter((entry) => entry.connected)
        .map((entry) => entry.slot)
    );
    let slot = 0;
    let free = 0;
    while (used.has(slot) || free < index) {
      if (!used.has(slot)) {
        free += 1;
      }
      slot += 1;
    }
    const position = this.spawn(slot, account, trip);
    const player = new Player({
      ...(account?.look ?? defaults(slot)),
      frame: 0,
      left: false,
      ...position,
      foxX: position.x,
      foxY: position.y,
      foxRest: false,
      happy: false,
      ...(account?.profile ?? starter),
      hp: trip?.hp ?? maxHealth(account?.profile ?? starter),
      xp: account?.xp ?? 0,
      laureate: false,
      meal: trip?.meal ?? "",
      fedUntil: trip?.fedUntil ?? 0,
      edge: account?.inventory.edge ?? 0,
      lining: account?.inventory.lining ?? 0,
      swing: 0,
      attackId: 0,
      dashFrom: 0,
      impactX: 0,
      impactY: 0,
      moveId: 0,
      vy: 0,
      healWait: 0,
      grounded: true,
    });
    const moon = trip ? trip.moon : new Moonfall(this.game?.store);
    const body: Actor = {
      player,
      client,
      slot,
      account,
      quests: adventures(
        player,
        account?.journal ?? blankJournal(),
        async (before, next, xp) =>
          this.game && account
            ? await this.game.store.saveJournal(
                account.id,
                account.writer,
                before,
                next,
                xp
              )
            : !this.game,
        (update) => {
          if (body.connected) {
            body.client.send(JOURNAL, update);
          }
        },
        () => {
          body.happyUntil = this.clock.elapsedTime + 1800;
        },
        () => {
          for (const listener of this.bodies.values()) {
            if (
              listener.connected &&
              listener.player.y <= 480 &&
              Math.abs(listener.player.x - guides.bram.x) <= 160
            ) {
              listener.client.send(BELL_REPLY, true);
            }
          }
        }
      ),
      inventory: account ? account.inventory : {},
      nextGate: 0,
      nextBook: 0,
      nextRead: 0,
      credit: false,
      nextGather: 0,
      nextPickup: 0,
      nextWork: { equip: 0, upgrade: 0, craft: 0, place: 0, pack: 0 },
      inventoryTask: undefined,
      connected: true,

      stride: 0,

      nextList: 0,
      nextPin: 0,
      nextRoute: 0,
      nextTrade: 0,
      nextPotion: 0,
      outside: undefined,
      happyUntil: 0,
      vy: 0,
      axis: 0,
      expires: 0,
      timers: fighter(moon),
      sentMoon: quietMoon,
      subscription: undefined,
      save: undefined,
      retire: async () => {
        this.housing.unbind(body.client);
        this.state.players.delete(client.sessionId);
        this.bodies.delete(client.sessionId);
        if (body.connected) {
          body.client.leave(REPLACED);
        }
        body.connected = false;
        await body.inventoryTask;
        await body.quests.flush();
        await body.save?.flush();
        if (account) {
          this.housing.remember(Meadow.snapshot(body, account));
        }
      },
    };
    if (trip) {
      const offset = this.clock.elapsedTime - Date.now();
      body.nextPotion = trip.potionAt + offset;
      body.nextRoute = trip.routeAt + offset;
      body.timers.healAt = trip.healAt + offset;
    }
    if (this.state.area === "meadow" && this.game && account) {
      body.save = checkpoint(this.game.store, account, position, (error) =>
        Meadow.warn(body, error)
      );
    }
    return () => {
      if (account) {
        this.bind(body, account, client);
      }
      this.bodies.set(client.sessionId, body);
      this.state.players.set(client.sessionId, player);
      return body.retire;
    };
  }
  override onDrop(client: Client, code?: number) {
    const body = this.bodies.get(client.sessionId);
    if (!body || code === REPLACED) {
      return;
    }
    body.connected = false;
    this.housing.parties.drop(client);
    if (body.account) {
      this.housing.friends.unbind(body.account.id, client);
    }
    this.housing.forget(client);
    this.state.players.delete(client.sessionId);
    body.axis = 0;
    cancelAttack(body.player, body.timers);
    body.save?.flush().catch(() => undefined);
    this.allowReconnection(client, 12).catch(() => undefined);
  }
  override async onReconnect(client: Client) {
    const body = this.bodies.get(client.sessionId);
    if (!body) {
      client.leave(REPLACED);
      return;
    }
    const { account } = body;
    if (
      this.game &&
      account &&
      !(await this.game.store
        .valid(account.id, account.writer)
        .catch(() => false))
    ) {
      client.leave(REPLACED);
      return;
    }
    if (this.bodies.get(client.sessionId) !== body) {
      client.leave(REPLACED);
      return;
    }
    body.client = client;
    if (account) {
      this.bind(body, account, client);
    }
    if (this.guardian && account) {
      body.credit = this.guardian.credited(account.id);
      client.send(HILL_CREDIT, body.credit);
    }
    this.state.players.set(client.sessionId, body.player);
    body.connected = true;
    if (account) {
      this.housing.chat?.enable(client);
      this.housing.parties.sync(account.id, client);
      this.housing.friends.bind(account.id, client);
    }
    body.subscription = new Subscription();
    body.quests.sync();
    this.homeInfo(body);
    client.send(INVENTORY, body.inventory);
    Meadow.updateMoon(body, Date.now() / 1000, true);
  }
  override async onLeave(client: Client) {
    const body = this.bodies.get(client.sessionId);
    if (!body) {
      return;
    }
    body.connected = false;
    if (body.account) {
      await this.housing.sessions.leave(body.account.id, body.retire);
    } else {
      await body.retire();
    }
  }
}
