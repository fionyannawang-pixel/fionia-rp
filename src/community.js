import {
  stock,
  assessment,
  exams,
  qualified,
  initLife,
  lessons,
  symptoms,
  serviceTick,
  service,
} from "./services.js";
import { roles } from "./activities.js";

export function setupCommunity(ctx) {
  const { T, btn, open, close, panelExtra, actionTask, toast, get } = ctx;
  const text = (row, i = 0) => T(row[i], row[i + 1]),
    row = (h) => '<div class="workRow">' + h + "</div>",
    card = (tag, name, body = "") =>
      '<section class="lifeCard"><small>' +
      tag +
      "</small><b>" +
      name +
      "</b>" +
      body +
      "</section>",
    button = (title, op, hot = false) =>
      btn(title, "life:" + op, hot ? "primary" : ""),
    badge = (k) =>
      k === "doctor"
        ? T("Doctor licence", "医生证")
        : T("Teaching licence", "教师资格证"),
    title = (k) => text(roles[k]);
  let room,
    solo,
    s = {},
    test,
    previous = 0;
  function reset() {
    solo = {};
    room = { members: new Set([solo]), nextTicket: 0 };
    s = {};
    test = null;
  }
  reset();
  const panel = (id, name, body) =>
    panelExtra(id, name, '<div class="lifeSheet">' + body + "</div>");
  function clinic() {
    const l = initLife(get().state),
      v = s.visit;
    const hint = v
      ? v.stage === "exam"
        ? T("Called · walk to the left exam bay", "已叫号 · 请到左侧诊室")
        : v.stage === "queue"
          ? T("Waiting · watch the ticket", "等候中 · 请留意叫号")
          : T("Checked in · rest in a ward bed", "已转诊 · 请前往病房卧床休息")
      : T(
          "Choose a role-play symptom or visit the ward.",
          "可以选择角色扮演症状，或去病房探望。",
        );
    let body = card(
      v ? "Nº " + v.number : T("FION • OUTPATIENT", "FION • 门诊"),
      l.condition
        ? text(symptoms.find((t) => t[2] === l.condition))
        : T("Feeling well", "状态良好"),
      "<p>" + hint + "</p>",
    );
    if (!l.condition)
      body += row(
        symptoms.map((t) => button(text(t), "sick:" + t[2])).join(""),
      );
    else if (!v) body += button(T("Take a number", "取号挂号"), "ticket", true);
    if (s.called || s.next)
      body += card(
        T("Queue", "叫号屏"),
        T("Now ", "就诊 ") +
          (s.called || "—") +
          "　·　" +
          T("Next ", "候诊 ") +
          (s.next || "—"),
      );
    if (v) body += row(button(T("Cancel visit", "取消就诊"), "cancel"));
    body += row(
      button(T("Visit ward", "进入病房"), "ward", v?.stage === "ward"),
    );
    if (
      s.next &&
      !s.called &&
      s.next !== v?.number &&
      qualified(get().state, "clinic")
    )
      body += button(
        T("Call ticket ", "接待员 · 叫号 ") + s.next,
        "call:" + s.next,
      );
    if (
      s.ready &&
      s.called &&
      s.called !== v?.number &&
      qualified(get().state, "doctor")
    )
      body += button(
        T("See and refer ticket ", "医生 · 接诊并转入病房 ") + s.called,
        "refer:" + s.called,
      );
    return body;
  }
  function campus() {
    const l = initLife(get().state);
    const topic = s.topic ?? l.lesson % lessons.length;
    const q = lessons[topic];
    const mark = s.topicId && s.topicId === l.completed;
    let body = card(
      T("School record", "我的学习手册") + " · " + l.lesson,
      T("Level ", "学习等级 ") + (1 + Math.floor(l.lesson / 3)),
      "<p>" +
        T("Correct answers to level up", "再答对这些题就能升级") +
        " · " +
        (3 - (l.lesson % 3)) +
        "</p>",
    );
    if (s.mine) {
      body +=
        card(
          T("Live class", "授课中"),
          text(q),
          "<p>" + T("Submitted", "已交卷") + " · " + s.submissions + "</p>",
        ) + button(T("End class", "下课"), "dismiss", true);
    } else {
      body += card(
        s.topic != null
          ? T("Live class", "同房课堂")
          : T("Self study", "自主学习"),
        text(q),
      );
      body += mark
        ? "<p>" + T("Submitted ✓", "已交卷 ✓") + "</p>"
        : row(
            [0, 1, 2]
              .map((i) =>
                button(text(q, 2 + i * 2), "study:" + topic + ":" + i),
              )
              .join(""),
          );
      if (s.topic == null && qualified(get().state, "teacher"))
        body += button(T("Teach a class", "老师 · 选择一道题开课"), "topics");
    }
    return body;
  }
  function bag() {
    const l = initLife(get().state);
    let body = card(
      T("Energy", "活力") + " · " + l.energy + " / 100",
      l.condition
        ? text(symptoms.find((t) => t[2] === l.condition))
        : T("Feeling well", "状态良好"),
      '<progress max="100" value="' + l.energy + '"></progress>',
    );
    for (const [k, list] of Object.entries(stock))
      list.forEach((a, i) => {
        const n = l.bag[k + i];
        if (n)
          body += row(
            "<b>" +
              text(a) +
              " × " +
              n +
              "</b>" +
              button(T("Eat", "享用") + " +" + a[3], "eat:" + k + ":" + i),
          );
      });
    if (!Object.keys(l.bag).length)
      body +=
        "<p>" +
        T(
          "Pick up food in town. A shift takes 20 energy.",
          "去镇上的柜台买点吃的吧。每班消耗 20 活力。",
        ) +
        "</p>";
    if (l.condition)
      body += button(T("Find hospital", "去医院挂号"), "hospital");
    return body;
  }
  function render(id) {
    const { state, zone } = get(),
      l = initLife(state);
    if (id === "assessment" && test) {
      const { k, cert, answers } = test,
        questions = assessment(k, cert),
        q = questions[answers.length];
      panel(
        id,
        title(k),
        card(
          cert ? badge(k) : T("Interview", "入职面试"),
          answers.length + 1 + " / " + questions.length + "　" + text(q),
        ) +
          [0, 1, 2]
            .map((i) => button(text(q, 2 + i * 2), "answer:" + i))
            .join(""),
      );
    } else if (id === "hired")
      panel(
        id,
        title(test.k),
        card(
          "FIONI • ✓",
          test.cert
            ? badge(test.k) + T(" earned", " · 已获得")
            : T("Interview passed", "面试通过 · 可以上岗了"),
        ) +
          button(
            test.cert
              ? T("Interview", "参加面试")
              : T("Start work", "开始上班"),
            "ready",
            true,
          ) +
          btn(T("Career log", "职业手账"), "jobs"),
      );
    else if (id === "satchel") panel(id, T("My bag", "随身背包"), bag());
    else if (id === "shop" && stock[zone]) {
      panel(
        id,
        T("Menu", "选购") + " · " + state.stars + " ★",
        stock[zone]
          .map((a, i) =>
            card(
              "+" + a[3] + T(" energy", " 活力"),
              text(a),
              button(
                T("Buy", "购买") + " · " + a[2] + " ★",
                "buy:" + zone + ":" + i,
              ),
            ),
          )
          .join("") + btn(T("My bag", "背包 · 享用"), "satchel", "primary"),
      );
    } else if (id === "campus" && zone === "school")
      panel(id, T("Classroom", "课堂"), campus());
    else if (id === "topics" && zone === "school")
      panel(
        id,
        T("Set a question", "发布课堂练习"),
        lessons.map((q, i) => button(text(q), "teach:" + i)).join(""),
      );
    else if (id === "clinicdesk" && zone === "clinic")
      panel(id, T("Hospital", "医院服务台"), clinic());
    else if (id === "examroom" && zone === "clinic")
      panel(
        id,
        T("Consultation", "诊室"),
        s.visit?.stage === "exam"
          ? card(
              "Nº " + s.visit.number,
              T("Confirm the symptom on your ticket", "请核对就诊单上的症状"),
            ) +
              row(
                symptoms.map((t) => button(text(t), "check:" + t[2])).join(""),
              )
          : clinic(),
      );
    else return false;
    return true;
  }
  function apply(k) {
    if (!Object.hasOwn(roles, k) || qualified(get().state, k)) return false;
    test = {
      k,
      cert:
        Object.hasOwn(exams, k) && !initLife(get().state).badges.includes(k),
      answers: [],
    };
    open("assessment");
    return true;
  }
  function workplace(k) {
    let h = "";
    if (k === "clinic")
      h +=
        button(T("Reception & ward", "看病取号 / 病房"), "clinicdesk", true) +
        btn(T("Doctor", "医生岗"), "duty:take:doctor");
    if (k === "school")
      h +=
        button(T("Study & teach", "上课 / 学习"), "campus", true) +
        btn(T("Teacher", "教师岗"), "duty:take:teacher");
    if (stock[k])
      h += button(
        k === "restaurant" ? T("Order food", "点餐") : T("Shop", "选购商品"),
        "shop",
        true,
      );
    return h ? row(h) : "";
  }
  function update(next) {
    if (!next || JSON.stringify(s) === JSON.stringify(next)) return;
    const old = s.visit;
    s = next;
    const { activePanel, zone } = get();
    if (s.visit?.stage === "exam" && old?.stage !== "exam")
      toast(
        "Nº " +
          s.visit.number +
          T(" · Please go to the left exam bay", " · 请到左侧诊室"),
      );
    if (s.visit?.stage === "ward" && old?.stage !== "ward")
      toast(T("Ready for ward", "已转诊，请去病房休息"));
    if (["clinicdesk", "examroom", "campus"].includes(activePanel))
      render(activePanel);
    if (activePanel === "workplace" && ["clinic", "school"].includes(zone))
      open("workplace");
  }
  const slip = document.createElement("button");
  slip.id = "visitSlip";
  slip.hidden = true;
  document.body.appendChild(slip);
  slip.onclick = () => {
    if (get().zone === "clinic") open("clinicdesk");
    else if (s.visit?.resting) act("life:recover");
    else toast(T("Lie on a bed for three seconds", "请在病床上躺三秒"));
  };
  function localTick() {
    const { zone, player } = get();
    solo.player = { ...player, zone, act: player.seat === "bed" ? "rest" : "" };
    update(serviceTick(room, solo, Date.now()));
  }
  function tick(now) {
    const { roomCode, zone, activePanel } = get();
    if (!roomCode && now - previous > 200) {
      previous = now;
      localTick();
    }
    const v = s.visit;
    slip.hidden = !!activePanel || !v || !["clinic", "ward"].includes(zone);
    if (!slip.hidden) {
      const hint =
        v.stage === "queue"
          ? T("Waiting", "等候叫号")
          : v.stage === "exam"
            ? T("Left exam bay", "请到左侧诊室")
            : zone === "clinic"
              ? T("To ward", "进入病房")
              : v.resting
                ? T("Discharge ✓", "康复出院 ✓")
                : T("Rest in bed", "请卧床休息");
      const label = "Nº " + v.number + "　" + hint;
      if (slip.textContent !== label) slip.textContent = label;
    }
  }
  function act(a) {
    const [prefix, op, key, n] = a.split(":");
    if (prefix !== "life") return false;
    if (get().busy) return true;
    if (["clinicdesk", "shop", "campus", "topics"].includes(op)) open(op);
    else if (op === "hospital") ctx.travel("clinic");
    else if (op === "ward" && get().zone === "clinic") {
      close();
      ctx.enter("ward");
    } else if (op === "ready") {
      if (!apply(test.k)) ctx.start(test.k);
    } else {
      let next = get().activePanel,
        data = { op, k: key, i: +n };
      if (op === "answer") {
        const { cert, k, answers } = test;
        answers.push(+key);
        if (answers.length < assessment(k, cert).length) {
          open("assessment");
          return true;
        }
        data = { op: cert ? "exam" : "interview", k, answers: [...answers] };
        next = "hired";
        test.answers = [];
      }
      if (op === "study") data.k = +key;
      if (["teach", "call", "refer"].includes(op)) data.i = +key;
      if (op === "teach") next = "campus";
      if (op === "check") next = "clinicdesk";
      actionTask(async () => {
        try {
          const { state, roomCode } = get();
          if (roomCode) {
            const j = await ctx.online("service", data);
            if (get().roomCode !== roomCode) return;
            ctx.applyProfile(j.profile);
            update(j.services);
          } else {
            localTick();
            service(
              state,
              solo.player,
              data,
              (p, amount, label) => {
                if (!ctx.money(amount, label))
                  throw Error(T("Not enough Stars", "Stars 不足"));
              },
              Date.now(),
              room,
              solo,
            );
            localTick();
          }
          ctx.clearBuild();
          ctx.save();
          if (op === "recover") {
            close();
            ctx.enter("clinic");
            toast(T("Discharged · Energy restored", "康复出院 · 活力已恢复"));
          } else if (get().activePanel) open(next);
          if (op === "study") toast(T("Correct ✓", "答对啦 ✓"));
          if (op === "buy") toast(T("Added to bag", "已放入背包"));
        } catch (e) {
          if (op === "answer") open("assessment");
          throw e;
        }
      });
    }
    return true;
  }
  const status = (k) =>
    qualified(get().state, k)
      ? T("Hired", "已录用")
      : Object.hasOwn(exams, k) && !initLife(get().state).badges.includes(k)
        ? badge(k)
        : T("Interview", "面试");
  return {
    act,
    apply,
    render,
    reset,
    tick,
    update,
    workplace,
    status,
    info: () => s,
  };
}
