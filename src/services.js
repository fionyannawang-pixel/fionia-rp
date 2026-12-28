// Shared rules for solo saves and authoritative RP sessions. All ailments are fictional.
export const stock = {
  market: [
    ["Apple", "苹果", 6, 12],
    ["Bread", "麦香面包", 12, 25],
    ["Berries", "莓果盒", 9, 18],
  ],
  restaurant: [
    ["Apple pie", "苹果派", 22, 40],
    ["Garden toast", "田园吐司", 25, 50],
    ["Omelette", "芝士蛋卷", 32, 65],
  ],
  cafe: [
    ["Lemon tea", "柠檬茶", 12, 20],
    ["Hot chocolate", "热巧克力", 16, 28],
  ],
  mall: [
    ["Picnic basket", "野餐篮", 38, 85],
    ["Milk biscuits", "牛奶曲奇", 14, 26],
  ],
};
export const exams = {
  doctor: [
    [
      "Two residents have the same nickname. Check…",
      "两位居民同名，先核对什么？",
      "Ticket number",
      "就诊号",
      "Coat colour",
      "外套颜色",
      "Wallet",
      "钱包",
    ],
    [
      "A visitor asks to see a file.",
      "访客想看别人的就诊单。",
      "Share it",
      "给他看",
      "Keep it private",
      "保护隐私",
      "Post it",
      "发到动态",
    ],
    [
      "Before sending a resident to the ward…",
      "转到病房前应先做什么？",
      "Pick any bed",
      "随便安排",
      "Close the case",
      "直接结案",
      "Confirm an empty bed",
      "确认有空床",
    ],
  ],
  teacher: [
    [
      "A learner is stuck. What helps?",
      "同学答不出来，怎么办？",
      "Laugh",
      "嘲笑",
      "Give a hint",
      "给提示",
      "Skip them",
      "跳过",
    ],
    [
      "Which helps you check understanding?",
      "怎样知道同学听懂了？",
      "Ask for an example",
      "请他举例",
      "End class",
      "下课",
      "Speak louder",
      "提高音量",
    ],
    [
      "Someone wants to try again.",
      "同学想再试一次。",
      "Publish the score",
      "公布分数",
      "Refuse",
      "拒绝",
      "Offer practice",
      "给练习机会",
    ],
  ],
};
const keys = { doctor: [0, 1, 2], teacher: [1, 0, 2] };
const situations = {
  cafe: [
    "An order changed",
    "顾客改了配方",
    "Confirm it again",
    "重新确认",
    "Make the old one",
    "照旧制作",
  ],
  restaurant: [
    "Two similar dishes",
    "两桌点了相似的菜",
    "Check table numbers",
    "核对桌号",
    "Guess",
    "随便端",
  ],
  market: [
    "A damaged apple",
    "发现破损苹果",
    "Replace it",
    "换一个",
    "Hide it",
    "藏到袋底",
  ],
  salon: [
    "A guest is unsure",
    "客人没想好长度",
    "Show a preview",
    "先看试剪效果",
    "Cut at once",
    "直接剪短",
  ],
  mall: [
    "A blocked aisle",
    "陈列挡住了过道",
    "Clear the aisle",
    "留出通道",
    "Add more racks",
    "再加货架",
  ],
  clinic: [
    "A visitor lost a ticket",
    "有人丢了号单",
    "Check the queue privately",
    "私下核对队列",
    "Read all names aloud",
    "念出所有人名字",
  ],
  delivery: [
    "The door number is missing",
    "地址缺门牌",
    "Confirm the address",
    "先核实地址",
    "Leave it anywhere",
    "放路边",
  ],
  school: [
    "A mixed-up worksheet",
    "练习卡混在一起了",
    "Sort by lesson",
    "按课程整理",
    "Discard them",
    "扔掉",
  ],
  doctor: [
    "Your shift ends during a visit",
    "有人等候时要换班",
    "Hand over the ticket",
    "交接就诊单",
    "Walk away",
    "直接走开",
  ],
  teacher: [
    "Two students want to speak",
    "两人都想回答",
    "Take turns",
    "轮流发言",
    "Ignore both",
    "都不理",
  ],
};
export function assessment(k, cert) {
  if (cert) return exams[k];
  const [en, zh, a, b, c, d] = situations[k];
  const q = [en, zh, a, b, c, d, "Ignore it", "不处理"];
  if (k.length % 2) q.splice(2, 4, c, d, a, b);
  return [
    q,
    [
      "You cannot make a shift.",
      "临时不能到岗，你会怎么做？",
      "Say nothing",
      "不告诉任何人",
      "Send a stranger",
      "让陌生人代班",
      "Arrange cover",
      "提前请假并交接",
    ],
  ];
}
export const lessons = [
  [
    "English • A place to borrow books",
    "英语 · 在哪里借书？",
    "Library",
    "图书馆",
    "Bakery",
    "面包店",
    "Station",
    "车站",
    0,
  ],
  [
    "Math • Three apples at 6 ★ each",
    "数学 · 3 个苹果，每个 6 ★",
    "12",
    "12",
    "24",
    "24",
    "18",
    "18",
    2,
  ],
  [
    "Art • Yellow paint + blue paint",
    "美术 · 黄颜料混合蓝颜料",
    "Purple",
    "紫色",
    "Green",
    "绿色",
    "Orange",
    "橙色",
    1,
  ],
  [
    "English • Past tense of go",
    "英语 · go 的过去式",
    "went",
    "went",
    "goes",
    "goes",
    "going",
    "going",
    0,
  ],
  [
    "Math • Change from 50 ★ for a 22 ★ pie",
    "数学 · 用 50 ★ 买 22 ★ 的派，找零多少？",
    "32",
    "32",
    "28",
    "28",
    "22",
    "22",
    1,
  ],
  [
    "Music • Beats in two bars of 3/4",
    "音乐 · 四分之三拍的两小节共有几拍？",
    "3",
    "3",
    "4",
    "4",
    "6",
    "6",
    2,
  ],
];
export function initLife(p) {
  p.life ??= {
    badges: [],
    hired: [],
    bag: {},
    energy: 100,
    lesson: 0,
    visits: 0,
    condition: null,
  };
  return p.life;
}
export function afterShift(p) {
  const l = initLife(p);
  l.energy = Math.max(0, l.energy - 20);
  if (!l.energy && !l.condition) l.condition = "stars";
}
export function qualified(p, k) {
  const l = initLife(p);
  return (
    l.hired.includes(k) && (!Object.hasOwn(exams, k) || l.badges.includes(k))
  );
}
export const symptoms = [
  ["Starry sneezes", "星星喷嚏", "stars"],
  ["Bubble hiccups", "泡泡嗝", "bubble"],
];
export function service(p, where, b, change, now, room, client) {
  const l = initLife(p),
    { op, k, i } = b,
    zone = where.zone;
  const check = (cond, msg = "请先完成上一步") => {
    if (!cond) throw Object.assign(Error(msg), { status: 409 });
  };
  const site = (z) => check(zone === z, "请先到达对应地点");
  const visit = client.visit;
  if (op === "exam" || op === "interview") {
    const cert = op === "exam";
    check(Object.hasOwn(situations, k));
    if (cert) check(Object.hasOwn(exams, k) && !l.badges.includes(k));
    else
      check(
        !l.hired.includes(k) &&
          (!Object.hasOwn(exams, k) || l.badges.includes(k)),
        "请先考取资格证",
      );
    const solution = cert ? keys[k] : [k.length % 2, 2];
    check(
      Array.isArray(b.answers) &&
        b.answers.length === solution.length &&
        solution.every((v, j) => b.answers[j] === v),
      "有不合适的选择，再想想看",
    );
    (cert ? l.badges : l.hired).push(k);
  } else if (op === "buy" || op === "eat") {
    const item = Object.hasOwn(stock, k) && Number.isInteger(i) && stock[k][i];
    check(item);
    const key = k + i;
    if (op === "buy") {
      site(k);
      check(!(l.bag[key] >= 20), "背包里已经有 20 份了");
      change(p, -item[2], item[0]);
      l.bag[key] = (l.bag[key] || 0) + 1;
    } else {
      check(l.bag[key] > 0, "已经吃完了");
      if (!--l.bag[key]) delete l.bag[key];
      l.energy = Math.min(100, l.energy + item[3]);
    }
  } else if (op === "study") {
    site("school");
    const topic = room.topic ?? l.lesson % lessons.length;
    check(room.teacher !== client, "请让同学交卷");
    check(
      k === topic && i === lessons[topic].at(-1),
      "再试一次，注意题目里的线索",
    );
    check(
      !room.topicId || l.completed !== room.topicId,
      "已经交过这节课的作业了",
    );
    if (room.topicId) {
      l.completed = room.topicId;
      room.submissions++;
    }
    l.lesson++;
  } else if (op === "teach") {
    site("school");
    check(qualified(p, "teacher"), "需要教师资格证及面试");
    check(Number.isInteger(i) && !!lessons[i]);
    check(!room.teacher || room.teacher === client, "已有老师在上课");
    room.teacher = client;
    room.topic = i;
    room.topicId = now;
    room.submissions = 0;
  } else if (op === "dismiss") {
    check(room.teacher === client);
    endLesson(room);
  } else if (op === "sick") {
    check(!l.condition && symptoms.some((t) => t[2] === k));
    l.condition = k;
  } else if (op === "ticket") {
    site("clinic");
    check(!visit && l.condition);
    client.visit = { number: ++room.nextTicket, stage: "queue", since: now };
  } else if (op === "cancel") {
    check(visit);
    client.visit = null;
  } else if (op === "call" || op === "refer") {
    site("clinic");
    const desk = op === "call";
    check(qualified(p, desk ? "clinic" : "doctor"), "请先取得上岗资格");
    const target = queue(room, desk ? "queue" : "exam")[0];
    check(
      target && target !== client && target.visit.number === i,
      "当前没有可处理的号单",
    );
    if (desk) check(!queue(room, "exam").length, "诊室正在使用");
    else check(atExam(target.player), "请等居民到左侧诊室");
    target.visit.stage = desk ? "exam" : "ward";
    target.visit.since = now;
  } else if (op === "check") {
    site("clinic");
    check(visit?.stage === "exam", "请先取号，等候叫号");
    check(atExam(where), "请前往左侧诊室");
    check(k === l.condition, "请核对你的就诊单");
    visit.stage = "ward";
  } else if (op === "recover") {
    site("ward");
    check(
      visit?.stage === "ward" &&
        where.seat === "bed" &&
        where.act === "rest" &&
        onBed(where),
      "请拿转诊单到病房卧床休息",
    );
    check(now - visit.rest >= 2400, "请继续休息");
    l.condition = null;
    l.energy = 100;
    l.visits++;
    client.visit = null;
  } else check(false, "未知服务");
}
export function endLesson(r) {
  r.teacher = null;
  r.topic = null;
  r.topicId = null;
  r.submissions = 0;
}
const atExam = (p) => Math.hypot(p.x + 3.84, p.z + 0.46) < 2.15;
function queue(r, stage) {
  return [...r.members.values()]
    .filter((m) => m.visit?.stage === stage && m.player?.zone === "clinic")
    .sort((a, b) => a.visit.number - b.visit.number);
}
export const onBed = (p) => Math.hypot(Math.abs(p.x) - 2.62, p.z + 2.25) < 0.2;
export function serviceTick(r, m, now) {
  const patient = queue(r, "exam")[0],
    waiting = queue(r, "queue")[0];
  if (patient && now - patient.visit.since >= 60000 && waiting) {
    patient.visit.stage = "queue";
    patient.visit.since = now;
    patient.visit.number = ++r.nextTicket;
  }
  if (!patient && waiting && now - waiting.visit.since >= 4000) {
    waiting.visit.stage = "exam";
    waiting.visit.since = now;
  }
  if (m.visit) {
    const p = m.player;
    if (
      p.zone === "ward" &&
      onBed(p) &&
      p.seat === "bed" &&
      p.act === "rest" &&
      m.visit.stage === "ward"
    )
      m.visit.rest ??= now;
    else delete m.visit.rest;
    if (
      !["clinic", "ward"].includes(p.zone) ||
      (p.zone === "ward" && m.visit.stage !== "ward")
    )
      m.visit = null;
  }
  if (r.teacher && r.teacher.player?.zone !== "school") endLesson(r);
  const exam = queue(r, "exam")[0],
    next = queue(r, "queue")[0];
  return {
    visit: m.visit
      ? {
          number: m.visit.number,
          stage: m.visit.stage,
          resting: now - m.visit.rest >= 2400,
        }
      : null,
    next: next?.visit.number,
    called: exam?.visit.number,
    ready: !!exam && atExam(exam.player),
    topic: r.topic,
    topicId: r.topicId,
    mine: r.teacher === m,
    submissions: r.submissions,
  };
}
