// Single-writer profile backup. No external request without both operator settings.
import { existsSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { createHash } from "node:crypto";
function digest(s) {
  return createHash("sha256").update(s).digest("hex");
}
function atomic(file, bytes) {
  writeFileSync(file + ".tmp", bytes, { mode: 0o600 });
  renameSync(file + ".tmp", file);
}
export async function openMirror({ url, token, dir }) {
  if (!url && !token) return null;
  if (!url || !token)
    throw Error("Both FIONIA_SAVE_URL and FIONIA_SAVE_TOKEN are required");
  const remote = new URL(url);
  if (
    remote.username ||
    remote.password ||
    remote.search ||
    remote.hash ||
    !(
      remote.protocol === "https:" ||
      (remote.hostname === "127.0.0.1" && remote.protocol === "http:")
    )
  )
    throw Error("Use a private HTTPS storage object URL");
  const cache = dir + "/mirror.json";
  const meta = existsSync(cache)
    ? JSON.parse(readFileSync(cache, "utf8"))
    : null;
  const id = digest(remote.href);
  if (meta && meta.id !== id)
    throw Error(
      "Separate storage directories are required for different backups.",
    );
  const headers = { Authorization: "Bearer " + token };
  let etag = null,
    queued = "",
    writing = false,
    conflict = false,
    failed = false,
    last = "";
  const request = (method, extra = {}, body) =>
    fetch(remote, {
      method,
      headers: { ...headers, ...extra },
      body,
      redirect: "error",
      signal: AbortSignal.timeout(7000),
    });
  const tag = (res) => {
    const v = res.headers.get("etag");
    if (!v || !/^"[^"]+"$/.test(v)) throw Error("Strong ETag required");
    return v;
  };
  const state = () =>
    conflict
      ? "conflict"
      : failed
        ? "pending-retry"
        : writing || queued
          ? "syncing"
          : "synced";
  async function push() {
    if (writing || conflict || !queued) return;
    writing = true;
    try {
      while (queued) {
        const bytes = queued;
        queued = "";
        if (digest(bytes) === last) continue;
        try {
          const r = await request(
            "PUT",
            {
              "Content-Type": "application/json",
              ...(etag ? { "If-Match": etag } : { "If-None-Match": "*" }),
            },
            bytes,
          );
          if (r.status === 412 || r.status === 409) {
            conflict = true;
            return;
          }
          if (!r.ok) throw Error("Save not acknowledged");
          etag = tag(r);
          last = digest(bytes);
          atomic(cache, JSON.stringify({ id, etag, last }));
          failed = false;
        } catch {
          failed = true;
          if (!queued) queued = bytes;
          setTimeout(push, 15000).unref();
          return;
        }
      }
    } finally {
      writing = false;
    }
  }
  const pack = (profiles) => JSON.stringify({ version: 1, profiles });
  const schedule = (profiles) => {
    queued = pack(profiles);
    void push();
  };
  async function restore(local) {
    const res = await request("GET");
    if (res.status === 404) {
      if (meta)
        throw Error("Remote save is missing. Existing local data preserved.");
      schedule(local);
      return local;
    }
    if (!res.ok)
      throw Error("Private storage unavailable. Local save preserved.");
    const data = await res.json();
    etag = tag(res);
    if (
      data.version !== 1 ||
      !data.profiles ||
      Array.isArray(data.profiles) ||
      typeof data.profiles !== "object" ||
      !Object.entries(data.profiles).every(
        ([id, v]) =>
          /^[a-f0-9]{64}$/.test(id) &&
          Number.isSafeInteger(v.stars) &&
          v.stars >= 0 &&
          Array.isArray(v.furniture),
      )
    )
      throw Error("Invalid private save");
    const next = digest(pack(data.profiles)),
      old = digest(pack(local));
    if (Object.keys(local).length && old !== next) {
      if (!meta || (old !== meta.last && etag !== meta.etag))
        throw Error("Divergent saves. Both copies preserved.");
      if (old !== meta.last) {
        last = next;
        schedule(local);
        return local;
      }
    }
    last = next;
    atomic(cache, JSON.stringify({ id, etag, last }));
    return data.profiles;
  }
  return { restore, schedule, state };
}
