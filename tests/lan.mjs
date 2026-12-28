import { strict as assert } from "node:assert";
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE || "playwright-core"
);
const root = process.env.ROOT || "http://127.0.0.1:18781/";
const html = await (await fetch(root + "pair")).text();
const invite = html.match(/<code>([^<]*)<\/code>/)[1];
assert(html.includes("<svg"));
const lan = new URL(invite).origin;
assert.equal((await fetch(lan)).status, 403);
assert.equal((await fetch(lan + "/assets/willow.glb")).status, 403);
const browser = await chromium.launch({
  headless: true,
  executablePath:
    process.env.FIONIA_CHROME ||
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  args: [
    "--enable-webgl",
    "--ignore-gpu-blocklist",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows",
  ],
});
const errors = [];
try {
  const make = async (url, width, height, touch = false) => {
    const p = await browser.newPage({
      viewport: { width, height },
      isMobile: touch,
      hasTouch: touch,
    });
    p.setDefaultTimeout(10000);
    p.on("response", (r) => {
      if (r.status() >= 400) console.log(r.status(), new URL(r.url()).pathname);
    });
    p.on("pageerror", (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 100));
    });
    await p.goto(url);
    await p.waitForFunction(() => window.FioniaDebug?.getRenderInfo()?.actors);
    if (await p.evaluate(() => FioniaDebug.getState().panel === "arrival"))
      await p.locator('[data-act="id:solo"]').click();
    return p;
  };
  const click = (p, k) =>
    p
      .locator('[data-act="' + k + '"]')
      .first()
      .click();
  const open = async (p) => {
    await p.locator('[data-panel="phone"]').click();
    await click(p, "friends");
  };
  const close = async (p) => {
    await p.locator("#close").click();
    if (await p.locator("#overlay.launcher").count())
      await p.locator("#close").click();
  };
  const [a, b] = await Promise.all([
    make(root, 1190, 780),
    make(invite, 412, 850, true),
  ]);
  assert.equal(b.url(), lan + "/");
  console.log("PASS desktop + touch rendering, QR invite and cookie gate");
  await open(a);
  await click(a, "create");
  await a.waitForFunction(() => FioniaDebug.getState().roomCode.length === 10);
  const room = await a.evaluate(() => FioniaDebug.getState().roomCode);
  await close(a);
  const weather = async (p) => {
    await p.locator('[data-panel="phone"]').click();
    await click(p, "weather");
  };
  const get = (p) => p.evaluate(() => FioniaDebug.getState());
  const aligned = async () => {
    const [a1, b1] = await Promise.all([get(a), get(b)]);
    assert.equal(a1.weather, b1.weather);
    assert.equal(a1.weatherAuto, b1.weatherAuto);
    assert(
      Math.abs(a1.minutes - b1.minutes) < 1.2,
      JSON.stringify([a1.minutes, b1.minutes]),
    );
  };
  await weather(a);
  await click(a, "weather:rain");
  await a.waitForFunction(() => FioniaDebug.getState().weather === "rain");
  await click(a, "hour:18.25");
  await a.waitForFunction(() => FioniaDebug.getState().minutes >= 1095);
  await open(b);
  await b.fill("#joinCode", room);
  await click(b, "join");
  for (const p of [a, b])
    await p.waitForFunction(
      () =>
        FioniaDebug.getState().remote === 1 &&
        FioniaDebug.getRenderInfo().actors === 2,
    );
  await close(b);
  await aligned();
  await weather(b);
  assert.equal(await b.locator('[data-act^="hour:"]').count(), 0);
  await close(b);
  console.log("PASS sunset and rain for a late joiner");
  const received = a.waitForResponse(async (res) => {
    if (!res.url().endsWith("/api/sync")) return false;
    const b = await res.json();
    return b.players?.some((x) => (x.player?.x ?? x.x) > 1.2);
  });
  await b.keyboard.down("d");
  await b.waitForFunction(() => FioniaDebug.getState().player.x > 1.35);
  await b.keyboard.up("d");
  await received;
  console.log("PASS create/join, real movement synchronization");
  await a.waitForTimeout(900);
  for (const [p, name] of [
    [a, "Mac"],
    [b, "Phone"],
  ])
    await p.screenshot({
      path: (process.env.SCREENSHOTS || ".") + "/RP-" + name + ".png",
    });
  await weather(a);
  await click(a, "weather:snow");
  await b.waitForFunction(() => FioniaDebug.getState().weather === "snow");
  await click(a, "hour:22");
  for (const p of [a, b])
    await p.waitForFunction(() => FioniaDebug.getState().panel === "bedtime");
  await aligned();
  await click(a, "headHome");
  await a.locator('[data-act^="flat:claim:"]').first().click();
  for (const p of [a, b])
    await p.waitForFunction(
      () =>
        FioniaDebug.getState().minutes >= 420 &&
        FioniaDebug.getState().minutes < 440,
      null,
      { timeout: 13000 },
    );
  await aligned();
  console.log("PASS host sleep and shared 07:00");
  if ((await get(b)).panel) await close(b);
  await b.locator('[data-panel="map"]').first().click();
  await click(b, "travel:home");
  await b.locator("#prompt").click();
  await b.waitForFunction(() => FioniaDebug.getState().zone === "lobby");
  await b.locator("#prompt").click();
  await click(b, "flat:visit:" + (await get(a)).unit);
  await b.waitForFunction(() => FioniaDebug.getState().zone === "home");
  assert(!(await get(b)).canEdit);
  await a.waitForResponse(
    async (r) =>
      r.url().endsWith("/api/sync") &&
      (await r.json()).players?.some((v) => v.visiting),
  );
  await open(a);
  await a.locator('[data-act^="permit:"]').first().click();
  await b.waitForFunction(() => FioniaDebug.getState().canEdit);
  await b.locator('[data-panel="build"]').click();
  await b.waitForFunction(() => FioniaDebug.getState().panel === "build");
  await close(a);
  await a.locator('[data-panel="map"]').click();
  await click(a, "travel:mall");
  await b.waitForFunction(() => FioniaDebug.getState().zone === "lobby");
  assert.equal((await get(b)).panel, null);
  assert(!(await get(b)).canEdit);
  console.log("PASS host departure terminates live visitor build panel");
  await open(b);
  await click(b, "leave");
  await a.waitForFunction(() => !FioniaDebug.getState().remote);
  assert.equal((await get(b)).weather, "sunny");
  assert((await get(b)).minutes >= 540);
  assert.deepEqual(errors, []);
  console.log("PASS guest permissions and leave");
} finally {
  await browser.close();
}
