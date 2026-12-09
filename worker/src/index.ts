import { handleFetch, runCron, type Deps } from "./handler";
import type { Env } from "./types";
import { sendPush } from "./vapid";

function deps(env: Env): Deps {
  return { now: () => new Date(), send: (endpoint) => sendPush(endpoint, env) };
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return handleFetch(request, env, deps(env));
  },
  scheduled(_controller: unknown, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }): void {
    ctx.waitUntil(runCron(env, new Date(), deps(env).send));
  },
};
