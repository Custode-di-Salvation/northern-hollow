import { createRemoteJWKSet, jwtVerify } from "jose";
const root = "/members/azar/tavoli/";
const secure = (s) => {
  const url = new URL(s);
  if (url.protocol !== "https:" || url.username || url.password || url.hash)
    throw Error("Configurazione non valida");
  return url;
};
export function provider(config, transport = fetch, keys) {
  const { origin, issuer, authorize, token, jwks, client, uidClaim } = config;
  for (const value of [origin, issuer, authorize, token, jwks]) secure(value);
  if (
    secure(origin).origin !== origin ||
    !client ||
    !uidClaim ||
    !/^[a-zA-Z0-9_]+$/.test(uidClaim)
  )
    throw Error("Configurazione incompleta");
  const redirect = origin + root + "callback";
  const key =
    keys ?? createRemoteJWKSet(new URL(jwks), { timeoutDuration: 4000 });
  async function resolve(request, proof) {
    try {
      if (request.url !== origin + root + "api" || !proof) return null;
      const { code, verifier, nonce } = proof;
      if (
        typeof code !== "string" ||
        !code ||
        code.length > 4096 ||
        ![verifier, nonce].every(
          (v) => typeof v === "string" && /^[\w-]{43}$/.test(v),
        )
      )
        return null;
      const r = await transport(token, {
        method: "POST",
        redirect: "error",
        credentials: "omit",
        signal: AbortSignal.timeout(5000),
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code,
          code_verifier: verifier,
          client_id: client,
          redirect_uri: redirect,
        }),
      });
      if (!r.ok) return null;
      const { id_token } = await r.json();
      const { payload: p } = await jwtVerify(id_token, key, {
        issuer,
        audience: client,
        algorithms: ["RS256", "ES256"],
        maxTokenAge: "60s",
        requiredClaims: ["sub", "nonce", "exp", "iat"],
        clockTolerance: 3,
      });
      if (
        !p.sub ||
        typeof p.sub !== "string" ||
        p.nonce !== nonce ||
        p.aud !== client ||
        (p.azp !== undefined && p.azp !== client)
      )
        return null;
      const value = p[uidClaim];
      if (
        !["number", "string"].includes(typeof value) ||
        !/^[1-9]\d{0,9}$/.test(String(value)) ||
        Number(value) > 2147483647
      )
        return null;
      return Number(value);
    } catch {
      return null;
    }
  }
  return { resolve, publicConfig: { authorize, client, redirect } };
}
export function callback() {
  const nonce = crypto.randomUUID();
  return new Response(
    `<!doctype html><meta charset="utf-8"><script nonce="${nonce}">const params=new URLSearchParams(location.search);history.replaceState(null,"",location.pathname);parent.postMessage({type:"azar:code",state:params.get("state"),code:params.get("code")},location.origin)</script>`,
    {
      headers: {
        "Content-Type": "text/html;charset=utf-8",
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
        "Content-Security-Policy":
          "default-src 'none'; script-src 'nonce-" +
          nonce +
          "'; frame-ancestors 'self' https://salvation.forumcommunity.net",
      },
    },
  );
}
