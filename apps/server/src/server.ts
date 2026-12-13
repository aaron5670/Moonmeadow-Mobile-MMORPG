import {
  createEndpoint,
  createRouter,
  defineRoom,
  defineServer,
} from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { HOME_ROOM, ROOM } from "@rpg/protocol";
import { Homestead } from "./homestead.ts";
import { Housing } from "./housing.ts";
import { Meadow } from "./meadow.ts";
import type { Runtime } from "./runtime.ts";

export function createGameServer(game?: Runtime, preview?: Runtime["auth"]) {
  const auth = game?.auth ?? preview;
  const housing=new Housing(game,preview);
  class Home extends Homestead {constructor(){super(housing)}}
  class Region extends Meadow {
    constructor() {
      super(game, housing);
    }
  }
  return defineServer({
    greet: false,
    transport: new WebSocketTransport({
      maxPayload: 4096,
      beforeUpgrade: (_request, context) =>
        auth && !auth.trusted(context.headers)
          ? new Response(null, { status: 403 })
          : undefined,
    }),
    rooms: { [ROOM]: defineRoom(Region), [HOME_ROOM]:defineRoom(Home) },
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
