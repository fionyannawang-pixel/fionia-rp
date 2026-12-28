// Additions share the existing wardrobe, animation, purchases and save format.
export const petTypes = {
  cat: ["Cat", "Mochi", "Orange tabby", "橘白猫", 0.68],
  dog: ["Pup", "Clover", "Spaniel", "垂耳犬", 0.94],
  point: ["Siam", "Chai", "Siamese", "暹罗猫", 0.69],
  shiba: ["Shiba", "Miso", "Shiba", "柴犬", 0.86],
  bunny: ["Bunny", "Yuki", "Snow rabbit", "雪绒兔", 0.47],
  hamster: ["Ham", "Pip", "Golden hamster", "金丝熊", 0.26],
};
export const bedtime = (m) => m >= 1320 || m < 241;
export const collection = [
  [
    "Moss",
    "Pony",
    "苔绿开衫",
    "高马尾",
    "PonyBow",
    "995039",
    "ffc99e",
    "797c49",
    "ebcca6",
    "ede1c2",
    "664130",
    "73733b",
  ],
  [
    "Violet",
    "Twins",
    "绗缝马甲",
    "低双丸子",
    "TwinBows",
    "434064",
    "bd7d5c",
    "62577f",
    "5d3b35",
    "f9ddbd",
    "5d3c35",
    "fee3c1",
  ],
  [
    "Berry",
    "Curls",
    "草莓针织",
    "长卷发",
    "Band",
    "e6a651",
    "f9bb96",
    "aa4b48",
    "ffe1bc",
    "ffebd1",
    "532f34",
    "a0393e",
  ],
  [
    "Garden",
    "Braids",
    "雏菊背带裙",
    "双麻花辫",
    "BraidBows",
    "462930",
    "ebae8d",
    "a54851",
    "a54851",
    "ffeaca",
    "70313e",
    "a54851",
  ],
  [
    "Frost",
    "Frost",
    "铃铛格裙",
    "霜雪短发",
    "bare",
    "bcc5fc",
    "eebc99",
    "b0c5fc",
    "b0c5fc",
    "31294b",
    "eff2ff",
    "dfb36f",
  ],
  [
    "Flannel",
    "Russet",
    "枫糖格衬衫",
    "栗子碎发",
    "bare",
    "754036",
    "f6c4a8",
    "94534e",
    "705a48",
    "fff0da",
    "b59078",
    "9e6947",
  ],
  [
    "Marina",
    "Wave",
    "帆船连帽衫",
    "麦浪卷发",
    "bare",
    "dcaa6c",
    "dea47c",
    "637d98",
    "ad9673",
    "fff0da",
    "ebb243",
    "eace82",
  ],
  [
    "Sage",
    "Russet",
    "鼠尾草毛衣",
    "栗子碎发",
    "bare",
    "36345b",
    "f7c2a7",
    "808668",
    "4d5077",
    "ffeacc",
    "e2c9b8",
    "585679",
  ],
];
export const cropped = ["Russet", "Wave"];
export const hairAddons = [...new Set(collection.map((v) => v[1]))];
export const styleAddons = collection.map((v) => v[0]);
export const headwear = [
  "none",
  "bare",
  "bow",
  "hat",
  "glasses",
  "PonyBow",
  "TwinBows",
  "Band",
  "BraidBows",
  "Pins",
];

// Shared construction geometry and career progression. Server rechecks every edit.
export const catalog = {
  petal: {
    zh: "花瓣围裙洋装",
    en: "Petal pinafore",
    price: 140,
    shirt: "#bd7070",
    bottom: "#ad5c60",
    shoes: "#6a3b2d",
    Pocket: "#ffe6c6",
    Collar: "#ffebd3",
    Cuff: "#ffe7c9",
    NeckBow: "#e87769",
    Strap: "#948454",
    Linen: "#d68c78",
    Rim: "#673a2b",
    Sole: "#482b24",
    Sock: "#ffead2",
    SockBand: "#f5d5b4",
    BootPin: "#ce9346",
    Gold: "#f3bc68",
    BowPin: "#df6055",
    Wrist: "#f6d7ae",
    Watch: "#f9e2bf",
    Buckle: "#948454",
  },
  harbor: {
    zh: "海风水手套装",
    en: "Harbor sailor",
    price: 120,
    shirt: "#fff2de",
    bottom: "#eed9bc",
    shoes: "#474865",
    Collar: "#394b71",
    Ivory: "#fff2dc",
    Gold: "#e4a34c",
    NeckBow: "#73a49b",
    Sock: "#fff0d2",
    SockBand: "#435278",
    Laces: "#fff0dc",
    Rim: "#38405e",
    Sole: "#ecdcc3",
    Stitch: "#d6c9b7",
    Welt: "#f8ead3",
  },
};
// Old save keys map to the nearest active silhouette. All personal edits stay on the same record.
const retiredHair = new Map(
  Object.entries({
    bob: "Frost",
    short: "Russet",
    Indigo: "Russet",
    long: "Curls",
    pigtails: "Twins",
    sweep: "Braids",
    bun: "Pony",
  }),
);
const retiredCuts = new Map(
  Object.entries({
    dress: "Garden",
    jacket: "Moss",
    pants: "Violet",
    shorts: "Marina",
  }),
);
export const currentHair = (id) =>
  hairAddons.includes(id) ? id : (retiredHair.get(id) ?? "Pony");
export const currentCut = (id) =>
  styleAddons.includes(id) || Object.hasOwn(catalog, id)
    ? id
    : (retiredCuts.get(id) ?? "Moss");
export function migrateWardrobe(profile) {
  for (const look of [
    profile.avatar,
    ...(profile.outfits || []),
    ...(profile.designs || []),
  ]) {
    if (!look || typeof look !== "object") continue;
    if (Object.hasOwn(look, "style")) look.style = currentHair(look.style);
    if (Object.hasOwn(look, "outfit")) look.outfit = currentCut(look.outfit);
  }
}
export const trim = {
  Zip: ["拉链和口袋滚边", "#b9ad9d"],
  Badge: ["帆船刺绣", "#fff1d6"],
  Turnup: ["翻折裤脚", "#937761"],
  Stitch: ["鞋面缝线与亮片", "#f4dabe"],
  BowPin: ["胸花扣", "#ffc34e"],
  BootPin: ["鞋扣", "#ffc34e"],
  Welt: ["鞋边", "#eac089"],
  Watch: ["手环金边", "#ffc34e"],
  Clasp: ["包扣", "#ffc34e"],
  BagCenter: ["包花花蕊", "#ffb32e"],
  Bridge: ["眼镜鼻梁与镜腿", "#e7b85e"],
  HatTop: ["帽顶", "#dd705a"],
  Ribbon: ["头饰蝴蝶结", "#98344d"],
  RibbonLight: ["发结褶边", "#da536b"],
  NeckBow: ["胸前领结", "#d84c40"],
  Earring: ["耳钉", "#ffd478"],
  Pearl: ["耳坠", "#fff4dc"],
  Laces: ["鞋带", "#fff1ce"],
  Sock: ["袜子", "#fef6df"],
  SockBand: ["袜口条纹", "#37756f"],
  Sole: ["鞋底", "#593536"],
  Rim: ["靴口", "#8b4933"],
  Wrist: ["手环", "#16554c"],
  Leather: ["包盖", "#a35338"],
  Satchel: ["挎包与肩带", "#77362a"],
  Buckle: ["腰扣", "#f0bd62"],
  Strap: ["腰带", "#7c4028"],
  Frame: ["镜框", "#643949"],
  Beret: ["贝雷帽", "#365352"],
  Band: ["帽边", "#e5b65b"],
  Petals: ["发花", "#fff2bf"],
  Center: ["花蕊", "#ffb32e"],
  Leaves: ["叶片", "#68a654"],
  Cuff: ["袖口", "#ecc495"],
  Collar: ["衣领", "#fff2cd"],
  Gold: ["纽扣与五金", "#ffc34e"],
  Metal: ["发结扣", "#ffc34e"],
  BagBloom: ["包上花瓣", "#ffdcc0"],
  Pocket: ["围裙", "#ffeca6"],
  Ivory: ["衣袖与滚边", "#fff2cd"],
  Linen: ["裙摆饰条", "#efcb96"],
};
export const trimDefaults = Object.fromEntries(
  Object.entries(trim).map(([key, [, c]]) => [key, c]),
);
export const costs = {
  bed: 180,
  counter: 105,
  toilet: 75,
  shelf: 90,
  plant: 25,
  chair: 40,
  table: 70,
  sofa: 120,
  wall: 50,
  window: 65,
  door: 80,
  floor: 25,
  roof: 100,
};
const dims = {
  bed: [1.8, 2.5],
  counter: [3, 0.85],
  toilet: [1, 1],
  shelf: [1.8, 0.55],
  plant: [0.8, 0.8],
  chair: [0.65, 0.7],
  table: [1.5, 1],
  sofa: [2.5, 1.1],
  wall: [2, 0.2],
  window: [2, 0.2],
  door: [2, 0.2],
  floor: [1, 1],
  roof: [2, 2],
};
// Keep legacy positions exactly. Each save receives starter furnishings once.
export const defaultPaint = {
  chair: "#f79479",
  table: "#ae7043",
  sofa: "#277368",
  plant: "#cd754d",
  bed: "#cb645f",
  counter: "#469282",
  toilet: "#fff6d7",
  shelf: "#ae7043",
};
export function furnish(save) {
  if (!save.chairFacingVersion) {
    // Migrate only the old factory pair, once. A subsequent rotation is intentional.
    const list = save.furniture || [];
    if (
      save.furnished &&
      list.some(
        (f) => f.kind === "table" && f.x === -3 && f.z === 0 && f.r === 0,
      )
    ) {
      const seat = list.find(
        (f) =>
          f.kind === "chair" &&
          f.x === -1.7 &&
          f.z === 0 &&
          f.r === Math.PI / 2,
      );
      if (seat) seat.r = (3 * Math.PI) / 2;
    }
    save.chairFacingVersion = 1;
  }
  if (save.furnished) return;
  save.furniture ??= [];
  for (const [kind, x, z, r = 0] of [
    ["sofa", -3, -1.8],
    ["table", -3, 0],
    ["bed", 3.8, -3.1],
    ["counter", -3.6, -4.15],
    ["plant", -5.1, 3.6],
    ["chair", -1.7, 0, (3 * Math.PI) / 2],
    ["toilet", 4.8, 3.3],
    ["counter", 3.5, 4.25],
  ])
    save.furniture.push({ kind, x, z, r, color: defaultPaint[kind] });
  save.furnished = true;
}
const permanent = [[3.7, 1.4, 4.4, 0.15]];
function rect(f) {
  let [w, d] = dims[f.kind];
  return Math.abs(Math.sin(f.r)) > 0.7 ? [f.x, f.z, d, w] : [f.x, f.z, w, d];
}
function layer(k) {
  return k === "floor" ? 0 : k === "roof" ? 2 : 1;
}
function overlaps(a, b) {
  return (
    Math.abs(a[0] - b[0]) < (a[2] + b[2]) / 2 - 0.001 &&
    Math.abs(a[1] - b[1]) < (a[3] + b[3]) / 2 - 0.001
  );
}
export function placeable(f, list, index, zone, people = []) {
  if (
    !f ||
    !Object.hasOwn(dims, f.kind) ||
    ![f.x, f.z, f.r].every(Number.isFinite) ||
    (!(list[index]?.x === f.x && list[index]?.z === f.z) &&
      ![f.x, f.z].every((n) => Number.isInteger(n * 2))) ||
    Math.abs(Math.sin(f.r * 2)) > 0.0001 ||
    !/^#[0-9a-f]{6}$/i.test(f.color)
  )
    return false;
  const area = rect(f),
    l = layer(f.kind);
  if (
    Math.abs(f.x) + area[2] / 2 > 5.82 ||
    Math.abs(f.z) + area[3] / 2 > 4.7 ||
    overlaps(area, [0, 4.16, 2.1, 1.1])
  )
    return false;
  if (
    list.some(
      (g, i) => i !== index && layer(g.kind) === l && overlaps(area, rect(g)),
    )
  )
    return false;
  if (
    l === 1 &&
    ((zone === "home" && permanent.some((r) => overlaps(area, r))) ||
      people.some((p) => overlaps(area, [p.x, p.z, 0.56, 0.56])))
  )
    return false;
  return true;
}
export const jobs = {
  cafe: 60,
  market: 40,
  restaurant: 65,
  clinic: 70,
  teacher: 90,
  doctor: 100,
  mall: 55,
  salon: 65,
  delivery: 80,
  school: 25,
};
export const reward = (kind, n) =>
  jobs[kind] + Math.min(5, Math.floor(n / 3)) * 10;
export function challenge(kind) {
  const a = 2 + Math.floor(Math.random() * 7),
    b = 2 + Math.floor(Math.random() * 5),
    i = Math.floor(Math.random() * 3);
  const table = {
    cafe: ["饮品单", "Barista", ["拿铁 Latte", "柠檬茶 Tea", "热可可 Cocoa"]],
    restaurant: ["厨房订单", "Kitchen", ["汤 Soup", "沙拉 Salad", "蛋糕 Cake"]],
    mall: [
      "陈列配色",
      "Display",
      ["薄荷绿 Mint", "杏桃粉 Peach", "柠檬黄 Lemon"],
    ],
    school: [
      "选出相应英文单词",
      "Choose the matching word",
      ["Library", "Bakery", "Garage"],
    ],
  };
  if (kind === "delivery")
    return {
      zh: "把包裹送到花瓣咖啡店",
      en: "Take the parcel to Petal Café",
      options: ["交付 · Deliver"],
      answer: 0,
    };
  if (kind === "market")
    return {
      zh: "购物篮里共有多少件？",
      en: "How many in the basket?",
      prompt: a + " + " + b,
      options: [0, 1, 2].map((n) => String(a + b + n - i)),
      answer: i,
    };
  if (kind === "clinic")
    return {
      zh: "哪位顾客预约最早？",
      en: "Which booking comes first?",
      options: [0, 1, 2].map((n) => 9 + ((n + 3 - i) % 3) + ":" + (10 + a)),
      answer: i,
    };
  let [zh, en, options] = table[kind];
  return {
    zh,
    en,
    answer: i,
    prompt:
      kind === "school"
        ? ["图书馆", "面包店", "车库"][i]
        : options[i].split(" ")[0],
    options: kind === "school" ? options : options.map((s) => s.split(" ")[1]),
  };
}
