import { DurableObject } from "cloudflare:workers";
import type { Env } from "./env";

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
