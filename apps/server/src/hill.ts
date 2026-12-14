import { HILL_ROOM, hill } from "@rpg/protocol";
import type { Crossing } from "./crossing.ts";
import type { HillNews } from "./guardian.ts";
import type { Housing } from "./housing.ts";
import { Meadow } from "./meadow.ts";
import type { Runtime } from "./runtime.ts";

export function hillRoom(
  game: Runtime | undefined,
  housing: Housing,
  crossing: Crossing,
  news: HillNews
) {
  return class Hill extends Meadow {
    override maxClients = hill.seats;
    override seatReservationTimeout = 10;
    constructor() {
      super(game, housing, crossing, news, "hill");
    }
    static override onAuth() {
      return Promise.resolve(false);
    }
    override async onCreate() {
      await this.setPrivate(true);
      super.onCreate();
    }
    override onDispose() {
      if (news.site === this.guardian) {
        news.site = undefined;
      }
      housing.dispose(HILL_ROOM, this.roomId);
    }
  };
}
