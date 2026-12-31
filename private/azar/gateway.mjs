// Server only. resolveViewer must verify the active forum session independently
// of any browser-supplied user id. Never forward cookies to El Azar.
export async function identityHeaders(request, resolveViewer, secret) {
  const url = new URL(request.url);
  if (
    request.method !== "POST" ||
    url.pathname !== "/members/azar/tavoli/api" ||
    request.headers.get("origin") !== url.origin ||
    request.headers.get("content-type") !== "application/json" ||
    !secret ||
    secret.length < 32
  )
    throw Error("Gateway non disponibile");
  const uid = await resolveViewer(request);
  if (!Number.isSafeInteger(uid) || uid < 1 || uid > 999999999999999)
    throw Error("Sessione non verificata");
  const time = String(Date.now());
  const raw = await request.clone().text();
  if (raw.length > 32768) throw Error("Richiesta troppo grande");
  const encode = (s) => new TextEncoder().encode(s);
  const key = await crypto.subtle.importKey(
    "raw",
    encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encode(["azar-v1", uid, time, raw].join("\n")),
  );
  return {
    "x-azar-viewer": String(uid),
    "x-azar-time": time,
    "x-azar-signature": Array.from(new Uint8Array(signature), (v) =>
      v.toString(16).padStart(2, "0"),
    ).join(""),
  };
}
