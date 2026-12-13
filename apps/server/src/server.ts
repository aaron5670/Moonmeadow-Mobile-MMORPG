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

export function createGameServer(game?: Runtime, preview?: Runtime["auth"]) {
  const auth = game?.auth ?? preview;
  class Region extends Meadow {
    constructor() {
      super(game, preview);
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
    rooms: { [ROOM]: defineRoom(Region) },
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
