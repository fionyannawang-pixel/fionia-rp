import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
const dir = await mkdtemp(join(tmpdir(), "fionia-v12-")),
  port = "18789";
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
try {
  await start();
  const self = await call("create");
  const a = credentials(self),
    guest = await call("join", { code: a.code }),
    b = credentials(guest);
  const move = (m, zone, x = 0, z = 1, extra = {}) =>
    call("sync", { ...m, player: { zone, x, z, ...extra } });
  const desk = (m, unit, op, status = 200) =>
    call("flat", { ...m, unit, op }, status);
  const use = (m, op, k, i, status = 200) =>
    call("service", { ...m, op, k, i }, status);
  const apply = (m, k, answers, status = 200) =>
    call("service", { ...m, op: "interview", k, answers }, status);
  await move(a, "town");
  await desk(a, 102, "claim", 409);
  await Promise.all([move(a, "lobby"), move(b, "lobby")]);
  const attempts = await Promise.all(
    [a, b].map(
      async (m) =>
        (
          await fetch("http://127.0.0.1:" + port + "/api/flat", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ ...m, unit: 102, op: "claim" }),
          })
        ).status,
    ),
  );
  assert.deepEqual([...attempts].sort(), [200, 409]);
  await desk(attempts[0] === 409 ? a : b, 103, "claim");
  const first = await move(a, "home"),
    second = await move(b, "home");
  assert.notEqual(first.flat, second.flat);
  assert.equal(first.players[0].zone, "private");
  assert(first.editor && second.editor);
  await call("permit", { ...a, id: guest.id, allow: true }, 403);
  await move(a, "lobby");
  await desk(a, first.flat, "claim", 409);
  const visiting = await desk(a, second.flat, "visit");
  const paint = {
    ...a,
    op: "paint",
    index: 0,
    item: { ...visiting.home[0], color: "#227799" },
    unit: second.flat,
    rev: visiting.buildRev,
  };
  await call("build", paint, 403);
  await call("permit", { ...b, id: self.id, allow: true });
  await call("build", { ...paint, unit: first.flat }, 409);
  const done = await call("build", paint);
  assert.equal(done.home[0].color, "#227799");
  await move(b, "town");
  await call("build", { ...paint, rev: done.buildRev }, 403);
  assert.equal((await move(a, "home")).flat, null);
  await move(a, "lobby");
  await desk(a, second.flat, "visit", 409);
  await move(b, "lobby");
  await desk(b, second.flat, "enter");
  assert(!(await desk(a, second.flat, "visit")).editor);
  await move(a, "lobby");
  assert.notEqual(
    (await desk(a, first.flat, "enter")).home[0].color,
    "#227799",
  );
  console.log(
    "PASS simultaneous claims, unit isolation, non-host consent, eviction and permission expiry",
  );
  await move(a, "clinic");
  await move(b, "clinic");
  await use(b, "ticket", null, null, 409);
  await use(b, "sick", "stars");
  const number = (await use(b, "ticket")).services.visit.number;
  await use(b, "ticket", null, null, 409);
  await use(a, "call", null, number, 409);
  await apply(a, "clinic", [0, 2]);
  await use(a, "call", null, number);
  await apply(a, "doctor", [0, 2], 409);
  await call(
    "service",
    { ...a, op: "exam", k: "doctor", answers: [1, 1, 1] },
    409,
  );
  await call("service", { ...a, op: "exam", k: "doctor", answers: [0, 1, 2] });
  await apply(a, "doctor", [0, 2]);
  await use(a, "refer", null, number, 409);
  await move(b, "clinic", -3.8, -0.46);
  await use(a, "refer", null, number);
  await use(b, "recover", null, null, 409);
  const bed = async (m) =>
    move(m, "ward", 2.62, -2.25, { seat: "bed", act: "rest" });
  assert(!(await bed(b)).bedRejected);
  assert((await bed(a)).bedRejected);
  await use(b, "recover", null, null, 409);
  await new Promise((r) => setTimeout(r, 2450));
  assert.equal((await use(b, "recover")).profile.life.visits, 1);
  await use(b, "recover", null, null, 409);
  console.log(
    "PASS licensed referral, reception, single bed occupancy and discharge",
  );
  await move(a, "school");
  await move(b, "school");
  await use(a, "teach", null, 0, 409);
  await call("service", { ...a, op: "exam", k: "teacher", answers: [1, 0, 2] });
  await apply(a, "teacher", [1, 2]);
  await use(a, "teach", null, 2);
  assert.equal((await move(b, "school")).services.topic, 2);
  await use(b, "study", 2, 0, 409);
  await use(b, "study", 2, 1);
  await use(b, "study", 2, 1, 409);
  assert.equal((await move(a, "school")).services.submissions, 1);
  await move(a, "town");
  assert.equal((await move(b, "school")).services.topic, null);
  await use(a, "buy", "market", 0, 409);
  await move(a, "market");
  assert.equal((await use(a, "buy", "market", 0)).profile.stars, 994);
  await use(a, "eat", "market", 0);
  await use(a, "eat", "market", 0, 409);
  await stop();
  await start();
  const profile = (await call("create", { secret: self.secret })).profile;
  assert.equal(profile.unit, first.flat);
  assert.deepEqual(profile.life.badges, ["doctor", "teacher"]);
  console.log(
    "PASS live classroom, real receipt, inventory consumption, persisted lease and licences",
  );
} finally {
  await stop();
  await rm(dir, { recursive: true, force: true });
}
