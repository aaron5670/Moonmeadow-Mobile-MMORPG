import {
  createEndpoint,
  createRouter,
  defineRoom,
  defineServer,
} from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { ROOM } from "@rpg/protocol";
import { Meadow } from "./meadow.ts";
import type { Runtime } from "./runtime.ts";

export function createGameServer(game?: Runtime) {
  class Region extends Meadow {
    constructor() {
      super(game);
    }
  }
  return defineServer({
    greet: false,
    transport: new WebSocketTransport({
      maxPayload: 4096,
      beforeUpgrade: (_request, context) =>
        game && !game.auth.trusted(context.headers)
          ? new Response(null, { status: 403 })
          : undefined,
    }),
    rooms: { [ROOM]: defineRoom(Region) },
    routes: createRouter({
      health: createEndpoint("/health", { method: "GET" }, () =>
        Promise.resolve({ ok: true })
      ),
      guest: createEndpoint("/guest", { method: "POST" }, (ctx) =>
        game
          ? game.auth.start(ctx.request?.headers ?? new Headers())
          : Promise.resolve(new Response(null, { status: 204 }))
      ),
    }),
  });
}
