import api from "./api";
import type { Env } from "./env";

export { CalendarRoom } from "./room";

/**
 * Development: this Worker answers on :3000 (what the browser and the iPad open).
 * /api/* is handled here with local D1 and Durable Objects; everything else goes to
 * `next dev` on :3001. One address for both keeps login cookies simple.
 */
export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) return api.fetch(request, env, ctx);

    const next = new URL(env.NEXT_DEV_URL ?? "http://127.0.0.1:3001");
    const target = new URL(url.pathname + url.search, next);
    const headers = new Headers(request.headers);
    // Next only serves its dev assets to its own address.
    if (headers.has("Origin")) headers.set("Origin", next.origin);
    headers.delete("Referer");
    return fetch(target, {
      method: request.method,
      headers,
      body: request.body,
      redirect: "manual",
    });
  },
} satisfies ExportedHandler<Env>;
