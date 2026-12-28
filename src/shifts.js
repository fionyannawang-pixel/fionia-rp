import {
  answerWord,
  jobSite,
  roles,
  order,
  matches,
  canFinish,
  stations,
  validStop,
  food,
  drinks,
  dishes,
  names,
  shelves,
  departments,
  shades,
  extras,
  prints,
  hairChoices,
  garments,
} from "./activities.js";
import { reward } from "./rules.js";

export function setupShifts(ctx) {
  const {
    $,
    T,
    btn,
    open,
    close,
    panelExtra,
    previewAvatar,
    toast,
    actionTask,
    get,
    placeBy,
  } = ctx;
  const text = (row) => T(row[0], row[1]),
    title = (k) => text(roles[k]),
    desc = (k) => T(roles[k][2], roles[k][3]);
  const count = (k) => get().state.career?.[k] || 0;
  const site = (id) => T(placeBy(id).name, placeBy(id).zh);
  const hud = document.createElement("button");
  hud.id = "workSlip";
  hud.hidden = true;
  document.body.appendChild(hud);
  let task = null,
    receipt,
    model = null;
  const button = (label, id, hot = false) =>
    btn(label, "duty:" + id, hot ? "primary" : "");
  const badges = (n) =>
    Array.from(
      { length: 3 },
      (_, i) => '<i class="' + (n >= 15 || i < n % 3 ? "done" : "") + '"></i>',
    ).join("");
  const stage = (k) => Math.min(6, 1 + Math.floor(count(k) / 3));
  const cash = (k) => reward(k, count(k)) + " ★";
  const where = jobSite;
  const cta = (k) =>
    '<button class="shiftRow" style="--accent:' +
    roles[k][5] +
    '" data-act="duty:take:' +
    k +
    '"><span>' +
    roles[k][4] +
    "</span><div><b>" +
    title(k) +
    " · " +
    ctx.community.status(k) +
    "</b><small>" +
    desc(k) +
    "</small><em>Lv. " +
    stage(k) +
    " " +
    badges(count(k)) +
    "</em></div><strong>" +
    cash(k) +
    "<br>→</strong></button>";
  const ticket = (heading, body) =>
    '<div class="workCard"><small>' +
    heading +
    "</small><b>" +
    body +
    "</b></div>";
  const row = (body) => '<div class="workRow">' + body + "</div>";
  const clear = () => {
    task = null;
    model = null;
    hud.hidden = true;
  };
  const backToWork = () =>
    task
      ? row(
          button(
            T("Continue", "继续") + " · " + title(task.kind),
            "resume",
            true,
          ) + button(T("Cancel shift", "取消本单"), "cancel"),
        )
      : "";
  function start(k) {
    if (!Object.hasOwn(roles, k)) return;
    if (task) {
      resume();
      return;
    }
    if (ctx.community.apply(k)) return;
    actionTask(async () => {
      close();
      ctx.arrive(where(k));
      const room = get().roomCode;
      const q = room
        ? await ctx.online("start", { kind: k, mode: "shift" })
        : order(k, count(k));
      if (room !== get().roomCode) return;
      ctx.begin();
      task = {
        ...q,
        seen: [],
        pick: [],
        answers: [],
        vol: [],
        selected: null,
        choices: [-1, -1, -1],
        run: 0,
      };
      if (q.style)
        task.choices = q.style.map((v, i) => (v + 1) % lists(q)[i].length);
      if (q.dish != null)
        task.ingredients = [
          ...new Set([...dishes[q.dish][2], 7, 8, 9, 10, 11, 12, 13, 14, 15]),
        ].sort(() => Math.random() - 0.5);
      resume();
    });
  }
  function resume() {
    if (!task) return;
    close();
    ctx.arrive(where(task.kind));
    if (task.route && task.seen.length === task.route.length) {
      finish(task.seen);
      return;
    }
    if (task.items || task.route || task.packed) return;
    open("shift");
  }
  hud.onclick = () => {
    if (task) open("progress");
  };
  function finish(answer) {
    const q = task;
    if (!q) return;
    if (!canFinish(q, q.seen, answer, { ...get().player, zone: get().zone })) {
      toast(T("Check the order again.", "再核对一下订单和位置。"));
      return;
    }
    actionTask(async () => {
      const result = get().roomCode
        ? await ctx.online("finish", { nonce: q.nonce, answer })
        : null;
      if (task !== q) return;
      ctx.payout(q, result);
      receipt = { kind: q.kind, amount: q.pay };
      clear();
      close();
      open("paid");
    });
  }
  function checkpoint(i) {
    const q = task;
    if (!q || get().busy) return;
    const p = { ...get().player, zone: get().zone };
    if (!validStop(q, q.seen, i, p, q.route?.map(placeBy) || [])) {
      toast(T("Check your list.", "看看清单，还需要别的商品。"));
      return;
    }
    actionTask(async () => {
      const seen = get().roomCode
        ? (await ctx.online("checkpoint", { nonce: q.nonce, stop: i })).seen
        : [...q.seen, i];
      if (q !== task) return;
      q.seen = seen;
      toast(
        T("Collected", "已完成") +
          " · " +
          (q.route ? site(i) : text(shelves[i])),
      );
    });
  }
  function hint() {
    const q = task;
    if (!q) return "";
    if (q.items) {
      const left = q.items.filter((i) => !q.seen.includes(i));
      return left.length
        ? T("Pick", "待取") +
            " " +
            q.seen.length +
            "/" +
            q.items.length +
            "  ·  " +
            left.map((i) => text(shelves[i])).join(" / ")
        : T("Take the basket to checkout", "到收银台装袋结单");
    }
    if (q.route)
      return q.seen.length === q.route.length
        ? T("All delivered · collect pay", "已送达 · 点击结单")
        : T("Deliver to ", "送到 ") +
            site(q.route[q.seen.length]) +
            "  ·  " +
            (q.seen.length + 1) +
            " / " +
            q.route.length;
    if (q.packed)
      return (
        text(dishes[q.dish]) + "  →  " + T("Table ", "餐桌 ") + (q.table + 1)
      );
    return T("Resume", "继续") + " · " + title(q.kind);
  }
  function field() {
    const q = task,
      { activePanel, zone, player } = get();
    hud.hidden = !q || !!activePanel;
    if (hud.hidden) return;
    const prompt = hint();
    if (hud.textContent !== prompt) hud.textContent = prompt;
    if (zone !== where(q.kind)) return;
    const labels = [];
    let spot,
      nearest = Infinity,
      active;
    const marker = (x, z, y, caption, action, range = 1.16, offset = 0) => {
      const label = { x: x + offset, y, z, text: () => caption, action };
      labels.push(label);
      const d = Math.hypot(player.x - x, player.z - z);
      if (d < range && d < nearest) {
        if (active) active.active = false;
        active = label;
        active.active = true;
        nearest = d;
        spot = { label: () => caption, fn: action };
      }
    };
    if (q.items) {
      const done = q.items.length === q.seen.length;
      if (done)
        marker(
          0,
          -1.647,
          1.96,
          T("Pack order", "装袋结单"),
          () => finish(q.seen),
          1.7,
        );
      else
        stations(q.kind).forEach(([x, z], i) => {
          if (
            q.items.includes(i) &&
            !q.seen.includes(i) &&
            Math.abs(player.z - z) < 0.93
          )
            marker(
              x,
              z,
              1.947,
              (q.items.includes(i) ? "◆ " : "") + text(shelves[i]),
              () => checkpoint(i),
              1.01,
              Math.sign(x) * 1.211,
            );
        });
    } else if (q.route && q.seen.length < q.route.length) {
      const id = q.route[q.seen.length],
        p = placeBy(id);
      marker(
        p.x,
        p.z + p.d / 2 + 1,
        2.14,
        T("Deliver · ", "投递 · ") + site(id),
        () => checkpoint(id),
        2.04,
      );
    } else if (q.packed) {
      stations("restaurant").forEach(([x, z], i) =>
        marker(
          x,
          z,
          1.85,
          (q.table === i ? "◆ " : "") +
            T("Table ", "送到 ") +
            (i + 1) +
            T("", " 号桌"),
          () => {
            if (i === q.table) finish([...q.pick, q.method, i]);
            else toast(T("Check the table number", "请核对桌号"));
          },
          1.28,
          Math.sign(x) * 1.34,
        ),
      );
    }
    if (q.items && !spot)
      for (const i of q.items) {
        if (q.seen.includes(i)) continue;
        const [x, z] = stations(q.kind)[i];
        if (Math.abs(player.z - z) >= 0.93)
          labels.push({
            x: x * 1.59,
            y: 1.99,
            z,
            text: () => "◆ " + text(shelves[i]),
          });
      }
    return { labels, spot };
  }
  function lists(q) {
    return q.kind === "salon"
      ? [hairChoices, shades, extras]
      : [garments, shades, prints];
  }
  function dress(q) {
    const [a, b, c] = q.choices;
    if (q.kind === "salon")
      return {
        ...ctx.model(q.client),
        style: hairChoices[a][2],
        hair: shades[b][2],
        brow: shades[b][2],
        accessory: extras[c][2],
        pins: false,
      };
    return {
      ...ctx.model(a),
      shirt: shades[b][2],
      pattern: prints[c][2],
      ink: "#fff0cf",
      repeatScale: 1.1,
    };
  }
  function wardrobe(q) {
    const choices = lists(q);
    model = dress(q);
    const goal = q.style.map((v, i) => text(choices[i][v])).join(" · ");
    const nameset =
      q.kind === "salon"
        ? [T("Cut", "发型"), T("Dye", "染发"), T("Accessory", "发饰")]
        : [T("Outfit", "款式"), T("Top colour", "上衣色"), T("Print", "印花")];
    return (
      ticket(
        q.kind === "salon"
          ? names[q.client] + " · " + T("Appointment", "预约单")
          : T("Window brief", "橱窗陈列单"),
        goal,
      ) +
      '<div class="dressJob"><div class="preview"><canvas id="avatarPreview"></canvas>' +
      row(btn("↶", "preview:left") + btn("↷", "preview:right")) +
      "</div><div>" +
      choices
        .map(
          (opts, i) =>
            "<h3>" +
            nameset[i] +
            "</h3>" +
            row(
              opts
                .map(
                  (v, j) =>
                    '<button aria-pressed="' +
                    (j === q.choices[i]) +
                    '" data-act="duty:set:' +
                    i +
                    ":" +
                    j +
                    '">' +
                    (i === 1
                      ? '<i class="paintDot" style="background:' +
                        v[2] +
                        '"></i>'
                      : "") +
                    text(v) +
                    "</button>",
                )
                .join(""),
            ),
        )
        .join("") +
      row(button(T("Show the result", "提交造型"), "present", true)) +
      "</div></div>"
    );
  }
  const time = (m) =>
    Math.floor(m / 60) + ":" + String(m % 60).padStart(2, "0");
  function lesson(q) {
    const w = q.words[q.answers.length];
    const partial = q.pick.map((i) => w.letters[i]).join("");
    return (
      '<div class="chalkLesson"><small>' +
      T("Word club", "英语社") +
      "　" +
      (q.answers.length + 1) +
      " / " +
      q.words.length +
      "</small><h2>" +
      w.zh +
      " · " +
      w.en +
      "</h2><b>" +
      partial +
      "＿".repeat(w.letters.length - partial.length) +
      "</b></div>" +
      row(
        w.letters
          .map(
            (l, i) =>
              '<button class="letter" data-act="duty:letter:' +
              i +
              '" ' +
              (q.pick.includes(i) ? "disabled" : "") +
              ">" +
              l +
              "</button>",
          )
          .join(""),
      ) +
      row(
        button(T("Undo", "撤回一格"), "undo") +
          button(T("Hint", "提示"), "hint") +
          button(T("Check", "交卷"), "spell", true),
      )
    );
  }
  function reception(q) {
    return (
      ticket(
        T("Reception", "前台") +
          "　" +
          q.answers.length +
          " / " +
          q.guests.length,
        T(
          "Call the earliest visitor first, then guide them to their department.",
          "先叫预约时间最早的访客，再引导去对应科室。",
        ),
      ) +
      '<div class="appointments">' +
      q.guests
        .map((g) => {
          const done = q.answers.includes(g.name * 3 + g.room);
          return (
            "<button " +
            (done ? "disabled" : "") +
            ' aria-pressed="' +
            (q.selected === g.name) +
            '" data-act="duty:guest:' +
            g.name +
            '"><strong>' +
            time(g.time) +
            "</strong>　" +
            names[g.name] +
            "<span>" +
            (done ? "✓" : text(departments[g.room])) +
            "</span></button>"
          );
        })
        .join("") +
      "</div>" +
      row(departments.map((v, i) => button(text(v), "room:" + i)).join(""))
    );
  }
  const ingredient = (i, id) =>
    '<button data-act="duty:' +
    id +
    ":" +
    i +
    '"><i class="paintDot" style="background:' +
    food[i][2] +
    '"></i>' +
    text(food[i]) +
    "</button>";
  function kitchen(q) {
    const d = dishes[q.dish];
    return (
      ticket(
        T("Table ", "桌号 ") + (q.table + 1) + "　·　" + text(d),
        d[2].map((i) => text(food[i])).join(" → ") + " → " + T(d[3], d[4]),
      ) +
      '<div class="tray">' +
      (q.pick
        .map(
          (i) =>
            '<b style="border-top:6px solid ' +
            food[i][2] +
            '">' +
            text(food[i]) +
            "</b>",
        )
        .join("") || T("Place ingredients here in order", "依次备料")) +
      "</div>" +
      row(q.ingredients.map((i) => ingredient(i, "prep")).join("")) +
      row(
        button(T("Undo", "撤回"), "undo") +
          dishes
            .slice(1)
            .map((v, i) => button(T(v[3], v[4]), "cook:" + i, true))
            .join(""),
      )
    );
  }
  function bar(q) {
    const d = drinks[q.drink],
      i = q.pick.length,
      t = q.lines[i];
    const ingredients = q.drink === 2 ? [3, 6, 4, 0, 5] : [1, 0, 2, 4, 5];
    return (
      ticket(
        text(d),
        d[2].map((j, n) => (n < i ? "✓ " : "") + text(food[j])).join(" → "),
      ) +
      '<div class="mixBench"><div class="glass">' +
      q.pick
        .map(
          (j, n) =>
            '<i style="background:' +
            food[j][2] +
            ";height:" +
            q.vol[n] * 0.29 +
            '%"></i>',
        )
        .join("") +
      "</div><div>" +
      (t
        ? "<b>" +
          T(
            "Select the ingredient and tap Stop in the green zone.",
            "点原料开始倒入，指针到绿色区时点停止。",
          ) +
          '</b><div class="measure"><i style="left:' +
          (t - 10 + 2 * q.stage) +
          "%;width:" +
          (20 - q.stage * 4) +
          '%"></i><b id="needle"></b></div>' +
          (q.selected === null
            ? row(ingredients.map((j) => ingredient(j, "pour")).join(""))
            : row(
                button(
                  T("Stop", "停止") + " · " + text(food[q.selected]),
                  "stop",
                  true,
                ),
              ))
        : row(button(T("Serve", "出杯"), "serve", true))) +
      "</div></div>"
    );
  }
  function panel(id) {
    const q = task,
      k = get().zone;
    let body = "",
      head = "";
    if (id === "jobs") {
      head = T("Work in Fioni", "职业与校园");
      const done = Object.keys(roles).reduce((n, k) => n + count(k), 0);
      body =
        backToWork() +
        ticket(
          T("Career log", "我的工作手账") +
            "   ·   " +
            done +
            T(" shifts", " 单"),
          q
            ? hint()
            : T(
                "Interview first. Teachers and doctors need licences. Every 3 shifts bring a raise, up to Lv. 6.",
                "先面试，医生和老师须先考证。每完成 3 单加薪一次，最高 6 级。",
              ),
        ) +
        (q ? "" : Object.keys(roles).map(cta).join(""));
    } else if (id === "workplace" && roles[k]) {
      head = site(k);
      body =
        ctx.community.workplace(k) +
        (q ? backToWork() : ticket(title(k), desc(k)) + cta(k));
      const alt = {
        salon: ["Style yourself", "给自己换发型", "salon"],
        mall: ["Shop clothes", "选购服装", "fashion"],
        cafe: ["Coffee & quick orders", "买咖啡 / 快速接单", "cafe"],
        school: ["Quick vocabulary quiz", "单词小测", "school"],
        market: ["Quick checkout", "快速收银", "market"],
        clinic: ["Quick check-in", "快速登记", "clinic"],
        restaurant: ["Quick service", "快速点单", "restaurant"],
      }[k];
      if (alt && (!q || ["salon", "mall", "cafe"].includes(k)))
        body += row(
          btn(text(alt), alt[2]) +
            (k === "mall" && !q
              ? btn(T("Quick shift", "快速陈列"), "mall")
              : ""),
        );
    } else if (id === "progress" && q) {
      head = title(q.kind);
      body = ticket(cash(q.kind), hint());
      if (q.route && q.route.length > q.seen.length)
        body += row(button(T("Map", "查看地图"), "route", true));
      body += backToWork();
    } else if (id === "paid" && receipt) {
      const k = receipt.kind;
      head = T("Shift complete", "本单完成");
      body =
        ticket(
          title(k) + "　·　Lv. " + stage(k),
          "＋" + receipt.amount + " ★",
        ) +
        "<p>" +
        T("Completed ", "已完成 ") +
        count(k) +
        T(" shifts", " 单") +
        " · " +
        (stage(k) === 6
          ? T("Top rate", "已满级")
          : T("Next raise in ", "距离下次加薪还有 ") +
            (3 - (count(k) % 3)) +
            T(" shifts", " 单")) +
        "</p>" +
        row(
          button(T("Next order", "再接一单"), "take:" + k, true) +
            btn(T("End shift", "下班"), "done"),
        );
    } else if (id === "shift" && q) {
      head = title(q.kind) + "　·　" + q.pay + " ★";
      if (q.cards) {
        const card = q.cards[q.answers.length];
        body = card
          ? ticket(
              T("Card ", "任务卡 ") +
                (q.answers.length + 1) +
                " / " +
                q.cards.length,
              card.prompt,
            ) +
            "<p>" +
            (q.kind === "doctor"
              ? T(
                  "Match the symbol on the care card",
                  "按病房单上的图案选护理贴",
                )
              : T("Is the answer correct?", "这份作业算对了吗？")) +
            "</p>" +
            row(q.options.map((v, i) => button(v, "grade:" + i)).join(""))
          : button(T("Submit", "提交"), "submitcards", true);
      } else if (q.style) body = wardrobe(q);
      else if (q.words)
        body =
          q.answers.length === q.words.length
            ? row(button(T("Turn in", "交卷"), "spell", true))
            : lesson(q);
      else if (q.guests) body = reception(q);
      else if (q.lines) body = bar(q);
      else if (q.dish != null) body = kitchen(q);
      else return false;
    } else return false;
    panelExtra(id, head, '<div class="shiftSheet">' + body + "</div>");
    if (id === "shift" && q.style) previewAvatar();
    if (id === "shift" && q.lines && q.selected !== null) {
      const needle = $("needle");
      const tick = () => {
        if (needle?.isConnected && q === task && q.selected !== null) {
          needle.style.left = meter(q) + "%";
          requestAnimationFrame(tick);
        }
      };
      tick();
    }
    return true;
  }
  function meter(q) {
    const f = ((performance.now() - q.run) / (1600 - 125 * q.stage)) % 2;
    return Math.round((1 - Math.abs(1 - f)) * 100);
  }
  function act(a) {
    const [prefix, verb, v, w] = a.split(":");
    if (prefix !== "duty") return false;
    const q = task,
      i = +v;
    if (get().busy) return true;
    if (verb === "take") {
      start(v);
      return true;
    }
    if (!q) return true;
    const error = () =>
      toast(T("Check the ticket and try again.", "再看看任务单，可以重试。"));
    switch (verb) {
      case "grade":
        if (q.cards[q.answers.length]?.answer !== i) {
          error();
          return true;
        }
        q.answers.push(i);
        break;
      case "submitcards":
        finish(q.answers);
        return true;
      case "cancel":
        clear();
        close();
        return true;
      case "resume":
        resume();
        return true;
      case "route":
        close();
        open("map");
        return true;
      case "set": {
        q.choices[i] = +w;
        model = dress(q);
        const group = $("panelBody").querySelector(
          '[data-act="' + a + '"]',
        ).parentElement;
        for (const child of group.children)
          child.setAttribute("aria-pressed", child.dataset.act === a);
        previewAvatar();
        return true;
      }
      case "present":
        if (matches(q, q.choices)) finish(q.choices);
        else {
          const j = q.choices.findIndex((v, i) => v !== q.style[i]);
          toast(T("Check ", "请检查 ") + text(lists(q)[j][q.style[j]]));
        }
        return true;
      case "guest":
        q.selected = i;
        break;
      case "room": {
        const g = [...q.guests].sort((a, b) => a.time - b.time)[
          q.answers.length
        ];
        if (!g) {
          finish(q.answers);
          return true;
        }
        if (q.selected !== g.name || g.room !== i) {
          error();
          return true;
        }
        q.answers.push(g.name * 3 + i);
        q.selected = null;
        if (q.answers.length === q.guests.length) {
          finish(q.answers);
          return true;
        }
        break;
      }
      case "letter":
        if (!q.pick.includes(i)) q.pick.push(i);
        break;
      case "hint":
      case "spell": {
        const w = q.words[q.answers.length];
        if (!w) {
          finish(q.answers);
          return true;
        }
        const input = q.pick.map((j) => w.letters[j]).join("");

        const word = answerWord(w);
        if (verb === "hint") {
          toast(word.slice(0, Math.min(word.length, q.pick.length + 1)) + "…");
          return true;
        }
        if (word !== input) {
          error();
          return true;
        }
        q.answers.push(word);
        q.pick = [];
        if (q.answers.length === q.words.length) {
          finish(q.answers);
          return true;
        }
        break;
      }
      case "undo":
        q.pick.pop();
        break;
      case "prep":
        if (q.pick.length < dishes[q.dish][2].length) q.pick.push(i);
        break;
      case "cook":
        if (matches(q, [...q.pick, i, q.table])) {
          q.method = i;
          q.packed = true;
          resume();
          return true;
        } else {
          error();
          return true;
        }
      case "pour":
        q.selected = i;
        q.run = performance.now();
        break;
      case "stop": {
        const level = meter(q),
          n = q.pick.length;
        if (drinks[q.drink][2][n] !== q.selected) error();
        else if (Math.abs(level - q.lines[n]) > 10 - q.stage * 2)
          toast(
            T("Try pouring this layer again.", "这层分量不对，重新倒一次吧。"),
          );
        else {
          q.vol.push(level);
          q.pick.push(q.selected);
        }
        q.selected = null;
        break;
      }
      case "serve":
        finish([q.pick, q.vol]);
        return true;
    }
    panel("shift");
    return true;
  }
  function carry(batch, p) {
    const q = task;
    if (!q || get().zone !== where(q.kind)) return;
    const item = (tag, x = 0, y = 0, z = 0) =>
      batch.props.push({
        type: "Prop_" + tag,
        id: "carry" + tag,
        p,
        carry: [x, y, z],
      });
    if (q.items) {
      item("Tote");
      q.seen.forEach((stop, i) =>
        item(
          "Fill" + stop,
          0.019 + 0.111 * (i % 2),
          -0.145,
          (Math.floor(i / 2) - 1) * 0.119,
        ),
      );
    } else if (q.packed) item("Lunch");
    else if (q.route && q.seen.length < q.route.length) item("Parcel");
  }
  return {
    carry,
    field,
    panel,
    act,
    resume,
    clear,
    current: () => task,
    look: () => model,
  };
}
