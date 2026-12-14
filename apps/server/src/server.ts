import {
  createEndpoint,
  createRouter,
  defineRoom,
  defineServer,
} from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { HILL_ROOM, HOME_ROOM, ROOM } from "@rpg/protocol";
import { previewChronicle } from "./chronicle.ts";
import { Crossing } from "./crossing.ts";
import type { HillNews } from "./guardian.ts";
import { hillRoom } from "./hill.ts";
import { homeRoom } from "./homestead.ts";
import { Housing } from "./housing.ts";
import { Meadow } from "./meadow.ts";
import type { Moderation } from "./moderation.ts";
import type { Runtime } from "./runtime.ts";

export function createGameServer(
  game?: Runtime,
  preview?: Runtime["auth"],
  options: { moderation?: Moderation; chat?: boolean } = {}
) {
  const auth = game?.auth ?? preview;
  const housing = new Housing(game, preview, options.moderation, options.chat);
  const crossing = new Crossing(game?.store.crossing);
  const news: HillNews = {
    chronicle: game?.store.chronicle ?? previewChronicle(),
  };
  class Region extends Meadow {
    constructor() {
      super(game, housing, crossing, news);
    }
  }
  return defineServer({
    greet: false,
    transport: new WebSocketTransport({
      maxPayload: 4096,
      beforeUpgrade: async (request, context) =>
        (await housing.allows(request, context.headers))
          ? undefined
          : new Response(null, { status: 403 }),
    }),
    rooms: {
      [ROOM]: defineRoom(Region),
      [HILL_ROOM]: defineRoom(hillRoom(game, housing, crossing, news)),
      [HOME_ROOM]: defineRoom(homeRoom(housing)),
    },
    routes: createRouter({
      health: createEndpoint("/health", { method: "GET" }, () =>
        Promise.resolve({ ok: true })
      ),
      guest: createEndpoint("/guest", { method: "POST" }, (ctx) =>
        auth
          ? auth.start(ctx.request?.headers ?? new Headers(), ctx.body)
          : Promise.resolve(new Response(null, { status: 204 }))
      ),
    }),
  });
}
