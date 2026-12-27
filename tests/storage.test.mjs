// Protocol fixture bound only to loopback. Exercises actual HTTP conditional writes.
import { openMirror } from "../storage.mjs";
import http from "node:http";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { once } from "node:events";
import { join } from "node:path";
let bytes,
  rev = 0;
const tag = () => '"rev-' + rev + '"';
const service = http.createServer(async (req, res) => {
  if (req.headers.authorization !== "Bearer test-only") {
    res.writeHead(401);
    return res.end();
  }
  if (req.method === "GET") {
    res.writeHead(bytes ? 200 : 404, { ETag: tag() });
    return res.end(bytes);
  }
  if (
    bytes
      ? req.headers["if-match"] !== tag()
      : req.headers["if-none-match"] !== "*"
  ) {
    res.writeHead(412);
    return res.end();
  }
  bytes = "";
  for await (const c of req) bytes += c;
  rev++;
  res.writeHead(200, { ETag: tag() });
  res.end();
});
service.listen(0, "127.0.0.1");
await once(service, "listening");
const dir = await mkdtemp(join(tmpdir(), "fionia-mirror-")),
  dir2 = await mkdtemp(join(tmpdir(), "fionia-mirror-"));
const opts = {
  url: "http://127.0.0.1:" + service.address().port + "/save.json",
  token: "test-only",
  dir,
};
const settle = async (m) => {
  for (let i = 0; i < 80 && m.state() === "syncing"; i++)
    await new Promise((r) => setTimeout(r, 18));
};
try {
  assert.equal(await openMirror({ dir }), null);
  const m = await openMirror(opts),
    id = "a".repeat(64),
    local = { [id]: { stars: 1000, furniture: [] } };
  await m.restore(local);
  await settle(m);
  assert.equal(m.state(), "synced");
  local[id].stars = 980;
  m.schedule(local);
  await settle(m);
  const other = await openMirror({ ...opts, dir: dir2 });
  assert.deepEqual(await other.restore({}), local);
  local[id].stars = 970;
  m.schedule(local);
  await settle(m);
  other.schedule({});
  await settle(other);
  assert.equal(other.state(), "conflict");
  assert.equal(JSON.parse(bytes).profiles[id].stars, 970);
  console.log(
    "PASS — HTTP backup, clean restore, conditional-write conflict preserves newer copy",
  );
} finally {
  service.close();
  await rm(dir, { recursive: true, force: true });
  await rm(dir2, { recursive: true, force: true });
}
