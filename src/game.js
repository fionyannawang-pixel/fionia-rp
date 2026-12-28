import { setupPassport } from "./passport.js";
import { setupCommunity } from "./community.js";
import { afterShift } from "./services.js";
import { projectWorld } from "./world.js";
import { roles } from "./activities.js";
import { setupShifts } from "./shifts.js";
import { venues } from "./venues.js";
import {
  catalog,
  collection,
  migrateWardrobe,
  petTypes,
  bedtime,
  trim,
  trimDefaults,
  defaultPaint,
  furnish,
  placeable,
  costs,
  reward,
  challenge,
} from "./rules.js";
import { Batch, Renderer, rotate, ready } from "./engine.js";
try {
  await ready();
} catch (e) {
  document.getElementById("fatal").hidden = false;
  document.getElementById("fatal").textContent =
    "FIONIA · 3D 加载失败 " + e.message;
  throw e;
}
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id),
    canvas = $("world");
  let renderer;
  try {
    renderer = new Renderer(canvas);
  } catch (e) {
    $("fatal").hidden = false;
    $("fatal").textContent =
      "Fionia requires WebGL. Enable hardware acceleration in your browser. " +
      e.message;
    return;
  }
  const colors = {
    grass: "#a9c76b",
    road: "#c2c5ad",
    path: "#f0dfb6",
    cream: "#fff2dc",
    wood: "#b58d70",
    leaf: "#79a98c",
    pink: "#e3b4ac",
    blue: "#a5c4d3",
    dark: "#536b66",
  };
  const fresh = () => {
    let initial = {
      career: {},
      stars: 1000,
      lang: "zh",
      unlocks: [],
      avatar: {
        ...trimDefaults,
        repeatScale: 1,
        ...newGarment(0, true),
      },
      pets: [],
      vehicles: [],
      ownedHomes: [],
      outfits: [],
      designs: [],
      plot: [],
      weather: "sunny",
      weatherAuto: true,
      petActive: -1,
      vehicleActive: -1,
      posts: [],
      furniture: [],
      history: [{ text: "Welcome gift", amount: 1000 }],
      visited: [],
      worked: 0,
      coffee: 0,
    };
    initial.outfits = [0, 5, 6].map((i) => ({
      ...initial.avatar,
      ...newGarment(i, true),
    }));
    return initial;
  };
  let state = fresh();
  try {
    let raw =
      localStorage.getItem("fionia-v12") || localStorage.getItem("fionia-v1");
    if (raw) {
      let s = JSON.parse(raw);
      state = { ...state, ...s, avatar: { ...state.avatar, ...s.avatar } };
    }
  } catch {}
  migrateWardrobe(state);
  furnish(state);
  let zone = "town",
    player = { x: 0, z: -3.89, y: 0, vy: 0, yaw: 0 },
    cam = { yaw: 0.11, pitch: 0.257, dist: 5.91 },
    keys = new Set(),
    colliders = [],
    interactables = [],
    labels = [],
    batch,
    activePanel = null,
    buildUndo = [],
    buildRedo = [],
    town = null,
    resetting = false,
    roomCode = "",
    remote = [],
    networkTimer = 0,
    networkBusy = false,
    networkError = "",
    selectedItem = -1,
    buildRotation = 0,
    toastTimer,
    clock = 9 * 60,
    walkPhase = 0,
    actionUntil = 0,
    actionType = "",
    last = performance.now(),
    nearest = null;
  const T = (en, zh) => (state.lang === "zh" ? zh : en);
  const dict = {
    guide: ["Guide Book", "游戏说明书"],
    today: ["YOUR DAY", "今日生活"],
    map: ["Map", "地图"],
    move: ["Move", "移动"],
    run: ["Run", "跑步"],
    jump: ["Jump", "跳跃"],
    camera: ["Drag to rotate · Scroll to zoom", "拖动旋转镜头 · 滚轮缩放"],
    phone: ["Phone", "手机"],
    avatar: ["Avatar", "人物"],
    build: ["Build", "建造"],
  };
  const places = [
    {
      id: "home",
      name: "Fion Apartments",
      zh: "Fion 公寓",
      x: -16,
      z: -14,
      w: 10,
      d: 9,
      h: 8.4,
      c: "#e4c4af",
      roof: "#a8b9ac",
      type: "home",
    },
    {
      id: "cafe",
      name: "Petal Café",
      zh: "花瓣咖啡店",
      x: 0,
      z: -14,
      w: 10,
      d: 9,
      h: 4.5,
      c: "#e8c3bc",
      roof: "#b77776",
      type: "cafe",
    },
    {
      id: "fashion",
      name: "Fionia Fashion",
      zh: "时装工作室",
      x: 16,
      z: -14,
      w: 10,
      d: 9,
      h: 5,
      c: "#c5c2df",
      roof: "#928ba9",
      type: "fashion",
    },
    {
      id: "school",
      name: "Fioni School",
      zh: "Fioni 学校",
      x: -17,
      z: 15,
      w: 13,
      d: 9,
      h: 5.7,
      c: "#d9d5b8",
      roof: "#819b91",
      type: "school",
    },
    {
      id: "market",
      name: "Meadow Market",
      zh: "草地超市",
      x: 17,
      z: 15,
      w: 12,
      d: 9,
      h: 4.8,
      c: "#c7d9c0",
      roof: "#799e89",
      type: "market",
    },
    {
      id: "pets",
      name: "Clover Pets",
      zh: "宠物中心",
      x: -26,
      z: -7,
      w: 7,
      d: 6,
      h: 3.8,
      c: "#f0d7b2",
      roof: "#a86c5d",
      type: "pets",
    },
    {
      id: "cars",
      name: "Juniper Motors",
      zh: "汽车中心",
      x: 26,
      z: -7,
      w: 7,
      d: 6,
      h: 3.8,
      c: "#c4d6ce",
      roof: "#5c8e83",
      type: "cars",
    },
    {
      id: "restaurant",
      name: "Honey Bistro",
      zh: "餐厅",
      x: -10,
      z: 24,
      w: 8,
      d: 6,
      h: 3.8,
      c: "#f1c9a8",
      roof: "#bd7960",
      type: "restaurant",
    },
    {
      id: "salon",
      name: "Peach Salon",
      zh: "美容美发",
      x: 10,
      z: 24,
      w: 8,
      d: 6,
      h: 3.8,
      c: "#f1d4d5",
      roof: "#b8879b",
      type: "salon",
    },
    {
      id: "clinic",
      name: "Fion Clinic",
      zh: "医院",
      x: -26,
      z: 24,
      w: 7,
      d: 6,
      h: 3.8,
      c: "#e9e7d4",
      roof: "#88a5a0",
      type: "clinic",
    },
    {
      id: "mall",
      name: "Bloom Arcade",
      zh: "购物中心",
      x: 26,
      z: 24,
      w: 7,
      d: 6,
      h: 3.8,
      c: "#e2d9ed",
      roof: "#9386b0",
      type: "mall",
    },
    {
      id: "plot",
      name: "Clover Plot",
      zh: "自由建造地皮",
      x: 0,
      z: -28,
      w: 10,
      d: 6,
      h: 3.8,
      c: "#e3d6b8",
      roof: "#9aab73",
      type: "plot",
    },
  ];
  const name = (p) => T(p.name, p.zh),
    placeBy = (id) => {
      const base = places.find(
        (p) => p.id === ({ lobby: "home", ward: "clinic" }[id] || id),
      );
      if (id === "lobby")
        return { ...base, name: "Apartment lobby", zh: "公寓大厅" };
      if (id === "ward") return { ...base, name: "Ward", zh: "住院病房" };
      return base;
    };
  function save() {
    if (resetting) return;
    try {
      if (roomCode) {
        localStorage.setItem("fionia-room-follow", String(state.petActive));
        localStorage.setItem("fionia-room-album", JSON.stringify(state.posts));
        $("save").textContent = T("● Private server", "● 私人服务器");
        hud();
        return;
      }
      localStorage.setItem("fionia-v12", JSON.stringify(state));
      $("save").textContent = T("● Saved locally", "● 已保存到本机");
    } catch {
      $("save").textContent = T(
        "Not saved: storage unavailable",
        "未保存：本地存储不可用",
      );
    }
    hud();
  }
  function money(n, text) {
    if (roomCode) return false;
    if (state.stars + n < 0) {
      toast(T("Not enough Stars.", "Stars 不足。"));
      return false;
    }
    state.stars += n;
    state.history.unshift({ text, amount: n });
    state.history = state.history.slice(0, 40);
    save();
    return true;
  }
  function toast(s) {
    $("toast").textContent = s;
    $("toast").classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("toast").classList.remove("show"), 2600);
  }
  function hud() {
    $("stars").textContent = state.stars.toLocaleString();
    $("place").textContent =
      zone === "town"
        ? town?.name || T("Fioni Town", "Fioni 小镇")
        : name(placeBy(zone)) + (zone === "home" ? " · " + flat : "");
    $("clock").textContent =
      String(Math.floor(clock / 60) % 24).padStart(2, "0") +
      ":" +
      String(Math.floor(clock % 60)).padStart(2, "0");
    document.documentElement.lang = state.lang;
    document
      .querySelectorAll("[data-t]")
      .forEach(
        (e) => (e.textContent = dict[e.dataset.t][state.lang === "zh" ? 1 : 0]),
      );
    $("questTitle").textContent = state.worked
      ? T("Make this town your own", "创造自己的小镇")
      : state.visited.includes("home")
        ? T("Try your first café shift", "试试第一份咖啡店工作")
        : town
          ? T("Welcome to ", "欢迎来到 ") + town.name
          : T("Welcome to Fioni Town!", "欢迎来到 Fioni 小镇！");
    $("questText").textContent = state.worked
      ? T(
          "Decorate, explore, or earn more Stars.",
          "装修、探索或赚取更多 Stars。",
        )
      : state.visited.includes("home")
        ? T(
            "Visit Petal Café and complete an order.",
            "前往花瓣咖啡店完成订单。",
          )
        : T(
            "Explore the town or visit your free apartment.",
            "探索小镇，或前往免费公寓。",
          );
    $("progress").style.width =
      (state.worked ? 100 : state.visited.includes("home") ? 55 : 12) + "%";
  }
  function box(x, y, z, w, h, d, c, r = 0) {
    batch.add("box", [x, y, z], [w, h, d], c, [0, r, 0]);
  }
  function ball(x, y, z, w, h, d, c) {
    batch.add("ball", [x, y, z], [w, h, d], c);
  }
  function cyl(x, y, z, r, h, c) {
    batch.add("cyl", [x, y, z], [r, h, r], c);
  }
  function hit(x, z, w, d) {
    colliders.push({ x, z, w, d });
  }
  function spot(x, z, label, fn) {
    interactables.push({ x, z, label, fn });
  }
  function shadow(x, z, w, d) {
    batch.add("cyl", [x, 0.013, z], [w, 0.012, d], "#91ae91");
  }
  function buildTown() {
    for (const p of places) {
      const { id, x, z, w, d, h } = p,
        f = z + d / 2;
      if (p.id !== "plot") {
        hit(x, z, w + 0.12, d + 0.36);
        for (const side of [-1, 1]) {
          if (id === "market") hit(x + side * 4, f + 0.755, 3.024, 0.83);
          else hit(x + side * w * 0.317, f + 0.569, 2.08, 0.83);
          hit(x + side * 1.594, f + (id === "clinic" ? 1 : 0.608), 0.32, 0.32);
        }
      }
      spot(
        x,
        f + 1.0,
        () => T("Enter ", "进入 ") + name(p),
        () => enter(p.id === "home" ? "lobby" : p.id),
      );
      labels.push({
        x,
        y: p.id === "plot" ? 1.8 : 3.36,
        z: f,
        text: () => name(p),
      });
    }
    for (let [x, z] of [
      [-7.2, -7.8],
      [7.4, -6.92],
      [-4.9, -4.32],
      [5.46, -4.29],
      [-7.7, 5.54],
      [7.31, 6.72],
      [-3.92, 12],
      [3.85, 12],
      [-3.72, 20],
      [3.92, 20],
      [-24.5, 5.57],
      [25.32, 6.32],
      [-15.77, -26],
      [15.775, -24.511],
      [-20.94, -5.537],
      [21.15, -5.46],
    ])
      hit(x, z, 0.55, 0.55);
    for (let s of [-1, 1]) {
      hit(s * 5.67, -3.229, 3.99, 0.18);
      hit(s * 3.872, 16, 0.65, 1.88);
    }
    hit(0, 16, 4.23, 4.23);
    labels.push({
      x: 0,
      y: 2.56,
      z: 16,
      text: () => T("Central Park", "中央公园"),
    });
  }
  // A rest pose is transient. Save the free standing spot, never the sleep costume.
  let seated = null,
    bedtimeRequest = false,
    wakeAt = 0,
    dawnUntil = 0;
  function setHour(minutes) {
    // Counts only a crossing. Closing the reminder does not clear the night's sleep window.
    if (clock < 1320 && minutes >= 1320) bedtimeRequest = true;
    clock = minutes % 1440;
    if (!bedtime(clock)) bedtimeRequest = false;
  }
  let roomWorld = null,
    soloTime = null;
  function acceptWorld(w, sent) {
    if (!w || (roomWorld && w.stamp < roomWorld.stamp)) return;
    const now = performance.now();
    const previous = roomWorld;
    roomWorld = { ...w, local: now - Math.min(1000, (now - sent) / 2) };
    wakeAt = dawnUntil = 0;
    if (!previous) {
      clock = w.minutes;
      bedtimeRequest = false;
    }
    applyRoomTime(now);
    if (previous && w.dawns !== previous.dawns) {
      if (player.seat === "bed") stand();
      toast(T("Good morning · 07:00", "早上好，07:00 了！"));
    }
    if (activePanel === "bedtime" && !bedtime(clock)) close();
  }
  function applyRoomTime(now) {
    const w = projectWorld(roomWorld, roomWorld.stamp + now - roomWorld.local);
    setHour(w.minutes);
    const refresh =
      activePanel === "weather" &&
      (state.weather !== w.weather || state.weatherAuto !== w.auto);
    state.weather = w.weather;
    state.weatherAuto = w.auto;
    if (refresh) open("weather");
  }
  function advanceTime(now, dt) {
    if (roomWorld) {
      applyRoomTime(now);
      if (seated && player.seat === "bed") {
        bedtimeRequest = false;
        return;
      }
    }
    if (wakeAt) {
      if (now >= wakeAt) {
        wakeAt = 0;
        stand();
        setHour(420);
        dawnUntil = now + 1600;
        hud();
        toast(T("Good morning · 07:00", "早上好，07:00 了！"));
      }
      return;
    }
    if (!roomWorld && now >= dawnUntil) setHour(clock + dt * 1.8);
    if (zone === "home" && seated && player.seat === "bed" && bedtime(clock)) {
      bedtimeRequest = false;
      wakeAt = now + 2300;
      return;
    }
    if (
      bedtimeRequest &&
      !activePanel &&
      !document.body.classList.contains("photograph")
    ) {
      bedtimeRequest = false;
      open("bedtime");
    }
  }
  function headHome() {
    close();
    stand();
    if (zone !== "lobby") enter("lobby");
    player.z = 0.65;
    player.x = 0;
    sleepAfterDesk = true;
    open("desk");
  }
  function goToBed() {
    const bed = currentFurniture().find(
      (f) =>
        f.kind === "bed" &&
        !remote.some(
          (p) =>
            p.zone === "home" &&
            p.seat === "bed" &&
            Math.hypot(p.x - f.x, p.z - f.z) < 0.3,
        ),
    );
    if (!bed) {
      toast(
        T(
          "No free bed. You can add one in Build.",
          "公寓里暂时没有空床，可在建造中添置。",
        ),
      );
      return;
    }
    useSeat("bed", bed.x, bed.z, bed.r);
  }
  function stand() {
    if (!seated) return;
    if (wakeAt) {
      wakeAt = 0;
      setHour(420);
      dawnUntil = performance.now() + 1600;
      hud();
    }
    Object.assign(player, seated.player);
    delete player.seat;
    Object.assign(cam, seated.cam);
    actionType = "";
    actionUntil = 0;
    nearest = null;
    seated = null;
  }
  function useSeat(kind, x, z, yaw) {
    if (seated || activePanel) return;
    if (
      remote.some(
        (p) => p.zone === zone && p.seat && Math.hypot(p.x - x, p.z - z) < 0.3,
      )
    ) {
      toast(T("Occupied", "这里有人了"));
      return;
    }
    const sleep = kind === "bed";
    seated = { player: { ...player, y: 0, vy: 0 }, cam: { ...cam } };
    Object.assign(player, { x, z, y: 0, vy: 0, yaw, seat: kind });
    Object.assign(cam, {
      yaw:
        yaw +
        (sleep
          ? -0.68
          : kind === "chair"
            ? (Math.abs(Math.cos(yaw)) < 0.5
                ? -Math.sign(Math.sin(yaw))
                : Math.sign(x * -Math.cos(yaw)) || 1) * 1.12
            : 0.29),
      pitch: sleep ? 0.93 : kind === "chair" ? 0.46 : 0.32,
      dist: sleep ? 4.26 : 4.69,
    });
    actionType = sleep ? "rest" : "sit";
    actionUntil = Infinity;
    nearest = null;
  }
  function furniture(kind, x, z, r = 0, custom = false) {
    let p = { p: [x, 0, z], r: [0, r, 0] },
      add = (t, po, s, c, rot = [0, 0, 0]) => batch.add(t, po, s, c, rot, p);
    let w = 1,
      d = 1;
    const size = {
      sofa: [2.5, 1.1],
      bed: [1.8, 2.5],
      table: [1.5, 1],
      chair: [0.65, 0.7],
      plant: [0.8, 0.8],
      counter: [3, 0.85],
      shelf: [1.8, 0.55],
      toilet: [1, 1],
    }[kind];
    if (size) {
      [w, d] = size;
      batch.props.push({
        type: kind === "plant" ? "Fern" : "Prop_" + kind,
        color: custom?.color,
        p: { x, z, yaw: r },
      });
    }
    if (["wall", "window", "door", "floor", "roof"].includes(kind)) {
      w = kind === "floor" ? 1 : 2;
      d = kind === "floor" ? 1 : kind === "roof" ? 2 : 0.2;
      let c =
        custom && typeof custom === "object"
          ? custom.color || "#e8d5b9"
          : "#e8d5b9";
      if (kind === "wall") add("box", [0, 1.25, 0], [2, 2.5, 0.2], c);
      if (kind === "window") {
        add("box", [0, 0.45, 0], [2, 0.9, 0.2], c);
        add("box", [0, 2.2, 0], [2, 0.6, 0.2], c);
        for (let a of [-0.93, 0.93])
          add("box", [a, 1.4, 0], [0.14, 1.4, 0.2], c);
        add("box", [0, 1.4, 0], [1.7, 1.1, 0.07], "#a7c9d0");
      }
      if (kind === "door") {
        for (let a of [-0.9, 0.9]) add("box", [a, 1.25, 0], [0.2, 2.5, 0.2], c);
        add("box", [0, 2.35, 0], [2, 0.3, 0.2], c);
      }
      if (kind === "floor") add("box", [0, 0.025, 0], [1, 0.04, 1], c);
      if (kind === "roof") add("box", [0, 2.65, 0], [2, 0.18, 2], c);
    }
    let swap = Math.abs(Math.sin(r)) > 0.7;
    if (!plan && ["sofa", "chair", "bed"].includes(kind)) {
      const label =
        kind === "bed"
          ? ["Sleep", "上床睡觉"]
          : kind === "sofa"
            ? ["Sit on sofa", "坐沙发"]
            : ["Sit down", "坐椅子"];
      interactables.push({
        x,
        z,
        w: swap ? d : w,
        d: swap ? w : d,
        label: () =>
          kind === "bed" && zone === "clinic"
            ? T("Consultation", "诊室 · 核对号单")
            : kind === "bed" && zone === "ward"
              ? T("Rest in bed", "卧床休息")
              : T(...label),
        fn: () =>
          kind === "bed" && zone === "clinic"
            ? open("examroom")
            : useSeat(kind, x, z, r),
      });
    }
    if (!["floor", "roof", "door"].includes(kind))
      hit(x, z, swap ? d : w, swap ? w : d);
    if (kind === "door")
      for (const s of [-0.9, 0.9])
        hit(x + Math.cos(r) * s, z - Math.sin(r) * s, 0.2, 0.2);
  }
  let streetCamera;
  function interior(id) {
    const exit = id === "home" ? "lobby" : id === "ward" ? "clinic" : "town";
    spot(
      0,
      4.2,
      () =>
        exit === "town"
          ? T("Return to town", "返回小镇")
          : exit === "lobby"
            ? T("To lobby", "返回公寓大厅")
            : T("To reception", "返回医院大厅"),
      () => enter(exit),
    );
    if (id === "plot") {
      box(0, -0.08, 0, 12, 0.16, 10, "#a9c76b");
      for (const f of state.plot) furniture(f.kind, f.x, f.z, f.r, f);
      return;
    }
    const room = venues[id];
    if (id === "clinic") {
      spot(
        -3.84,
        -0.46,
        () => T("Consultation", "诊室 · 核对号单"),
        () => open("examroom"),
      );
      spot(
        3.53,
        -2.39,
        () => T("Ward", "前往病房"),
        () => enter("ward"),
      );
      for (const [x, zh, en] of [
        [-3.84, "诊室", "Exam"],
        [3.53, "病房 →", "Ward →"],
      ])
        labels.push({ x, y: 2.12, z: -2.39, text: () => T(en, zh) });
    }

    for (const rect of room.blocks) hit(...rect);
    for (const [kind, x, z, yaw, color] of room.props)
      furniture(kind, x, z, yaw, { color });
    for (const [x, z, panel, en, zh] of room.actions)
      spot(
        x,
        z,
        () => T(en, zh),
        () => {
          if (panel === "desk") {
            sleepAfterDesk = false;
            open("desk");
          } else if (panel === id && roles[id] && !(id === "salon" && x !== 0))
            open("workplace");
          else open(panel);
        },
      );
    if (id === "home")
      for (const f of currentFurniture()) furniture(f.kind, f.x, f.z, f.r, f);
    if (id === "cars" || id === "pets") extraInterior(id);
  }
  function rebuild() {
    stand();
    petSpots.length = 0;
    petPos = null;
    batch = new Batch();
    colliders = [];
    interactables = [];
    labels = [];
    zone === "town" ? buildTown() : interior(zone);

    batch.zone = zone;
    renderer.setStatic(batch);
    drawMap();
  }
  function enter(id, quiet = false) {
    if (id === zone) return;
    if (id === "home" && !flat) return;
    stand();
    nearest = null;
    trial = null;
    clearPlan();
    if (id === "plot" && !state.ownedHomes.includes("plot")) {
      open("properties");
      return;
    }
    let prev = zone;
    if (zone === "home") {
      flat = null;
      canEdit = false;
      shared = [];
      buildRev = -1;
    }
    clearBuild();
    state.vehicleActive = -1;
    if (streetCamera) {
      Object.assign(cam, streetCamera);
      streetCamera = null;
    }
    if (venues[id] && !["home", "cafe"].includes(id)) {
      streetCamera = { pitch: cam.pitch, dist: cam.dist };
      cam.pitch = 0.293;
      cam.dist = 7.4;
    }
    zone = id;
    if (id === "lobby") directory = null;
    if (id === "town") {
      let p = placeBy(prev);
      player.x = p.x;
      player.z = p.z + p.d / 2 + 2.1;
      cam.yaw = 0;
      player.yaw = 0;
    } else {
      player.x = 0;
      player.z = id === "lobby" ? 1.82 : 3.1;
      cam.yaw = 0;
      player.yaw = Math.PI;
      if (!state.visited.includes(id)) state.visited.push(id);
    }
    player.y = 0;
    player.vy = 0;
    rebuild();
    save();
    if (!quiet)
      toast(
        id === "town"
          ? T("Back in Fioni Town", "返回Fioni 小镇")
          : name(placeBy(id)),
      );
  }
  function avatar(b, p, a, phase = 0, moving = false, act = "") {
    b.actors.push({ p, a, phase, moving, act });
  }
  function drawMap(target = $("map")) {
    const c = target.getContext("2d"),
      w = target.width,
      h = target.height,
      big = w > 400,
      X = (x) => w * (0.5 + x / 72),
      Z = (z) => h * (0.5 + z / 72);
    c.fillStyle = "#c0d992";
    c.fillRect(0, 0, w, h);
    const dot = (x, z, r, color) => {
      c.fillStyle = color;
      c.beginPath();
      c.arc(X(x), Z(z), r, 0, Math.PI * 2);
      c.fill();
    };
    for (let i = 0; i < 150; i++) {
      let x = 34 * Math.sin(i * 5.24),
        z = 34 * Math.cos(i * 2.77);
      if (
        Math.abs(x) > 27 ||
        Math.abs(z) > 27 ||
        (Math.abs(x) > 5 && Math.abs(z) > 6)
      )
        dot(
          x,
          z,
          w * (0.009 + (i % 4) * 0.004),
          ["#95be79", "#a7ce88", "#85b37b"][i % 3],
        );
    }
    for (let k of [0, 1]) {
      c.strokeStyle = "#f6e4b8";
      c.lineWidth = w * 0.063;
      c.lineCap = "round";
      c.beginPath();
      for (let i = -33; i <= 33; i++) {
        let u = 0.92 * Math.sin(i * 0.25);
        c.lineTo(X(k ? u : i), Z(k ? i : u));
      }
      c.stroke();
    }
    dot(0, 16, w * 0.047, "#f4e7bf");
    dot(0, 16, w * 0.034, "#75bbc0");
    for (let p of places) {
      let x = X(p.x),
        z = Z(p.z),
        r = (p.w * w) / 72,
        d = (p.d * h) / 72;
      c.fillStyle = "#795944";
      c.beginPath();
      c.roundRect(x - r / 2 - 1, z - d / 2, r + 2, d + 3, 3);
      c.fill();
      c.fillStyle = p.id === "cafe" ? "#db7953" : p.roof;
      c.beginPath();
      c.roundRect(x - r / 2, z - d / 2, r, d + 1, 3);
      c.fill();
      c.fillStyle = "#fff2d0";
      c.fillRect(x - r * 0.45, z - d * 0.12, r * 0.9, 1.7);
      c.fillRect(x - 2, z + d * 0.2, 4, d * 0.39);
      if (big) {
        c.font = "bold 10px system-ui";
        c.textAlign = "center";
        c.lineWidth = 3;
        c.strokeStyle = "#fff2d0";
        c.strokeText(name(p), x, z - 1);
        c.fillStyle = "#383f36";
        c.fillText(name(p), x, z - 1);
      }
    }
    const pos = zone === "town" ? player : placeBy(zone);
    dot(pos.x, pos.z, w * 0.03, "#ffffec");
    dot(pos.x, pos.z, w * 0.021, "#147965");
    for (let p of remote)
      if (p.zone === "town") dot(p.x, p.z, w * 0.016, "#af5071");
  }
  function blocked(x, z) {
    let lim = zone === "town" ? 33.5 : 5.65,
      lz = zone === "town" ? 33.5 : 4.65;
    if (Math.abs(x) > lim || Math.abs(z) > lz) return true;
    return colliders.some(
      (c) =>
        Math.abs(x - c.x) <
          c.w / 2 +
            (zone === "town" && (trial || state.vehicleActive >= 0)
              ? 0.8
              : 0.28) &&
        Math.abs(z - c.z) <
          c.d / 2 +
            (zone === "town" && (trial || state.vehicleActive >= 0)
              ? 0.8
              : 0.28),
    );
  }
  function interaction() {
    if (activePanel) return;
    if (seated) stand();
    else if (nearest) nearest.fn();
    else toast(T("Move closer to a door or object.", "靠近门或物品后再互动。"));
  }
  function projectLabels(eye, target, hide = []) {
    let root = $("labels");
    if (!root) {
      root = document.createElement("div");
      root.id = "labels";
      root.style.cssText =
        "position:absolute;inset:0;pointer-events:none;overflow:hidden";
      canvas.after(root);
    }
    while (root.children.length < labels.length) {
      let e = document.createElement("div");
      e.style.cssText =
        "position:absolute;transform:translate(-50%,-50%);background:#fffdf8e8;border-radius:7px;padding:4px 8px;color:#465d53;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 9px #31483b22";
      root.append(e);
    }
    let norm = (v) => {
        let l = Math.hypot(...v);
        return v.map((x) => x / l);
      },
      dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0),
      cross = (a, b) => [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
      ],
      f = norm(target.map((x, i) => x - eye[i])),
      r = norm(cross(f, [0, 1, 0])),
      u = cross(r, f),
      w = canvas.clientWidth,
      h = canvas.clientHeight;
    Array.from(root.children).forEach((el, i) => {
      let l = labels[i];
      if (!l) {
        el.hidden = true;
        return;
      }
      let v = [l.x - eye[0], l.y - eye[1], l.z - eye[2]],
        d = dot(v, f),
        sx = w / 2 + (dot(v, r) / d) * h * 1.097,
        sy = h / 2 - (dot(v, u) / d) * h * 1.097;
      el.hidden =
        hide.includes(places[i]?.id) ||
        d < 0.1 ||
        d > 21 ||
        sx < 0 ||
        sx > w ||
        sy < 0 ||
        sy > h;
      if (!el.hidden) {
        el.textContent = l.text();
        el.classList.toggle("workTarget", !!l.active);
        el.style.pointerEvents = l.active ? "auto" : "none";
        el.onclick = l.active ? l.action : null;
        el.style.left = sx + "px";
        el.style.top = sy + "px";
      }
    });
  }
  let lastScene = 0;
  function frame(now) {
    // The atelier has its own live renderer. Keep network ticks running behind the other panels.
    if (activePanel && !plan && now - lastScene < 125) {
      if (roomCode && now - networkTimer > 235) {
        networkTimer = now;
        sync(false);
      }
      requestAnimationFrame(frame);
      return;
    }
    lastScene = now;
    community.tick(now);
    if (trial && now >= trial.until) {
      trial = null;
      carSpeed = 0;
      toast(T("Test drive complete", "试驾结束"));
    }
    let dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    let dx = 0,
      dz = 0,
      moving = false;
    if (!activePanel) {
      const axis = (a, b) => Number(keys.has(a) || keys.has(b)),
        clamp = (v) => Math.max(-1, Math.min(1, v));
      let f = clamp(
          axis("KeyW", "ArrowUp") - axis("KeyS", "ArrowDown") - stickY,
        ),
        s = clamp(
          axis("KeyD", "ArrowRight") - axis("KeyA", "ArrowLeft") + stickX,
        );
      if (seated && (f || s || jumpQueued)) stand();
      if (zone === "town" && (trial || state.vehicleActive >= 0)) {
        let targetSpeed = f * (f > 0 ? 11 : 5);
        carSpeed +=
          (targetSpeed - carSpeed) *
          (1 - Math.exp(-dt * (keys.has("Space") ? 14 : 4)));
        if (keys.has("Space")) carSpeed *= Math.exp(-dt * 22);
        if (Math.abs(carSpeed) > 0.04) {
          player.yaw -= s * dt * 2.35 * Math.sign(carSpeed);
          cam.yaw +=
            Math.atan2(
              Math.sin(player.yaw + Math.PI - cam.yaw),
              Math.cos(player.yaw + Math.PI - cam.yaw),
            ) * Math.min(1, dt * 3.5);
          let nx = player.x + Math.sin(player.yaw) * carSpeed * dt,
            nz = player.z + Math.cos(player.yaw) * carSpeed * dt;
          if (!blocked(nx, nz)) {
            player.x = nx;
            player.z = nz;
            moving = true;
          } else carSpeed = 0;
        }
      } else if (f || s) {
        let n = Math.max(1, Math.hypot(f, s)),
          speed =
            zone === "town" && (trial || state.vehicleActive >= 0)
              ? 12
              : keys.has("ShiftLeft") || keys.has("ShiftRight")
                ? 7
                : 4;
        dx = ((s * Math.cos(cam.yaw) - f * Math.sin(cam.yaw)) / n) * speed * dt;
        dz =
          ((-s * Math.sin(cam.yaw) - f * Math.cos(cam.yaw)) / n) * speed * dt;
        let nx = player.x + dx,
          nz = player.z + dz;
        if (!blocked(nx, player.z)) player.x = nx;
        if (!blocked(player.x, nz)) player.z = nz;
        player.yaw = Math.atan2(dx, dz);
        moving = true;
        walkPhase += dt * speed * 3.3;
        actionUntil = 0;
      }
      if (jumpQueued && player.y === 0 && !trial && state.vehicleActive < 0)
        player.vy = 5;
      jumpQueued = false;
      player.vy -= 13 * dt;
      player.y = Math.max(0, player.y + player.vy * dt);
      if (player.y === 0) player.vy = 0;
    }
    advanceTime(now, dt);
    updateWeather(now);
    const focusHeight =
      (0.77 + 0.653 * state.avatar.legs + 1.27 * state.avatar.head) *
      state.avatar.height *
      0.421;
    const fitHeight = Math.max(1, focusHeight / 1.16);
    let target = plan
        ? [0, 0.55, 0.12]
        : [
            player.x,
            (seated
              ? player.seat === "bed"
                ? 1.15
                : 1.27
              : trial || state.vehicleActive >= 0
                ? 1.13
                : focusHeight) + player.y,
            player.z,
          ],
      dist = plan
        ? 10.65
        : zone === "town"
          ? cam.dist * fitHeight
          : Math.min(cam.dist * fitHeight, 7.4),
      eye = [
        target[0] + Math.sin(cam.yaw) * Math.cos(cam.pitch) * dist,
        target[1] + Math.sin(cam.pitch) * dist,
        target[2] + Math.cos(cam.yaw) * Math.cos(cam.pitch) * dist,
      ];
    const hide = [];
    if (zone === "town") {
      let desired = eye.slice();
      for (let t = 0.12; t <= 1; t += 0.06) {
        let q = target.map((v, i) => v + (desired[i] - v) * t);
        const block = places.find(
          (p) =>
            p.id !== "plot" &&
            !hide.includes(p.id) &&
            Math.abs(q[0] - p.x) < p.w / 2 + 0.48 &&
            Math.abs(q[2] - p.z) < p.d / 2 + 0.65 &&
            q[1] < p.h + 0.34 * p.w + 0.35 - 0.54 * Math.abs(q[0] - p.x),
        );
        if (block) {
          const safe = Math.max(0.07, t - 0.092);
          if (safe * dist < 3.08 * fitHeight) {
            hide.push(block.id);
            continue;
          }
          eye = target.map((v, i) => v + (desired[i] - v) * safe);
          break;
        }
      }
    }
    if (zone !== "town") {
      eye[0] = Math.max(-5.65, Math.min(5.65, eye[0]));
      eye[2] = Math.max(-4.6, Math.min(8.7, eye[2]));
      eye[1] = Math.max(2.1, eye[1]);
    }
    let b = new Batch();
    b.cutaway = hide;
    if (zone === "town" && (trial || state.vehicles[state.vehicleActive]))
      drawCar(b, player, trial || state.vehicles[state.vehicleActive]);
    else
      avatar(
        b,
        player,
        state.avatar,
        walkPhase,
        moving,
        now < actionUntil
          ? actionType
          : moving && (keys.has("ShiftLeft") || keys.has("ShiftRight"))
            ? "run"
            : "",
      );
    if (!seated && !trial && state.vehicleActive < 0 && !plan)
      work.carry(b, player);
    drawCompanions(b, now, dt);
    for (let p of remote)
      if (p.zone === zone) {
        if (p.car) drawCar(b, p, { color: p.car });
        else {
          avatar(b, p, p.avatar, p.phase || 0, p.moving, p.act);
          if (p.pet)
            drawPet(b, { ...p, x: p.x + 0.79, z: p.z + 0.51 }, p.pet, p.phase);
        }
      }
    b.minutes = clock;
    let night = clock < 360 || clock > 1140,
      sky =
        zone === "town"
          ? night
            ? [0.27, 0.37, 0.47]
            : [0.75, 0.86, 0.88]
          : [0.83, 0.87, 0.82];
    renderer.draw(
      b,
      eye,
      target,
      zone === "town" && state.weather === "rain"
        ? [0.58, 0.68, 0.71]
        : zone === "town" && state.weather === "cloudy"
          ? [0.71, 0.76, 0.78]
          : sky,
      zone === "town"
        ? night
          ? 0.67
          : state.weather === "rain"
            ? 0.82
            : 1
        : 1,
    );
    $("loading")?.remove();
    const shift = work.field();
    const count = labels.length;
    if (shift) labels.push(...shift.labels);
    for (const p of remote)
      if (p.zone === zone && p.card)
        labels.push({
          x: p.x,
          y: (p.y || 0) + 2.34,
          z: p.z,
          text: () => passport.label(p.card),
        });
    projectLabels(eye, target, hide);
    labels.length = count;
    nearest = null;
    let best = 2.05;
    for (let i of interactables) {
      let d = Math.hypot(player.x - i.x, player.z - i.z);
      if (i.w) {
        const edge = Math.hypot(
          Math.max(0, Math.abs(player.x - i.x) - i.w / 2),
          Math.max(0, Math.abs(player.z - i.z) - i.d / 2),
        );
        if (edge > 1.04) continue;
        d = edge + 0.5;
      }
      if (d < best) {
        best = d;
        nearest = i;
      }
    }
    if (shift?.spot) nearest = shift.spot;
    if (seated)
      nearest = {
        label: () =>
          player.seat === "bed" ? T("Wake up", "起床") : T("Stand up", "起身"),
        fn: stand,
      };
    $("prompt").hidden = !nearest || !!activePanel;
    if (nearest)
      $("prompt").querySelector("span").textContent = nearest.label();
    if (Math.floor(now / 200) !== Math.floor((now - dt * 1000) / 200)) {
      drawMap();
      $("clock").textContent =
        String(Math.floor(clock / 60)).padStart(2, "0") +
        ":" +
        String(Math.floor(clock % 60)).padStart(2, "0");
      if ($("phoneClock")) $("phoneClock").textContent = $("clock").textContent;
    }
    if (roomCode && now - networkTimer > 235) {
      networkTimer = now;
      sync(moving);
    }
    requestAnimationFrame(frame);
  }
  function esc(s) {
    return String(s).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  }
  const btn = (label, act, cls = "") =>
      `<button class="${cls}" data-act="${act}">${label}</button>`,
    tile = (title, desc, act) =>
      `<button class="tile" data-act="${act}"><b>${title}</b><small>${desc}</small></button>`,
    notice = (s) => `<div class="notice">${s}</div>`;
  let phoneMode = false;
  function back() {
    if (phoneMode && activePanel !== "phone") open("phone");
    else close();
  }
  function close() {
    atelierBackup = null;
    setFilter = "all";
    phoneMode = false;
    $("overlay").classList.remove("handset", "launcher");
    jumpQueued = false;
    if (["avatar", "salon", "studio"].includes(activePanel))
      atelierTab = "face";
    if (previewRenderer) {
      previewRenderer.dispose();
      previewRenderer = null;
    }
    activePanel = null;
    $("overlay").hidden = true;
    keys.clear();
    resetStick();
  }
  function open(id) {
    if (["phone", "passport", "arrival"].includes(id))
      $("toast").classList.remove("show");
    if (["build", "avatar", "studio", "salon"].includes(id)) stand();
    if (id === "phone") phoneMode = true;
    const shell = $("overlay");
    const priorScroll =
      activePanel === id && id === "build"
        ? shell.querySelector(".panel").scrollTop
        : 0;
    shell.classList.toggle("handset", phoneMode);
    shell.classList.toggle("launcher", id === "phone");
    $("close").ariaLabel =
      phoneMode && id !== "phone"
        ? T("Back to apps", "返回手机桌面")
        : T("Close", "关闭");
    shell.querySelector(".panel").scrollTop = 0;
    if (plan) clearPlan();
    if (previewRenderer) {
      previewRenderer.dispose();
      previewRenderer = null;
    }
    if (id === "desk") {
      deskPanel();
      return;
    }
    if (passport.render(id) || community.render(id) || openExtra(id)) return;
    activePanel = id;
    keys.clear();
    resetStick();
    $("overlay").hidden = false;
    let title = "",
      html = "";
    const text = (a, b) => T(a, b);
    if (id === "guide") {
      title = T("Guide Book", "游戏说明书");
      html = `<input id="guideSearch" placeholder="${T("Search the guide…", "搜索说明书…")}"><div id="guideItems">${guideContent("")}</div>`;
    } else if (id === "wallet") {
      title = T("Wallet", "钱包");
      html = `<p class="pill">★ ${state.stars.toLocaleString()} Stars</p><h3>${T("Transactions", "交易记录")}</h3>${state.history.map((t) => `<div class="line"><span>${esc(t.text)}</span><b>${t.amount > 0 ? "+" : ""}${t.amount} ★</b></div>`).join("")}`;
    } else if (id === "map") {
      title = town
        ? town.name + T(" · Map", " · 地图")
        : T("Fioni Town map", "Fioni 小镇地图");
      html = `<canvas class="maplarge" id="bigmap" width="480" height="330"></canvas><p>${T("Tap a building to travel. At its door, tap the prompt or press E.", "点击地图上的建筑前往门口，点击提示或按 E 进入。绿点是你的位置。")}</p>${places.map((p) => `<div class="line"><span>${name(p)}</span>${btn(p.id === "home" ? T("Free home · Go", "免费公寓 · 前往") : T("Go to door", "前往门口"), "travel:" + p.id)}</div>`).join("")}`;
    } else if (id === "phone") {
      title = "FIONIA";
      const apps = [
        [
          "Town ID",
          "小镇 ID",
          "passport",
          "#52887c",
          "M2 5h20v14H2zM7 12a2 2 0 1 1 0-4 2 2 0 1 1 0 4M4 16q3-6 6 0M14 9h5M14 13h4",
        ],
        [
          "Bag",
          "背包",
          "satchel",
          "#ad794d",
          "M5 8h14l2 13H3zM8 10V6a4 4 0 0 1 8 0v4",
        ],
        [
          "Wallet",
          "钱包",
          "wallet",
          "#cd8553",
          "M20 8H6a2 2 0 0 1 0-4h12v4M4 6v12q0 2 2 2h14V8M20 12h-5v4h5",
        ],
        [
          "Jobs",
          "职业",
          "jobs",
          "#448c78",
          "M3 7h18v13H3zM9 7V4h6v3M3 11q9 6 18 0M12 13v3",
        ],
        [
          "Properties",
          "房屋",
          "properties",
          "#bf7869",
          "M2 11 12 3l10 8M5 10v10h14V10M10 20v-6h4v6",
        ],
        [
          "Camera",
          "相机",
          "camera",
          "#556c74",
          "M3 7h5l2-3h4l2 3h5v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
        ],
        [
          "Friends",
          "好友房间",
          "friends",
          "#6388c6",
          "M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 20a7 6 0 0 1 14 0M17 5q6 4 0 7M18 15q3 1 3 5",
        ],
        [
          "Guide",
          "说明书",
          "guide",
          "#9b805c",
          "M12 6Q7 3 3 5v14q5-2 9 1 4-3 9-1V5q-4-2-9 1v14",
        ],
        [
          "Pets",
          "宠物",
          "pets",
          "#d9964b",
          "M6 16Q12 6 18 16q3 6-6 3-9 3-6-3M4 9v2m5-6v2m6-2v2m5 2v2",
        ],
        [
          "Garage",
          "车辆",
          "cars",
          "#377f91",
          "M4 11l3-6h10l3 6v7H4zM4 11h16M7 14h1m8 0h1M6 18v2m12-2v2",
        ],
        [
          "Weather",
          "天气",
          "weather",
          "#65aada",
          "M6 19a4 4 0 0 1 0-8 6 6 0 0 1 12 0 4 4 0 0 1 0 8zM3 5l1 1m4-4v1m-6 7h1",
        ],
        [
          "Boutique",
          "设计小店",
          "shops",
          "#bb719e",
          "M3 10l2-6h14l2 6q-3 5-6 0-3 5-6 0-3 5-6 0M5 12v8h14v-8m-9 8v-5h4v5",
        ],
        [
          "FionGram",
          "FionGram",
          "album",
          "#de737d",
          "M5 5q7-4 14 0 4 7 0 14-7 4-14 0-4-7 0-14M12 16q-8-5-4-7 2-1 4 1 2-2 4-1 4 2-4 7",
        ],
        [
          "Settings",
          "设置",
          "settings",
          "#758579",
          "M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
        ],
      ];
      html = `<div class="island"></div><div class="widget"><b id="phoneClock">${$("clock").textContent}</b><span>${esc($("place").textContent)}</span></div><div class="appGrid">${apps.map(([en, zh, a, c, d]) => `<button data-act="${a}"><i style="--tone:${c}"><svg viewBox="0 0 24 24"><path d="${d}"/></svg></i>${T(en, zh)}</button>`).join("")}</div>`;
    } else if (id === "build") {
      title = T("Build & decorate", "建造与装修");
      if (zone === "home" && roomCode && !canEdit)
        html = notice(
          T(
            "Ask the resident for permission in Friends.",
            "请住户在手机的好友房间里为你开启协建权限。",
          ),
        );
      else if (zone !== "home" && zone !== "plot")
        html = `<p>${T("Visit your free apartment to decorate it.", "请先进入免费公寓再装修。")}</p>${btn(T("Open map", "打开地图"), "map", "primary")}`;
      else
        html = `<p>${T("Choose an item, move it with the arrows and rotate with R. Confirm to pay.", "选中物品后，用方向键移动，R 旋转，回车确认后扣款。")}</p><div class="tiles">${[
          ["plant", "Plant", "盆栽", 25],
          ["chair", "Chair", "椅子", 40],
          ["table", "Table", "桌子", 70],
          ["sofa", "Sofa", "沙发", 120],
          ["bed", "Bed", "床", 180],
          ["shelf", "Shelf", "书架", 90],
          ["counter", "Cabinet", "柜台", 105],
          ["toilet", "Toilet", "马桶", 75],
        ]
          .map(([k, en, zh, c]) => tile(T(en, zh), c + " ★", "place:" + k))
          .join(
            "",
          )}</div><div class="row">${btn(T("Rotate next item (R)", "旋转下一件 (R)"), "rotate")}${btn(T("Undo", "撤销"), "undo")}${btn(T("Redo", "恢复"), "redo")}</div><h3>${T("Your placed furniture", "已摆放家具")}</h3>${
          currentFurniture().length
            ? currentFurniture()
                .map(
                  (f, i) =>
                    `<div class="line"><span>${T(f.kind, { bed: "床", counter: "柜台", toilet: "马桶", shelf: "书架", plant: "盆栽", chair: "椅子", table: "桌子", sofa: "沙发", wall: "墙", window: "窗", door: "门框", floor: "地板", roof: "屋顶" }[f.kind])} #${i + 1}</span><label class="finish">${T("Dye", "换色")}<input type="color" aria-label="${f.kind} ${i + 1}" data-paint="${i}" value="${f.color || defaultPaint[f.kind]}"></label>${btn(T("Rotate", "旋转"), "itemRotate:" + i)}${btn(T("Move", "移动"), "itemMove:" + i)}${btn(T("Delete", "删除"), "remove:" + i)}</div>`,
                )
                .join("")
            : `<p>${T("Nothing placed yet.", "还没有摆放家具。")}</p>`
        }${btn(T("More building tools", "更多建造工具"), "construction")}`;
      if (
        roomCode &&
        zone === "home" &&
        flat === state.unit &&
        remote.some((v) => v.visiting)
      )
        html =
          '<div class="row">' +
          btn(T("Manage guest permissions", "管理访客协建权限"), "friends") +
          "</div>" +
          html;
    } else if (id === "cafe") {
      title = T("Petal Café", "花瓣咖啡店");
      html = `<p>${T("Make an order for a customer, or buy a coffee.", "为顾客制作订单，或购买一杯咖啡。")}</p>${btn(T("Start café shift · earn 60 ★", "开始咖啡店工作 · 赚取 60 ★"), "order", "primary")}<div class="row">${btn(T("Buy coffee · 15 ★", "购买咖啡 · 15 ★"), "coffee")}</div>`;
    } else if (id === "fashion") {
      title = T("Fionia Fashion", "Fionia 时装");
      html = `<h3>${T("Fioni collection", "Fioni 小镇限定剪裁")}</h3><div class="tiles">${Object.entries(
        catalog,
      )
        .map(([id, c]) =>
          tile(
            T(c.en, c.zh),
            state.unlocks.includes(id)
              ? T("In closet · Try on", "已拥有 · 试穿")
              : T("Try on · ", "试穿 · ") + c.price + " ★",
            "tryCut:" + id,
          ),
        )
        .join("")}</div>
        <h3>${T("Player designs", "玩家原创")}</h3>${btn(T("Visit player shops", "逛玩家设计小店"), "shops", "primary")} ${btn(T("Create a design", "设计新衣"), "studio")}
        ${roomCode ? items.map((l) => `<div class="line"><span class="dye" style="--top:${l.design.shirt};--base:${l.design.bottom}"></span>${l.price} ★ ${btn(T("Try design", "试穿设计"), "fitting:" + l.id)}</div>`).join("") : notice(T("Join a private room to shop other players’ designs.", "加入私人房间后即可试穿、购买其他玩家的设计。"))}`;
    } else if (id === "market") {
      title = T("Meadow Market", "草地超市");
      html = `<p>${T("Help the market count a small basket.", "帮助超市清点购物篮。")}</p>${btn(T("Start checkout task · earn 40 ★", "开始收银任务 · 赚取 40 ★"), "checkout", "primary")}`;
    } else if (id === "shopping") {
      title = T("Shopping", "购物");
      html = `<p>${T("Visit Fionia Fashion to buy outfits, or your apartment to buy furniture in Build mode.", "前往时装工作室购买服装，或在公寓建造模式购买家具。")}</p>${btn(T("Open map", "打开地图"), "map", "primary")}`;
    } else if (id === "camera") {
      title = T("Camera", "相机");
      html = `<p>${T("Save a screenshot of your current 3D scene.", "保存当前 3D 场景截图。")}</p>${btn(T("Capture scene", "拍摄场景"), "capture", "primary")} ${btn(T("Hide HUD · H", "无界面摄影 · H"), "photoMode")}`;
    } else if (id === "settings") {
      title = T("Settings", "设置");
      html = `<label>${T("Language", "语言")}</label><select id="lang"><option value="en" ${state.lang === "en" ? "selected" : ""}>English</option><option value="zh" ${state.lang === "zh" ? "selected" : ""}>简体中文</option></select><p>${T("Solo progress stays in this browser. Rooms use a separate server save.", "单人进度保存在本浏览器，私人房间使用独立的服务器存档。")}</p><div class="row">${btn(phoneMode ? T("Back to apps", "返回手机桌面") : T("Return to game", "返回游戏"), "done", "primary")}${btn(T("Reset solo game only", "仅重置单人进度"), "reset")}</div>`;
      if (location.protocol !== "file:")
        html +=
          '<div class="idReset">' +
          btn(
            T(
              "Reset all records & choose a new town",
              "重置全部记录并重新选镇",
            ),
            "eraseSave",
            "idDanger",
          ) +
          "</div>";
    } else if (id === "friends") {
      title = town
        ? town.name
        : T("Private rooms · experimental", "私人房间 · 实验版");
      html =
        location.protocol === "file:"
          ? notice(
              T(
                "Online rooms require the included Node server. See README. Offline play works normally.",
                "联机需要运行附带的 Node 服务器。请查看 README。离线游戏正常可玩。",
              ),
            )
          : `<p>${town ? T("Your status · ", "你的身份 · ") + passport.role(town.self) : T("Invite only people you know. Room codes grant access. Only preset phrases; no personal information is requested.", "仅邀请认识的好友。邀请码可进入房间。仅提供预设短语，不要求个人资料。")}</p>${roomCode ? `<p class="pill">${town ? esc(town.name) : esc(roomCode)}</p><p>${T("Connected players", "已连接玩家")}: ${remote.length + 1}</p>${btn(T("Leave room", "退出房间"), "leave")}` : `${btn(T("Create private room", "创建私人房间"), "create", "primary")}<label>${T("Invitation code", "邀请码")}</label><input id="joinCode" maxlength="12" autocomplete="off"><div class="row">${btn(T("Join room", "加入房间"), "join")}</div>`}${networkError ? notice(esc(networkError)) : ""}${roomCode ? roomControls() : ""}${notice(T("Room progress uses a separate server save linked to this browser. Leave to resume solo play. Reports are local and unmonitored.", "私人房间使用独立的服务端存档，凭证保存在本浏览器。离开后恢复单人进度。举报仅在本机记录，无人工审核。"))}`;
    } else {
      close();
      return;
    }
    $("panelTitle").textContent = title;
    $("panelBody").innerHTML = html;
    if (priorScroll) shell.querySelector(".panel").scrollTop = priorScroll;
    if (id === "map") {
      const map = $("bigmap");
      drawMap(map);
      map.onclick = (e) => {
        const b = map.getBoundingClientRect();
        const x = ((e.clientX - b.left) / b.width - 0.5) * 72,
          z = ((e.clientY - b.top) / b.height - 0.5) * 72;
        const d = (p) => Math.hypot(p.x - x, p.z - z);
        const hit = places
          .filter(
            (p) =>
              Math.abs(p.x - x) < p.w / 2 + 1.6 &&
              Math.abs(p.z - z) < p.d / 2 + 1.6,
          )
          .sort((a, b) => d(a) - d(b))[0];
        if (hit) travel(hit.id);
      };
    }
    if (id === "guide")
      $("guideSearch").oninput = (e) =>
        ($("guideItems").innerHTML = guideContent(e.target.value));
    if (id === "settings")
      $("lang").onchange = (e) => {
        state.lang = e.target.value;
        save();
        open("settings");
      };
    if (id === "avatar") previewAvatar();
  }
  function guideContent(q) {
    let items = [
      [
        "Controls",
        "操作",
        "WASD / arrows / joystick · F phone · Shift run · Space jump · drag mouse to orbit · wheel zoom · Click prompt or E to interact · M map · C avatar · B build · Esc close.",
        "WASD / 方向键 / 摇杆移动 · F 手机 · Shift 跑步 · 空格跳跃 · 拖动鼠标旋转 · 滚轮缩放 · 点提示或 E 互动 · M 地图 · C 人物 · B 建造 · Esc 关闭。",
      ],
      [
        "FIONIA V1.2.5",
        "关于 FIONIA V1.2.5",
        "Founder · Fion　Your World, Your Story",
        "创始人 Fion　Your World, Your Story",
      ],
      [
        "Camera and lighting",
        "摄影与光照",
        "Use Weather to change the time. H hides controls, P saves a PNG, Esc returns.",
        "手机的天气页可切换时段。按 H 隐藏界面，摄影模式下按 P 保存原图，Esc 返回。",
      ],
      [
        "First day",
        "第一天",
        "You start with 1,000 Stars and a free apartment. Walk to Fion Apartments and press E near the door.",
        "你拥有 1,000 Stars 和免费公寓。走到Fion 公寓门口按 E。",
      ],
      [
        "Jobs & Stars",
        "职业与 Stars",
        "Interview in Jobs before starting a shift. Follow the green markers, then tap the prompt or press E. Tap your order to resume or cancel. Every three completed shifts raise pay by 10 Stars.",
        "手机 → 职业先面试再上岗，医生和老师还要考证。到绿色标记旁点击提示或按 E。点击任务条可继续或取消本单。每完成三单同类工作加薪 10 Stars，最多五次。",
      ],
      [
        "Apartment lobby",
        "公寓大厅",
        "Check in at the front desk. Visit a neighbour while they are home. They can grant decorating access from Friends.",
        "在前台选空房免费入住。回家、串门都从前台选房。住户离开后访客会回到大厅，临时协建授权随本次拜访结束。",
      ],
      [
        "Daily life",
        "生活与医院",
        "Shop at counters and eat from the phone bag. At the clinic, take a number, go to the left exam bay when called, then rest in the ward.",
        "到柜台购物，在手机背包里享用食物。医院前台取号，叫号后去左侧诊室核对症状，再到病房卧床约三秒，点击康复出院。单人可以自助办理。",
      ],
      [
        "Classroom",
        "学校课堂",
        "Study at the board, or qualify as a teacher to set a live exercise for other residents in your room.",
        "在讲台选择上课，自习可积累学习等级。老师通过考证和面试后能出题，同一房间的同学可现场交卷。",
      ],
      [
        "Decoration",
        "装修",
        "Inside your apartment, walk to an empty spot, press B, choose furniture, and rotate with R. Undo/redo and deletion are available in the panel.",
        "在公寓按 B 或点建造，在已摆放家具中换色、旋转或移动。靠近座椅和床后点互动提示，起身或移动时恢复穿搭。",
      ],
      [
        "Avatar",
        "人物",
        "Press C to change hair, skin, eyes, clothing color and stylized scale.",
        "按 C 修改发型、肤色、眼睛、服装颜色和卡通比例。",
      ],
      [
        "Private rooms",
        "私人房间",
        "Run the included server to create or join an invitation-only experimental room. Do not share codes publicly. Preset phrases and resident-approved apartment edits.",
        "运行附带服务器后可创建或加入邀请码房间。请勿公开邀请码。仅支持预设短语，住户在家时，可在好友房间为当前访客开启或撤回协建。",
      ],
      [
        "Save & privacy",
        "存档与隐私",
        "Progress is stored locally in your browser. No personal details or real money required. Clearing browser storage removes progress.",
        "进度保存在本机浏览器。不需要个人资料或真实货币。清除浏览器存储会删除进度。",
      ],
      [
        "Coming later",
        "后续开发",
        "Pets, vehicles, local fashion design, weather and plot building are available. Private rooms have separate server saves and a room-only feed.",
        "宠物、车辆、本地服装设计、天气及地皮建造已开放。私人房间提供独立服务端存档和仅在房间内可见的动态。",
      ],
    ];
    return (
      items
        .filter((i) => i.join(" ").toLowerCase().includes(q.toLowerCase()))
        .map((i) => `<h3>${T(i[0], i[1])}</h3><p>${T(i[2], i[3])}</p>`)
        .join("") || `<p>${T("No matching topics.", "没有匹配的主题。")}</p>`
    );
  }
  let plan = null,
    trial = null;
  const placement = document.createElement("div");
  placement.id = "placement";
  placement.hidden = true;
  document.body.append(placement);
  function showPlan(k, v) {
    if (!["home", "plot"].includes(zone)) return;
    if (roomCode && zone === "home" && !canEdit) {
      toast(T("The resident must grant access.", "请住户在好友房间里授权。"));
      return;
    }
    const dest =
      k === "place"
        ? { kind: v, color: defaultPaint[v] || buildColor, r: buildRotation }
        : currentFurniture()[+v];
    if (!dest) return;
    plan = {
      action: k + ":" + v,
      index: k === "place" ? -1 : +v,
      item: {
        ...dest,
        x:
          k === "itemMove"
            ? dest.x
            : Math.round((player.x + Math.sin(player.yaw) * 1.5) * 2) / 2,
        z:
          k === "itemMove"
            ? dest.z
            : Math.round((player.z + Math.cos(player.yaw) * 1.5) * 2) / 2,
      },
      cam: { ...cam },
    };
    close();
    activePanel = "placement";
    cam.pitch = 1.02;
    cam.dist = 8;
    cam.yaw = 0;
    placement.hidden = false;
    placement.innerHTML = `<div class="snapTitle"></div><div class="snapButtons">${[
      ["←", "left"],
      ["↑", "up"],
      ["↓", "down"],
      ["→", "right"],
      ["↻ R", "turn"],
      [T("Cancel", "取消"), "cancel"],
      [T("Place", "确认放置"), "accept"],
    ]
      .map(([t, k]) => btn(t, "plan:" + k, k === "accept" ? "primary" : ""))
      .join("")}</div>`;
    refreshPlan();
  }
  function refreshPlan() {
    const { item, index } = plan;
    const valid = placeable(item, currentFurniture(), index, zone, [
      player,
      ...(zone === "home" ? remote.filter((p) => p.zone === "home") : []),
    ]);
    const previous = batch,
      solid = colliders;
    batch = new Batch();
    colliders = [];
    try {
      furniture(item.kind, item.x, item.z, item.r, item);
      renderer.setPlan(batch, valid);
    } finally {
      batch = previous;
      colliders = solid;
    }
    placement.querySelector(".snapTitle").textContent =
      (valid ? T("Ready", "可以放置") : T("Blocked", "位置被占用")) +
      "　·　" +
      (index < 0 ? costs[item.kind] : 0) +
      " ★　·　" +
      T("0.5 grid", "半格吸附") +
      "　" +
      Math.round((item.r * 180) / Math.PI) +
      "°";
    placement.querySelector(".primary").disabled = !valid;
    plan.valid = valid;
  }
  function clearPlan() {
    if (!plan) return;
    Object.assign(cam, plan.cam);
    renderer.setPlan(null);
    placement.hidden = true;
    activePanel = null;
    plan = null;
  }
  function nudge(k) {
    if (!plan) return;
    const f = plan.item;
    if (k === "accept" || k === "cancel") {
      if (k === "accept" && !plan.valid) return;
      const a = plan.action;
      clearPlan();
      if (k === "accept") buildAction(a, f);
      else open("build");
      return;
    }
    if (["up", "down", "left", "right"].includes(k)) {
      f.x = Math.round(f.x * 2) / 2;
      f.z = Math.round(f.z * 2) / 2;
    }
    if (k === "turn") f.r = (f.r + Math.PI / 2) % (Math.PI * 2);
    if (k === "left" || k === "right")
      f.x = Math.min(5.5, Math.max(-5.5, f.x + (k === "left" ? -0.5 : 0.5)));
    if (k === "up" || k === "down")
      f.z = Math.min(4.5, Math.max(-4.5, f.z + (k === "up" ? -0.5 : 0.5)));
    refreshPlan();
  }
  placement.onclick = (e) => {
    let k = e.target.closest("button")?.dataset.act;
    if (k) nudge(k.split(":")[1]);
  };
  function travel(id) {
    const p = placeBy(id);
    if (!p) return;
    close();
    nearest = null;
    if (zone !== "town") enter("town");
    trial = null;
    state.vehicleActive = -1;
    carSpeed = 0;
    Object.assign(player, {
      x: p.x,
      z: p.z + p.d / 2 + 1.62,
      y: 0,
      vy: 0,
      yaw: Math.PI,
    });
    Object.assign(cam, { pitch: 0.337, dist: 5.13, yaw: 0 });
    petPos = null;
    save();
    toast(name(p));
  }

  function snapshot() {
    return {
      furniture: structuredClone(currentFurniture()),
      stars: state.stars,
      history: structuredClone(state.history),
    };
  }
  function applySnap(s) {
    if (zone === "plot") state.plot = s.furniture;
    else state.furniture = s.furniture;
    state.stars = s.stars;
    state.history = s.history;
    rebuild();
    save();
    open("build");
  }
  function currentFurniture() {
    return zone === "plot" ? state.plot : roomCode ? shared : state.furniture;
  }
  function clearBuild() {
    buildUndo = [];
    buildRedo = [];
  }
  function buildAction(a, selected = null) {
    if (!["home", "plot"].includes(zone)) return;
    if (a === "rotate") {
      buildRotation = (buildRotation + Math.PI / 2) % (2 * Math.PI);
      toast(
        T("Rotation ", "旋转 ") +
          Math.round((buildRotation * 180) / Math.PI) +
          "°",
      );
      return;
    }
    const [k, v] = a.split(":"),
      op = { itemRotate: "rotate", itemMove: "move" }[k] || k;
    const list = currentFurniture(),
      i = k === "place" ? -1 : +v;
    let item = selected;
    if (roomCode && zone === "home" && !canEdit) {
      toast(
        T("Ask the resident for decorating access.", "需要住户授予协建权限。"),
      );
      return;
    }
    if (["place", "rotate", "move"].includes(op)) {
      let x = Math.round((player.x + Math.sin(player.yaw) * 1.5) * 2) / 2,
        z = Math.round((player.z + Math.cos(player.yaw) * 1.5) * 2) / 2;
      if (op === "place")
        item = { kind: v, x, z, r: buildRotation, color: buildColor };
      else if (list[i])
        item = {
          ...list[i],
          ...(op === "move"
            ? { x, z }
            : { r: (list[i].r + Math.PI / 2) % (2 * Math.PI) }),
        };
      if (selected) item = selected;
      if (!placeable(item, list, i, zone, [player])) {
        if (op === "rotate") {
          showPlan("itemMove", v);
          nudge("turn");
          toast(
            T(
              "Move to an open spot to finish rotating.",
              "旋转后空间不足，请先移动到空位。",
            ),
          );
          return;
        }
        toast(T("That spot is blocked.", "该位置被占用，请换一个位置。"));
        return;
      }
    }
    if (roomCode) {
      actionTask(async () => {
        const here = flat,
          location = zone;
        const j = await api("build", {
          unit: here,
          op,
          index: i,
          item,
          rev: buildRev,
        });
        if (here !== flat || zone !== location) {
          applyProfile(j.profile);
          return;
        }
        shared = j.home;
        buildRev = j.buildRev;
        applyProfile(j.profile);
        rebuild();
        save();
        open("build");
      });
      return;
    }
    if (op === "undo" || op === "redo") {
      const undo = op === "undo",
        from = undo ? buildUndo : buildRedo,
        to = undo ? buildRedo : buildUndo;
      if (!from.length) {
        toast(T("No changes available.", "没有可执行的记录。"));
        return;
      }
      to.push(snapshot());
      applySnap(from.pop());
      return;
    }
    if (op === "place" && state.stars < costs[v]) {
      toast(T("Not enough Stars", "Stars 不足"));
      return;
    }
    if (op !== "place" && !list[i]) return;
    buildUndo.push(snapshot());
    buildUndo = buildUndo.slice(-40);
    buildRedo = [];
    if (op === "place") {
      money(-costs[v], "Build " + v);
      list.push(item);
    } else if (op === "remove") list.splice(i, 1);
    else list[i] = item;
    rebuild();
    save();
    open("build");
  }
  let flat = null,
    directory = null,
    enteringFlat = false,
    sleepAfterDesk = false;
  function deskPanel() {
    if (roomCode && !directory) {
      panelExtra(
        "desk",
        T("Reception", "公寓前台"),
        notice(T("Checking available rooms…", "正在查询空房…")),
      );
      return;
    }
    const tourist = town?.self.role === "visitor";
    const lease = tourist ? null : state.unit,
      here = directory?.here || [],
      taken = directory?.taken || (lease ? [lease] : []);
    let html =
      '<div class="lifeSheet"><section class="lifeCard"><small>FION　/　RESIDENCES</small><b>' +
      (tourist
        ? T(
            "Visiting · Return home for your apartment",
            "旅游者 · 请回常住镇进入自己的公寓",
          )
        : lease
          ? T("My apartment", "我的房间") + " · " + lease
          : T("Choose your free home", "选择一间空房 · 永久免费")) +
      "</b>" +
      (lease
        ? btn(
            sleepAfterDesk
              ? T("Go to bed", "回家睡觉")
              : T("Enter", "进入房间"),
            "flat:enter:" + lease,
            "primary",
          )
        : "") +
      "</section>";
    if (!lease && !tourist) {
      html += '<div class="unitGrid">';
      for (const n of directory?.available ||
        Array.from(
          { length: Math.max(112, Math.max(100, ...taken) + 1) - 100 },
          (_, i) => 101 + i,
        ))
        html += taken.includes(n)
          ? "<span>" + n + "　" + T("Taken", "已入住") + "</span>"
          : btn(n + "　" + T("Free", "入住"), "flat:claim:" + n);
      html += "</div>";
    }
    if (roomCode) {
      html += "<h3>" + T("Visit neighbours", "拜访邻居") + "</h3>";
      const others = taken.filter((n) => n !== lease);
      if (!others.length)
        html += notice(T("No neighbours yet", "暂时没有其他住户"));
      for (const n of others) {
        const resident = here.find((v) => v.unit === n);
        html +=
          '<div class="line"><b>' +
          n +
          "</b>" +
          (resident
            ? btn(
                T("Visit", "串门") + " · " + resident.id.slice(-4),
                "flat:visit:" + n,
              )
            : T("Away", "不在家")) +
          "</div>";
      }
    }
    panelExtra("desk", T("Fion Apartments", "Fion 公寓前台"), html + "</div>");
  }
  function chooseFlat(a) {
    if (zone !== "lobby" || busy) return;
    const [, op, num] = a.split(":"),
      unit = +num;
    actionTask(async () => {
      if (roomCode) {
        enteringFlat = true;
        try {
          await sync(false, true);
          if (zone !== "lobby" || !roomCode) return;
          const j = await api("flat", { op, unit });
          shared = j.home;
          buildRev = j.buildRev;
          canEdit = j.editor;
          state.unit = j.unit;
          flat = j.flat;
        } finally {
          enteringFlat = false;
        }
      } else {
        if (op === "claim" && !state.unit) state.unit = unit;
        if (unit !== state.unit) return;
        flat = unit;
      }
      close();
      enter("home");
      if (op !== "visit" && sleepAfterDesk && bedtime(clock)) goToBed();
      sleepAfterDesk = false;
    });
  }
  let token = "",
    roomHost = false,
    blockedIds = new Set(),
    selfId = "",
    shared = [],
    buildRev = -1,
    canEdit = false,
    invitation = false,
    remembered = false,
    housemates = [],
    fitting = null,
    items = [],
    feed = [],
    solo = null,
    revision = -1,
    closetWrite = Promise.resolve(),
    leaving = false,
    busy = false;
  async function api(path, data = {}) {
    const r = await fetch("/api/" + path, {
      method: "POST",
      signal: AbortSignal.timeout(12000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: roomCode, token, ...data }),
    });
    const j = await r.json();
    if (!r.ok) {
      let e = Error(j.error || "Server error");
      e.status = r.status;
      throw e;
    }
    return j;
  }
  function applyProfile(p, initial = false) {
    if (!p || p.revision < revision) return;
    revision = p.revision;
    for (const k of [
      "stars",
      "unit",
      "life",
      "pets",
      "vehicles",
      "ownedHomes",
      "plot",
      "history",
      "career",
      "worked",
      "coffee",
      "designs",
      "sales",
      "outfits",
      "unlocks",
    ])
      state[k] = p[k];
    state.pets.forEach(
      (v, i) => (v.name = localStorage.getItem("fionia-pet-" + i) || v.name),
    );
    if (initial) {
      let following = Number(localStorage.getItem("fionia-room-follow") ?? -1);
      state.petActive = state.pets[following] ? following : -1;
    }
    if (initial && p.avatar) state.avatar = { ...trimDefaults, ...p.avatar };
    migrateWardrobe(state);
    if (
      Object.hasOwn(catalog, state.avatar.outfit) &&
      !state.unlocks.includes(state.avatar.outfit)
    )
      state.avatar.outfit = "Moss";
    if (!initial && zone === "plot") rebuild();
    hud();
  }
  function saveCloset() {
    if (!roomCode) return;
    const b = {
      outfits: state.outfits,
      designs: state.designs,
      code: roomCode,
      token,
    };
    closetWrite = closetWrite
      .then(() => api("closet", b))
      .catch((e) => toast(e.message));
  }
  function logout() {
    clearPlan();
    if (roomWorld) {
      if (seated) stand();
      clock = soloTime.minutes;
      weatherTick = performance.now() - soloTime.elapsed;
      bedtimeRequest = false;
    }
    roomWorld = soloTime = null;
    town = null;
    roomCode = token = selfId = "";
    remote = [];
    flat = directory = null;
    community.reset();
    shared = [];
    feed = [];
    items = [];
    canEdit = roomHost = invitation = remembered = false;
    housemates = [];
    fitting = null;
    revision = buildRev = -1;
    if (solo) {
      state = solo;
      solo = null;
    }
    jobTask = null;
    work.clear();
    clearBuild();
    petPos = null;
    if (zone !== "town") enter("town");
    else rebuild();
    save();
  }
  async function roomAction(a, payload) {
    const travel = a === "travelTown";
    if (busy) {
      if (travel) throw Error(T("Please wait", "请稍后再试"));
      return;
    }
    busy = true;
    try {
      networkError = "";
      if (a === "leave") {
        await closetWrite;
        leaving = true;
        while (networkBusy) await new Promise((r) => setTimeout(r, 20));
        if (roomCode) await api("leave");
        logout();
      } else {
        if (travel) {
          leaving = true;
          await closetWrite;
          while (networkBusy) await new Promise((r) => setTimeout(r, 20));
        }
        const code =
            a === "join" ? $("joinCode").value.trim().toUpperCase() : "",
          secret = localStorage.getItem("fionia-resident") || undefined;
        const sent = performance.now();
        const j = await api(a, {
          ...payload,
          code,
          secret,
          world:
            a === "create"
              ? {
                  minutes: clock,
                  weather: state.weather,
                  auto: state.weatherAuto,
                }
              : undefined,
        });
        if (travel && roomCode) logout();
        leaving = false;
        town = j.town || null;
        localStorage.setItem("fionia-resident", j.secret);
        soloTime = { minutes: clock, elapsed: performance.now() - weatherTick };
        solo = state;
        state = { ...fresh(), lang: solo.lang, avatar: { ...solo.avatar } };
        state.posts = JSON.parse(
          localStorage.getItem("fionia-room-album") || "[]",
        );
        community.reset();
        directory = null;
        roomCode = j.code;
        token = j.token;
        selfId = j.id;
        roomHost = j.host;
        acceptWorld(j.world, sent);
        remote = [];
        jobTask = null;
        work.clear();
        clearBuild();
        if (zone !== "town") enter("town");
        applyProfile(j.profile, true);
        await sync(false, true);
        save();
      }
      if (travel && town) {
        close();
        toast(town.name + " · " + passport.role(town.self));
      } else open("friends");
    } catch (e) {
      networkError = e.message;
      if (travel) throw e;
      open("friends");
    } finally {
      leaving = false;
      busy = false;
    }
  }
  async function sync(moving, afterAction = false) {
    // A write must be followed by a fresh read, even when a tick was in flight.
    if (afterAction) {
      while (networkBusy && roomCode)
        await new Promise((resolve) => setTimeout(resolve, 20));
    }
    if (leaving || networkBusy || !roomCode || (enteringFlat && !afterAction))
      return;
    networkBusy = true;
    let t = token;
    try {
      const sent = performance.now();
      const requestedZone = zone;
      const j = await api("sync", {
        revision,
        player: {
          ...player,
          zone,
          avatar: state.avatar,
          phase: walkPhase,
          moving,
          act: performance.now() < actionUntil ? actionType : "",
          pet: state.pets[state.petActive]?.type,
          car: state.vehicles[state.vehicleActive]?.color,
        },
      });
      if (t !== token) return;
      $("save").textContent = {
        local: T("● Private server", "● 本机服务器"),
        synced: T("● Backup synced", "● 私有备份已同步"),
        conflict: T("Backup conflict", "备份冲突，已暂停"),
        syncing: T("Backing up…", "正在备份…"),
        "pending-retry": T("Retry pending", "备份等待重试"),
      }[j.backup];
      const visits = () =>
        remote
          .filter((v) => v.visiting)
          .map((v) => v.id + v.editor)
          .join();
      const before = visits();
      if (town && j.self) town.self = j.self;
      remote = j.players.filter((p) => !blockedIds.has(p.id));
      if (before !== visits() && flat === state.unit && zone === "home") {
        if (activePanel === "friends" || activePanel === "build")
          open(activePanel);
        else if (remote.some((v) => v.visiting))
          toast(
            T(
              "Visitor · Manage decorating in Friends",
              "有访客来啦 · 好友房间可管理协建",
            ),
          );
      }
      const changedHost = roomHost !== j.host;
      roomHost = j.host;
      acceptWorld(j.world, sent);
      if (changedHost && activePanel === "weather") open("weather");
      if (requestedZone === zone) {
        community.update(j.services);
        if (j.bedRejected && player.seat === "bed") {
          stand();
          toast(T("Occupied", "病床已有人了"));
        }
        if (
          zone === "lobby" &&
          JSON.stringify(directory) !== JSON.stringify(j.directory)
        ) {
          directory = j.directory;
          if (activePanel === "desk") deskPanel();
        }
        if (zone === "home" && j.flat !== flat) {
          close();
          enter("lobby", true);
          toast(
            T("Your host left. Back in the lobby.", "住户已离家，已返回大厅。"),
          );
        } else if (zone === "home" && canEdit !== j.editor) {
          canEdit = j.editor;
          if (!canEdit) clearPlan();
          if (activePanel === "build") open("build");
          toast(
            canEdit
              ? T("Decorating enabled", "住户已授权协建")
              : T("View only", "协建权限已撤回"),
          );
        }
      }
      const received = !invitation && j.invitation;
      invitation = j.invitation;
      remembered = j.remembered;
      housemates = j.housemates || [];
      if (received)
        toast(
          T(
            "Roommate invitation · Open Friends",
            "收到合住邀请，请打开好友房间查看",
          ),
        );
      items = j.items;
      if (
        activePanel === "album" &&
        JSON.stringify(feed) !== JSON.stringify(j.feed)
      ) {
        feed = j.feed;
        socialPanel("album");
      } else feed = j.feed;
      if (zone === "home" && flat === j.flat && buildRev < j.buildRev) {
        shared = j.home;
        buildRev = j.buildRev;
        if (zone === "home") {
          rebuild();
          if (plan) {
            clearPlan();
            open("build");
            toast(
              T(
                "Layout changed. Choose the item again.",
                "合住房间已更新，请重新选择物品。",
              ),
            );
          } else if (activePanel === "build") open("build");
        }
      }
      applyProfile(j.profile);
      networkError = "";
    } catch (e) {
      networkError = e.message;
      if (t === token && [403, 404].includes(e.status)) {
        logout();
        toast(
          T("Room closed. Solo save restored.", "房间已关闭，已恢复单人存档。"),
        );
      }
    } finally {
      networkBusy = false;
    }
  }
  function roomControls() {
    return `<h3>${T("Room controls", "房间管理")}</h3><div class="row">${btn(T("Refresh", "刷新玩家"), "friends")}${btn(T("Design shops", "设计小店"), "shops")}${btn("FionGram", "album")}</div>
 ${notice(T("Check in at the lobby. Residents at home may let visitors decorate. Guests pay for additions.", "在公寓前台选房。住户在家时可授权当前访客协建，新增家具由放置者支付。"))}
 <div class="row">${["Hello!", "Follow me!", "Thank you!", "See you!"].map((p, i) => btn(p, "phrase:" + i)).join("")}</div>
 ${invitation ? `<section class="notice">${T("Keep decorating access next time you join this host?", "接受后，下次用邀请码加入这位房主的房间时仍有装修权限。")}<div class="row">${btn(T("Accept", "同意合住"), "reside", "primary")}${btn(T("Decline", "婉拒"), "decline")}</div></section>` : ""}
 ${remembered ? btn(T("End roommate access", "解除长期合住"), "endstay") : ""}
 ${roomHost && housemates.length ? `<h3>${T("Remembered roommates", "长期室友")}</h3>${housemates.map((v) => `<div class="line">${T("Joined as ", "签约时编号 ")}${esc(v.label)}${btn(T("Revoke", "解除合住"), "forget:" + v.id)}</div>`).join("")}` : ""}
 ${remote.map((p) => `<div class="line"><span>${p.card ? btn(esc(passport.label(p.card)), "id:view:" + p.id, "idText") : T("Player", "玩家") + " " + p.id.slice(-4)}　${esc(p.phrase || "")}</span><div class="row">${p.visiting ? btn(p.editor ? T("Revoke", "撤回授权") : T("Allow decorating", "允许协建"), "permit:" + p.id) : ""}${roomHost && !p.ongoing ? btn(p.offered ? T("Cancel invite", "撤回邀请") : T("Invite to stay", "邀请长期合住"), "offer:" + p.id) : ""}${btn(T("Block", "屏蔽"), "block:" + p.id)}${btn(T("Report", "举报"), "report:" + p.id)}${roomHost ? btn(T("Remove", "移除"), "kick:" + p.id) : ""}</div></div>`).join("")}`;
  }
  function socialPanel(id) {
    let html = "",
      title = "";
    const swatch = (d) =>
      `<span class="dye" style="--top:${d.shirt};--base:${d.bottom}"></span>`;
    if (id === "shops") {
      title = T("Design shops", "设计小店");
      html =
        notice(
          T(
            "Set your price in Closet. Each listing sells once and the buyer receives a copy.",
            "在衣橱设置售价。每份挂牌成交一次，买家获得设计副本，收入进入卖家钱包。",
          ),
        ) +
        `<div class="line">${T("Units sold", "累计售出")}　${state.sales?.sold || 0}　·　${T("Revenue", "营业收入")}　${state.sales?.earned || 0} ★</div><div class="row">${btn(T("My studio", "我的工作室"), "studio")}${btn(T("Refresh", "刷新橱窗"), "shops")}</div>`;
      if (!roomCode)
        html += btn(
          T("Join a private room", "进入私人房间后开店"),
          "friends",
          "primary",
        );
      else
        html +=
          items
            .map(
              (l) =>
                `<div class="line">${swatch(l.design)}<span>${esc(l.design.outfit)} · ${l.price} ★</span>${btn(T("Try on", "试穿"), "fitting:" + l.id)}${l.seller === selfId ? btn(T("Take down", "下架"), "unlist:" + l.id) : btn(T("Buy design", "购买设计"), "buy:" + l.id, "primary")}</div>`,
            )
            .join("") ||
          notice(
            T(
              "No items listed yet. List a saved design in Closet.",
              "当前没有商品。打开衣橱，选择已保存的设计上架。",
            ),
          );
    } else if (id === "album") {
      title = "FionGram";
      const topics = {
        outing: T("Out exploring", "小镇漫步"),
        style: T("Today’s outfit", "今日穿搭"),
        home: T("At home", "居家时光"),
        work: T("On shift", "工作日常"),
      };
      html = `<h3>${T("Private room updates", "房间动态")}</h3>`;
      if (!roomCode) html += btn(T("Join a room", "加入私人房间"), "friends");
      else
        html +=
          notice(
            T(
              "Share only a preset, in-game place and outfit palette. Photos stay on this device.",
              "仅分享预设心情、游戏内场所和穿搭配色。照片始终留在本机。",
            ),
          ) +
          `<div class="row">${Object.entries(topics)
            .map(([k, v]) => btn(v, "post:" + k))
            .join("")}${btn(T("Refresh", "刷新"), "album")}</div>` +
          feed
            .map(
              (f) =>
                `<div class="line">${swatch(f.look)}<span>${f.author === selfId ? T("Me", "我") : f.author.slice(-4)} · ${topics[f.topic]} · ${f.zone === "town" ? esc(town?.name || T("Fioni Town", "Fioni 小镇")) : name(placeBy(f.zone))}</span>${btn((f.liked ? "♥ " : "♡ ") + f.count, "heart:" + f.id)}${f.author === selfId ? btn(T("Delete", "删除"), "erase:" + f.id) : ""}</div>`,
            )
            .join("");
      html += `<h3>${T("Device album", "本机相册")}</h3>${btn(T("Save scene", "保存场景"), "albumCapture", "primary")}${state.posts.map((p, i) => `<div class="albumCard"><img src="${esc(p.img)}" alt="Fionia"><div class="row">${btn(p.like ? "♥" : "♡", "like:" + i)}${btn(T("Delete", "删除"), "postDelete:" + i)}</div></div>`).join("")}`;
    } else return false;
    panelExtra(id, title, html);
    return true;
  }
  async function actionTask(run) {
    if (busy) return;
    busy = true;
    try {
      await run();
    } catch (e) {
      toast(e.message);
    } finally {
      busy = false;
    }
  }
  function onlineAction(k, v) {
    if (!roomCode) return false;
    if (
      [
        "list",
        "buy",
        "unlist",
        "post",
        "erase",
        "heart",
        "permit",
        "offer",
        "reside",
        "decline",
        "endstay",
        "forget",
        "block",
        "kick",
        "report",
        "phrase",
      ].includes(k)
    ) {
      actionTask(async () => {
        await closetWrite;
        const j = await api(k, {
          id: v,
          price: k === "list" ? Number($("salePrice")?.value || 80) : undefined,
          topic: v,
          index: +v,
          allow: !remote.find((p) => p.id === v)?.editor,
          phrase: ["Hello!", "Follow me!", "Thank you!", "See you!"][+v],
        });
        if (k === "block") blockedIds.add(v);
        applyProfile(j.profile);
        await sync(false, true);
        open(
          ["list", "buy", "unlist"].includes(k)
            ? "shops"
            : ["post", "erase", "heart"].includes(k)
              ? "album"
              : "friends",
        );
        toast(
          k === "report"
            ? T("Report recorded on local server.", "举报已在本机服务器记录。")
            : T("Updated", "已更新"),
        );
      });
      return true;
    }
    if (
      [
        "adopt",
        "feed",
        "play",
        "buyCar",
        "buyHome",
        "coffee",
        "outfit",
      ].includes(k)
    ) {
      actionTask(async () => {
        let j = await api("spend", { kind: k, index: +v, value: v });
        applyProfile(j.profile);
        if (k === "adopt") state.petActive = state.pets.length - 1;
        if (k === "outfit") {
          equipCut(v);
          return;
        }
        save();
        if (["coffee", "outfit", "play"].includes(k)) close();
        else open(activePanel);
      });
      return true;
    }
    if (k === "reset") {
      toast(
        T(
          "Leave the room to reset your solo game.",
          "请先离开房间再重置单人存档。",
        ),
      );
      return true;
    }
    return false;
  }
  function careerPanel(id) {
    if (
      ![
        "jobs",
        "jobtask",
        "order",
        "checkout",
        "restaurant",
        "clinic",
        "mall",
        "school",
      ].includes(id)
    )
      return false;
    if (["school", "order", "checkout"].includes(id)) {
      startJob({ order: "cafe", checkout: "market" }[id] || id);
      return true;
    }
    let labels = {
      cafe: "咖啡师",
      market: "收银员",
      restaurant: "餐厅服务",
      clinic: "前台接待",
      mall: "橱窗陈列",
      delivery: "快递员",
      school: "校园英语",
    };
    const label = (k) => T(k, labels[k]);
    let html = "";
    if (id === "jobtask" && jobTask) {
      let q = jobTask;
      html = `<h3>${label(q.kind)}　·　${q.pay} ★</h3><p>${T(q.en, q.zh)}　<b>${esc(q.prompt || "")}</b></p><div class="tiles">${q.options.map((v, i) => tile(esc(v), T("Choose", "选择"), "solve:" + i)).join("")}</div>`;
    } else {
      html =
        `<div class="tiles">${Object.keys(labels)
          .filter((k) => id === "jobs" || k === id)
          .map((k) => {
            let n = state.career?.[k] || 0;
            return tile(
              label(k),
              "Lv. " +
                (1 + Math.min(5, Math.floor(n / 3))) +
                " · " +
                reward(k, n) +
                " ★ · " +
                n +
                T(" done", " 次"),
              "shift:" + k,
            );
          })
          .join("")}</div>` +
        notice(
          T(
            "Every three completed tasks raise pay by 10 Stars, up to five raises.",
            "每完成三次同类任务加薪 10 Stars，最多加薪五次。",
          ),
        );
      if (jobTask?.kind === "delivery")
        html += btn(T("Deliver parcel", "完成配送"), "jobtask", "primary");
    }
    panelExtra(id, T("Town careers", "职业与校园"), html);
    return true;
  }
  function startJob(k) {
    if (community.apply(k)) return;
    if (work.current()) {
      work.resume();
      return;
    }
    if (k !== "delivery" && zone !== k) {
      open("map");
      toast(
        T("Visit the workplace first.", "请先前往") + " " + name(placeBy(k)),
      );
      return;
    }
    actionTask(async () => {
      if (roomCode) {
        await sync(false, true);
        jobTask = await api("start", { kind: k });
      } else
        jobTask = {
          kind: k,
          ...challenge(k),
          pay: reward(k, state.career?.[k] || 0),
        };
      open("jobtask");
    });
  }
  function solveJob(i) {
    if (!jobTask) return;
    if (zone !== (jobTask.kind === "delivery" ? "cafe" : jobTask.kind)) {
      toast(T("Go to the destination.", "请先到达目的地。"));
      open("map");
      return;
    }
    actionTask(async () => {
      const q = jobTask;
      clearBuild();
      if (roomCode)
        applyProfile(
          (await api("finish", { nonce: q.nonce, answer: i })).profile,
        );
      else {
        if (i !== q.answer) throw Error(T("Try again.", "再试一次。"));
        state.career ??= {};
        state.career[q.kind] = (state.career[q.kind] || 0) + 1;
        state.worked++;
        afterShift(state);
        money(q.pay, q.kind);
      }
      jobTask = null;
      save();
      close();
      toast(T("Completed", "任务完成") + "   +" + q.pay + " ★");
    });
  }
  $("panelBody").addEventListener("change", (e) => {
    const i = e.target.dataset.paint;
    if (i === undefined || activePanel !== "build") return;
    const original = currentFurniture()[+i];
    if (original && e.target.value !== original.color)
      buildAction("paint:" + i, { ...original, color: e.target.value });
  });
  $("panelBody").addEventListener("click", (e) => {
    let a = e.target.closest("[data-act]")?.dataset.act;
    if (!a) return;
    if (a.startsWith("flat:")) {
      chooseFlat(a);
      return;
    }
    if (passport.act(a) || community.act(a) || work.act(a) || extraAction(a))
      return;
    if (a === "done") {
      back();
      return;
    }
    if (a === "wave") {
      stand();
      close();
      actionType = "wave";
      actionUntil = performance.now() + 2000;
      return;
    }
    if (a === "reset") {
      if (
        confirm(
          T(
            "Reset the solo game? Your online home stays unchanged.",
            "确定仅重置单人进度？这会保留你的联机常住镇。",
          ),
        )
      ) {
        work.clear();
        state = fresh();
        community.reset();
        furnish(state);
        clearBuild();
        save();
        if (zone !== "town") enter("town");
        open("settings");
      }
      return;
    }
    if (a === "coffee") {
      clearBuild();
      if (money(-15, "Coffee")) {
        state.coffee++;
        save();
        toast(T("Enjoy your coffee!", "享用咖啡！"));
        close();
      }
      return;
    }
    if (
      a.startsWith("place:") ||
      a.startsWith("remove:") ||
      ["rotate", "undo", "redo"].includes(a)
    ) {
      buildAction(a);
      return;
    }
    if (["create", "join", "leave"].includes(a)) {
      roomAction(a);
      return;
    }
    if (a === "photoMode") {
      close();
      photoMode(true);
      return;
    }
    if (a === "capture") {
      close();
      requestAnimationFrame(() => {
        let link = document.createElement("a");
        link.download = "Fionia-scene.png";
        link.href = canvas.toDataURL("image/png");
        link.click();
        toast(T("Screenshot exported.", "截图已导出。"));
      });
      return;
    }
    open(a);
  });
  function photoMode(on) {
    document.body.classList.toggle("photograph", on);
    if (on)
      toast(
        T(
          "H / Esc to return · P to export PNG · Double tap to return",
          "H / Esc 返回 · P 导出原图 · 双击画面退出",
        ),
      );
  }
  canvas.addEventListener("dblclick", () => photoMode(false));
  $("close").onclick = back;
  $("overlay").addEventListener("click", (e) => {
    if (e.target === $("overlay")) back();
  });
  for (let id of ["wallet", "guide", "settings"])
    $(id).onclick = () => open(id);
  document.querySelectorAll("[data-panel]").forEach(
    (b) =>
      (b.onclick = () => {
        if (!plan) open(b.dataset.panel);
      }),
  );
  $("prompt").onclick = interaction;
  const stick = $("stick");
  let stickId = null,
    stickX = 0,
    stickY = 0;
  function resetStick(e) {
    if (e && e.pointerId !== stickId) return;
    stickId = null;
    stickX = stickY = 0;
    stick.firstElementChild.style.transform = "";
    stick.classList.remove("held");
  }
  function steer(e) {
    if (e.pointerId !== stickId) return;
    const r = stick.getBoundingClientRect(),
      x = e.clientX - r.left - r.width / 2,
      y = e.clientY - r.top - r.height / 2;
    const len = Math.hypot(x, y),
      radius = r.width * 0.34,
      k = Math.min(1, radius / (len || 1));
    const gain =
      Math.min(1, Math.max(0, (len / radius - 0.1) / 0.9)) / (len || 1);
    stickX = x * gain;
    stickY = y * gain;
    stick.firstElementChild.style.transform = `translate(${x * k}px,${y * k}px)`;
  }
  stick.onpointerdown = (e) => {
    if (stickId !== null || e.button !== 0 || activePanel) return;
    e.preventDefault();
    stick.setPointerCapture(e.pointerId);
    stickId = e.pointerId;
    stick.classList.add("held");
    steer(e);
  };
  stick.onpointermove = steer;
  stick.onpointerup =
    stick.onlostpointercapture =
    stick.onpointercancel =
      resetStick;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      resetStick();
      keys.clear();
      jumpQueued = false;
    }
  });

  document.querySelectorAll("[data-key]").forEach((b) => {
    let k = b.dataset.key;
    b.onpointerdown = (e) => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      if (k === "Space") jumpQueued = true;
      keys.add(k);
    };
    b.onpointerup =
      b.onlostpointercapture =
      b.onpointercancel =
        () => keys.delete(k);
  });
  let jumpQueued = false,
    dragging = false,
    lastX = 0,
    lastY = 0;
  canvas.addEventListener("pointerdown", (e) => {
    if (activePanel) return;
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    cam.yaw -= (e.clientX - lastX) * 0.006;
    cam.pitch = Math.max(
      0.13,
      Math.min(1.18, cam.pitch + (e.clientY - lastY) * 0.005),
    );
    lastX = e.clientX;
    lastY = e.clientY;
  });
  canvas.addEventListener("pointerup", () => (dragging = false));
  canvas.addEventListener("pointercancel", () => (dragging = false));
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      cam.dist = Math.max(3, Math.min(14, cam.dist + e.deltaY * 0.012));
    },
    { passive: false },
  );
  window.addEventListener("keydown", (e) => {
    if (plan) {
      e.preventDefault();
      let k = {
        KeyR: "turn",
        Escape: "cancel",
        Enter: "accept",
        ArrowUp: "up",
        ArrowDown: "down",
        ArrowLeft: "left",
        ArrowRight: "right",
      }[e.code];
      if (k) nudge(k);
      return;
    }
    if (document.body.classList.contains("photograph")) {
      if (["Escape", "KeyH"].includes(e.code)) {
        photoMode(false);
        return;
      }
      if (e.code === "KeyP") {
        e.preventDefault();
        if (!e.repeat) {
          const link = document.createElement("a");
          link.download = "Fionia-" + Date.now() + ".png";
          link.href = canvas.toDataURL("image/png");
          link.click();
        }
        return;
      }
      if (["KeyM", "KeyC", "KeyB", "KeyE", "KeyF"].includes(e.code)) return;
    }
    if (
      e.code === "KeyF" &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.altKey &&
      !["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)
    ) {
      if (!e.repeat && (!activePanel || phoneMode))
        activePanel ? back() : open("phone");
      return;
    }
    if (!activePanel && e.code === "KeyH") {
      photoMode(true);
      return;
    }
    if (e.code === "Escape") {
      e.preventDefault();
      activePanel ? back() : open("settings");
      return;
    }
    if (["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)) return;
    if (
      (e.ctrlKey || e.metaKey) &&
      e.code === "KeyZ" &&
      (zone === "home" || zone === "plot")
    ) {
      e.preventDefault();
      buildAction(e.shiftKey ? "redo" : "undo");
      return;
    }
    if (e.code === "KeyR" && ["build", "construction"].includes(activePanel)) {
      buildAction("rotate");
      return;
    }
    if (
      e.code === "Delete" &&
      activePanel === "build" &&
      currentFurniture().length
    ) {
      buildAction("remove:" + (currentFurniture().length - 1));
      return;
    }
    if (activePanel) return;
    if (
      [
        "Space",
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight",
        "KeyW",
        "KeyA",
        "KeyS",
        "KeyD",
        "ShiftLeft",
        "ShiftRight",
      ].includes(e.code)
    ) {
      e.preventDefault();
      keys.add(e.code);
    }
    if (e.repeat) return;
    if (e.code === "Space") jumpQueued = true;
    if (e.code === "KeyE") interaction();
    if (e.code === "KeyB") open("build");
    if (e.code === "KeyM") open("map");
    if (e.code === "KeyC") open("avatar");
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => {
    keys.clear();
    resetStick();
    dragging = false;
  });
  window.addEventListener("beforeunload", save);
  let buildColor = "#e8d5b9",
    weatherTick = performance.now(),
    petPos = null,
    previewRenderer = null,
    previewAngle = 0.18,
    jobTask = null;
  const cars = [
    ["mint", "Mint Mini", 5000, "#8cbdb1"],
    ["rose", "Rose Roadster", 7500, "#d99b99"],
  ];
  function extraInterior(id) {
    if (id === "cars") {
      for (let x of [-3.4, 3.4]) {
        drawCar(
          batch,
          { x, z: 0, y: 0, yaw: 0 },
          { color: x < 0 ? "#8cbdb1" : "#d99b99" },
        );
      }
    } else if (id === "pets") {
      Object.keys(petTypes).forEach((type, i) => {
        const x = (i % 2 ? 1 : -1) * (2.27 + Math.floor(i / 2) * 1.16);
        drawPet(
          batch,
          {
            x,
            z: 0.12 * Math.floor(i / 2),
            y: 0,
            yaw: -x * 0.056,
            id: "shop" + i,
          },
          type,
          0,
        );
      });
    }
  }
  let trickUntil = 0,
    carSpeed = 0;
  function drawCar(b, p, v) {
    b.props.push({
      id: "car" + (p.id || ""),
      type: "Motor",
      p,
      color: v.color,
    });
  }
  function drawPet(b, p, type, phase) {
    b.props.push({
      id: "pet" + (p.id || ""),
      type: (petTypes[type] || petTypes.cat)[0],
      p,
      phase,
      play: !p.id && performance.now() < trickUntil,
    });
  }
  const petSpots = [];
  function freePetSpot(i, avoid, nearby = false) {
    const places = [
      [-0.86, 1.38],
      [0.82, 1.25],
      [-1.8, 1.67],
      [0.04, 0.48],
      [-2.8, 1.47],
      [1.03, -0.45],
      [-0.76, -0.84],
      [-3.75, 1.58],
    ];
    const okay = (x, z) =>
      !blocked(x, z) && !avoid.some((p) => Math.hypot(p.x - x, p.z - z) < 0.68);
    const [x, z] = places[i % places.length];
    if (!nearby && zone === "home" && okay(x, z)) return { x, z };
    for (let radius = 0.86; radius < 11; radius += 0.52)
      for (let j = 0; j < 20; j++) {
        const angle = j * 0.314 + i,
          px = player.x + Math.sin(angle) * radius,
          pz = player.z + Math.cos(angle) * radius;
        if (okay(px, pz)) return { x: px, z: pz };
      }
    return zone === "town" ? { x: player.x, z: player.z } : { x: 0, z: 4.08 };
  }
  function drawCompanions(b, now, dt) {
    const avoid = [player];
    if (zone === "home" && flat === state.unit) {
      state.pets.forEach((pet, i) => {
        if (i === state.petActive) return;
        let at = petSpots[i];
        if (!at || blocked(at.x, at.z))
          at = petSpots[i] = freePetSpot(i, avoid);
        avoid.push(at);
        drawPet(
          b,
          { ...at, id: "stay" + i, yaw: 0.21 * Math.sin(now / 1900 + i * 2.7) },
          pet.type,
          now / 180 + i,
        );
      });
    }
    if (
      !trial &&
      state.vehicleActive < 0 &&
      state.petActive >= 0 &&
      state.pets[state.petActive]
    ) {
      if (!petPos || petPos.zone !== zone || blocked(petPos.x, petPos.z)) {
        const seed =
          zone === "home" || blocked(player.x + 0.91, player.z - 0.82)
            ? freePetSpot(state.petActive, avoid)
            : { x: player.x + 0.91, z: player.z - 0.82 };
        petPos = { ...seed, zone };
      }
      let dx = player.x - petPos.x,
        dz = player.z - petPos.z,
        d = Math.hypot(dx, dz);
      if (d > 1.3) {
        let step = Math.min(d - 1.2, dt * 6.5);
        const x = petPos.x + (dx / d) * step,
          z = petPos.z + (dz / d) * step;
        const clear = (x, z) =>
          !blocked(x, z) &&
          !avoid.slice(1).some((q) => Math.hypot(q.x - x, q.z - z) < 0.56);
        if (clear(x, petPos.z)) petPos.x = x;
        if (clear(petPos.x, z)) petPos.z = z;
        if (d > 4.6)
          petPos = { ...freePetSpot(state.petActive, avoid, true), zone };
      }
      drawPet(
        b,
        { ...petPos, yaw: Math.atan2(dx, dz) },
        state.pets[state.petActive].type,
        now / 170,
      );
    }
    b.weather = zone === "town" ? state.weather : "clear";
  }
  function updateWeather(now) {
    if (!roomWorld && state.weatherAuto && now - weatherTick > 90000) {
      weatherTick = now;
      let types = ["sunny", "cloudy", "rain", "snow"];
      state.weather = types[(types.indexOf(state.weather) + 1) % types.length];
      save();
    }
  }
  function panelExtra(id, title, html) {
    if (previewRenderer) {
      previewRenderer.dispose();
      previewRenderer = null;
    }
    activePanel = id;
    keys.clear();
    resetStick();
    $("overlay").hidden = false;
    $("panelTitle").textContent = title;
    $("panelBody").innerHTML = html;
  }
  function previewAvatar() {
    let c = $("avatarPreview");
    if (!c) return;
    try {
      if (!previewRenderer) {
        previewRenderer = new Renderer(c);
      }
      let b = new Batch();
      const look =
        activePanel === "shift" && work.look()
          ? work.look()
          : activePanel === "fitting" && fitting
            ? { ...state.avatar, ...fitting.design }
            : state.avatar;
      avatar(b, { x: 0, y: 0, z: 0, yaw: previewAngle }, look);
      const top =
        (0.77 + 0.653 * look.legs + 1.29 * look.head) * look.height * 0.855;
      const hairView =
        activePanel === "shift" && work.current()?.kind === "salon";
      previewRenderer.draw(
        b,
        hairView
          ? [0, top * 0.858, Math.max(2.44, top * 1.08)]
          : [0, top * 0.665, Math.max(3, top * 2.21)],
        [0, top * (hairView ? 0.774 : 0.52), 0],
        [0.93, 0.9, 0.82],
        1,
      );
    } catch (e) {
      console.error(e);
      c.replaceWith(document.createTextNode("3D preview unavailable"));
    }
  }
  let atelierTab = "face",
    setFilter = "all";
  const fields = {
    face: [
      ["eyeSize", "眼睛大小", 0.6, 1.4],
      ["eyeTilt", "眼尾角度", -0.45, 0.45],
      ["spacing", "眼距", -1, 1],
      ["browLift", "眉高", -1, 1],
      ["nose", "鼻子", 0.5, 1.5],
      ["mouth", "嘴巴", 0.5, 1.5],
      ["smile", "笑容", -1, 1],
      ["blush", "腮红", 0, 1],
      ["freckles", "雀斑", 0, 1],
    ],
    shape: [
      ["height", "身高", 0.65, 1.45],
      ["head", "头部比例", 0.65, 1.45],
      ["width", "身体宽度", 0.65, 1.45],
      ["legs", "腿长", 0.65, 1.6],
      ["face", "脸型", 0.75, 1.25],
    ],
    hair: [["hairLength", "发长", 0.5, 1.5]],
    outfit: [["repeatScale", "印花大小", 0.55, 1.85]],
    trims: [],
    sets: [],
    looks: [],
  };
  const fabricKeys = [
    ...Object.keys(trim),
    "shirt",
    "bottom",
    "shoes",
    "outfit",
    "pattern",
    "repeatScale",
    "ink",
    "accessory",
    "earrings",
    "pins",
    "pendant",
    "bag",
  ];
  const clothes = (a) =>
    Object.fromEntries(
      fabricKeys.filter((k) => a[k] !== undefined).map((k) => [k, a[k]]),
    );
  let atelierBackup = null;
  function newGarment(i, full) {
    const [
      outfit,
      style,
      ,
      ,
      accessory,
      hair,
      skin,
      shirt,
      bottom,
      collar,
      shoes,
      ribbon,
    ] = collection[i];
    const sample = {
      outfit,
      bag: false,
      pattern: "plain",
      shirt: "#" + shirt,
      bottom: "#" + bottom,
      shoes: "#" + shoes,
      Collar: "#" + collar,
      Sock: "#fff0ce",
      SockBand: "#f0d9bd",
      Ivory: "#fff1d5",
      Cuff: i === 4 ? "#bbc5ff" : "#f6dec5",
      Rim: "#" + shoes,
      Sole: i === 4 ? "#c0c5e6" : "#3a2628",
      Laces: "#c79266",
      Gold: i === 4 ? "#eac35a" : i >= 2 ? "#f2c9a2" : "#c5894e",
      ink: "#c44c43",
      Leaves: "#6a844a",
      Petals: "#fff1cf",
      pendant: true,
    };
    const shortCut = i >= 5;
    if (shortCut)
      Object.assign(sample, {
        Ivory: "#ffe6cc",
        Cuff: "#ffedde",
        Gold: "#bb7f57",
        Zip: "#b9ad9d",
        Badge: "#fff1d6",
        SockBand: "#9dabc1",
        Sole: ["#8c6955", "#b97932", "#b09a8e"][i - 5],
        Turnup: i === 7 ? "#8583a5" : "#937761",
        Stitch: i === 6 ? "#ffe09b" : "#f4dabe",
        Laces: i === 5 ? "#8b624e" : "#bd9982",
      });
    if (full)
      Object.assign(sample, {
        style,
        accessory,
        hair: "#" + hair,
        brow: i === 6 ? "#a87851" : "#" + hair,
        skin: "#" + skin,
        expression: i === 0 ? "classic" : "calm",
        eyes: shortCut ? "#493555" : "#43314a",
        nose: 1,
        Ribbon: "#" + ribbon,
        Metal: "#f5dda5",
        earrings: false,
        pins: i === 3,
        height: 1,
        legs: shortCut ? 1.3 : 1,
        width: shortCut ? 0.844 : 0.89,
        head: shortCut ? 0.665 : 0.76,
        face: shortCut ? 1.026 : 0.96,
        eyeSize: 1,
        eyeTilt: 0,
        hairLength: 1,
        mouth: 1,
        spacing: 0,
        browLift: 0,
        freckles: i === 3 ? 0.55 : 0,
        smile: i === 3 ? 0.78 : 0,
        blush: 0,
      });
    return sample;
  }
  function atelier(id) {
    const a = state.avatar;
    const prior =
      activePanel === id ? document.querySelector(".controls")?.scrollTop : 0;
    a.ink ??= "#fff1ba";
    a.repeatScale ??= 1;
    if (id === "studio" && id !== activePanel) atelierTab = "outfit";
    if (id === "salon" && id !== activePanel) atelierTab = "hair";
    const tab = atelierTab;
    const groups = {
      sets: ["Collection", "新造型"],
      face: ["Face", "五官"],
      shape: ["Shape", "比例"],
      hair: ["Hair", "发型"],
      outfit: ["Outfit", "服饰"],
      trims: ["Details", "配色"],
      looks: ["Closet", "衣橱"],
    };
    const paint = {
      ...Object.fromEntries(
        Object.entries(trim).map(([k, [label]]) => [k, label]),
      ),
      skin: "肤色",
      hair: "发色",
      eyes: "瞳色",
      brow: "眉色",
      shirt: "上衣",
      bottom: "下装",
      shoes: "鞋子",
      ink: "印花色",
    };
    const pick = (k, zh, vs) =>
      `<h3>${T(k, zh)}</h3><div class="choice">${vs.map(([v, z]) => btn(T(v, z), "wear:" + k + ":" + v, a[k] === v ? "chosen" : "")).join("")}</div>`;
    const cols = {
      face: ["skin", "eyes", "brow"],
      hair: ["hair"],
      outfit: [
        "shirt",
        "bottom",
        "shoes",
        ...(a.pattern !== "plain" || a.outfit === "Berry" ? ["ink"] : []),
      ],
      trims: Object.keys(trim).sort((k, l) => {
        const front = [
          "Ribbon",
          "RibbonLight",
          "NeckBow",
          "Earring",
          "Pearl",
          "Laces",
          "Wrist",
          "Sock",
        ];
        return Number(front.includes(l)) - Number(front.includes(k));
      }),
      shape: [],
      sets: [],
      looks: [],
    }[tab];
    const sets = () => {
      const choices = [
        ["all", T("All 8", "全部 8")],
        ["first", T("Girls 01–05", "女生 01–05")],
        ["new", T("Boys 06–08", "男生 06–08")],
      ];
      const tabs = choices
        .map(([k, label]) =>
          btn(label, "setFilter:" + k, k === setFilter ? "chosen" : ""),
        )
        .join("");
      const looks = collection
        .map(([id, style, zh, , , , , shirt, bottom], i) => {
          if (
            (setFilter === "first" && i >= 5) ||
            (setFilter === "new" && i < 5)
          )
            return "";
          const worn = a.style === style && a.outfit === id;
          return `<div class="line setLine"><span class="dye" style="--top:#${shirt};--base:#${bottom}"></span>
          <span>0${i + 1}　${T(id, zh)}</span>${btn(T("Outfit", "只换衣"), "garment:" + i)}${btn(T("Full look", "全套"), "collection:" + i, worn ? "primary" : "")}</div>`;
        })
        .join("");
      const undo = atelierBackup
        ? btn(T("Restore previous look", "还原试穿前的造型"), "restoreSet")
        : "";
      return `<div class="choice">${tabs}</div><p>${T("Outfit keeps your face and proportions. Full look also changes your hair and face.", "只换衣会保留捏人和发型。全套会一起换上发型、五官和比例。")}</p>${looks}${undo}`;
    };
    let body =
      tab === "sets"
        ? sets()
        : tab === "hair"
          ? pick("style", "造型", [
              ...new Map(collection.map((v) => [v[1], v[3]])),
            ])
          : tab === "outfit"
            ? pick("outfit", "剪裁", [
                ...collection.map((v) => [v[0], v[2]]),
                ...state.unlocks
                  .filter((k) => Object.hasOwn(catalog, k))
                  .map((k) => [k, catalog[k].zh]),
              ]) +
              pick("pattern", "图案", [
                ["plain", "纯色"],
                ["stripe", "条纹"],
                ["check", "格纹"],
                ["dots", "圆点"],
                ["blossom", "碎花"],
              ]) +
              pick("accessory", "配饰", [
                ["bare", "无头饰"],
                ["none", "花朵"],
                ["Band", "蝴蝶结发箍"],
                ...(a.style === "Pony" ? [["PonyBow", "马尾发结"]] : []),
                ...(a.style === "Twins" ? [["TwinBows", "双丸子发结"]] : []),
                ...(a.style === "Braids" ? [["BraidBows", "辫尾发结"]] : []),
                ["bow", "蝴蝶结"],
                ["hat", "贝雷帽"],
                ["glasses", "圆眼镜"],
              ]) +
              btn(
                a.bag === false
                  ? T("Wear satchel", "戴上挎包")
                  : T("Remove satchel", "取下挎包"),
                "bag",
              )
            : "";
    if (tab === "outfit")
      body =
        `<div class="choice">${btn(T("Remove headwear", "取下头饰"), "noHeadwear")}${btn(a.earrings === false ? T("Wear earrings", "戴耳环") : T("Remove earrings", "取下耳环"), "toggle:earrings")}${btn(a.pins ? T("Remove pins", "取下发夹") : T("Wear pins", "戴发夹"), "toggle:pins")}${a.outfit === "Frost" ? btn(a.pendant === false ? T("Wear bell", "戴铃铛") : T("Remove bell", "取下铃铛"), "toggle:pendant") : ""}</div>` +
        body;
    if (tab === "face")
      body =
        `<div class="choice">${btn(T("Round eyes", "圆眼"), "wear:expression:classic", a.expression !== "calm" ? "chosen" : "")}${btn(T("Half moon", "半月眼"), "wear:expression:calm", a.expression === "calm" ? "chosen" : "")}${btn(T("All eight looks", "查看八套造型"), "atelier:sets")}</div>` +
        body;
    if (tab === "trims")
      body += `<p>${T("Dyes are kept even while the matching accessory is off.", "配色会随穿搭保存。请在服饰页佩戴对应配件查看效果。")}</p>`;
    if (tab === "outfit")
      body += btn(T("Accessory colors", "配饰与细节换色"), "atelier:trims");
    body += `<div class="swatches">${cols.map((k) => `<label>${T(k, paint[k])}<input type="color" data-avatar="${k}" value="${a[k] ?? trimDefaults[k] ?? "#fff1ba"}"></label>`).join("")}</div>`;
    body += (tab === "outfit" && a.pattern === "plain" ? [] : fields[tab])
      .map(
        ([k, zh, min, max]) =>
          `<label class="slide"><span>${T(k.replace(/([A-Z])/g, " $1"), zh)}</span><input type="range" data-avatar="${k}" min="${min}" max="${max}" step=".05" value="${a[k] ?? 0}"><output>${(a[k] ?? 0).toFixed(2)}</output></label>`,
      )
      .join("");
    if (tab === "looks") {
      body += `<h3>${T("Saved looks", "已存穿搭")}</h3>${state.outfits.map((v, i) => `<div class="line"><i style="background:${v.shirt}"></i>${btn(T("Look ", "穿搭 ") + (i + 1), "look:" + i)}${btn(T("Delete", "删除"), "dropLook:" + i)}</div>`).join("")}<h3>${T("My collection", "我的原创设计")}</h3>${roomCode && state.designs.length ? `<label>${T("Listing price", "上架售价")}<select id="salePrice">${[40, 80, 120, 160].map((n) => `<option value="${n}" ${n === 80 ? "selected" : ""}>${n} ★</option>`).join("")}</select></label>` : ""}${state.designs.map((v, i) => `<div class="line"><i style="background:${v.shirt}"></i>${btn(T("Design ", "设计 ") + (i + 1), "designWear:" + i)}${roomCode ? btn(T("List", "上架"), "list:" + i) : ""}${btn(T("Delete", "删除"), "dropDesign:" + i)}</div>`).join("") || notice(T("Save an outfit as a design to start your collection.", "在服饰页保存设计，即可在私人房间开店。"))}`;
    }
    const html = `<div class="atelier"><div class="preview"><canvas id="avatarPreview"></canvas><div class="turn">${btn("↶", "preview:left")}<span>${T("Drag to turn", "拖动旋转")}</span>${btn("↷", "preview:right")}</div></div><div class="controls"><div class="tabbar">${Object.entries(
      groups,
    )
      .map(([k, v]) => btn(T(...v), "atelier:" + k, tab === k ? "chosen" : ""))
      .join("")}</div>${body}</div></div>
 <div class="row foot">${btn(T("Wave", "挥手"), "wave")}${btn(T("Dance", "跳舞"), "dance")}${btn(T("Save look", "保存穿搭"), "saveLook")}${btn(T("Save design", "保存设计"), "design")}${btn(T("Done", "完成"), "done", "primary")}</div>`;
    panelExtra(
      id,
      id === "avatar"
        ? T("Avatar atelier", "人物工作室")
        : id === "salon"
          ? T("Peach Salon", "蜜桃发廊")
          : T("Fashion Studio", "原创时装工作室"),
      html,
    );
    const c = $("avatarPreview");
    if (prior) document.querySelector(".controls").scrollTop = prior;
    let hold;
    c.onpointerdown = (e) => {
      hold = e.clientX;
      c.setPointerCapture(e.pointerId);
    };
    c.onpointermove = (e) => {
      if (hold == null) return;
      previewAngle += (e.clientX - hold) * 0.017;
      hold = e.clientX;
      previewAvatar();
    };
    c.onpointerup = c.onpointercancel = () => (hold = null);
    document.querySelectorAll("[data-avatar]").forEach(
      (e) =>
        (e.oninput = () => {
          let v = e.type === "range" ? +e.value : e.value;
          a[e.dataset.avatar] = v;
          if (e.nextElementSibling) e.nextElementSibling.value = v.toFixed(2);
          save();
          previewAvatar();
        }),
    );
    previewAvatar();
    return true;
  }
  function openExtra(id) {
    if (work.panel(id) || socialPanel(id) || careerPanel(id)) return true;
    let a = state.avatar,
      html = "",
      title = "";
    if (["avatar", "studio", "salon"].includes(id)) {
      if (id !== activePanel) atelierBackup = null;
      return atelier(id);
    }
    if (id === "bedtime") {
      title = T("It’s 22:00 · Time for bed?", "22:00 了，要回家睡觉吗？");
      html = `<p>${roomWorld && !roomHost ? T("Rest in a free bed. The whole room wakes at 07:00 when the host sleeps.", "可以回家找空床休息。房主入睡后，整个房间一起进入早上 07:00。") : T("Go to Fion Apartments, change into pajamas and sleep until 07:00. You can also choose a bed yourself until 04:00.", "回 Fion 公寓，换上睡衣，一觉睡到早上 07:00。也可以继续玩，凌晨 04:00 前再自己上床。")}</p><div class="row">${btn(T("Stay up", "再玩一会儿"), "done")}${btn(T("Go home and sleep", "回家睡觉"), "headHome", "primary")}</div>`;
    } else if (id === "pets") {
      title = T("Clover Pets", "宠物中心");
      html = `<div class="tiles">${Object.entries(petTypes)
        .map(([k, [, , en, zh]]) => tile(T(en, zh), "300 ★", "adopt:" + k))
        .join(
          "",
        )}</div><h3>${T("My pets", "我的宠物")}</h3>${state.pets.map((p, i) => `<div class="line">${esc(p.name)} · ${p.care}% · ${state.petActive === i ? T("Following", "跟随中") : T("At home", "在家")}</div><div class="row">${btn(T("Feed · 10 ★", "喂食 · 10 ★"), "feed:" + i)}${btn(T("Play", "玩耍"), "play:" + i)}${btn(state.petActive === i ? T("Stay home", "留在家") : T("Follow me", "跟随我"), "follow:" + i)}${btn(T("Rename", "改名"), "rename:" + i)}</div>`).join("")}`;
    } else if (id === "cars") {
      title = T("Juniper Motors", "汽车中心");
      html = `${roomCode ? "" : btn(trial ? T("End test drive", "结束试驾") : T("Free 60 s test drive", "免费试驾 60 秒"), "trial", "primary")}<div class="tiles">${cars.map(([k, en, c]) => tile(en, c + " ★", "buyCar:" + k)).join("")}</div><h3>Garage</h3>${state.vehicles.map((v, i) => `<div class="line">${esc(v.name)} ${btn(state.vehicleActive === i ? T("Park", "停车") : T("Drive", "驾驶"), "drive:" + i)}</div>`).join("")}<p>${T("W/S accelerate and reverse · A/D steer · Space brakes.", "W / S 加速和倒车，A / D 转向，空格刹车。")}</p>`;
    } else if (id === "weather") {
      title = T("Weather", "天气");
      const sky = T(
        state.weather,
        { sunny: "晴天", cloudy: "多云", rain: "下雨", snow: "下雪" }[
          state.weather
        ],
      );
      const label = sky + (state.weatherAuto ? T(" · Auto", " · 自动") : "");
      if (roomWorld && !roomHost) {
        html = `<h3>${esc(label)}</h3><p>${T("The room shares time and weather. The host controls changes and overnight sleep.", "同房间共享时间和天气。房主可以调整设置，夜里房主睡觉后，大家一起进入早上 7 点。")}</p>`;
      } else {
        html = `<h3>${esc(label)}</h3><p>${T("Automatic weather changes every 90 seconds.", "自动天气每90秒变化。")}</p><div class="row">${["sunny", "cloudy", "rain", "snow", "auto"].map((w) => btn(T(w, { sunny: "晴天", cloudy: "多云", rain: "下雨", snow: "下雪", auto: "自动" }[w]), "weather:" + w)).join("")}</div>`;
        html += `<h3>${T("Light & time", "光照与时间")}</h3><p>${roomWorld ? T("Changes apply to everyone. Sleeping at night advances the room to 07:00.", "更改会同步给全房间。夜里房主睡觉后，大家一起进入早上 7 点。") : T("Pick the time for your own view. The day keeps moving.", "设置自己画面中的时间，小镇时钟会继续走动。")}</p><div class="row">${[
          [6.6, "Dawn", "晨曦"],
          [9, "Morning", "上午"],
          [13, "Noon", "午后"],
          [18.25, "Sunset", "夕阳"],
          [21, "Night", "灯火夜色"],
          [22, "22:00", "22:00 · 睡前"],
          [2, "02:00", "02:00 · 凌晨"],
        ]
          .map(([n, en, zh]) => btn(T(en, zh), "hour:" + n))
          .join("")}</div>`;
      }
    } else if (id === "properties") {
      title = T("Properties", "房屋");
      html = `<div class="line">${T("Starter apartment", "新手公寓")} <b>FREE</b></div><div class="line">${T("Building plot", "建造地皮")} ${state.ownedHomes.includes("plot") ? "Owned" : btn("5000 ★", "buyHome:plot")}</div>${btn(T("Map", "地图"), "map")}${notice(T("The room host can grant apartment editing access in Friends.", "房主可在私人房间内授予室友公寓装修权限。"))}`;
    } else if (id === "construction") {
      title = T("Construction", "自由建造");
      html = `<p>${T("Choose a finish and a piece. Move the preview with arrows, R to turn.", "先选颜色与部件，再用方向键移动预览，R 旋转。")}</p><input id="buildColor" type="color" value="${buildColor}"><div class="tiles">${["wall", "window", "door", "floor", "roof"].map((k) => tile(T(k, { wall: "墙面", window: "窗户", door: "门框", floor: "地板", roof: "屋顶" }[k]), costs[k] + " ★", "place:" + k)).join("")}</div>${btn(T("Back to Build", "返回建造"), "build")}`;
    } else return false;
    panelExtra(id, title, html);
    if (id === "construction")
      $("buildColor").oninput = (e) => (buildColor = e.target.value);
    return true;
  }
  function collectionLook(id) {
    const { price, zh, en, ...dyes } = catalog[id];
    return { ...dyes, outfit: id, bag: false, pattern: "plain" };
  }
  function equipCut(id) {
    Object.assign(state.avatar, collectionLook(id));
    save();
    close();
    toast(T("In your closet", "已加入衣橱并换上"));
  }
  function extraAction(a) {
    let [k, v] = a.split(":"),
      i = +v,
      spend = (n, label) => {
        clearBuild();
        return money(-n, label);
      };
    if (k === "headHome") {
      if (town?.self.role === "visitor")
        roomAction("travelTown", { op: "home" })
          .then(headHome)
          .catch((e) => toast(e.message));
      else headHome();
      return true;
    }
    if (k === "tryCut" && Object.hasOwn(catalog, v)) {
      const c = catalog[v],
        owned = state.unlocks.includes(v);
      fitting = { design: collectionLook(v) };
      previewAngle = 0.14;
      panelExtra(
        "fitting",
        T(c.en, c.zh),
        `<div class="preview"><canvas id="avatarPreview"></canvas><div class="turn">${btn("↶", "preview:left")}<span>${T("Preview", "试穿中")}</span>${btn("↷", "preview:right")}</div></div>
        <div class="row">${btn(T("Return", "返回时装店"), "fashion")}${btn(owned ? T("Wear", "穿上") : T("Buy & wear", "购买并穿上") + " · " + c.price + " ★", "outfit:" + v, "primary")}</div>`,
      );
      previewAvatar();
      return true;
    }
    if (k === "outfit") {
      if (!Object.hasOwn(catalog, v)) return true;
      if (state.unlocks.includes(v)) {
        equipCut(v);
        return true;
      }
      if (roomCode) return onlineAction(k, v);
      if (spend(catalog[v].price, "Boutique · " + catalog[v].en)) {
        state.unlocks.push(v);
        equipCut(v);
      }
      return true;
    }
    if (k === "fitting") {
      fitting = items.find((l) => l.id === v);
      if (!fitting) {
        toast(T("Unavailable", "已售出或下架"));
        open("shops");
        return true;
      }
      previewAngle = 0.16;
      panelExtra(
        "fitting",
        T("Fitting room", "试衣间"),
        `<div class="preview"><canvas id="avatarPreview"></canvas><div class="turn">${btn("↶", "preview:left")}<span>${T("Try before buying", "仅试穿，未扣款")}</span>${btn("↷", "preview:right")}</div></div><div class="row">${btn(T("Return to shops", "返回橱窗"), "shops")}${fitting.seller === selfId ? "" : btn(T("Buy design", "购买设计") + " · " + fitting.price + " ★", "buy:" + v, "primary")}</div>`,
      );
      previewAvatar();
      return true;
    }
    if (k === "setFilter") {
      setFilter = v;
      document.querySelector(".controls").scrollTop = 0;
      atelier(activePanel);
      return true;
    }
    if (k === "atelier") {
      if (document.querySelector(".controls"))
        document.querySelector(".controls").scrollTop = 0;
      atelierTab = v;
      atelier(activePanel);
      return true;
    }
    if (k === "collection" || k === "garment" || k === "restoreSet") {
      if (k === "restoreSet") {
        if (atelierBackup) state.avatar = atelierBackup;
        atelierBackup = null;
      } else {
        atelierBackup ??= { ...state.avatar };
        Object.assign(state.avatar, newGarment(i, k === "collection"));
      }
      previewAngle = 0;
      save();
      atelier(activePanel);
      return true;
    }
    if (k === "noHeadwear" || k === "toggle") {
      if (k === "noHeadwear")
        Object.assign(state.avatar, { accessory: "bare", pins: false });
      else if (["earrings", "pins", "pendant"].includes(v))
        state.avatar[v] =
          v === "pins" ? !state.avatar[v] : state.avatar[v] === false;
      save();
      atelier(activePanel);
      return true;
    }
    if (k === "wear" || k === "bag") {
      if (
        v === "outfit" &&
        Object.hasOwn(catalog, a.split(":")[2]) &&
        !state.unlocks.includes(a.split(":")[2])
      )
        return true;
      if (k === "bag") state.avatar.bag = state.avatar.bag === false;
      else {
        const value = a.split(":")[2];
        state.avatar[v] = value;
        if (v === "accessory" && value === "bare") state.avatar.pins = false;
        if (
          v === "style" &&
          ["TwinBows", "BraidBows", "PonyBow"].includes(state.avatar.accessory)
        )
          state.avatar.accessory = "bare";
      }
      save();
      atelier(activePanel);
      return true;
    }
    if (k === "dropLook" || k === "dropDesign") {
      (k === "dropLook" ? state.outfits : state.designs).splice(i, 1);
      save();
      saveCloset();
      atelier(activePanel);
      return true;
    }
    if (k === "play") {
      trickUntil = performance.now() + 4200;
      state.petActive = i;
      petPos = null;
    }
    if (onlineAction(k, v)) return true;
    if (k === "place" || k === "itemMove") {
      showPlan(k, v);
      return true;
    }
    if (k === "itemRotate") {
      buildAction(a);
      return true;
    }
    if (k === "travel") {
      travel(v);
      return true;
    }
    if (k === "trial") {
      if (roomCode) return true;
      if (trial) {
        trial = null;
        carSpeed = 0;
        close();
        return true;
      }
      travel("cars");
      player.z += 1.63;
      player.yaw = Math.PI / 2;
      cam.yaw = -Math.PI / 2;
      cam.pitch = 0.437;
      cam.dist = 7.5;
      trial = { until: performance.now() + 60000, color: "#54ad98" };
      toast(T("60 s test drive · Space to brake", "试驾 60 秒 · 空格刹车"));
      return true;
    }

    if (k === "shift" || k === "job") {
      startJob(v);
      return true;
    }
    if (k === "solve") {
      solveJob(i);
      return true;
    }
    if (k === "preview") {
      previewAngle += v === "left" ? -0.5 : 0.5;
      previewAvatar();
      return true;
    }
    if (k === "saveLook" || k === "design") {
      let arr = k === "design" ? state.designs : state.outfits;
      if (arr.length < 20) {
        arr.push(k === "design" ? clothes(state.avatar) : { ...state.avatar });
        save();
        saveCloset();
        atelierTab = "looks";
        open(activePanel);
        toast(T("Saved", "已保存"));
      } else toast(T("Closet full", "衣橱已满"));
      return true;
    }
    if (k === "look" || k === "designWear") {
      state.avatar = {
        ...state.avatar,
        ...trimDefaults,
        ...(k === "look" ? state.outfits[i] : clothes(state.designs[i])),
      };
      save();
      open(activePanel);
      return true;
    }
    if (k === "dance") {
      stand();
      close();
      actionType = "dance";
      actionUntil = performance.now() + 5000;
      return true;
    }
    if (k === "adopt") {
      if (!Object.hasOwn(petTypes, v)) return true;
      if (state.pets.length >= 8) {
        toast(T("Pet limit reached", "已达到领养上限"));
        return true;
      }
      if (state.pets.length < 8 && spend(300, "Pet adoption")) {
        state.pets.push({
          type: v,
          name: petTypes[v][1],
          care: 70,
        });
        state.petActive = state.pets.length - 1;
        save();
        open("pets");
      }
      return true;
    }
    if (["feed", "play", "follow", "rename"].includes(k)) {
      let p = state.pets[i];
      if (!p) return true;
      if (k === "feed" && spend(10, "Pet food"))
        p.care = Math.min(100, p.care + 20);
      if (k === "play") p.care = Math.min(100, p.care + 5);
      if (k === "follow") {
        trickUntil = 0;
        state.petActive = state.petActive === i ? -1 : i;
        petSpots.length = 0;
        petPos = null;
      }
      if (k === "rename") {
        let n = prompt(
          T("Pet name (local only)", "宠物名字（仅本地）"),
          p.name,
        );
        if (n?.trim()) {
          p.name = n.trim().slice(0, 24);
          if (roomCode) localStorage.setItem("fionia-pet-" + i, p.name);
        }
      }
      save();
      if (k === "play") close();
      else open("pets");
      return true;
    }
    if (k === "buyCar") {
      if (state.vehicles.length >= 6) {
        toast(T("Garage full", "车库已满"));
        return true;
      }
      let c = cars.find((c) => c[0] === v);
      if (c && state.vehicles.length < 6 && spend(c[2], "Vehicle purchase")) {
        state.vehicles.push({ name: c[1], color: c[3] });
        save();
        open("cars");
      }
      return true;
    }
    if (k === "drive") {
      trial = null;
      carSpeed = 0;
      if (zone !== "town") {
        toast(T("Go outside first", "请先到室外"));
        return true;
      }
      if (state.vehicles[i]) {
        state.vehicleActive = state.vehicleActive === i ? -1 : i;
        if (state.vehicleActive !== -1) {
          if (blocked(player.x, player.z)) {
            state.vehicleActive = -1;
            toast(T("Move to open ground first", "请先移动到空旷处"));
            return true;
          }
          cam.yaw = player.yaw + Math.PI;
          cam.dist = 7.5;
          cam.pitch = 0.44;
        }
        save();
        close();
      }
      return true;
    }
    if (roomWorld && v !== undefined && (k === "hour" || k === "weather")) {
      if (roomHost)
        actionTask(async () => {
          const sent = performance.now(),
            t = token;
          const j = await api("world", {
            kind: k,
            value: k === "hour" ? Number(v) * 60 : v,
          });
          if (t !== token) return;
          acceptWorld(j.world, sent);
          if (k === "hour" && activePanel === "weather") close();
          hud();
        });
      return true;
    }
    if (k === "hour") {
      dawnUntil = 0;
      setHour(Number(v) * 60);
      close();
      hud();
      return true;
    }
    if (k === "weather" && v !== undefined) {
      state.weatherAuto = v === "auto";
      if (v !== "auto") state.weather = v;
      weatherTick = performance.now();
      save();
      open("weather");
      return true;
    }
    if (k === "buyHome") {
      if (
        v === "plot" &&
        !state.ownedHomes.includes(v) &&
        spend(5000, "Building plot")
      ) {
        state.ownedHomes.push(v);
        save();
        open("properties");
      }
      return true;
    }
    if (k === "albumCapture") {
      if (state.posts.length >= 8) {
        toast(T("Album is full", "相册已满"));
        return true;
      }
      close();
      requestAnimationFrame(() => {
        let c = document.createElement("canvas");
        c.width = 560;
        c.height = Math.round((c.width * canvas.height) / canvas.width);
        c.getContext("2d").drawImage(canvas, 0, 0, c.width, c.height);
        state.posts.unshift({
          img: c.toDataURL("image/jpeg", 0.65),
          like: false,
        });
        save();
        open("album");
      });
      return true;
    }
    if (k === "like" || k === "postDelete") {
      if (state.posts[i]) {
        if (k === "like") state.posts[i].like = !state.posts[i].like;
        else state.posts.splice(i, 1);
        save();
        open("album");
      }
      return true;
    }
    return false;
  }

  const community = setupCommunity({
    T,
    btn,
    open,
    close,
    panelExtra,
    actionTask,
    toast,
    save,
    clearBuild,
    money,
    enter,
    travel,
    applyProfile,
    get: () => ({ state, zone, player, roomCode, activePanel, busy }),
    online: async (action, data) => {
      await sync(false, true);
      return api(action, data);
    },
    start: (k) => work.act("duty:take:" + k),
  });
  const work = setupShifts({
    community,
    $,
    T,
    btn,
    open,
    close,
    panelExtra,
    previewAvatar,
    toast,
    actionTask,
    placeBy,
    travel,
    get: () => ({ state, zone, player, roomCode, activePanel, busy }),
    arrive: (k) => {
      if (zone !== k) {
        if (zone !== "town") enter("town", true);
        if (k !== "town") enter(k, true);
      }
      stand();
    },
    online: async (action, data) => {
      await sync(false, true);
      return api(action, data);
    },
    begin: () => {
      jobTask = null;
      previewAngle = 0.12;
    },
    model: (i) => ({ ...fresh().avatar, ...newGarment(i, true) }),
    payout: (q, result) => {
      clearBuild();
      if (result) applyProfile(result.profile);
      else {
        state.career ??= {};
        state.career[q.kind] = (state.career[q.kind] || 0) + 1;
        state.worked++;
        afterShift(state);
        money(q.pay, q.kind);
      }
      save();
    },
  });
  const passport = setupPassport({
    T,
    esc,
    btn,
    panelExtra,
    open,
    close,
    api,
    toast,
    save,
    get: () => ({ activePanel, roomCode, remote, town, state }),
    connect: (payload) => roomAction("travelTown", payload),
    resetLocal() {
      resetting = true;
      for (const k of [
        "fionia-v1",
        "fionia-v12",
        "fionia-room-follow",
        "fionia-room-album",
      ])
        localStorage.removeItem(k);
      for (let i = 0; i < 8; i++) localStorage.removeItem("fionia-pet-" + i);
      location.reload();
    },
  });
  rebuild();
  hud();
  if (location.protocol !== "file:") open("arrival");
  $("save").textContent = T("● Saved locally", "● 已保存到本机");
  requestAnimationFrame(frame);
  // Read-only diagnostics for automated smoke tests; no state mutation.
  window.FioniaDebug = {
    getRenderInfo: () => renderer.info(),
    getState: () => ({
      canEdit,
      flat,
      unit: state.unit,
      life: structuredClone(state.life),
      services: structuredClone(community.info()),
      buildRev,
      career: state.career,
      items: items.length,
      posts: feed.length,
      zone,
      player: { ...player },
      stars: state.stars,
      avatar: { ...state.avatar },
      town: structuredClone(town),
      cards: remote.map((p) => p.card),
      remote: remote.length,
      roomCode,
      interact: nearest?.label(),
      furniture: currentFurniture().length,
      layout: structuredClone(currentFurniture()),
      minutes: clock,
      weather: state.weather,
      weatherAuto: state.weatherAuto,
      roomHost,
      petActive: state.petActive,
      pets: state.pets.map((v) => v.type),
      unlocks: [...state.unlocks],
      panel: activePanel,
    }),
  };
})();
