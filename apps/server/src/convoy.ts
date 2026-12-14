import type { Vote } from "./parties.ts";

type Retire = () => Promise<void>;
type Publish = () => Retire;
interface Arrival {
  prepare: () => Promise<(() => Publish) | undefined>;
  result: PromiseWithResolvers<Retire>;
}

// Each arriving socket holds its own session lock. After the last save, stage
// every destination actor in the same turn before publishing any of them.
export class Convoy {
  private readonly vote: Pick<Vote, "current" | "end">;
  private readonly size: number;
  private readonly arrivals: Arrival[] = [];
  constructor(vote: Pick<Vote, "current" | "end">, size: number) {
    this.vote = vote;
    this.size = size;
  }
  arrive(prepare: (index: number) => ReturnType<Arrival["prepare"]>) {
    if (!this.vote.current()) {
      throw new Error("Trip expired");
    }
    const result = Promise.withResolvers<Retire>();
    const index = this.arrivals.length;
    this.arrivals.push({ prepare: () => prepare(index), result });
    if (this.arrivals.length === this.size) {
      this.commit().catch(() => {
        this.abort();
        this.vote.end("Trip failed. Try again.");
      });
    }
    return result.promise;
  }
  abort() {
    for (const arrival of this.arrivals) {
      arrival.result.reject(new Error("Trip cancelled"));
    }
  }
  private async commit() {
    const prepared = await Promise.all(
      this.arrivals.map(async ({ prepare, result }) => {
        const stage = await prepare();
        if (!stage) {
          throw new Error("Source changed");
        }
        return { stage, result };
      })
    );
    if (!this.vote.current()) {
      throw new Error("Trip expired");
    }
    const staged = prepared.map(({ stage, result }) => ({
      publish: stage(),
      result,
    }));
    this.vote.end();
    for (const { publish, result } of staged) {
      result.resolve(publish());
    }
  }
}
