// The deployed Worker: /api/* is the schedule server, everything else is the Next.js app.
// .open-next/worker.js is made by `opennextjs-cloudflare build`.
// @ts-expect-error: built before deploying
import nextApp from "./.open-next/worker.js";
import api from "./server/api";
import type { Env } from "./server/env";

export { CalendarRoom } from "./server/room";

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    if (new URL(request.url).pathname.startsWith("/api/")) return api.fetch(request, env, ctx);
    return nextApp.fetch(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
