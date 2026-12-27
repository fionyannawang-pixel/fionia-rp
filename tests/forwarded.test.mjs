import { test } from "node:test";
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtemp, rm } from "node:fs/promises";
import { once } from "node:events";

test("Private forwarded HTTPS and two separate players", async (t) => {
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
});
