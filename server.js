// Only the public build is served statically. Local preview, loopback only.
const http = require("node:http"),
  fs = require("node:fs"),
  crypto = require("node:crypto"),
  path = require("node:path");
const port = Number(process.env.PORT || 1893),
  host = "127.0.0.1:" + port;
const token = () => crypto.randomBytes(24).toString("hex");
const spaces = require("./private/spaces");
const portal = require("./private/portal");
const storage = path.join(require("node:os").homedir(), ".gnh-local");
fs.mkdirSync(storage, { recursive: true, mode: 0o700 });
const bookings = require("./reservations").reservations(
  process.env.GNH_DB || path.join(storage, "hotel.sqlite"),
);
const casino = require("./private/azar/casino").casino(
  process.env.AZAR_DB || path.join(storage, "azar-demo.sqlite"),
);
const linked = process.env.AZAR_WALLET_DB
  ? require("./private/azar/casino").casino(process.env.AZAR_WALLET_DB, {
      linked: true,
    })
  : null;
const tables = "/members/azar/tavoli/";
const lab =
  process.env.AZAR_SANDBOX === "1"
    ? import("./private/azar/sandbox.mjs").then((m) => m.sandbox())
    : null;
if (lab && linked) throw Error("Ambienti incompatibili");
const sessions = new Map();
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".xml": "application/xml",
};
const files = new Map();
for (const file of fs.readdirSync("_site", { recursive: true })) {
  if (!file.includes(" ") && types[path.extname(file)])
    files.set("/" + file.replace(/index\.html$/, ""), "_site/" + file);
}
http
  .createServer(async (req, res) => {
    const send = (status, body = "", type = types[".html"]) => {
      res.writeHead(status, { "Content-Type": type });
      res.end(body);
    };
    const redirect = (to = "/members/") => {
      res.setHeader("Location", to);
      send(303);
    };
    const serve = (file) =>
      send(200, fs.readFileSync(file), types[path.extname(file)]);
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self' mailto:",
    );
    try {
      if (req.headers.host !== host) return send(400);
      const url = new URL(req.url, "http://" + host).pathname;
      if (lab) {
        if (url === "/forum-test")
          return send(
            200,
            '<!doctype html><link rel="icon" href="/img/favicon.svg"><title>Salvation · D1 locale</title><p>Simulazione ForumCommunity · saldo di prova</p><iframe title="El Azar" width="100%" height="850" data-el-azar="http://' +
              host +
              tables +
              '?lab=1"></iframe><script src="/forum-test.js"></script>',
          );
        if (url === "/forum-test.js")
          return send(
            200,
            "let ff_mid=7;" +
              fs
                .readFileSync("private/azar/forum.js", "utf8")
                .replace(
                  "https://salvation.forumcommunity.net",
                  "http://" + host,
                ),
            types[".js"],
          );
        if (url.startsWith(tables) || url.startsWith("/members/azar/photo/")) {
          res.setHeader(
            "Content-Security-Policy",
            "default-src 'self'; frame-ancestors 'self' https://salvation.forumcommunity.net; base-uri 'none'",
          );
          if (req.url === tables + "?lab=1")
            return send(
              200,
              fs
                .readFileSync("private/azar/tables.html", "utf8")
                .replace('src="table.js"', 'src="table.js?lab=1"'),
            );
          if (req.url === tables + "table.js?lab=1")
            return send(
              200,
              fs
                .readFileSync("private/azar/table.js", "utf8")
                .replace(
                  "https://salvation.forumcommunity.net",
                  "http://" + host,
                ),
              types[".js"],
            );
        }
      }
      if (files.has(url)) return serve(files.get(url));
      res.setHeader("X-Robots-Tag", "noindex, nofollow");
      const id = req.headers.cookie?.match(/(?:^|; )gnh=([a-f0-9]+)/)?.[1];
      const session = sessions.get(id);
      const allowed =
        (lab &&
          (url.startsWith(tables) || url.startsWith("/members/azar/photo/"))) ||
        session?.expires > Date.now()
          ? Object.keys(spaces)
          : [];
      const gaming = url === tables + "api";
      if (
        gaming ||
        ["/api/availability", "/api/book", "/api/cancel"].includes(url)
      ) {
        const reply = (status, data) =>
          send(status, JSON.stringify(data), "application/json");
        if (
          req.method !== "POST" ||
          req.headers.origin !== "http://" + host ||
          req.headers["content-type"] !== "application/json"
        )
          return reply(403, { error: "Richiesta non valida." });
        let raw = "";
        req.setEncoding("utf8");
        for await (const part of req) {
          raw += part;
          if (raw.length > (gaming ? 32768 : 8192))
            return reply(413, { error: "Testo troppo lungo." });
        }
        let data;
        try {
          data = JSON.parse(raw);
        } catch {
          return reply(400, { error: "Dati non validi." });
        }
        if (gaming) {
          if (!allowed.includes("azar"))
            return reply(401, {
              error: "Accesso scaduto. Rientrate nella sala.",
            });
          if (lab) {
            const { forumApi } = await import("./private/azar/forum-api.mjs");
            const response = await forumApi(
              new Request("http://" + host + url, {
                method: "POST",
                headers: {
                  origin: req.headers.origin,
                  "content-type": "application/json",
                },
                body: raw,
              }),
              { AZAR_SANDBOX_DB: (await lab).DB },
            );
            return reply(response.status, await response.json());
          }
          if (linked) {
            const uid = require("./private/azar/wallet").viewer(
              req.headers,
              raw,
              process.env.AZAR_GATEWAY_SECRET,
            );
            if (
              !uid ||
              (session.viewer && session.viewer !== uid) ||
              (!session.viewer && data?.action !== "state")
            )
              return reply(401, {
                error: "Rientrate dalla vostra area personale.",
              });
            session.viewer = uid;
            return reply(...linked.api(uid, data));
          }
          let account = req.headers.cookie?.match(
            /(?:^|; )azarDemo=([a-f0-9]{48})(?:;|$)/,
          )?.[1];
          if (!account) {
            if (data?.action !== "state")
              return reply(401, {
                error: "Riaprite la sala per accedere al conto.",
              });
            account = token();
            res.setHeader(
              "Set-Cookie",
              "azarDemo=" +
                account +
                "; HttpOnly; SameSite=Strict; Path=" +
                tables +
                "; Max-Age=31536000",
            );
          }
          return reply(...casino.api(account, data));
        }
        return reply(...bookings.api(url.slice(5), data));
      }
      if (url === "/onyx/" || url === "/members") return redirect();
      if (!url.startsWith("/members/")) return send(404);
      if (url === tables.slice(0, -1)) return redirect(tables);
      if (url.startsWith(tables) && ["GET", "HEAD"].includes(req.method)) {
        if (!allowed.includes("azar"))
          return url === tables ? send(200, portal.gate()) : send(404);
        if (host === "127.0.0.1:1893" && !lab && !linked) {
          if (url !== tables) return send(404);
          res.setHeader(
            "Content-Security-Policy",
            "default-src 'self'; frame-src https://salvation-portafoglio.salvation-newsboard-bridge.workers.dev; frame-ancestors 'none'; base-uri 'none'",
          );
          return send(
            200,
            `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>El Azar · Grand Northern Hollow</title><link rel="stylesheet" href="/css/hollow.css"><link rel="stylesheet" href="/css/members.css"><script defer src="/js/guest.js"></script></head><body class="night"><main><section class="gate"><div><i class="maze"></i><h1>El Azar</h1><button class="btn to-tables">Cassa e tavoli di gioco ↗</button><a href="/members/azar/">Torna alla sala</a></div></section></main><iframe hidden id="officialTables" title="El Azar" width="100%" height="900" frameborder="0" referrerpolicy="origin"></iframe></body></html>`,
          );
        }
        if (url === tables) return serve("private/azar/tables.html");
        if (url === tables + "table.js" || url === tables + "table.css")
          return serve("private/azar/" + url.slice(tables.length));
        return send(404);
      }
      const root = url === "/members/";

      if (req.method === "POST") {
        if (req.headers.origin !== "http://" + host) return send(403);
        if (url === "/members/logout") {
          sessions.delete(id);
          res.setHeader(
            "Set-Cookie",
            "gnh=; HttpOnly; SameSite=Strict; Path=/members/; Max-Age=0",
          );
          return redirect();
        }
        if (!root && url !== tables) return send(404);
        {
          const key = token();
          sessions.set(key, { expires: Date.now() + 86400000 });
          res.setHeader(
            "Set-Cookie",
            "gnh=" +
              key +
              "; HttpOnly; SameSite=Strict; Path=/members/; Max-Age=86400",
          );
          return redirect(root ? "/members/" : tables);
        }
      }
      if (!allowed.length && root) return send(200, portal.gate());
      const [, , key, asset, idx, width] = url.split("/");
      if (!root && !allowed.includes(key)) return send(404);
      if (asset === "photo") {
        const room = spaces[key];
        if (
          !/^\d+$/.test(idx) ||
          !room.images[+idx] ||
          !["640", "1280"].includes(width)
        )
          return send(404);
        return serve(
          "private/" +
            (room.prefix || key) +
            room.images[+idx] +
            "-" +
            width +
            ".webp",
        );
      }
      if (asset) return send(404);
      return send(200, portal.room(root ? "onyx" : key));
    } catch {
      if (!res.headersSent) send(500, "Pagina non disponibile.");
    }
  })
  .listen(port, "127.0.0.1", () => console.log("http://" + host));
