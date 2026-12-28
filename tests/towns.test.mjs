import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
const dir = await mkdtemp(join(tmpdir(), "fionia-v12-")),
  port = "18790";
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
  const enrol = () => call("directory", { register: true });
  const mayor = await enrol(),
    guest = await enrol(),
    local = await enrol(),
    newbie = await enrol();
  const travel = async (user, op, extra = {}, status = 200) =>
    call(
      "travelTown",
      {
        secret: user.secret,
        op,
        confirm: true,
        identity: { name: "云朵", gender: "hidden", mbti: "ENFP" },
        ...extra,
      },
      status,
    );
  const directory = (user) => call("directory", { secret: user.secret });
  const invite = (user, q, status) =>
    call("inviteTown", { secret: user.secret, number: q.number }, status);
  const sync = (user) =>
    call("sync", {
      ...credentials(user),
      player: { zone: "lobby", x: 0, z: 0.5 },
    });
  const reset = (user) =>
    call("resetAll", {
      secret: user.secret,
      number: user.number,
      confirm: "RESET",
    });
  const privateTown = await travel(mayor, "create", {
    name: "雾松岛",
    private: true,
  });
  const secretTown = { townId: privateTown.town.id };
  const town = await travel(local, "create", { name: "星河", private: false });
  const pub = { townId: town.town.id };
  assert.deepEqual(
    (await directory(newbie)).public.map((i) => i.name),
    ["星河"],
  );
  await call("join", { code: privateTown.code }, 404);
  await travel(guest, "settle", secretTown, 403);
  await invite(guest, newbie, 403);
  await invite(mayor, guest);
  assert.equal((await directory(newbie)).inbox.length, 0);
  await travel(newbie, "settle", secretTown, 403);
  await travel(guest, "settle", { ...secretTown, confirm: false }, 409);
  const a = await travel(guest, "settle", secretTown);
  assert.equal(a.town.self.role, "council");
  assert.equal((await directory(guest)).inbox.length, 0);
  const since = a.town.self.since;
  assert.equal(since, new Date().toISOString().slice(0, 10));
  await call(
    "editID",
    {
      secret: guest.secret,
      identity: { name: "<img>", gender: "boy", mbti: "" },
    },
    400,
  );
  const edit = await call("editID", {
    secret: guest.secret,
    identity: {
      name: "小红花",
      gender: "girl",
      mbti: "ISTJ",
      since: "1970-01-01",
      town: pub.townId,
    },
  });
  assert.equal(edit.self.since, since);
  assert.equal(edit.home.name, "雾松岛");
  await sync(a);
  const seen = (await sync(privateTown)).players[0].card;
  assert.deepEqual(seen, {
    name: "小红花",
    gender: "girl",
    mbti: "ISTJ",
    role: "council",
    since,
  });
  await travel(guest, "settle", pub, 409);
  await travel(guest, "create", { private: false, name: "新镇" }, 409);
  const v = await travel(guest, "visit", pub);
  assert.equal(v.host, false);
  await sync(v);
  assert.equal((await sync(town)).players[0].card.role, "visitor");
  await call("flat", { ...credentials(v), op: "claim", unit: 101 }, 403);
  await call("world", { ...credentials(v), kind: "hour", value: 540 }, 403);
  await call("resetAll", { secret: guest.secret, number: guest.number }, 409);
  await invite(mayor, local);
  await travel(local, "visit", secretTown);
  await travel(local, "home");
  await travel(local, "visit", secretTown, 403);
  await stop();
  await start();
  const re = await travel(guest, "home");
  assert.deepEqual(re.town.self, seen);
  assert.equal(re.town.name, "雾松岛");
  await sync(re);
  await call("flat", { ...credentials(re), op: "claim", unit: 101 });
  await reset(mayor);
  assert.equal((await sync(re)).host, true);
  assert.equal((await directory(guest)).self.role, "mayor");
  await reset(guest);
  await call("sync", credentials(re), 404);
  const fresh = await directory(guest);
  assert(!fresh.home);
  assert(!fresh.identity);
  await call(
    "resetAll",
    { secret: guest.secret, number: guest.number, confirm: "RESET" },
    409,
  );
  const moved = await travel(guest, "settle", pub);
  assert.equal(moved.town.self.role, "council");
  assert.equal(moved.town.name, "星河");
  assert.equal(moved.profile.stars, 1000);
  assert(!moved.profile.unit);
  await sync(moved);
  await call("flat", { ...credentials(moved), op: "claim", unit: 101 });
  assert.equal((await directory(local)).home.name, "星河");
  console.log(
    "PASS town admission, privacy, one-use invites, edited ID, residence lock, tourism, restart, succession, full reset & resettlement",
  );
} finally {
  await stop();
  await rm(dir, { recursive: true, force: true });
}
