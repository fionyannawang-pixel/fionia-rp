import { strict as assert } from "node:assert";
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE || "playwright-core"
);
const browser = await chromium.launch({
  executablePath:
    process.env.FIONIA_CHROME ||
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
  args: ["--enable-webgl", "--ignore-gpu-blocklist"],
});
const p = await browser.newPage({ viewport: { width: 1060, height: 700 } });
const errors = [];
p.on("pageerror", (e) => {
  errors.push(e.message);
  console.log(e.message);
});
p.setDefaultTimeout(6500);
const get = () => p.evaluate(() => FioniaDebug.getState());
const click = (k) =>
  p
    .locator('[data-act="' + k + '"]')
    .first()
    .click();
const shot = async (k) => {
  await p.waitForTimeout(290);
  await p.screenshot({
    path: (process.env.SCREENSHOTS || ".") + "/" + k + ".png",
  });
};
const wait = async (fn) => p.waitForFunction(fn);
const prompt = () => p.locator("#prompt").click();
const close = async () => {
  if ((await get()).panel) await p.locator("#close").click();
  if ((await get()).panel === "phone") await p.locator("#close").click();
};
const move = async (key, fn) => {
  await p.keyboard.down(key);
  try {
    await wait(fn);
  } finally {
    await p.keyboard.up(key);
  }
};
const go = async (k) => {
  await close();
  await p.locator("[data-panel=map]").click();
  await click("travel:" + k);
  await wait(() => FioniaDebug.getState().interact?.includes("进入"));
  if (["clinic", "mall"].includes(k)) await shot(k + "-door");
  await prompt();
  await wait(() => FioniaDebug.getState().zone !== "town");
  if (k === "home") return;
  await move("w", () => FioniaDebug.getState().player.z < -0.94);
  await prompt();
  console.log(k, (await get()).panel);
};
try {
  await p.goto(process.env.ROOT || "http://127.0.0.1:18781/");
  await wait(() => window.FioniaDebug?.getRenderInfo().actors);
  if (await p.evaluate(() => FioniaDebug.getState().panel === "arrival"))
    await p.locator('[data-act="id:solo"]').click();
  await go("home");
  await shot("reception");
  await prompt();
  await click("flat:claim:103");
  assert.equal((await get()).flat, 103);
  await prompt();
  await prompt();
  await click("flat:enter:103");
  assert.equal((await get()).zone, "home");
  console.log("PASS desk and return");
  await go("mall");
  await click("life:shop");
  await click("life:buy:mall:1");
  await click("satchel");
  await click("life:eat:mall:1");
  assert.equal((await get()).stars, 986);
  await go("school");
  await click("life:campus");
  await click("life:study:0:0");
  assert.equal((await get()).life.lesson, 1);
  await close();
  await p.locator("[data-panel=phone]").click();
  await click("jobs");
  await click("duty:take:teacher");
  for (const n of [1, 0, 2]) await click("life:answer:" + n);
  await click("life:ready");
  for (const n of [1, 2]) await click("life:answer:" + n);
  assert((await get()).life.hired.includes("teacher"));
  await click("life:ready");
  await wait(() => FioniaDebug.getState().panel === "shift");
  await close();
  await p.locator("#workSlip").click();
  await click("duty:cancel");
  console.log("PASS shop, school, teacher");
  await go("clinic");
  await click("life:clinicdesk");
  await click("life:sick:stars");
  await click("life:ticket");
  await wait(() => FioniaDebug.getState().services.visit?.stage === "exam");
  await shot("ticket");
  await close();
  await move("a", () => FioniaDebug.getState().player.x < -2.4);
  await prompt();
  await click("life:check:stars");
  await click("life:ward");
  await shot("ward");
  await move("w", () => FioniaDebug.getState().player.z < -0.42);
  await move("d", () => FioniaDebug.getState().player.x > 2.45);
  await prompt();
  await wait(() => FioniaDebug.getState().services.visit?.resting);
  await shot("bed");
  await p.locator("#visitSlip").click();
  assert.equal((await get()).life.visits, 1);
  console.log("PASS medical visit and ward discharge");
  assert.deepEqual(errors, []);
} catch (e) {
  console.log(
    await get().then((x) => [
      x.player,
      x.zone,
      x.panel,
      x.interact,
      x.life,
      x.services,
    ]),
  );
  await shot("failed");
  throw e;
} finally {
  await browser.close();
}
