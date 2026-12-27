import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const dir = await mkdtemp(join(tmpdir(), "fionia-http-"));
const server = spawn(
  process.execPath,
  [fileURLToPath(new URL("../server.mjs", import.meta.url))],
  {
    env: {
      ...process.env,
      FIONIA_STORE: dir,
      FIONIA_SAVE_TOKEN: "",
      FIONIA_SAVE_URL: "",
      HOST: "127.0.0.1",
      PORT: "18764",
    },
    stdio: ["ignore", "pipe", "inherit"],
  },
);
try {
  await once(server.stdout, "data");
  const api = async (a, d) => {
    const r = await fetch("http://127.0.0.1:18764/api/" + a, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(d),
    });
    assert.equal(r.status, 200);
    return r.json();
  };
  const a = await api("create", {}),
    b = await api("join", { code: a.code });
  await api("sync", { ...a, player: { x: 3, z: 4, zone: "town" } });
  let r = await api("sync", { ...b, player: { x: 9, z: 1, zone: "town" } });
  assert.equal(r.players[0].x, 3);
  r = await api("sync", { ...a, player: { x: 3 } });
  assert.equal(r.players[0].x, 9);
  await api("leave", b);
  assert.equal((await api("sync", { ...a, player: {} })).players.length, 0);
  console.log("PASS: create, join, sync both directions, leave");
} finally {
  server.kill();
  await once(server, "exit");
  await rm(dir, { recursive: true, force: true });
}
