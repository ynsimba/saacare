import { authenticate, requireRole, requireSuperAdmin } from "./auth.js";
import { HttpError, clientIp, corsHeaders, json, rateLimit } from "./http.js";
import { requirePermission } from "./rbac.js";

/**
 * Mini-routeur de l'API REST (/api/*), servi par un seul route handler Next.js.
 * Chaque route déclare son niveau d'accès : public, connecté, rôle, super-admin.
 */
export class Router {
  constructor() {
    this.routes = [];
  }

  add(method, pattern, handler, opts = {}) {
    const keys = [];
    const regex = new RegExp(
      `^${pattern.replace(/\/:([a-zA-Z]+)/g, (_, k) => {
        keys.push(k);
        return "/([^/]+)";
      })}/?$`,
    );
    this.routes.push({ method, pattern, regex, keys, handler, opts });
    return this;
  }

  get(p, h, o) { return this.add("GET", p, h, o); }
  post(p, h, o) { return this.add("POST", p, h, o); }
  put(p, h, o) { return this.add("PUT", p, h, o); }
  patch(p, h, o) { return this.add("PATCH", p, h, o); }
  delete(p, h, o) { return this.add("DELETE", p, h, o); }

  /** Monte un groupe de routes sous un préfixe avec des options communes. */
  group(prefix, opts, register) {
    const sub = new Router();
    register(sub);
    for (const r of sub.routes) this.add(r.method, `${prefix}${r.pattern}`, r.handler, { ...opts, ...r.opts });
    return this;
  }

  match(method, path) {
    let pathMatched = false;
    for (const r of this.routes) {
      const m = path.match(r.regex);
      if (!m) continue;
      pathMatched = true;
      if (r.method !== method) continue;
      const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
      return { route: r, params };
    }
    return { route: null, pathMatched };
  }

  async handle(request, path) {
    const cors = corsHeaders(request);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

    const { route, params, pathMatched } = this.match(request.method, path);
    if (!route) {
      return json(
        { error: pathMatched ? "Méthode non autorisée." : "Route introuvable." },
        pathMatched ? 405 : 404,
        cors,
      );
    }

    const url = new URL(request.url);
    let bodyCache;
    const ctx = {
      request,
      params,
      query: url.searchParams,
      ip: clientIp(request),
      user: null,
      tokenId: null,
      async body() {
        if (bodyCache !== undefined) return bodyCache;
        const type = request.headers.get("content-type") || "";
        if (!type.includes("application/json")) return (bodyCache = {});
        try {
          bodyCache = (await request.json()) ?? {};
        } catch {
          throw new HttpError(400, "Corps de requête JSON invalide.");
        }
        return bodyCache;
      },
      /** Identifiant numérique d'URL (404 si invalide). */
      id(name = "id") {
        const n = Number(params[name]);
        if (!Number.isInteger(n) || n < 1) throw new HttpError(404, "Ressource introuvable.");
        return n;
      },
    };

    try {
      const { opts } = route;
      if (opts.limit) {
        const [max, windowSec, bucket = route.pattern] = opts.limit;
        rateLimit(`${bucket}:${ctx.ip}`, max, windowSec);
      }
      if (opts.auth || opts.roles || opts.superAdmin || opts.perm) {
        const session = await authenticate(request);
        if (!session) throw new HttpError(401, "Session expirée. Reconnectez-vous.");
        ctx.user = session.user;
        ctx.tokenId = session.tokenId;
        rateLimit(`api:${ctx.user.id}`, 240, 60);
        if (opts.roles) requireRole(ctx, ...opts.roles);
        if (opts.superAdmin) requireSuperAdmin(ctx);
        // `perm` : une permission ou une liste (l'une d'elles suffit), voir rbac.js.
        if (opts.perm) await requirePermission(ctx, ...[].concat(opts.perm));
      }

      const result = await route.handler(ctx);
      const headers = { ...cors, ...(ctx.user ? { "Cache-Control": "no-store, private" } : {}) };
      if (result instanceof Response) {
        for (const [k, v] of Object.entries(headers)) result.headers.set(k, v);
        return result;
      }
      if (Array.isArray(result) && result.length === 2 && typeof result[1] === "number") {
        return json(result[0], result[1], headers);
      }
      return json(result ?? { ok: true }, 200, headers);
    } catch (err) {
      if (err instanceof HttpError) {
        const { headers = {}, ...extra } = err.extra || {};
        return json({ error: err.message, ...extra }, err.status, { ...cors, ...headers });
      }
      if (err?.code === "P2025") return json({ error: "Ressource introuvable." }, 404, cors);
      console.error(`[api] ${request.method} ${path}`, err);
      return json({ error: "Une erreur interne est survenue. Réessayez dans un instant." }, 500, cors);
    }
  }
}
