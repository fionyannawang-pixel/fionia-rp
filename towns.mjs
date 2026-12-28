// Persistent town charters live with their steward in the existing profile store.
// Town ids and inbox numbers are public identifiers, never proof of membership.
export function towns({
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
}) {
  const people = () => Object.values(db.profiles);
  const steward = (id) => people().find((p) => p.charter?.id === id);
  const distinct = () => {
    let n;
    do n = randomCode();
    while (people().some((p) => p.passNo === n || p.charter?.id === n));
    return n;
  };
  function authenticated(secret) {
    const p =
      typeof secret === "string" &&
      /^[0-9a-f]{48}$/.test(secret) &&
      db.profiles[accountKey(secret)];
    if (!p) fail(403, "无法识别这份存档，请检查是否连接到了原来的服务器");
    return p;
  }
  function nickname(s) {
    const v =
      typeof s === "string"
        ? s.normalize("NFKC").trim().replace(/ +/g, " ")
        : "";
    if (!/^[\p{L}][\p{L}· ]{0,11}$/u.test(v))
      fail(400, "请用 1–12 个汉字或字母，可含空格或间隔号");
    return v;
  }
  function identity(data) {
    const { name, gender, mbti } = data || {};
    if (
      !["hidden", "girl", "boy", "other"].includes(gender) ||
      typeof mbti !== "string" ||
      !/^([IE][SN][FT][JP])?$/.test(mbti)
    )
      fail(400, "请选择有效的角色性别和 MBTI");
    return { name: nickname(name), gender, mbti };
  }
  const allowed = (p, q) =>
    q &&
    !p.blocked.some((k) => db.profiles[k] === q) &&
    !q.blocked.some((k) => db.profiles[k] === p);
  const inbox = (p) =>
    (p.invites || []).filter(
      (i) => i.until > Date.now() && allowed(p, steward(i.id)),
    );
  function card(p, id) {
    if (!p.citizen || !id) return;
    return {
      ...p.identity,
      since: p.citizen.since,
      role: p.citizen.town !== id ? "visitor" : p.charter ? "mayor" : "council",
    };
  }
  function directory(p) {
    const info = (t) => ({ id: t.id, name: t.name, private: t.private });
    return {
      number: p.passNo,
      identity: p.identity,
      home: p.citizen && info(steward(p.citizen.town).charter),
      self: card(p, p.citizen?.town),
      public: people()
        .filter(
          (q) =>
            q.charter &&
            !q.charter.private &&
            q.charter.id !== p.citizen?.town &&
            allowed(p, q),
        )
        .map((q) => info(q.charter)),
      inbox: inbox(p).map((i) => ({
        ...info(steward(i.id).charter),
        until: i.until,
      })),
    };
  }
  function handle(action, b) {
    if (
      ![
        "directory",
        "editID",
        "inviteTown",
        "declineTown",
        "resetAll",
      ].includes(action)
    )
      return;
    limit("registry", 180, 60000);
    if (action === "directory" && !b.secret && !b.register)
      return directory({ blocked: [] });
    let secret = b.secret;
    if (action === "directory" && !secret) {
      limit("enrol", 40, 60000);
      secret = token();
      db.profiles[accountKey(secret)] = freshAccount();
    }
    const p = authenticated(secret);
    if (action === "resetAll") {
      if (b.confirm !== "RESET" || !p.passNo || b.number !== p.passNo)
        fail(409, "重置确认已过期");
      const key = accountKey(secret);
      for (const r of rooms.values())
        for (const [t, v] of r.members) if (v.key === key) remove(r, t);
      if (p.charter) {
        const heir = people()
          .filter((q) => q !== p && q.citizen?.town === p.charter.id)
          .sort((a, b) => a.citizen.joined - b.citizen.joined)[0];
        if (heir) heir.charter = p.charter;
        else
          for (const r of rooms.values())
            if (r.town === p.charter.id)
              for (const t of r.members.keys()) remove(r, t);
        for (const q of people())
          if (q.invites)
            q.invites = q.invites.filter((i) => i.id !== p.charter.id);
      }
      for (const q of people())
        if (q.residents) q.residents = q.residents.filter((x) => x.key !== key);
      // Keep safety blocks intact. Revoke existing room tokens and rotate inbox.
      db.profiles[key] = {
        ...freshAccount(),
        blocked: p.blocked,
        passNo: distinct(),
      };
      commit();
      return { ok: true };
    }
    if (!p.passNo) {
      p.passNo = distinct();
      commit();
    }
    if (action === "editID") {
      p.identity = identity(b.identity);
      commit();
    }
    if (action === "inviteTown") {
      if (!p.charter?.private) fail(403, "只有私人小镇镇长可以发邀请");
      limit("invite" + p.passNo, 12, 60000);
      const q = people().find((q) => q.passNo && q.passNo === b.number);
      if (!allowed(p, q) || q.citizen?.town === p.charter.id)
        fail(409, "无法发送，请检查收件号或居民身份");
      const pending = inbox(q).filter((i) => i.id !== p.charter.id);
      if (pending.length >= 12) fail(409, "对方收件箱已满");
      q.invites = [
        ...pending,
        { id: p.charter.id, until: Date.now() + 86400000 },
      ];
      commit();
    }
    if (action === "declineTown") {
      p.invites = inbox(p).filter((i) => i.id !== b.townId);
      commit();
    }
    return { ...directory(p), ...(!b.secret ? { secret } : {}) };
  }
  // Check admission before changing any save. The caller checks capacity and
  // invokes accept() in the same synchronous server turn.
  function travel(b) {
    const p = authenticated(b.secret);
    let town,
      settle = false,
      make = false,
      newIdentity;
    switch (b.op) {
      case "create": {
        if (p.citizen) fail(409, "已有常住小镇，无法再次入住");
        if (typeof b.private !== "boolean") fail(400, "请选择小镇类型");
        const name = nickname(b.name);
        if (
          !b.private &&
          people().some(
            (q) =>
              q.charter &&
              !q.charter.private &&
              q.charter.name.toLowerCase() === name.toLowerCase(),
          )
        )
          fail(409, "请换一个小镇名");
        town = { id: distinct(), name, private: b.private };
        make = settle = true;
        break;
      }
      case "home":
        if (!p.citizen) fail(409, "还未入住小镇");
        town = steward(p.citizen.town).charter;
        break;
      case "settle":
      case "visit": {
        settle = b.op === "settle";
        if (settle === !!p.citizen)
          fail(409, "入住后只可串门，首次入住请先确认");
        const q = steward(b.townId);
        if (
          !allowed(p, q) ||
          q.charter.id === p.citizen?.town ||
          (q.charter.private && !inbox(p).some((i) => i.id === q.charter.id))
        )
          fail(403, "小镇不可用或邀请已失效");
        town = q.charter;
        break;
      }
      default:
        fail(400, "未知的小镇操作");
    }
    if (settle) {
      if (b.confirm !== true) fail(409, "请确认常住小镇");
      newIdentity = identity(b.identity);
    }
    return {
      town,
      p,
      accept() {
        if (make) p.charter = town;
        if (settle) {
          p.identity = newIdentity;
          const joined = Date.now();
          p.citizen = {
            town: town.id,
            joined,
            since: new Date(joined).toISOString().slice(0, 10),
          };
        }
        if (settle || (town.private && b.op === "visit")) {
          p.invites = inbox(p).filter((i) => i.id !== town.id);
          commit();
        }
      },
    };
  }
  return { handle, travel, card };
}
