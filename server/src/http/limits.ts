import type { Config } from '../config.js';
import { Failure } from '../errors.js';

const minute = 60_000;
const day = 1440 * minute;

export class Limits {
  private readonly clients = new Map<string, number[]>();
  private period = -1;
  private requests = 0;
  private tokens = 0;
  private active = 0;

  constructor(private readonly config: Config, private readonly clock = Date.now) {}

  get activeStreams() { return this.active; }

  checkRate(client: string) {
    const now = this.clock();
    for (const [address, starts] of this.clients) {
      if (starts.at(-1)! <= now - minute) this.clients.delete(address);
    }
    const starts = (this.clients.get(client) ?? []).filter(time => time > now - minute);
    if (starts.length >= this.config.rpm) {
      throw new Failure('rate_limit', Math.ceil((starts[0]! + minute - now) / 1000));
    }
    this.clients.set(client, [...starts, now]);
  }

  reserve(tokens: number) {
    const now = this.clock();
    const period = Math.floor(now / day);
    if (period !== this.period) {
      this.requests = this.tokens = 0;
      this.period = period;
    }
    if (this.active >= this.config.streams) throw new Failure('busy', 1);
    if (this.requests >= this.config.dailyRequests || this.tokens + tokens > this.config.dailyTokens) {
      throw new Failure('quota', Math.ceil(((period + 1) * day - now) / 1000));
    }
    this.active++;
    this.requests++;
    this.tokens += tokens;
    let released = false;
    return () => {
      if (!released) this.active--;
      released = true;
    };
  }
}
