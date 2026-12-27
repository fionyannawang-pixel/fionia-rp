import { strict as assert } from "node:assert";
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE || "playwright-core"
);
const root = "http://127.0.0.1:18781/";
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
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 100));
    });
    await p.goto(url);
    await p.waitForFunction(() => window.FioniaDebug?.getRenderInfo()?.actors);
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
  await open(a);
  await a.locator('[data-act^="permit:"]').first().click();
  await b.waitForFunction(() => FioniaDebug.getState().canEdit);
  await open(b);
  await click(b, "leave");
  await a.waitForFunction(() => !FioniaDebug.getState().remote);
  assert.deepEqual(errors, []);
  console.log("PASS guest permissions and leave");
} finally {
  await browser.close();
}
