import portal from "../../private/portal.js";
import spaces from "../../private/spaces.js";
import { readFile } from "node:fs/promises";
export const config = { path: ["/members", "/members/*", "/onyx/"] };
export default async function (req) {
  const { pathname, origin } = new URL(req.url);
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "X-Robots-Tag": "noindex, nofollow",
    "Content-Security-Policy":
      "default-src 'self'; frame-src https://salvation-portafoglio.salvation-newsboard-bridge.workers.dev; frame-ancestors 'none'; base-uri 'none'; form-action 'self' mailto:",
    "Content-Type": "text/html;charset=utf-8",
  });
  const go = (url = "/members/") => {
    headers.set("Location", url);
    return new Response(null, { status: 303, headers });
  };
  const page = (body) => new Response(body, { headers });
  const tables = "/members/azar/tavoli/";
  if (req.method === "POST") {
    if (req.headers.get("origin") !== origin)
      return new Response(null, { status: 403 });
    if (!["/members/", "/members/logout", tables].includes(pathname))
      return new Response(null, { status: 404 });
    const logout = pathname === "/members/logout";
    headers.set(
      "Set-Cookie",
      "__Host-gnh-entry=entered; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=" +
        (logout ? 0 : 86400),
    );
    return go(pathname === tables ? tables : undefined);
  }
  if (!["HEAD", "GET"].includes(req.method))
    return new Response(null, { status: 405 });
  if (pathname === "/members" || pathname === "/onyx/") return go();
  if (
    !/(?:^|; *)__Host-gnh-entry=entered(?:;|$)/.test(
      req.headers.get("cookie") || "",
    )
  )
    return pathname === "/members/" || pathname === tables
      ? page(portal.gate())
      : go();
  if (pathname === "/members/") return page(portal.room("onyx"));
  if (pathname === tables)
    return page(await readFile("private/tables-shell.html"));
  const match = pathname.match(
    /^\/members\/([a-z0-9-]+)\/(?:photo\/(\d+)\/(640|1280))?$/,
  );
  if (!match || !Object.hasOwn(spaces, match[1]))
    return new Response(null, { status: 404 });
  const [, id, index, width] = match,
    room = spaces[id];
  if (!width) return page(portal.room(id));
  if (!room.images[+index]) return new Response(null, { status: 404 });
  headers.set("Content-Type", "image/webp");
  return page(
    await readFile(
      "private/" +
        (room.prefix || id) +
        room.images[+index] +
        "-" +
        width +
        ".webp",
    ),
  );
}
