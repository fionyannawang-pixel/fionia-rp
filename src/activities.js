// The client and private room server share the same order rules and spatial checks.
import { collection, reward } from "./rules.js";
const rand = (n) => Math.floor(Math.random() * n);
function sample(n, count) {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = rand(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, count);
}
export const jobSite = (k) =>
  ({ teacher: "school", doctor: "clinic", delivery: "town" })[k] || k;
export const roles = {
  teacher: [
    "Teacher",
    "老师",
    "Review a set of classwork",
    "批改课堂练习，订正答案",
    "✎",
    "#41688b",
  ],
  doctor: [
    "Doctor",
    "医生",
    "Review care cards for the ward",
    "核对就诊单，为病房分配护理卡",
    "✚",
    "#288188",
  ],
  cafe: [
    "Barista",
    "咖啡师",
    "Layer a drink and stop at the marks",
    "按配方调饮，控制每一层的分量",
    "☕",
    "#995c41",
  ],
  restaurant: [
    "Chef",
    "餐厅主厨",
    "Cook and serve the right table",
    "备料、烹饪，再亲手送到餐桌",
    "♨",
    "#b74943",
  ],
  market: [
    "Grocer",
    "超市拣货员",
    "Find produce and pack an order",
    "在货架间挑货，回收银台装袋",
    "♧",
    "#34785b",
  ],
  salon: [
    "Stylist",
    "发型师",
    "Style a client in the mirror",
    "给顾客剪发、染发、配发饰",
    "✂",
    "#b85774",
  ],
  mall: [
    "Visual stylist",
    "橱窗造型师",
    "Dress the window mannequin",
    "按主题为橱窗模特搭配新装",
    "◇",
    "#795594",
  ],
  clinic: [
    "Receptionist",
    "医院接待员",
    "Schedule visits and guide guests",
    "按预约叫号，安排访客去对应科室",
    "✚",
    "#288188",
  ],
  delivery: [
    "Courier",
    "小镇快递员",
    "Follow a route through town",
    "在小镇沿路线逐站投递包裹",
    "➜",
    "#a46a22",
  ],
  school: [
    "Word club",
    "校园英语社",
    "Solve word puzzles on the board",
    "看线索，用字母拼出单词",
    "✎",
    "#41688b",
  ],
};
export const food = [
  ["Milk", "牛奶", "#f6e3c8"],
  ["Espresso", "浓缩咖啡", "#623c30"],
  ["Cocoa", "可可", "#985435"],
  ["Tea", "红茶", "#bb6e31"],
  ["Honey", "蜂蜜", "#e9ac32"],
  ["Foam", "奶泡", "#fffdf2"],
  ["Lemon", "柠檬", "#f5de58"],
  ["Flour", "面粉", "#f0d8b1"],
  ["Egg", "鸡蛋", "#e6a447"],
  ["Butter", "黄油", "#ffe27a"],
  ["Apple", "苹果", "#c64035"],
  ["Berries", "莓果", "#bc3a6d"],
  ["Toast", "吐司", "#cf8444"],
  ["Cheese", "芝士", "#ffd461"],
  ["Tomato", "番茄", "#ee5945"],
  ["Basil", "罗勒", "#448553"],
];
export const drinks = [
  ["Honey latte", "蜂蜜拿铁", [4, 1, 0, 5]],
  ["Hot chocolate", "热可可", [2, 0, 5]],
  ["Lemon tea", "蜂蜜柠檬茶", [4, 3, 6]],
  ["Mocha", "摩卡", [2, 1, 0, 5]],
];
export const dishes = [
  ["Apple pie", "苹果派", [7, 9, 10], "Bake", "烘烤"],
  ["Berry cake", "莓果蛋糕", [7, 8, 11], "Bake", "烘烤"],
  ["Garden toast", "田园吐司", [12, 13, 14, 15], "Grill", "煎烤"],
  ["Cheese omelette", "芝士蛋卷", [8, 9, 13], "Fry", "香煎"],
];
export const shades = [
  ["Chestnut", "栗棕", "#83432e"],
  ["Indigo", "墨蓝", "#383457"],
  ["Rose", "玫瑰", "#d4718a"],
  ["Honey", "蜂蜜金", "#dda758"],
  ["Mint", "薄荷", "#60aa8c"],
];
export const extras = [
  ["None", "不佩戴", "bare"],
  ["Bow", "蝴蝶结", "bow"],
  ["Glasses", "眼镜", "glasses"],
  ["Beret", "贝雷帽", "hat"],
];
export const prints = [
  ["Plain", "纯色", "plain"],
  ["Stripes", "条纹", "stripe"],
  ["Check", "格纹", "check"],
  ["Dots", "圆点", "dots"],
];
export const hairChoices = collection
  .slice(0, 7)
  .map((v) => [v[1], v[3], v[1]]);
export const garments = collection.map((v) => [v[0], v[2], v[0]]);
export const shelves = [
  ["Apples", "苹果"],
  ["Berries", "莓果"],
  ["Citrus", "柑橘"],
  ["Bread", "面包"],
  ["Grapes", "葡萄"],
  ["Pears", "梨"],
];
export const departments = [
  ["Front desk", "服务台"],
  ["Lab", "检验室"],
  ["Eye clinic", "眼科"],
];
export const names = [
  "Milo",
  "Pip",
  "Lumi",
  "Sunny",
  "Noa",
  "Coco",
  "Mina",
  "Kiki",
];
const vocab = [
  ["BOOK", "You can read it", "书"],
  ["APPLE", "A red fruit", "苹果"],
  ["CLOCK", "It tells the time", "时钟"],
  ["CHAIR", "Take a seat", "椅子"],
  ["BREAD", "Fresh from the oven", "面包"],
  ["CLOUD", "White in the sky", "云朵"],
  ["PENCIL", "Write with it", "铅笔"],
  ["FLOWER", "It blooms", "花朵"],
  ["RABBIT", "Long ears", "兔子"],
  ["WINDOW", "Look outside", "窗户"],
  ["GARDEN", "Grow plants here", "花园"],
  ["SCHOOL", "Learn here", "学校"],
];
export const drops = [
  "home",
  "cafe",
  "fashion",
  "school",
  "market",
  "pets",
  "cars",
  "restaurant",
  "salon",
  "clinic",
  "mall",
];
export function stations(k) {
  if (k === "market")
    return shelves.map((_, i) => [
      i < 3 ? -1.64 : 1.64,
      [-1.745, 0.201, 2.103][i % 3],
    ]);
  if (k === "restaurant")
    return [
      [-1.74, -1.536],
      [1.74, -1.536],
      [-1.74, 1.917],
      [1.74, 1.917],
    ];
  return [];
}
export function order(kind, n = 0) {
  const stage = Math.min(2, Math.floor(n / 3)),
    pay = reward(kind, n),
    brief = { kind, pay, stage };
  if (kind === "doctor" || kind === "teacher") {
    const choices =
      kind === "doctor" ? ["星星贴", "泡泡贴", "月亮贴"] : ["✓", "✗"];
    brief.cards = sample(6, 3 + stage).map((i) => {
      const problem = [
        "7 + 4 = 11",
        "3 × 5 = 12",
        "18 ÷ 3 = 6",
        "4 + 3 = 9",
        "5 × 8 = 40",
        "11 − 3 = 9",
      ];
      const care = ["★", "○", "☾", "☾", "★", "○"];
      return kind === "teacher"
        ? { prompt: problem[i], answer: i % 2 }
        : {
            prompt: ["A", "B", "C", "D", "E", "F"][i] + " · " + care[i],
            answer: care.indexOf(care[i]),
          };
    });
    brief.options = kind === "doctor" ? ["★", "○", "☾"] : choices;
  } else if (kind === "school") {
    brief.words = sample(stage === 0 ? 6 : 12, 2 + stage).map((i) => {
      const [word, en, zh] = vocab[i],
        letters = sample(word.length, word.length).map((j) => word[j]);
      if (letters.join("") === word) letters.push(letters.shift());
      return { en, zh, letters };
    });
  } else if (kind === "clinic") {
    const slots = sample(12, 3 + stage);
    brief.guests = sample(names.length, slots.length).map((name, i) => ({
      name,
      time: 540 + slots[i] * 15,
      room: rand(3),
    }));
  } else if (kind === "market") brief.items = sample(6, 3 + stage);
  else if (kind === "delivery")
    brief.route = sample(drops.length, 2 + stage).map((i) => drops[i]);
  else if (kind === "restaurant") {
    brief.dish = rand(dishes.length);
    brief.table = rand(4);
  } else if (kind === "cafe") {
    brief.drink = rand(drinks.length);
    brief.lines = drinks[brief.drink][2].map(() => 30 + rand(5) * 10);
  } else if (kind === "salon" || kind === "mall") {
    brief.client = rand(names.length);
    brief.style = [
      rand(kind === "salon" ? hairChoices.length : garments.length),
      rand(shades.length),
      rand(kind === "salon" ? extras.length : prints.length),
    ];
  } else throw Error("Unknown activity");
  return brief;
}
export function matches(task, input) {
  if (!Array.isArray(input) || input.length > 8) return false;
  const eq = (a, b) =>
    Array.isArray(a) && a.length === b.length && b.every((v, i) => a[i] === v);
  switch (task.kind) {
    case "doctor":
    case "teacher":
      return eq(
        input,
        task.cards.map((c) => c.answer),
      );
    case "school":
      return eq(
        input,
        task.words.map((t) => vocab.find((v) => v[2] === t.zh)[0]),
      );
    case "clinic":
      return eq(
        input,
        [...task.guests]
          .sort((a, b) => a.time - b.time)
          .map((g) => g.name * 3 + g.room),
      );
    case "restaurant":
      return eq(input, [
        ...dishes[task.dish][2],
        task.dish < 2 ? 0 : task.dish - 1,
        task.table,
      ]);
    case "market":
      return (
        input.every(Number.isInteger) &&
        eq(input.slice().sort(), task.items.slice().sort())
      );
    case "delivery":
      return eq(input, task.route);
    case "cafe":
      return (
        eq(input[0], drinks[task.drink][2]) &&
        input.length === 2 &&
        Array.isArray(input[1]) &&
        input[1].length === task.lines.length &&
        task.lines.every(
          (target, i) =>
            Number.isInteger(input[1][i]) &&
            Math.abs(target - input[1][i]) <= 10 - task.stage * 2,
        )
      );
    case "salon":
    case "mall":
      return eq(input, task.style);
    default:
      return false;
  }
}
export function validStop(q, seen, stop, p, places) {
  if (q.kind === "delivery") {
    const site = places.find((v) => v.id === stop);
    return (
      !!site &&
      q.route[seen.length] === stop &&
      p?.zone === "town" &&
      Math.hypot(p.x - site.x, p.z - site.z - site.d / 2 - 1) < 2.15
    );
  }
  if (
    q.kind !== "market" ||
    !Number.isInteger(stop) ||
    !q.items.includes(stop) ||
    seen.includes(stop) ||
    p?.zone !== "market"
  )
    return false;
  const [x, z] = stations("market")[stop];
  return Math.hypot(x - p.x, z - p.z) < 1.34;
}
export function canFinish(q, seen, input, p) {
  if (!matches(q, input) || p?.zone !== jobSite(q.kind)) return false;
  if (q.items || q.route)
    return (
      matches(q, seen) && (!!q.route || Math.hypot(p.x, p.z + 1.647) < 2.1)
    );
  if (q.kind === "restaurant") {
    const [x, z] = stations(q.kind)[q.table];
    return Math.hypot(x - p.x, z - p.z) < 1.35;
  }
  return true;
}
export const answerWord = (w) => vocab.find((v) => v[2] === w.zh)[0];
