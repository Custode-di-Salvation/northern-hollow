export const config = {
  path: ["/api/availability", "/api/book", "/api/cancel"],
};
export default async function (req) {
  const url = new URL(req.url);
  if (
    req.method !== "POST" ||
    url.origin !== "https://northen-hollow.netlify.app" ||
    req.headers.get("origin") !== url.origin ||
    req.headers.get("content-type") !== "application/json"
  )
    return Response.json({ error: "Richiesta non valida." }, { status: 403 });
  const body = await req.text();
  if (body.length > 8192)
    return Response.json({ error: "Testo troppo lungo." }, { status: 413 });
  try {
    const result = await fetch(
      "https://gnh-reception.salvation-newsboard-bridge.workers.dev" +
        url.pathname,
      {
        method: "POST",
        headers: { origin: url.origin, "content-type": "application/json" },
        body,
        redirect: "error",
        signal: AbortSignal.timeout(8500),
      },
    );
    return Response.json(await result.json(), {
      status: result.status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json(
      { error: "La reception non è raggiungibile. Riprovate." },
      { status: 503 },
    );
  }
}
