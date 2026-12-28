// One permanent lease per save. Visits and short-term grants never leave this RP session.
export function apartments(db, fail, commit) {
  const units = new Set(
    Object.values(db.profiles)
      .map((p) => p.unit)
      .filter(Boolean),
  );
  function leaveFlat(r, m) {
    if (!m?.flat) return;
    const owner = m.flat;
    m.flat = null;
    owner.helpers?.delete(m);
    if (owner === m) {
      for (const guest of r.members.values())
        if (guest.flat === m) leaveFlat(r, guest);
      m.helpers.clear();
      m.buildRev++;
    }
    if (m.player?.zone === "home")
      Object.assign(m.player, {
        zone: "lobby",
        x: 0,
        z: 1,
        seat: null,
        act: "",
      });
  }
  function housing(r, m) {
    const p = db.profiles[m.key],
      people = [...r.members.values()];
    const home = (v) =>
      v &&
      v.flat === v &&
      v.player?.zone === "home" &&
      Date.now() - v.last < 12000 &&
      !p.blocked.includes(v.key) &&
      !db.profiles[v.key].blocked.includes(m.key);
    const canHelp = (v, guest) =>
      v?.helpers?.has(guest) ||
      db.profiles[v.key].residents?.some((x) => x.key === guest.key);
    function verify() {
      if (m.flat && !home(m.flat)) leaveFlat(r, m);
      return m.flat;
    }
    function view() {
      const v = verify(),
        unit = v && db.profiles[v.key];
      const directory =
        m.player?.zone === "lobby"
          ? {
              taken: [...units],
              here: people
                .filter(home)
                .map((u) => ({ unit: db.profiles[u.key].unit, id: u.id })),
            }
          : null;
      return {
        directory,
        flat: unit?.unit || null,
        editor: !!v && (v === m || !!canHelp(v, m)),
        home: unit?.furniture || [],
        buildRev: v?.buildRev ?? -1,
      };
    }
    function enter(b) {
      if (
        m.player?.zone !== "lobby" ||
        Math.hypot(m.player.x, m.player.z - 0.1) > 2.15
      )
        fail(409, "请先到公寓前台");
      const unit = b.unit;
      let v = m;
      if (b.op === "claim") {
        if (
          p.unit ||
          !Number.isSafeInteger(unit) ||
          unit < 101 ||
          unit > 112 + units.size ||
          units.has(unit)
        )
          fail(409, "房间已有人入住，或你已有住处");
        p.unit = unit;
        units.add(unit);
        p.revision++;
        commit();
      } else if (b.op === "visit") {
        v = people.find((u) => home(u) && db.profiles[u.key].unit === unit);
        if (!v || v === m) fail(409, "住户不在家，暂时无法串门");
      } else if (b.op !== "enter" || !p.unit || p.unit !== unit)
        fail(403, "请先选择自己的房间");
      m.flat = v;
      Object.assign(m.player, {
        zone: "home",
        x: 0,
        z: 3.1,
        seat: null,
        act: "",
      });
      return { ...view(), unit: p.unit };
    }
    return { enter, view, verify, canHelp };
  }
  return { leaveFlat, housing };
}
