import {
  hasServer as online,
  onPages,
  multiplayer,
  serverReady,
} from "./connection.js";

// FIONIA • the only persistent address is the one returned by the server.
const quiz = [
  [
    "You arrive at a festival",
    "到了小镇庆典，你先去…",
    "Join the parade",
    "和大家一起游行",
    "Explore a quiet stall",
    "逛逛安静的小摊",
  ],
  [
    "After a long shift",
    "忙完一整天，你更想…",
    "Meet friends for tea",
    "约朋友喝茶",
    "Read by the window",
    "靠窗看会儿书",
  ],
  [
    "At the café",
    "咖啡馆里有场读书会，你会…",
    "Talk through ideas",
    "边聊天边想",
    "Think before sharing",
    "想好再分享",
  ],
  [
    "A map arrives in the post",
    "收到一张手绘地图，你先注意…",
    "Landmarks and paths",
    "地标与路线",
    "Where it might lead",
    "尽头可能藏着什么",
  ],
  [
    "A new garden",
    "给花园做设计时，你会先…",
    "Measure the beds",
    "量花圃的尺寸",
    "Picture its mood",
    "想象理想的氛围",
  ],
  [
    "A favourite story",
    "讲一段旅行故事，你更爱说…",
    "What happened",
    "当时的具体经历",
    "What it meant",
    "这段经历的意义",
  ],
  [
    "Two festival proposals",
    "庆典有两个方案，你更看重…",
    "What works best",
    "哪个更可行",
    "What people care about",
    "大家最在意什么",
  ],
  [
    "A friend has a problem",
    "朋友遇到难题，你通常先…",
    "Untangle the facts",
    "一起理清原因",
    "Listen to their feelings",
    "听听对方的感受",
  ],
  [
    "Choosing a team role",
    "给伙伴分工时，你倾向于按…",
    "Skills and experience",
    "技能和经验",
    "Interests and wishes",
    "兴趣和意愿",
  ],
  [
    "A day off",
    "明天放假，你打算…",
    "Make a plan tonight",
    "今晚排好行程",
    "Decide in the morning",
    "明早看心情",
  ],
  [
    "Packing a picnic",
    "准备野餐，你更喜欢…",
    "Check off a list",
    "对照清单备齐",
    "Pick things on the way",
    "沿途看见什么买什么",
  ],
  [
    "Designing your room",
    "布置房间时，你会…",
    "Settle on a theme",
    "先定好主题",
    "Experiment as you go",
    "边摆边尝试",
  ],
];
const types = Array.from({ length: 16 }, (_, i) =>
  ["EI", "SN", "TF", "JP"].map((s, n) => s[(i >> (3 - n)) & 1]).join(""),
);
export function quizType(answers) {
  if (answers.length !== 12 || !answers.every((x) => x === 0 || x === 1))
    throw Error("Incomplete quiz");
  return ["EI", "SN", "TF", "JP"]
    .map(
      (s, i) =>
        s[+(answers.slice(i * 3, i * 3 + 3).reduce((a, b) => a + b) >= 2)],
    )
    .join("");
}
const landscape = `<svg aria-hidden="true" viewBox="0 0 212 104" fill="none" class="idScene">
<circle cx="155" cy="32" r="22" fill="#ffdb96"/>
<path d="M59 42q2-8 10-6 6-16 19-4 10-1 11 10M13 20q4-7 9-5 7-10 15 1 5-1 7 4" fill="#fffdf3"/>
<path d="M0 101Q64 41 116 58Q195 21 229 53V113H0" fill="#9cc5ac"/>
<path d="M32 104Q110 57 220 66V111H32" fill="#6aa68c"/>
<g fill="#ffedc8"><path d="M82 83V46l21-18 20 18v37z"/><path d="M125 83V56l15-13 15 13v27z"/></g>
<path d="M77 47l26-24 25 24zM121 56l19-18 19 18" fill="#d47a5e"/>
<path d="M96 81V67a6 6 0 1 1 12 0v14M90 51h6v6h-6zm20 0h6v6h-6zm26 10h8v8h-8z" fill="#92634a"/>
<path d="M30 91l15-54 15 54M53 87l14-35 13 35M157 82l14-41 14 41M178 90l17-59 16 59" fill="#387867"/>
<path d="M9 107q78-55 208-14v17H9" fill="#518c70"/>
<path d="M103 78q-4 4 16 9t-3 18H88q39-10 20-16T101 78" fill="#f6da9a"/>
<path d="M51 94l2-3m8 7 2-3m13-6 2-3m88 8 2-3m14 8 2-3" stroke="#ffdf9e" stroke-width="3" stroke-linecap="round"/>
</svg>`;
export function setupPassport({
  T,
  esc,
  btn,
  panelExtra,
  open,
  close,
  api,
  get,
  toast,
  connect,
  save,
  resetLocal,
}) {
  const key = "fionia-resident";
  const secret = () => localStorage.getItem(key) || undefined;
  const gender = () => ({
    hidden: T("Unspecified", "不公开"),
    girl: T("Girl", "女"),
    boy: T("Boy", "男"),
    other: T("Other", "其他"),
  });
  const role = (c) =>
    ({
      mayor: T("Resident · Mayor", "居民 · 镇长"),
      council: T("Resident · Council", "居民 · 议员"),
      visitor: T("Visitor", "旅游者"),
    })[c?.role] || "";
  const label = (c) => c.name + " · " + role(c);
  const button = (text, act, cls = "") => btn(text, "id:" + act, cls);
  const primary = (text, act) => button(text, act, "primary");
  const solo = () => get().state.localID;
  const back = () => button(T("Back", "返回"), "back");
  const row = (...a) => '<div class="idRow">' + a.join("") + "</div>";
  const textField = (id, value = "", limit = 12) =>
    `<input id="${id}" maxlength="${limit}" spellcheck="false" autocomplete="off" value="${esc(value)}">`;
  let data = {},
    mode = "",
    pending = false,
    answers = [],
    draft,
    trip,
    sequence = 0;
  const show = (title, body) => {
    panelExtra(
      mode,
      title,
      `<div class="passport">${body}<div id="idAlert" role="alert"></div></div>`,
    );
    document.querySelector("#overlay .panel").scrollTop = 0;
  };
  function warn(e) {
    const el = document.getElementById("idAlert");
    if (el) {
      el.textContent = e.message;
      el.scrollIntoView({ block: "nearest" });
    } else toast(e.message);
  }
  async function request(op, body = {}) {
    const j = await api(op, { secret: secret(), ...body });
    if (j.secret) localStorage.setItem(key, j.secret);
    return j;
  }
  function card(c, town) {
    return `<article class="townCard"><div class="idTop"><small>✿　FIONIA　 /　 TOWN ID</small><em>${role(c) || T("Not settled", "待入住")}</em></div>
  <div class="idCover"><strong>${esc(c.name || T("New arrival", "新朋友"))}</strong><span>${esc(town || T("Choose a town", "尚未选择小镇"))}</span>${landscape}</div>
  <dl><div><dt>${T("Resident since", "居住日期")}</dt><dd>${esc(c.since || "—")}</dd></div><div><dt>MBTI</dt><dd>${esc(c.mbti || "—")}</dd></div><div><dt>${T("Gender", "角色性别")}</dt><dd>${gender()[c.gender] || gender().hidden}</dd></div></dl></article>`;
  }
  // Pages has no room API. Keep the solo save on this origin and open
  // multiplayer separately, without passing player data in the link.
  async function entrance() {
    const launch = (label) =>
      `<a class="rpLink" href="${multiplayer}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">${label} ↗</a>`;
    show(
      T("Welcome to FIONIA", "欢迎来到 FIONIA"),
      `<div class="arrivalArt"><small>FIONIA　/　FIONI TOWN</small><strong>Your World,<br>Your Story</strong>${landscape}</div>
       <div class="rpChoices">
        <div>${primary(T("Play solo", "单人玩"), "solo")}<span>${T("Saved in this browser", "进度保存在这个浏览器")}</span></div>
        <div id="rpGate" aria-live="polite"><span>${T("Checking multiplayer…", "正在检查联机服…")}</span></div>
       </div>
       <div id="rpNote" role="status"></div>`,
    );
    const gate = document.getElementById("rpGate");
    const ready = await serverReady();
    if (!gate.isConnected) return;
    if (ready) {
      gate.innerHTML =
        launch(T("Play together", "前往联机服")) +
        '<span class="rpLive">' +
        T("Online · Separate save", "在线 · 独立联机存档") +
        "</span>";
    } else {
      gate.innerHTML =
        button(T("Check again", "重新检查"), "refresh") +
        "<span>" +
        T("Can't reach multiplayer", "暂时连不上联机服") +
        "</span>";
      document.getElementById("rpNote").innerHTML =
        T(
          "The host may need to wake the server. You can play solo while you wait.",
          "服务器可能已休眠或限制访问。请联系房主开启，等候时可以先玩单人。",
        ) +
        " " +
        launch(T("Open directly", "直接打开联机服"));
    }
  }
  function home() {
    const current = get().town;
    const self = data.self || data.identity || solo() || {};
    const intro = mode === "arrival" && !data.home;
    let h = intro
      ? `<div class="arrivalArt"><small>FIONIA　 /　 WELCOME</small><strong>${T("Your first address", "你的第一座小镇")}</strong>${landscape}</div>`
      : card(self, data.home?.name);
    if (!online) {
      show(
        T("My ID · Offline", "小镇 ID · 离线"),
        h +
          primary(T("Edit character", "编辑角色资料"), "edit") +
          "<p>" +
          T(
            "Start the multiplayer version to settle or visit towns.",
            "打开联机版就能办理入住和串门。",
          ) +
          "</p>" +
          (onPages ? btn(T("Play together", "联机入口"), "friends") : ""),
      );
      return;
    }
    if (data.home) {
      const here = current?.id === data.home.id;
      h += row(
        here
          ? ""
          : primary(
              current
                ? T("Return home", "返回常住镇")
                : T("Enter my town", "进入我的小镇"),
              "home",
            ),
        button(T("Edit ID", "编辑资料"), "edit", here ? "primary" : ""),
      );
      if (current && !here)
        h +=
          '<p class="idHere">' +
          T("Now in ", "当前在 ") +
          esc(current.name) +
          " · " +
          role(current.self) +
          "</p>";
      if (self.role === "mayor" && data.home.private)
        h += row(
          button(T("Invite to my town", "邀请好友来我的私人镇"), "send"),
        );
    } else {
      if (!intro) h += row(button(T("Edit ID", "编辑资料"), "edit"));
      h +=
        "<p>" +
        T(
          "Start your town or join a public one as a council member. Only a full reset lets you move.",
          "建一座自己的小镇，或加入公开镇成为议员。入住后只有重置全部记录才能换镇。",
        ) +
        "</p>";
      h += row(
        primary(T("Create a town", "创建小镇"), "create"),
        button(T("Check invitations", "接收私人邀请"), "inbox"),
      );
    }
    if (data.inbox?.length) {
      h += "<h3>" + T("Private invitations", "私人镇邀请") + "</h3>";
      for (const t of data.inbox) h += townRow(t, true);
    }
    h +=
      '<div class="idHeading"><b>' +
      T("Public towns", "公开小镇") +
      "</b>" +
      button(T("Refresh", "刷新"), "refresh") +
      "</div>";
    h +=
      "<small>" +
      T(
        "Visible to everyone on this server. Use fictional names only.",
        "联机服的所有玩家都能看到公开小镇。请使用虚构昵称和镇名。",
      ) +
      "</small>";
    if (!data.public?.length)
      h +=
        '<p class="idEmpty">' +
        T("No public towns here yet.", "这里还没有公开小镇。") +
        "</p>";
    for (const t of data.public || []) h += townRow(t, false);
    h +=
      '<div class="idFoot">' +
      (data.home ? button(T("My inbox", "我的收件箱"), "inbox") : "") +
      (!get().roomCode
        ? button(T("Play solo", "先玩单人"), "solo") +
          btn(T("Friend room", "好友房间"), "friends")
        : "") +
      "</div>";
    show(
      intro
        ? T("Welcome to FIONIA", "欢迎来到 FIONIA")
        : T("Town ID", "小镇 ID"),
      h,
    );
  }
  function townRow(t, privateInvite) {
    const here = get().town?.id === t.id;
    return `<div class="idTown"><strong>${esc(t.name)}</strong>${here ? T("Here", "当前所在") : button(data.home ? T("Visit", "串门") : T("Join council", "成为议员"), "go:" + t.id, "primary")}${privateInvite ? button(T("Decline", "婉拒"), "decline:" + t.id) : ""}</div>`;
  }
  function inbox() {
    let h = `<div class="idMail"><small>FIONIA　/　${T("INBOX", "我的收件号")}</small><strong id="idNumber">${data.number}</strong></div><p>${T("Give the number only to a mayor you know. Private invitations expire in 24 hours and are used once.", "只把收件号告诉认识的私人镇镇长。邀请 24 小时有效，使用一次后失效。")}</p>`;
    for (const t of data.inbox) h += townRow(t, true);
    if (!data.inbox.length)
      h +=
        '<p class="idEmpty">' +
        T("No invitations yet.", "还没有收到邀请。") +
        "</p>";
    show(
      T("Invitations", "私人镇邀请"),
      h + row(primary(T("Refresh", "刷新收件箱"), "inbox"), back()),
    );
  }
  function invite() {
    show(
      T("Invite a friend", "邀请好友"),
      "<p>" +
        T(
          "A new arrival can settle here. A resident of another town can only visit.",
          "未入住的朋友可以成为议员，已有常住镇的朋友只能来串门。",
        ) +
        '</p><label for="idTo">' +
        T("Their inbox number", "对方的收件号") +
        "</label>" +
        textField("idTo", "", 10) +
        row(primary(T("Send invitation", "发送邀请"), "deliver"), back()),
    );
  }
  function editor() {
    const opts = (obj, val) =>
      Object.entries(obj)
        .map(
          ([k, v]) =>
            `<option value="${k}" ${val === k ? "selected" : ""}>${v}</option>`,
        )
        .join("");
    let h = `<p>${T("Use a fictional name only. Players with you can view this card.", "请使用虚构昵称，勿填真实信息。同镇在线玩家能查看你的角色卡。")}</p>
   <label for="idNick">${T("Nickname", "角色昵称")}</label>${textField("idNick", draft.name)}
   <div class="idCols"><div><label for="idSex">${T("Gender", "角色性别")}</label><select id="idSex">${opts(gender(), draft.gender)}</select></div>
   <div><label for="idMbti">MBTI</label><select id="idMbti">${opts({ "": T("Unknown", "暂不填写"), ...Object.fromEntries(types.map((t) => [t, t])) }, draft.mbti)}</select></div></div>
   ${button(T("Take the 12-question quiz", "不确定？做 12 题小测"), "quiz", "idText")}`;
    if (trip)
      h +=
        '<p class="idNotice">' +
        T("Your permanent town will be ", "确认入住「") +
        esc(trip.name) +
        T(
          ". Only a full reset allows a move.",
          "」。只有重置全部游戏记录才能换镇。",
        ) +
        "</p>";
    show(
      trip ? T("Confirm residence", "确认入住") : T("Edit ID", "编辑小镇 ID"),
      h +
        row(
          primary(
            trip ? T("Settle here", "确认入住") : T("Save", "保存资料"),
            "save",
          ),
          back(),
        ),
    );
  }
  function edit(t = null) {
    trip = t;
    const c = data.identity || solo() || {};
    draft = {
      name: c.name || "",
      gender: c.gender || "hidden",
      mbti: c.mbti || "",
    };
    editor();
  }
  const value = (id) => document.getElementById(id).value.trim();
  const collect = () =>
    (draft = {
      name: value("idNick"),
      gender: value("idSex"),
      mbti: value("idMbti"),
    });

  function quizPage() {
    const i = answers.length,
      q = quiz[i];
    const bar = `<div class="idProgress"><i style="width:${(i * 100) / 12}%"></i></div>`;
    if (q) {
      show(
        T("Town quiz", "小镇性格小测") + " · " + (i + 1) + "/12",
        bar +
          "<h2>" +
          T(q[0], q[1]) +
          "</h2>" +
          row(
            button(T(q[2], q[3]), "pick:0"),
            button(T(q[4], q[5]), "pick:1"),
          ) +
          "<p>" +
          T(
            "Just for fun. Answers stay on this device.",
            "仅供娱乐。答题过程只留在本机。",
          ) +
          "</p>" +
          button(i ? T("Previous", "上一题") : T("Cancel", "取消"), "prev"),
      );
      return;
    }
    const result = quizType(answers);
    const traits = T(
      {
        E: "Social",
        I: "Reflective",
        S: "Practical",
        N: "Imaginative",
        F: "Empathetic",
        T: "Analytical",
        P: "Flexible",
        J: "Organised",
      },
      {
        E: "喜欢互动",
        I: "独处充电",
        S: "关注细节",
        N: "爱想象",
        F: "体贴感受",
        T: "重视逻辑",
        P: "灵活随性",
        J: "喜欢计划",
      },
    );
    show(
      T("Your result", "小测结果"),
      bar +
        '<div class="idMail"><small>MBTI　/　FIONIA</small><strong>' +
        result +
        "</strong>" +
        [...result].map((k) => traits[k]).join(" · ") +
        "</div><p>" +
        T(
          "For fun only. Save your ID to keep this result.",
          "娱乐小测。采用后记得保存资料，也可以随时修改。",
        ) +
        "</p>" +
        row(
          primary(T("Use result", "采用结果"), "use"),
          button(T("Back", "返回编辑"), "editor"),
        ),
    );
  }
  function create() {
    show(
      T("Create a town", "创建小镇"),
      `<label for="idTown">${T("Fictional town name", "小镇名 · 请使用虚构地名")}</label>${textField("idTown")}
   <label for="idPrivacy">${T("Who may enter?", "谁可以进入？")}</label><select id="idPrivacy"><option value="private">${T("Private · invitation only", "私人镇 · 仅限指定邀请")}</option><option value="public">${T("Public · on this server", "公开镇 · 本服务器可见")}</option></select>
   <p>${T("You will be mayor. Public towns accept new residents and visitors.", "你将成为镇长。公开镇允许新居民入住，其他镇的居民可以来串门。")}</p>` +
        row(primary(T("Continue", "下一步"), "new"), back()),
    );
  }
  function erase() {
    show(
      T("Reset all records", "重置全部游戏记录"),
      `<p class="idNotice">${T("This permanently clears solo progress in this browser and your save on this server, including your home, belongings, Stars and ID. A new move starts a new residence date. This cannot be undone.", "将永久清除本浏览器单人进度及当前服务器上的个人游戏存档，包括公寓、物品、Stars 和小镇 ID。重新入住后会重新计算居住日期。操作无法撤销。")}</p>
   ${data.self?.role === "mayor" ? "<p>" + T("The longest-standing remaining resident becomes mayor. An empty town closes.", "最早入住的其他居民会接任镇长。无人留下时小镇将关闭。") + "</p>" : ""}
   <label for="idConfirm">${T("Type RESET to confirm", "输入 RESET 确认")}</label>${textField("idConfirm", "", 5)}` +
        row(
          btn(T("Cancel", "取消"), "settings", "primary"),
          button(
            T("Erase and start over", "清空并重新开始"),
            "erase",
            "idDanger",
          ),
        ),
    );
  }
  async function load(id) {
    const n = ++sequence;
    mode = id;
    if (onPages && (id === "arrival" || id === "friends")) return entrance();
    show(
      T("Town ID", "小镇 ID"),
      "<p>" + T("Opening the register…", "正在打开小镇名册…") + "</p>",
    );
    try {
      const d = online ? await request("directory") : {};
      if (n !== sequence || get().activePanel !== mode) return;
      data = d;
      if (id === "eraseSave") erase();
      else home();
    } catch (e) {
      if (n !== sequence || get().activePanel !== mode) return;
      show(
        T("Town ID", "小镇 ID"),
        "<p>" +
          esc(e.message) +
          "</p>" +
          row(
            button(T("Retry", "重试"), "refresh"),
            button(T("Play solo", "先玩单人"), "solo"),
          ),
      );
    }
  }
  const valid = (s) => {
    if (!/^[\p{L}][\p{L}· ]{0,11}$/u.test(s.normalize("NFKC")))
      throw Error(
        T(
          "Use 1–12 letters or Chinese characters.",
          "请用 1–12 个汉字或字母，可含空格或间隔号。",
        ),
      );
  };
  async function action(a) {
    const [, k, v] = a.split(":");
    const here = () => get().activePanel === mode;
    switch (k) {
      case "solo":
        return close();
      case "back":
        return home();
      case "refresh":
        return load(mode);
      case "create":
        return create();
      case "new": {
        const name = value("idTown");
        valid(name);
        return edit({
          op: "create",
          name,
          private: value("idPrivacy") === "private",
        });
      }
      case "home":
        return connect({ op: "home" });
      case "edit":
        return edit();
      case "editor":
        return editor();
      case "send":
        return invite();
      case "deliver": {
        const number = value("idTo").toUpperCase();
        if (number.length !== 10)
          throw Error(T("Enter a 10-character number", "请输入 10 位收件号"));
        data = await request("inviteTown", { number });
        if (here()) {
          home();
          toast(T("Invitation sent", "已发送邀请，24 小时内有效"));
        }
        return;
      }
      case "inbox":
        data = await request("directory", { register: true });
        if (here()) inbox();
        return;
      case "decline":
        data = await request("declineTown", { townId: v });
        if (here()) home();
        return;
      case "go": {
        const town = [...data.public, ...data.inbox].find((t) => t.id === v);
        if (!town) return load(mode);
        if (!data.home)
          return edit({ op: "settle", townId: v, name: town.name });
        show(
          T("Visit town", "去串门"),
          "<p>" +
            T("Visit ", "前往「") +
            esc(town.name) +
            T(
              " as a visitor. Your home stays the same.",
              "」旅行，常住镇不变。",
            ) +
            (town.private
              ? T(" This uses one invitation.", "本次将使用一封邀请。")
              : "") +
            "</p>" +
            row(primary(T("Visit", "出发"), "visit:" + v), back()),
        );
        return;
      }
      case "visit":
        return connect({ op: "visit", townId: v });
      case "quiz":
        collect();
        answers = [];
        return quizPage();
      case "pick":
        answers.push(Number(v));
        return quizPage();
      case "prev":
        if (!answers.length) return editor();
        answers.pop();
        return quizPage();
      case "use":
        draft.mbti = quizType(answers);
        return editor();
      case "save": {
        collect();
        valid(draft.name);
        if (!online) {
          get().state.localID = { ...draft };
          save();
          return home();
        }
        if (!secret()) data = await request("directory", { register: true });
        if (!here()) return;
        if (trip) return connect({ ...trip, confirm: true, identity: draft });
        data = await request("editID", { identity: draft });
        if (here()) {
          home();
          toast(T("ID saved", "小镇 ID 已更新"));
        }
        return;
      }
      case "erase": {
        if (mode !== "eraseSave" || value("idConfirm") !== "RESET")
          throw Error(T("Type RESET to confirm", "请完整输入 RESET"));
        if (online && secret())
          await request("resetAll", { confirm: "RESET", number: data.number });
        resetLocal();
        return;
      }
      case "view": {
        const c = get().remote.find((p) => p.id === v)?.card;
        if (!c) throw Error(T("Player has left", "对方已离开"));
        panelExtra(
          "residentCard",
          T("Town ID", "小镇 ID"),
          '<div class="passport">' +
            card(
              c,
              c.role === "visitor"
                ? T("Visiting", "正在串门")
                : get().town?.name,
            ) +
            row(btn(T("Players", "返回玩家列表"), "friends")) +
            "</div>",
        );
        return;
      }
    }
  }
  return {
    render(id) {
      if (
        !["arrival", "passport", "eraseSave"].includes(id) &&
        !(onPages && id === "friends")
      )
        return false;
      load(id);
      return true;
    },
    act(a) {
      if (!a.startsWith("id:")) return false;
      if (!pending) {
        pending = true;
        action(a)
          .catch(warn)
          .finally(() => {
            pending = false;
          });
      }
      return true;
    },
    label,
    role,
  };
}
