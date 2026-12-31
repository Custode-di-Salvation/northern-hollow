import { provider, callback } from "./identity.mjs";
import { forumApi } from "./forum-api.mjs";
const root = "/members/azar/tavoli/";
export function routes(config, assets) {
  const { resolve, publicConfig } = provider(config);
  return async (request, env) => {
    const url = new URL(request.url);
    if (url.origin !== config.origin)
      return new Response(null, { status: 403 });
    if (url.pathname === root + "api") return forumApi(request, env, resolve);
    if (url.pathname === root + "callback" && request.method === "GET")
      return callback();
    const response = await assets(request, env);
    if (url.pathname !== root || !response.ok || request.method !== "GET")
      return response;
    const headers = new Headers(response.headers);
    headers.delete("content-length");
    headers.delete("etag");
    headers.set("Cache-Control", "no-store");
    headers.set("Referrer-Policy", "no-referrer");
    headers.set(
      "Content-Security-Policy",
      "default-src 'self'; frame-src 'self' " +
        new URL(config.authorize).origin +
        "; frame-ancestors https://salvation.forumcommunity.net; base-uri 'none'",
    );
    const page = await response.text();
    const data = encodeURIComponent(JSON.stringify(publicConfig));
    return new Response(
      page.replace(
        "<head>",
        () => '<head><meta name="azar-login" content="' + data + '">',
      ),
      { headers },
    );
  };
}
