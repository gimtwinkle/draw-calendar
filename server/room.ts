import { DurableObject } from "cloudflare:workers";
import type { Env } from "./env";
import { sendNews, type NewItem } from "./news";

/** Lines are saved while they are typed: the others hear of them this long after the writer's last change… */
const QUIET_MS = 20_000;
/** …or this long after the first, if the writing goes on. */
const LONGEST_MS = 5 * 60_000;

/** What one person added and nobody was told yet. */
interface Pending {
  cal: string;
  first: number;
  last: number;
  items: NewItem[];
}
const dueAt = (p: Pending) => Math.min(p.last + QUIET_MS, p.first + LONGEST_MS);

/**
 * One room per shared schedule: every open page of that schedule keeps a WebSocket
 * here, and each saved change is passed on to all of them.
 * Uses hibernation, so an idle room costs nothing while sockets stay open.
 */
export class CalendarRoom extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Keep-alive pings are answered without waking the room.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  /** The Worker has already checked the session and membership. */
  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade") !== "websocket") return new Response("expected websocket", { status: 426 });
    const userId = request.headers.get("X-User-Id") ?? "";
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1], [userId]);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  /** Send changes (already JSON) to everyone in the room. */
  async broadcast(message: string): Promise<void> {
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(message);
      } catch {
        // closing socket: nothing to do
      }
    }
  }

  /** Not in the schedule any more (or, without a name, nobody is: it's gone): no more changes for them. */
  async drop(userId?: string): Promise<void> {
    for (const ws of this.ctx.getWebSockets(userId)) {
      try {
        ws.close(4001, "not a member");
      } catch {
        // closing already
      }
    }
  }

  /** This person saved something, maybe with new things in it. */
  async wrote(cal: string, author: string, items: NewItem[]): Promise<void> {
    const key = `news:${author}`;
    const old = await this.ctx.storage.get<Pending>(key);
    if (!old && !items.length) return;
    const now = Date.now();
    const all = new Map([...(old?.items ?? []), ...items].map((i) => [`${i.kind} ${i.id}`, i]));
    const next: Pending = { cal, first: old?.first ?? now, last: now, items: [...all.values()].slice(-500) };
    await this.ctx.storage.put(key, next);
    const alarm = await this.ctx.storage.getAlarm();
    if (alarm === null || alarm > dueAt(next)) await this.ctx.storage.setAlarm(dueAt(next));
  }

  /** Someone may be done writing: tell the others, or look again later. */
  async alarm(): Promise<void> {
    const pending = await this.ctx.storage.list<Pending>({ prefix: "news:" });
    let again = Infinity;
    for (const [key, p] of pending) {
      if (dueAt(p) > Date.now()) {
        again = Math.min(again, dueAt(p));
        continue;
      }
      // taken off first: better to miss one than to send it over and over
      await this.ctx.storage.delete(key);
      try {
        await sendNews(this.env, p.cal, key.slice(5), p.items);
      } catch (e) {
        console.error("news", e);
      }
    }
    if (again < Infinity) await this.ctx.storage.setAlarm(again);
  }

  async webSocketMessage(): Promise<void> {
    // Clients only listen; writes go through the HTTP API.
  }

  async webSocketClose(ws: WebSocket, code: number): Promise<void> {
    try {
      ws.close(code === 1005 ? 1000 : code, "bye");
    } catch {
      // already closed
    }
  }
}
