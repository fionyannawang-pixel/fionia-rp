import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { placeable, reward } from "../src/rules.js";
const dir = await mkdtemp(join(tmpdir(), "fionia-v12-")),
  port = "18784";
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
  if (a === "build") b.unit ??= 101;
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
try {
  await start();
  const john = await call("create"),
    jay = await call("join", { code: john.code }),
    a = credentials(john),
    b = credentials(jay);
  const sync = (m, zone = "home") =>
    call("sync", {
      ...m,
      player: { x: 0, z: 3.1, zone, avatar: { style: "sweep", eyeTilt: 0.27 } },
    });
  async function desk(m, op, unit = 101, status = 200) {
    await call("sync", { ...m, player: { zone: "lobby", x: 0, z: 1 } });
    return call("flat", { ...m, op, unit }, status);
  }
  assert(!(await sync(b)).flat);
  await desk(b, "visit", 101, 409);
  await desk(a, "claim");
  await desk(b, "claim", 101, 409);
  await desk(b, "visit");
  let s = await sync(a),
    u = await sync(b);
  assert.equal(s.profile.stars, 1000);
  assert.equal(u.players[0].avatar.style, "Braids");
  const item = { kind: "chair", x: 0, z: 1.5, r: 0, color: "#eab36f" };
  assert(!placeable({ ...item, x: -3, z: 0 }, s.home, -1, "home"));
  assert(!placeable({ ...item, x: 6 }, [], -1, "home"));
  assert(
    !placeable(
      { ...item, kind: "floor" },
      [{ ...item, kind: "floor" }],
      -1,
      "plot",
    ),
  );
  assert(placeable({ ...item, kind: "roof" }, [item], -1, "plot"));
  assert.equal(reward("market", 3), 50);
  await call("build", { ...b, op: "place", item, rev: u.buildRev }, 403);
  await call("permit", { ...b, id: john.id, allow: true }, 403);
  await call("permit", { ...a, id: jay.id, allow: true });
  u = await sync(b);
  assert(u.editor);
  let j = await call("build", { ...b, op: "place", item, rev: u.buildRev });
  assert.equal(j.profile.stars, 960);
  assert.equal((await sync(a)).home.length, 9);
  await call("build", { ...a, op: "place", item, rev: j.buildRev }, 409);
  await call("build", { ...b, op: "place", item, rev: u.buildRev }, 409);
  j = await call("build", { ...b, op: "undo", rev: j.buildRev });
  assert.equal(j.profile.stars, 1000);
  j = await call("build", { ...b, op: "redo", rev: j.buildRev });
  assert.equal(j.profile.stars, 960);
  await call("permit", { ...a, id: jay.id, allow: false });
  await call("build", { ...b, op: "remove", index: 0, rev: j.buildRev }, 403);
  console.log(
    "PASS — role checks, bounds, stale builds, collision, refund, redo and revocation",
  );
  const starter = s.home[0];
  assert.equal(starter.kind, "sofa");
  const paint = {
    ...a,
    op: "paint",
    index: 0,
    item: { ...starter, color: "#35648a" },
    rev: (await sync(a)).buildRev,
  };
  await call("build", { ...paint, ...b }, 403);
  await call("build", { ...paint, item: { ...paint.item, x: 3 } }, 409);
  await call("build", paint);
  assert.equal((await sync(b)).home[0].color, "#35648a");
  await call(
    "closet",
    { ...a, outfits: [], designs: [{ outfit: "petal" }] },
    403,
  );
  await call("closet", {
    ...a,
    outfits: [],
    designs: [
      {
        shirt: "#014c41",
        Laces: "#efb443",
        outfit: "jacket",
        pattern: "blossom",
        ink: "#a4bd12",
        repeatScale: 1.25,
      },
    ],
  });
  let listing = await call("list", { ...a, index: 0 });
  await call("buy", { ...a, id: listing.id }, 409);
  const bought = await call("buy", { ...b, id: listing.id, price: -90000 });
  assert.equal(bought.profile.stars, 880);
  assert.equal(bought.profile.designs[0].Laces, "#efb443");
  assert.equal(bought.profile.designs[0].shirt, "#014c41");
  assert.equal(bought.profile.designs[0].pattern, "blossom");
  assert.equal(bought.profile.designs[0].ink, "#a4bd12");
  assert.equal(bought.profile.designs[0].repeatScale, 1.25);
  await call("buy", { ...b, id: listing.id }, 404);
  assert.equal((await sync(a)).profile.stars, 1080);
  await call("spend", { ...b, kind: "buyCar", value: "mint" }, 409);
  await call("spend", { ...b, kind: "adopt", value: "dog" });
  assert.equal((await sync(b)).profile.stars, 580);
  console.log(
    "PASS — listing price, transfer, self-trade, replay, overdraft, pet ownership",
  );
  await call("start", { ...b, kind: "market" }, 409);
  await sync(b, "market");
  await call("start", { ...b, kind: "market" }, 403);
  await call("service", {
    ...b,
    op: "interview",
    k: "market",
    answers: [0, 2],
  });
  const task = await call("start", { ...b, kind: "market" });
  assert(!("answer" in task));
  await new Promise((r) => setTimeout(r, 610));
  const answer = task.options.indexOf(
    String(
      task.prompt
        .split(" + ")
        .map(Number)
        .reduce((a, b) => a + b, 0),
    ),
  );
  await call(
    "finish",
    { ...b, nonce: task.nonce, answer: (answer + 1) % 3 },
    400,
  );
  const finished = await call("finish", { ...b, nonce: task.nonce, answer });
  assert.equal(finished.profile.stars, 620);
  await call("finish", { ...b, nonce: task.nonce, answer }, 409);
  await call("post", { ...a, topic: "style" });
  const post = (await sync(b)).feed[0];
  await call("heart", { ...b, id: post.id });
  assert.equal((await sync(a)).feed[0].count, 1);
  await call("erase", { ...b, id: post.id }, 403);
  await call("phrase", { ...b, phrase: "not a permitted phrase" }, 400);
  await call("phrase", { ...b, phrase: "Hello!" });
  await call("phrase", { ...b, phrase: "Hello!" }, 429);
  await call("report", { ...a, id: jay.id });
  await call("block", { ...b, id: john.id });
  assert.equal((await sync(b)).feed.length, 0);
  assert.equal((await sync(a)).players.length, 0);
  console.log(
    "PASS — career, replay protection, feed permissions, block, rate limit, reports",
  );
  const resident = await call("join", { code: a.code }),
    c = credentials(resident);
  await sync(c);
  await call("reside", c, 403);
  await call("offer", { ...c, id: john.id }, 403);
  await call("offer", { ...a, id: resident.id });
  assert((await sync(c)).invitation);
  await call("decline", c);
  assert(!(await sync(c)).editor);
  await call("offer", { ...a, id: resident.id });
  await call("reside", c);
  assert((await sync(c)).remembered);
  assert(!(await sync(c)).profile.residents);
  await call("list", { ...a, index: 0, price: 1 }, 400);
  const premium = await call("list", { ...a, index: 0, price: 120 });
  await call("buy", { ...c, id: premium.id, price: 40 });
  assert.equal((await sync(c)).profile.stars, 880);
  assert.deepEqual((await sync(a)).profile.sales, { sold: 2, earned: 200 });
  const spend = { ...c, kind: "outfit", value: "petal" };
  await call("spend", { ...spend, value: "#ffddee" }, 409);
  const boughtCut = await call("spend", spend);
  assert.equal(boughtCut.profile.stars, 740);
  await call("spend", spend, 409);
  await stop();
  await start();
  const memory = await call("create", { secret: jay.secret });
  assert.equal(memory.profile.stars, 620);
  assert.equal(memory.profile.pets[0].type, "dog");
  assert.equal(memory.profile.career.market, 1);
  assert.equal(memory.profile.designs.length, 1);
  const home = await call("create", { secret: john.secret });
  assert.equal(home.profile.furniture.length, 9);
  assert.equal(home.profile.stars, 1200);
  assert.equal(home.profile.furniture[0].color, "#35648a");
  const again = await call("join", {
    code: home.code,
    secret: resident.secret,
  });
  assert.deepEqual(again.profile.unlocks, ["petal"]);
  const back = credentials(again),
    h = credentials(home);
  assert(!(await sync(back)).editor);
  await desk(back, "visit", 101, 409);
  await desk(h, "enter");
  await desk(back, "visit");
  assert((await sync(back)).editor);
  await call("endstay", back);
  assert(!(await sync(back)).editor);
  await call("offer", { ...h, id: again.id });
  await call("reside", back);
  const entry = (await sync(h)).housemates[0];
  assert.deepEqual(Object.keys(entry).sort(), ["id", "label"]);
  await call("leave", back);
  await call("forget", { ...h, id: entry.id });
  const guest = await call("join", {
    code: home.code,
    secret: resident.secret,
  });
  assert(!(await sync(credentials(guest))).editor);
  await call("spend", { ...h, kind: "adopt", value: "bunny" });
  await call("spend", { ...h, kind: "adopt", value: "hamster" });
  await call("spend", { ...h, kind: "adopt", value: "unlisted" }, 409);
  const avatar = {
    expression: "calm",
    style: "Braids",
    outfit: "Garden",
    accessory: "bare",
    earrings: false,
    pins: false,
  };
  await call("sync", {
    ...h,
    player: { zone: "home", avatar, pet: "hamster" },
  });
  assert.equal((await sync(credentials(guest))).players[0].pet, null);
  await desk(credentials(guest), "visit");
  const shown = (await sync(credentials(guest))).players.find(
    (v) => v.id === home.id,
  );
  assert.equal(shown.pet, "hamster");
  for (const [k, v] of Object.entries(avatar)) assert.equal(shown.avatar[k], v);
  const boy = {
    style: "Wave",
    outfit: "Marina",
    Zip: "#334455",
    Badge: "#fceaaa",
    expression: "classic",
    eyeSize: 1.09,
    legs: 1.3,
  };
  await call("sync", { ...h, player: { zone: "home", avatar: boy } });
  const seen = (await sync(credentials(guest))).players.find(
    (v) => v.id === home.id,
  );
  for (const [k, v] of Object.entries(boy)) assert.equal(seen.avatar[k], v);
  console.log(
    "PASS — second client sees updated style, removed accessories and hamster",
  );
  console.log(
    "PASS — mutual grants, restart, resident withdrawal, offline revocation, flexible prices & sales",
  );
  await call("create", { secret: "0".repeat(48) }, 403);
  await call("sync", a, 404);
  const hidden = await fetch(
    "http://127.0.0.1:" + port + "/.private/residents.json",
  );
  assert.equal(hidden.status, 404);
  console.log(
    "PASS — actual restart, secret validation, private storage and expired sessions",
  );
} finally {
  await stop();
  await rm(dir, { recursive: true, force: true });
}
