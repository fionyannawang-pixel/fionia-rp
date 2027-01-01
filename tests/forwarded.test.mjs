import { test } from "node:test";
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtemp, rm } from "node:fs/promises";
import { once } from "node:events";

test("Forwarded HTTPS and two separate players", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "fionia-rp-"));
  Object.assign(process.env, {
    FIONIA_STORE: dir,
    FIONIA_SAVE_URL: "",
    FIONIA_SAVE_TOKEN: "",
    CODESPACES: "true",
    CODESPACE_NAME: "fionia-test",
    GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN: "app.github.dev",
    PORT: "18787",
  });
  const { server } = await import("../server.mjs");
  t.after(async () => {
    server.close();
    server.closeAllConnections();
    await rm(dir, { recursive: true, force: true });
  });
  if (!server.listening) await once(server, "listening");
  const origin = "https://fionia-test-18787.app.github.dev";
  async function call(action, data = {}, from = origin) {
    return fetch("http://127.0.0.1:18787/api/" + action, {
      method: "POST",
      headers: { "content-type": "application/json", origin: from },
      body: JSON.stringify(data),
    });
  }
  assert.equal(
    (await call("create", {}, "https://other-18787.app.github.dev")).status,
    403,
  );
  await t.test(
    "Pages can read readiness but cannot use the game API",
    async () => {
      const root = "http://127.0.0.1:" + server.address().port;
      const pagesOrigin = "https://fionyannawang-pixel.github.io";
      const status = await fetch(root + "/status", {
        headers: { origin: pagesOrigin },
      });
      assert.equal(
        status.headers.get("access-control-allow-origin"),
        pagesOrigin,
      );
      assert.equal(
        status.headers.get("access-control-allow-credentials"),
        null,
      );
      assert.equal(status.headers.get("cache-control"), "no-store");
      assert.deepEqual(await status.json(), { service: "fionia-rp" });
      const reply = await fetch(root + "/api/directory", {
        method: "POST",
        headers: { origin: pagesOrigin, "content-type": "application/json" },
        body: "{}",
      });
      assert.equal(reply.status, 403);
      assert.equal(reply.headers.get("access-control-allow-origin"), null);
    },
  );

  const host = await (await call("create")).json();
  assert.equal(host.code.length, 10);
  const guest = await (await call("join", { code: host.code })).json();
  assert.notEqual(host.id, guest.id);
  const sync = async (user, x) =>
    (
      await call("sync", {
        token: user.token,
        code: host.code,
        player: { x, zone: "town" },
      })
    ).json();
  await sync(guest, 3);
  assert.equal((await sync(host, 8)).players[0].x, 3);
  assert.equal((await sync(guest, 4)).players[0].x, 8);

  const change = (user, kind, value) =>
    call("world", { token: user.token, code: host.code, kind, value });
  assert.equal((await change(guest, "hour", 1320)).status, 403);
  assert.equal((await change(host, "weather", "not-a-sky")).status, 400);
  assert.equal((await change(host, "hour", Infinity)).status, 400);
  await change(host, "weather", "snow");
  await change(host, "hour", 120);
  const late = await (
    await call("join", {
      code: host.code,
      world: { minutes: 600, weather: "rain" },
    })
  ).json();
  assert.equal(late.world.weather, "snow");
  assert(late.world.minutes >= 120 && late.world.minutes < 122);
  const independent = await (await call("create")).json();
  assert.equal(independent.world.weather, "sunny");
  await call("leave", { code: host.code, token: host.token });
  const next = await sync(guest, 4);
  assert(
    next.host && next.world.weather === "snow" && next.world.minutes < 122,
  );
  assert.equal((await change(guest, "weather", "auto")).status, 200);
  assert.equal((await sync(guest, 4)).world.auto, true);
});

import { newWorld, projectWorld, setWorld } from "../src/world.js";
test("Clock wraps at midnight and weather changes at shared 90-second boundaries", () => {
  const w = newWorld({ minutes: 1439, weather: "rain" }, 0);
  assert.equal(projectWorld(w, 1000).minutes.toFixed(1), "0.8");
  assert.equal(projectWorld(w, 89999).weather, "rain");
  assert.equal(projectWorld(w, 90000).weather, "snow");
  assert.equal(projectWorld(w, 180000).weather, "sunny");
  const held = setWorld(w, "weather", "cloudy", 2000);
  assert.equal(projectWorld(held, 320000).weather, "cloudy");
  const again = setWorld(held, "weather", "auto", 330000);
  assert.equal(projectWorld(again, 420000).weather, "rain");
});
