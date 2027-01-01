import {
  initLife,
  service,
  serviceTick,
  endLesson,
  qualified,
  afterShift,
  onBed,
} from "./src/services.js";
import { jobSite } from "./src/activities.js";
import { newWorld, projectWorld, setWorld } from "./src/world.js";
import { bedtime } from "./src/rules.js";
import { order, validStop, canFinish } from "./src/activities.js";
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";
const root = path.dirname(fileURLToPath(import.meta.url)),
  rooms = new Map(),
  port = Number(process.env.PORT || 8080),
  host = "127.0.0.1";
const stops = JSON.parse(
  await fs.readFile(path.join(root, "art", "places.json"), "utf8"),
);
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const randomCode = () =>
  Array.from(crypto.randomBytes(10), (b) => alphabet[b % alphabet.length]).join(
    "",
  );
const token = () => crypto.randomBytes(24).toString("hex");
const json = (res, status, obj) => {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(JSON.stringify(obj));
};
const error = (res, status, msg) => json(res, status, { error: msg });
const finite = (n, min, max, def) =>
  typeof n === "number" && Number.isFinite(n)
    ? Math.min(max, Math.max(min, n))
    : def;
const color = (v, d) =>
  typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : d;
function clean(p) {
  let a = p?.avatar || {};
  return {
    x: finite(p?.x, -34, 34, 0),
    z: finite(p?.z, -34, 34, 5),
    y: finite(p?.y, 0, 3, 0),
    yaw: finite(p?.yaw, -7, 7, 0),
    zone: [
      "town",
      "lobby",
      "ward",
      "home",
      "cafe",
      "school",
      "market",
      "fashion",
      "pets",
      "cars",
      "restaurant",
      "salon",
      "clinic",
      "mall",
      "plot",
    ].includes(p?.zone)
      ? p.zone
      : "town",
    phase: finite(p?.phase, 0, 1e7, 0),
    moving: !!p?.moving,
    avatar: {
      ...Object.fromEntries(
        Object.entries(trimDefaults).map(([k, c]) => [k, color(a[k], c)]),
      ),
      bag: a.bag !== false,
      expression: a.expression === "calm" ? "calm" : "classic",
      earrings: a.earrings !== false,
      pins: a.pins === true,
      pendant: a.pendant !== false,
      spacing: finite(a.spacing, -1, 1, 0),
      browLift: finite(a.browLift, -1, 1, 0),
      smile: finite(a.smile, -1, 1, 0),
      skin: color(a.skin, "#e9b79c"),
      hair: color(a.hair, "#57453e"),
      shirt: color(a.shirt, "#e7b3bb"),
      eyes: color(a.eyes, "#514943"),
      style: currentHair(a.style),
      height: finite(a.height, 0.65, 1.45, 1),
      head: finite(a.head, 0.65, 1.45, 1),
      width: finite(a.width, 0.65, 1.45, 1),
      legs: finite(a.legs, 0.65, 1.6, 1),
      face: finite(a.face, 0.75, 1.25, 1),
      eyeSize: finite(a.eyeSize, 0.6, 1.4, 1),
      eyeTilt: finite(a.eyeTilt, -0.45, 0.45, 0),
      nose: finite(a.nose, 0.5, 1.5, 1),
      mouth: finite(a.mouth, 0.5, 1.5, 1),
      hairLength: finite(a.hairLength, 0.5, 1.5, 1),
      blush: finite(a.blush, 0, 1, 0.5),
      freckles: finite(a.freckles, 0, 1, 0),
      brow: color(a.brow, "#57453e"),
      bottom: color(a.bottom, "#7e91ad"),
      shoes: color(a.shoes, "#f1e8d4"),
      outfit: currentCut(a.outfit),
      accessory: headwear.includes(a.accessory) ? a.accessory : "none",
      pattern: ["stripe", "check", "dots", "blossom"].includes(a.pattern)
        ? a.pattern
        : "plain",
      ink: color(a.ink, "#fff1ba"),
      repeatScale: finite(a.repeatScale, 0.55, 1.85, 1),
    },
  };
}
import {
  readFileSync,
  writeFileSync,
  renameSync,
  mkdirSync,
  existsSync,
} from "node:fs";
import {
  placeable,
  costs,
  jobs,
  reward,
  challenge,
  catalog,
  currentHair,
  currentCut,
  migrateWardrobe,
  headwear,
  petTypes,
  trimDefaults,
  furnish,
} from "./src/rules.js";
const dataDir = process.env.FIONIA_STORE || path.join(root, ".private"),
  file = path.join(dataDir, "residents.json");
mkdirSync(dataDir, { recursive: true, mode: 0o700 });
const db = existsSync(file)
  ? JSON.parse(readFileSync(file, "utf8"))
  : { profiles: {}, reports: [] };
import { openMirror } from "./storage.mjs";
const mirror = await openMirror({
  url: process.env.FIONIA_SAVE_URL,
  token: process.env.FIONIA_SAVE_TOKEN,
  dir: dataDir,
});
if (mirror) {
  db.profiles = await mirror.restore(db.profiles);
  writeFileSync(file + ".tmp", JSON.stringify(db), { mode: 0o600 });
  renameSync(file + ".tmp", file);
}
for (const profile of Object.values(db.profiles)) migrateWardrobe(profile);
function commit() {
  writeFileSync(file + ".tmp", JSON.stringify(db), { mode: 0o600 });
  renameSync(file + ".tmp", file);
  mirror?.schedule(db.profiles);
}
const accountKey = (s) => crypto.createHash("sha256").update(s).digest("hex");
const fail = (status, message) => {
  throw Object.assign(new Error(message), { status });
};
const dress = (a) => {
  const dyes = clean({ avatar: a }).avatar;
  let {
    shirt,
    bottom,
    shoes,
    pattern,
    ink,
    repeatScale,
    outfit,
    accessory,
    earrings,
    pins,
    pendant,
    bag,
  } = clean({
    avatar: a,
  }).avatar;
  return {
    ...Object.fromEntries(Object.keys(trimDefaults).map((k) => [k, dyes[k]])),
    shirt,
    bottom,
    shoes,
    pattern,
    ink,
    repeatScale,
    outfit,
    accessory,
    earrings,
    pins,
    pendant,
    bag,
  };
};
const presets = ["Hello!", "Follow me!", "Thank you!", "See you!"];
const zones = [
  "town",
  "lobby",
  "ward",
  "home",
  "cafe",
  "school",
  "market",
  "fashion",
  "pets",
  "cars",
  "restaurant",
  "salon",
  "clinic",
  "mall",
  "plot",
];
function freshAccount() {
  return {
    stars: 1000,
    history: [{ text: "Welcome gift", amount: 1000 }],
    avatar: null,
    outfits: [],
    designs: [],
    pets: [],
    vehicles: [],
    ownedHomes: [],
    plot: [],
    furniture: [],
    career: {},
    worked: 0,
    coffee: 0,
    revision: 0,
    blocked: [],
  };
}
function profile(p) {
  initLife(p);
  let {
    blocked,
    residents,
    citizen,
    charter,
    identity,
    invites,
    passNo,
    ...publicToOwner
  } = p;
  return publicToOwner;
}
function change(p, n, label) {
  if (p.stars + n < 0) fail(409, "Stars 不足");
  p.stars += n;
  p.history.unshift({ text: label, amount: n });
  p.history.length = Math.min(p.history.length, 40);
  p.revision++;
}
const access = (owner, key) => owner.residents?.find((e) => e.key === key);
function forget(owner, key) {
  owner.residents = (owner.residents || []).filter((e) => e.key !== key);
}
import { apartments } from "./apartments.mjs";
const { leaveFlat, housing } = apartments(db, fail, commit);
import { towns } from "./towns.mjs";
const registry = towns({
  db,
  rooms,
  randomCode,
  token,
  accountKey,
  freshAccount,
  fail,
  commit,
  remove,
  limit,
});
function isHost(r, t) {
  return (
    t === r.host &&
    (!r.town || db.profiles[r.members.get(t).key].charter?.id === r.town)
  );
}
function chooseHost(r) {
  const next =
    (r.town &&
      [...r.members].find(
        ([, v]) => db.profiles[v.key].charter?.id === r.town,
      )?.[0]) ||
    (r.members.has(r.host) && r.host) ||
    r.members.keys().next().value;
  if (next !== r.host) {
    r.host = next;
    for (const v of r.members.values()) v.offered = false;
  }
}
function member(r, secret) {
  const key = accountKey(secret);
  if (!db.profiles[key]) fail(403, "无效的存档凭证");
  if (!r.town && [...r.members.values()].some((v) => v.key === key))
    fail(409, "此存档已在房间中");
  for (const room of rooms.values())
    for (const [t, v] of room.members) if (v.key === key) remove(room, t);
  const t = token(),
    m = {
      id: crypto.randomBytes(6).toString("hex"),
      key,
      last: Date.now(),
      player: null,
      phraseAt: 0,
      phrase: "",
      helpers: new Set(),
      buildRev: 0,
      lastJob: 0,
    };
  r.members.set(t, m);
  chooseHost(r);
  return t;
}
function remove(r, t) {
  let m = r.members.get(t);
  if (r.teacher === m) endLesson(r);
  leaveFlat(r, m);
  r.members.delete(t);
  r.items = r.items.filter((i) => i.seller !== m.id);
  r.feed = r.feed.filter((i) => i.author !== m.id);
  chooseHost(r);
}
function prune() {
  for (const [code, r] of rooms) {
    for (const [t, v] of r.members)
      if (Date.now() - v.last > 60000) remove(r, t);
      else if (v.flat && Date.now() - v.last > 12000) leaveFlat(r, v);
    if (!r.members.size) rooms.delete(code);
  }
}
setInterval(prune, 12000).unref();
const buckets = new Map();
function limit(key, max, ms) {
  const now = Date.now();
  let b = buckets.get(key);
  if (!b || b.until < now) {
    b = { n: 0, until: now + ms };
    buckets.set(key, b);
  }
  if (++b.n > max) fail(429, "请稍后再试");
}
setInterval(() => {
  for (const [k, b] of buckets) if (b.until < Date.now()) buckets.delete(k);
}, 60000).unref();
function handle(action, b) {
  prune();
  const result = registry.handle(action, b);
  if (result) {
    if (action === "resetAll")
      for (const r of rooms.values()) if (r.town) chooseHost(r);
    return result;
  }
  if (["create", "join", "travelTown"].includes(action)) {
    limit("entrance", 40, 60000);
    const trip = action === "travelTown" ? registry.travel(b) : null;
    let code = trip
        ? [...rooms].find(([, r]) => r.town === trip.town.id)?.[0]
        : String(b.code || "").toUpperCase(),
      r = rooms.get(code);
    if (action === "join" && (!r || r.town))
      fail(404, "邀请码无效或房间已关闭");
    if (
      (action === "join" ||
        (trip &&
          r &&
          ![...r.members.values()].some(
            (v) => db.profiles[v.key] === trip.p,
          ))) &&
      r.members.size >= 8
    )
      fail(409, "房间已满");
    if (action === "create" || (trip && !r)) {
      if (rooms.size >= 100) fail(503, "房间数量已达上限");
      do {
        code = randomCode();
      } while (rooms.has(code));
      r = {
        members: new Map(),
        town: trip?.town.id,
        world: newWorld(trip ? undefined : b.world),
        host: null,
        items: [],
        feed: [],
        nextTicket: 0,
      };
    }
    const secret = b.secret || token();
    if (typeof secret !== "string" || !/^[0-9a-f]{48}$/.test(secret))
      fail(403, "无效的存档凭证");
    const key = accountKey(secret);
    if (!b.secret) {
      db.profiles[key] = freshAccount();
      commit();
    }
    trip?.accept();
    const t = member(r, secret);
    const save = db.profiles[key];
    if (!save.furnished || !save.unlocks || !save.chairFacingVersion) {
      furnish(save);
      save.unlocks ??= [];
      commit();
    }
    rooms.set(code, r);
    return {
      code,
      world: projectWorld(r.world),
      token: t,
      secret,
      host: isHost(r, t),
      town: trip
        ? { ...trip.town, self: registry.card(save, r.town) }
        : undefined,
      profile: profile(db.profiles[key]),
      id: r.members.get(t).id,
    };
  }
  const r = rooms.get(String(b.code || "").toUpperCase());
  if (!r) fail(404, "房间已关闭");
  const m = r.members.get(b.token);
  if (!m) fail(403, "已离开房间");
  const p = db.profiles[m.key],
    host = isHost(r, b.token),
    owner = db.profiles[r.members.get(r.host).key];
  const find = (id) =>
    [...r.members].find(([t, v]) => t !== b.token && v.id === id);
  const visible = (v) =>
    v &&
    !p.blocked.includes(v.key) &&
    !db.profiles[v.key].blocked.includes(m.key);
  const author = (id) => [...r.members.values()].find((v) => v.id === id);
  m.last = Date.now();
  limit(b.token, 100, 10000);
  if (action === "leave") {
    remove(r, b.token);
    return { ok: true };
  }
  const house = housing(r, m);
  if (action === "flat") return house.enter(b);
  if (action === "world") {
    if (!host) fail(403, "只有房主可以调整时间和天气");
    const updated = setWorld(r.world, b.kind, b.value);
    if (!updated) fail(400, "无效的房间设置");
    r.world = updated;
    if (b.kind === "hour") m.sleepStart = null;
    return { world: updated };
  }
  if (action === "sync") {
    const next = clean(b.player);
    if (next.zone !== "home") leaveFlat(r, m);
    else if (!house.verify())
      Object.assign(next, { zone: "lobby", x: 0, z: 1 });
    m.player = next;
    if (
      Object.hasOwn(catalog, m.player.avatar.outfit) &&
      !p.unlocks.includes(m.player.avatar.outfit)
    )
      m.player.avatar.outfit = "Moss";
    m.player.seat = ["sofa", "chair", "bed"].includes(b.player?.seat)
      ? b.player.seat
      : null;
    m.player.act = ["dance", "wave", "sit", "rest"].includes(b.player?.act)
      ? b.player.act
      : "";
    if (
      next.zone === "ward" &&
      next.seat === "bed" &&
      (!onBed(next) ||
        [...r.members.values()].some(
          (v) =>
            v !== m &&
            v.player?.zone === "ward" &&
            v.player.seat === "bed" &&
            v.player.x * next.x > 0,
        ))
    ) {
      next.seat = null;
      next.act = "";
    }
    m.player.pet = p.pets.find((v) => v.type === b.player?.pet)?.type;
    m.player.car =
      m.player.zone === "town"
        ? p.vehicles.find((v) => v.color === b.player?.car)?.color
        : undefined;
    if (
      p.avatar === null ||
      JSON.stringify(p.avatar) !== JSON.stringify(m.player.avatar)
    ) {
      p.avatar = m.player.avatar;
      commit();
    }
    const now = performance.now();
    let world = projectWorld(r.world, now);
    // Only the host can advance the whole room overnight.
    if (
      host &&
      m.flat === m &&
      m.player.zone === "home" &&
      m.player.seat === "bed" &&
      m.player.act === "rest" &&
      (bedtime(world.minutes) || m.sleepStart != null)
    ) {
      if (m.sleepStart == null || now - m.lastRest > 3500) m.sleepStart = now;
      m.lastRest = now;
      if (now - m.sleepStart >= 2300) {
        world = r.world = { ...world, minutes: 420, dawns: world.dawns + 1 };
        m.sleepStart = null;
      }
    } else m.sleepStart = null;
    return {
      world,
      backup: mirror?.state() || "local",
      host,
      ...house.view(),
      self: registry.card(p, r.town),
      services: serviceTick(r, m, Date.now()),
      bedRejected:
        next.zone === "ward" && b.player?.seat === "bed" && !next.seat,
      invitation: !host && !!m.offered,
      remembered: !host && !!access(owner, m.key),
      housemates: host
        ? (owner.residents || []).map(({ id, label }) => ({ id, label }))
        : [],

      players: [...r.members.values()]
        .filter((v) => v !== m && v.player && visible(v))
        .map((v) => ({
          ...v.player,
          card: registry.card(db.profiles[v.key], r.town),
          id: v.id,
          editor: m.flat === m && v.flat === m && !!house.canHelp(m, v),
          visiting: m.flat === m && v.flat === m,
          ...(v.flat && v.flat !== m.flat
            ? { zone: "private", x: 0, z: 0, seat: null, act: "", pet: null }
            : {}),
          ongoing: host && !!access(owner, v.key),
          offered: host && !!v.offered,
          phrase: Date.now() - v.phraseAt < 12000 ? v.phrase : "",
        })),
      items: r.items.filter((i) => visible(author(i.seller))),
      feed: r.feed
        .filter((i) => visible(author(i.author)))
        .map(({ likes, ...i }) => ({
          ...i,
          count: likes.length,
          liked: likes.includes(m.id),
        })),
      profile: b.revision === p.revision ? undefined : profile(p),
    };
  }
  if (action === "phrase") {
    if (!presets.includes(b.phrase)) fail(400, "仅支持预设短语");
    if (Date.now() - m.phraseAt < 2000) fail(429, "请稍后再试");
    m.phrase = b.phrase;
    m.phraseAt = Date.now();
    return { ok: true };
  }
  if (action === "reside" || action === "decline") {
    if (host || !m.offered || !visible(r.members.get(r.host)))
      fail(403, "没有有效的合住邀请");
    if (action === "reside") {
      const list = (owner.residents ??= []);
      if (list.length >= 8) fail(409, "长期室友名额已满");
      if (!access(owner, m.key))
        list.push({ id: randomCode(), key: m.key, label: m.id.slice(-4) });
      commit();
    }
    m.offered = false;
    return { ok: true };
  }
  if (action === "endstay" || action === "forget") {
    if ((action === "forget") !== host) fail(403, "权限不足");
    const entry = host
      ? (owner.residents || []).find((e) => e.id === b.id)
      : access(owner, m.key);
    if (!entry) fail(404, "找不到室友记录");
    forget(owner, entry.key);
    for (const v of r.members.values())
      if (v.key === entry.key) {
        v.offered = false;
      }
    commit();
    return { ok: true };
  }
  if (["kick", "report", "permit", "block", "offer"].includes(action)) {
    const pair = find(b.id);
    if (!pair) fail(404, "找不到该玩家");
    const [t, target] = pair;
    if (action === "kick" && !host) fail(403, "仅房主可操作");
    if (action === "offer") {
      if (!host || !visible(target))
        fail(403, "仅限房主向未屏蔽的成员发出邀请");
      if (access(owner, target.key)) fail(409, "已经是室友");
      target.offered = !target.offered;
    }
    if (action === "kick") {
      forget(owner, target.key);
      commit();
      remove(r, t);
    }
    if (action === "permit") {
      if (!visible(target) || house.verify() !== m || target.flat !== m)
        fail(403, "仅住户在家时可授权当前访客");
      if (b.allow === true) m.helpers.add(target);
      else {
        m.helpers.delete(target);
        target.offered = false;
        forget(p, target.key);
        commit();
      }
    }
    if (action === "block") {
      if (target.flat === m) leaveFlat(r, target);
      if (m.flat === target) leaveFlat(r, m);
      if (!p.blocked.includes(target.key)) p.blocked.push(target.key);
      forget(p, target.key);
      forget(db.profiles[target.key], m.key);
      if (host || t === r.host) {
        target.offered = m.offered = false;
      }
      commit();
    }
    if (action === "report") {
      limit("reports" + m.key, 5, 60000);
      db.reports.push({
        from: m.id,
        target: target.id,
        at: Date.now(),
        phrase: target.phrase,
      });
      db.reports = db.reports.slice(-250);
      commit();
    }
    return { ok: true };
  }
  if (action === "closet") {
    if (
      !Array.isArray(b.outfits) ||
      !Array.isArray(b.designs) ||
      b.outfits.length > 20 ||
      b.designs.length > 20
    )
      fail(400, "衣橱格式错误");
    if (
      [...b.outfits, ...b.designs].some(
        (a) =>
          Object.hasOwn(catalog, a?.outfit) && !p.unlocks.includes(a.outfit),
      )
    )
      fail(403, "请先购买这款剪裁");
    p.outfits = b.outfits.map((avatar) => clean({ avatar }).avatar);
    p.designs = b.designs.map(dress);
    p.revision++;
    commit();
    return { revision: p.revision };
  }
  if (action === "post") {
    if (!m.player || !["outing", "style", "home", "work"].includes(b.topic))
      fail(400, "请选择动态主题");
    limit("post" + m.key, 6, 60000);
    r.feed.unshift({
      id: randomCode(),
      author: m.id,
      topic: b.topic,
      zone: m.player.zone,
      look: dress(m.player.avatar),
      likes: [],
    });
    r.feed = r.feed.slice(0, 30);
    return { ok: true };
  }
  if (action === "heart" || action === "erase") {
    const f = r.feed.find((i) => i.id === b.id);
    if (!f || !visible(author(f.author))) fail(404, "动态不存在");
    if (action === "heart")
      f.likes = f.likes.includes(m.id)
        ? f.likes.filter((x) => x !== m.id)
        : [...f.likes, m.id];
    else {
      if (f.author !== m.id) fail(403, "只能删除自己的动态");
      r.feed = r.feed.filter((i) => i !== f);
    }
    return { ok: true };
  }
  if (action === "list") {
    const d = p.designs[b.index];
    if (!d) fail(404, "请先保存设计");
    if (r.items.filter((l) => l.seller === m.id).length >= 6)
      fail(409, "每人最多上架六件");
    if (
      r.items.some(
        (l) =>
          l.seller === m.id && JSON.stringify(l.design) === JSON.stringify(d),
      )
    )
      fail(409, "该设计已上架");
    const price = b.price ?? 80;
    if (![40, 80, 120, 160].includes(price)) fail(400, "无效标价");
    const item = { id: randomCode(), seller: m.id, design: d, price };
    r.items.push(item);
    return item;
  }
  if (action === "buy" || action === "unlist") {
    const item = r.items.find((i) => i.id === b.id);
    if (!item || !visible(author(item.seller))) fail(404, "商品已售出或下架");
    if (action === "buy") {
      const seller = author(item.seller);
      if (seller.key === m.key) fail(409, "不能购买自己的作品");
      if (p.designs.length >= 20) fail(409, "设计库已满");
      const shop = db.profiles[seller.key];
      change(p, -item.price, "Design purchase");
      change(shop, item.price, "Design sale");
      shop.sales ??= { sold: 0, earned: 0 };
      shop.sales.sold++;
      shop.sales.earned += item.price;
      p.designs.push(item.design);
      if (
        Object.hasOwn(catalog, item.design.outfit) &&
        !p.unlocks.includes(item.design.outfit)
      )
        p.unlocks.push(item.design.outfit);
      commit();
    } else if (item.seller !== m.id) fail(403, "只能下架自己的作品");
    r.items = r.items.filter((i) => i !== item);
    return { profile: profile(p) };
  }
  if (action === "service") {
    if (!m.player) fail(409, "尚未进入小镇");
    const other = r.members;
    if (["call", "refer"].includes(b.op)) {
      const patient = [...other.values()].find((v) => v.visit?.number === b.i);
      if (!visible(patient)) fail(403, "无法处理此号单");
    }
    service(p, m.player, b, change, Date.now(), r, m);
    p.revision++;
    commit();
    return { profile: profile(p), services: serviceTick(r, m, Date.now()) };
  }
  if (action === "start") {
    const k = b.kind;
    if (
      !Object.hasOwn(jobs, k) ||
      !m.player ||
      (k !== "delivery" && m.player.zone !== jobSite(k))
    )
      fail(409, "请先到达工作地点");
    if (!qualified(p, k)) fail(403, "请先完成资格考核和面试");
    if (["doctor", "teacher"].includes(k) && b.mode !== "shift")
      fail(409, "请选择完整班次");
    if (Date.now() - m.lastJob < 2200) fail(429, "稍后可接下一单");
    if (b.mode === "shift") {
      const nonce = randomCode(),
        brief = order(k, p.career[k] || 0);
      m.task = { kind: k, nonce, brief, seen: [], start: Date.now() };
      return { ...brief, nonce };
    }
    if (k === "salon") fail(400, "请先接待顾客");
    const q = challenge(k),
      nonce = randomCode();
    m.task = { kind: k, nonce, answer: q.answer, start: Date.now() };
    const { answer, ...prompt } = q;
    return { ...prompt, nonce, kind: k, pay: reward(k, p.career[k] || 0) };
  }
  if (action === "checkpoint") {
    const t = m.task;
    if (!t?.brief || t.nonce !== b.nonce) fail(409, "该订单已失效");
    if (!validStop(t.brief, t.seen, b.stop, m.player, stops))
      fail(409, "请到订单指定的位置");
    t.seen.push(b.stop);
    return { seen: t.seen };
  }
  if (action === "finish") {
    const t = m.task;
    if (!t || t.nonce !== b.nonce) fail(409, "该订单已失效");
    if (t.brief) {
      if (!canFinish(t.brief, t.seen, b.answer, m.player))
        fail(400, "请检查位置和订单内容");
    } else if (m.player?.zone !== (t.kind === "delivery" ? "cafe" : t.kind))
      fail(409, "请先到达目的地");
    if (Date.now() - t.start < 550) fail(429, "请稍后提交");
    if (!t.brief && b.answer !== t.answer) fail(400, "再试一次");
    const n = p.career[t.kind] || 0;
    m.task = null;
    m.lastJob = Date.now();
    change(p, reward(t.kind, n), t.kind);
    p.career[t.kind] = n + 1;
    p.worked++;
    afterShift(p);
    commit();
    return { profile: profile(p) };
  }
  if (action === "build") {
    const zone = m.player?.zone,
      plot = zone === "plot",
      resident = house.verify();
    if (
      plot
        ? !p.ownedHomes.includes("plot")
        : zone !== "home" || !resident || !house.view().editor
    )
      fail(403, "没有装修权限");
    if (
      !plot &&
      (b.rev !== resident.buildRev || b.unit !== db.profiles[resident.key].unit)
    )
      fail(409, "房间刚刚更新，请重试");
    const home = plot ? p : db.profiles[resident.key],
      field = plot ? "plot" : "furniture",
      list = home[field];
    const log = plot ? (m.land ??= {}) : resident;
    log.edits ??= [];
    log.redos ??= [];
    if (b.op === "undo" || b.op === "redo") {
      const undo = b.op === "undo",
        src = undo ? log.edits : log.redos,
        dest = undo ? log.redos : log.edits,
        e = src.at(-1);
      if (!e || e.by !== m.id) fail(409, "只能撤销自己最近的操作");
      if (e.price) change(p, undo ? e.price : -e.price, "Build " + b.op);
      home[field] = undo ? e.before : e.after;
      src.pop();
      dest.push(e);
    } else {
      let next = list.slice(),
        price = 0;
      const i = b.index;
      if (b.op !== "place" && (!Number.isInteger(i) || !list[i]))
        fail(400, "请选择物品");
      if (b.op === "remove") next.splice(i, 1);
      else {
        const item = b.item;
        if (!item || !["place", "move", "rotate", "paint"].includes(b.op))
          fail(400, "无效操作");
        const f = {
          kind: item.kind,
          x: item.x,
          z: item.z,
          r: item.r,
          color: item.color,
        };
        if (b.op !== "place" && f.kind !== list[i].kind) fail(400, "物品不符");
        const people = [...r.members.values()]
          .filter(
            (v) =>
              v.player?.zone === zone && (plot ? v === m : v.flat === resident),
          )
          .map((v) => v.player);
        const recolor =
          b.op === "paint" &&
          ["x", "z", "r"].every((key) => f[key] === list[i][key]) &&
          color(f.color, null);
        if (
          b.op === "paint"
            ? !recolor
            : !placeable(f, list, b.op === "place" ? -1 : i, zone, people)
        )
          fail(409, "该位置被占用");
        if (b.op === "place") {
          if (list.length >= 180) fail(409, "空间已满");
          price = costs[f.kind];
          change(p, -price, "Build " + f.kind);
          next.push(f);
        } else next[i] = f;
      }
      log.edits.push({ before: list, after: next, by: m.id, price });
      log.edits = log.edits.slice(-24);
      log.redos = [];
      home[field] = next;
    }
    home.revision++;
    if (!plot) resident.buildRev++;
    commit();
    return { profile: profile(p), ...house.view() };
  }
  if (action === "spend") {
    const { kind: k, index: i, value: v } = b;
    if (
      k === "adopt" &&
      typeof v === "string" &&
      Object.hasOwn(petTypes, v) &&
      p.pets.length < 8
    ) {
      change(p, -300, "Pet adoption");
      p.pets.push({
        type: v,
        name: petTypes[v][1],
        care: 70,
      });
    } else if (
      (k === "feed" || k === "play") &&
      Number.isInteger(i) &&
      p.pets[i]
    ) {
      if (k === "feed") change(p, -10, "Pet food");
      p.pets[i].care = Math.min(100, p.pets[i].care + (k === "feed" ? 20 : 5));
    } else if (k === "buyHome" && !p.ownedHomes.includes("plot")) {
      change(p, -5000, "Plot");
      p.ownedHomes.push("plot");
    } else if (
      k === "buyCar" &&
      ["mint", "rose"].includes(v) &&
      p.vehicles.length < 6
    ) {
      change(p, v === "mint" ? -5000 : -7500, "Car");
      p.vehicles.push(
        v === "mint"
          ? { name: "Mint Mini", color: "#8cbdb1" }
          : { name: "Rose Roadster", color: "#d99b99" },
      );
    } else if (k === "coffee") {
      change(p, -15, "Coffee");
      p.coffee++;
    } else if (
      k === "outfit" &&
      typeof v === "string" &&
      Object.hasOwn(catalog, v)
    ) {
      if (p.unlocks.includes(v)) fail(409, "已在衣橱中");
      change(p, -catalog[v].price, "Boutique · " + catalog[v].en);
      p.unlocks.push(v);
      p.avatar = { ...clean(m.player).avatar, outfit: v };
    } else fail(409, "此操作不可用");
    p.revision++;
    commit();
    return { profile: profile(p) };
  }
  fail(404, "Unknown action");
}
// Private forwarded ports terminate HTTPS before reaching the loopback server.
const forwardedOrigin =
  process.env.CODESPACES === "true" && process.env.CODESPACE_NAME
    ? "https://" +
      process.env.CODESPACE_NAME +
      "-" +
      port +
      "." +
      (process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN || "app.github.dev")
    : null;
export async function serveGame(req, res) {
  try {
    let url = new URL(req.url, "http://localhost");
    // Only the anonymous readiness check is readable from the Pages site.
    if (req.method === "GET" && url.pathname === "/status") {
      res.setHeader(
        "Access-Control-Allow-Origin",
        "https://fionyannawang-pixel.github.io",
      );
      return json(res, 200, { service: "fionia-rp" });
    }
    if (url.pathname.startsWith("/api/")) {
      if (req.method !== "POST") return error(res, 405, "POST required");
      if (
        req.headers.origin &&
        req.headers.origin !== "http://" + req.headers.host &&
        req.headers.origin !== forwardedOrigin
      )
        return error(res, 403, "Origin rejected");
      if (!req.headers["content-type"]?.startsWith("application/json"))
        return error(res, 415, "JSON required");
      let data = "";
      req.setEncoding("utf8");
      for await (const c of req) {
        data += c;
        if (data.length > 49152) return error(res, 413, "Request too large");
      }
      let body;
      try {
        body = JSON.parse(data);
      } catch {
        return error(res, 400, "Invalid JSON");
      }
      if (!body || typeof body !== "object" || Array.isArray(body))
        return error(res, 400, "Invalid request");
      try {
        return json(res, 200, handle(url.pathname.slice(5), body));
      } catch (e) {
        if (e.status) return error(res, e.status, e.message);
        throw e;
      }
    }
    if (!["GET", "HEAD"].includes(req.method))
      return error(res, 405, "Method not allowed");
    let f = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
    if (
      !/^(index\.html|src\/[a-z]+\.(js|css)|vendor\/(?:[a-z]+\/)+[a-zA-Z.]+\.js|assets\/[a-z]+\.glb)$/.test(
        f,
      )
    )
      return error(res, 404, "Not found");
    let b = await fs.readFile(path.join(root, f));
    res.writeHead(200, {
      "Content-Type": f.endsWith(".glb")
        ? "model/gltf-binary"
        : f.endsWith(".js")
          ? "text/javascript; charset=utf-8"
          : f.endsWith(".css")
            ? "text/css; charset=utf-8"
            : "text/html; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy":
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'",
    });
    res.end(req.method === "HEAD" ? undefined : b);
  } catch (e) {
    if (!res.headersSent) error(res, 500, "Server error");
    else res.end();
  }
}
const server = http.createServer(serveGame);
server.listen(port, host, () => console.log(`FIONIA: http://${host}:${port}`));
export { server };
