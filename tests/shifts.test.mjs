import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { placeable, reward } from "../src/rules.js";
const dir = await mkdtemp(join(tmpdir(), "fionia-v12-")),
  port = "18786";
let proc;
const start = async () => {
  proc = spawn(
    process.execPath,
    [fileURLToPath(new URL("../server.mjs", import.meta.url))],
    {
      env: {
        ...process.env,
        FIONIA_SAVE_TOKEN: "",
        FIONIA_SAVE_URL: "",
        PORT: port,
        FIONIA_STORE: dir,
      },
      stdio: ["ignore", "pipe", "inherit"],
    },
  );
  await once(proc.stdout, "data");
};
const stop = async () => {
  if (proc?.exitCode === null && !proc.killed) {
    proc.kill();
    await once(proc, "exit");
  }
};
const call = async (a, b = {}, status = 200) => {
  const res = await fetch("http://127.0.0.1:" + port + "/api/" + a, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(b),
  });
  const data = await res.json();
  assert.equal(
    res.status,
    status,
    a + " " + JSON.stringify(data).slice(0, 200),
  );
  return data;
};
const credentials = ({ code, token }) => ({ code, token });
import { readFileSync } from "node:fs";
import {
  roles,
  jobSite,
  stations,
  drinks,
  dishes,
  answerWord,
  order,
  matches,
} from "../src/activities.js";
import { venues } from "../src/venues.js";
import { furnish, migrateWardrobe } from "../src/rules.js";
const places = JSON.parse(
  readFileSync(new URL("../art/places.json", import.meta.url)),
);
const old = {
  furnished: true,
  furniture: [
    { kind: "table", x: -3, z: 0, r: 0 },
    { kind: "chair", x: -1.7, z: 0, r: Math.PI / 2 },
  ],
  avatar: { style: "Indigo", hair: "#36345b" },
  outfits: [{ style: "Indigo" }],
};
const moved = structuredClone(old);
moved.furniture[1].x = 2;
furnish(old);
furnish(moved);
assert.equal(old.furniture[1].r, (3 * Math.PI) / 2);
assert.equal(moved.furniture[1].r, Math.PI / 2);
old.furniture[1].r = Math.PI / 2;
furnish(old);
assert.equal(old.furniture[1].r, Math.PI / 2);
migrateWardrobe(old);
assert.deepEqual(old.avatar, { style: "Russet", hair: "#36345b" });
assert.equal(old.outfits[0].style, "Russet");
assert.equal(Object.keys(venues).length, 13);
let chairs = 0;
for (const [id, room] of Object.entries(venues)) {
  for (const [type, x, z, yaw] of room.props) {
    if (type !== "chair") continue;
    chairs++;
    const expected =
      id === "cafe"
        ? 0.2
        : id === "restaurant"
          ? z < 0
            ? -1.536
            : 1.917
          : id === "school"
            ? z < 0
              ? -1.18
              : 1.382
            : -3;
    assert((expected - z) * Math.cos(yaw) > 0.5, id);
  }
}
assert.equal(chairs, 30);
console.log("PASS 30 chairs, legacy placement, rotations, saved navy colour");
const solution = (q) => {
  if (q.cards) return q.cards.map((c) => c.answer);
  if (q.items) return q.items;
  if (q.route) return q.route;
  if (q.guests)
    return [...q.guests]
      .sort((a, b) => a.time - b.time)
      .map((g) => g.name * 3 + g.room);
  if (q.dish != null)
    return [...dishes[q.dish][2], q.dish < 2 ? 0 : q.dish - 1, q.table];
  if (q.lines) return [drinks[q.drink][2], q.lines];
  if (q.words) return q.words.map(answerWord);
  return q.style;
};
for (const k of Object.keys(roles))
  for (const n of [0, 3, 6, 15, 30]) {
    const q = order(k, n);
    assert.equal(q.pay, reward(k, n));
    assert(matches(q, solution(q)));
    assert(!matches(q, []));
  }
try {
  await start();
  const host = await call("create"),
    visitor = await call("join", { code: host.code });
  let amount = 1000;
  for (const k of Object.keys(roles)) {
    const client = credentials(host);
    const zone = jobSite(k);
    const move = (x, z) =>
      call("sync", { ...client, player: { zone, x, z, avatar: {} } });
    await move(0, 3);
    await call("start", { ...client, kind: k, mode: "shift" }, 403);
    if (["teacher", "doctor"].includes(k)) {
      await call(
        "service",
        { ...client, op: "interview", k, answers: [k.length % 2, 2] },
        409,
      );
      await call("service", {
        ...client,
        op: "exam",
        k,
        answers: k === "doctor" ? [0, 1, 2] : [1, 0, 2],
      });
      await call("start", { ...client, kind: k, mode: "shift" }, 403);
    }
    await call("service", {
      ...client,
      op: "interview",
      k,
      answers: [k.length % 2, 2],
    });
    const q = await call("start", { ...client, kind: k, mode: "shift" });
    const req = { ...client, nonce: q.nonce };
    assert.equal(q.pay, reward(k, 0));
    const answer = solution(q);
    await new Promise((r) => setTimeout(r, 570));
    await call("finish", { ...req, answer: [] }, 400);
    if (q.items || q.route || k === "restaurant")
      await call("finish", { ...req, answer }, 400);
    if (q.items || q.route) {
      for (const stop of answer) {
        const target = places.find((p) => p.id === stop);
        if (q.items) await move(...stations(k)[stop]);
        else await move(target.x, target.z + target.d / 2 + 1);
        await call("checkpoint", { ...req, stop });
        await call("checkpoint", { ...req, stop }, 409);
      }
      if (q.items) await move(0, -1.54);
    }
    if (k === "restaurant") await move(...stations(k)[q.table]);
    const receipt = await call("finish", { ...req, answer });
    assert.equal(receipt.profile.stars, (amount += q.pay));
    assert.equal(receipt.profile.career[k], 1);
    await call("finish", { ...req, answer }, 409);
    console.log("Server PASS", k, amount);
    if (k !== "school") await new Promise((r) => setTimeout(r, 2230));
  }
  const unchanged = await call("sync", {
    ...credentials(visitor),
    player: { zone: "town", x: 0, z: 0 },
  });
  assert.equal(unchanged.profile.stars, 1000);
} finally {
  await stop();
  await rm(dir, { recursive: true, force: true });
}
