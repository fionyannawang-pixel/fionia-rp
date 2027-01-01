// Only the game server can receive room or resident credentials.
export const onPages = location.hostname.endsWith(".github.io");
export const hasServer = !onPages && location.protocol !== "file:";
export const multiplayer =
  "https://orange-couscous-96qrr99p794jh94xp-8080.app.github.dev/";

export async function serverReady() {
  try {
    const r = await fetch(multiplayer + "status", {
      credentials: "omit",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      redirect: "error",
      signal: AbortSignal.timeout(6000),
    });
    return r.ok && (await r.json()).service === "fionia-rp";
  } catch {
    return false;
  }
}

export async function gameRequest(path, body, T) {
  const unavailable = () =>
    Error(
      T(
        "The multiplayer server is unavailable. Try again in a moment or play solo.",
        "暂时连不上联机服。可以稍后重试，或先玩单人。",
      ),
    );
  if (!hasServer) throw unavailable();
  let r, j;
  try {
    r = await fetch("/api/" + path, {
      method: "POST",
      signal: AbortSignal.timeout(12000),
      redirect: "error",
      mode: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!/^application\/json\b/i.test(r.headers.get("content-type") || ""))
      throw unavailable();
    j = await r.json();
  } catch {
    throw unavailable();
  }
  if (!j || typeof j !== "object" || Array.isArray(j)) throw unavailable();
  // Only game errors may invalidate a session. Ignore proxy/login pages.
  if (!r.ok) {
    if (typeof j.error !== "string" || !j.error) throw unavailable();
    throw Object.assign(Error(j.error), { status: r.status });
  }
  if (path === "directory" && !Array.isArray(j.public)) throw unavailable();
  return j;
}
