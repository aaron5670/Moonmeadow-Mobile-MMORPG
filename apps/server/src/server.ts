import {
  createEndpoint,
  createRouter,
  defineRoom,
  defineServer,
} from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { HOME_ROOM, ROOM } from "@rpg/protocol";
import { homeRoom } from "./homestead.ts";
import { Housing } from "./housing.ts";
import { Meadow } from "./meadow.ts";
import { Moonfall } from "./moonfall.ts";
import type { Runtime } from "./runtime.ts";

export function createGameServer(game?: Runtime, preview?: Runtime["auth"]) {
  const auth = game?.auth ?? preview;
  const event = new Moonfall(game?.store);
  const housing = new Housing(game, preview);
  class Region extends Meadow {
    constructor() {
      super(game, housing, event);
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
      [HOME_ROOM]: defineRoom(homeRoom(housing, event)),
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
