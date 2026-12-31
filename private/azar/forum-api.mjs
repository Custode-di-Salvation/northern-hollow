import { account } from "./wallet-d1.mjs";
// Only loopback simulations may rely on the same client hint as the shop.
export async function forumApi(request, env, resolveViewer) {
  const url = new URL(request.url);
  const reply = (status, data) =>
    Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
  const deny = () =>
    reply(401, { error: "Rientrate dalla vostra area personale." });
  if (
    request.method !== "POST" ||
    request.headers.get("Origin") !== url.origin ||
    request.headers.get("Content-Type") !== "application/json"
  )
    return deny();
  const raw = await request.text();
  if (raw.length > 32768)
    return reply(413, { error: "Richiesta troppo lunga." });
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return deny();
  }
  const uid = body?.viewer;
  if (!Number.isSafeInteger(uid) || uid < 1) return deny();
  if (url.hostname === "127.0.0.1" && env.AZAR_SANDBOX_DB)
    return reply(...(await account(env.AZAR_SANDBOX_DB, uid, body)));
  if (!resolveViewer || (await resolveViewer(request, body.proof)) !== uid)
    return deny();
  return reply(...(await account(env.DB, uid, body)));
}
