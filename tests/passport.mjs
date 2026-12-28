import { strict as assert } from "node:assert";
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE || "playwright-core"
);
const browser = await chromium.launch({
  executablePath:
    process.env.FIONIA_CHROME ||
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
  args: [
    "--enable-webgl",
    "--ignore-gpu-blocklist",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows",
  ],
});
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const dir = await mkdtemp(join(tmpdir(), "fionia-v12-")),
  port = "18792";
let proc;
const start = async () => {
  proc = spawn(
    process.execPath,
    [fileURLToPath(new URL("../server.mjs", import.meta.url))],
    {
      env: {
        ...process.env,
        FIONIA_SAVE_TOKEN: "",
        FIONIA_SAVE_URL: "",
        PORT: port,
        FIONIA_STORE: dir,
      },
      stdio: ["ignore", "pipe", "inherit"],
    },
  );
  await once(proc.stdout, "data");
};
const stop = async () => {
  if (proc?.exitCode === null && !proc.killed) {
    proc.kill();
    await once(proc, "exit");
  }
};
const errors = [];
const click = (p, k) =>
  p
    .locator('[data-act="' + k + '"]')
    .first()
    .click();
const get = (p) => p.evaluate(() => FioniaDebug.getState());
const shot = async (p, label) => {
  await p.waitForTimeout(260);
  await p.screenshot({
    path: (process.env.SCREENSHOTS || ".") + "/" + label + ".png",
  });
};
const app = async (p, id) => {
  await p.locator('[data-panel="phone"]').click();
  await click(p, id);
};
const close = async (p) => {
  await p.locator("#close").click();
  if ((await get(p)).panel === "phone") await p.locator("#close").click();
};
const make = async (mobile = false) => {
  const p = await browser.newPage({
    viewport: mobile
      ? { width: 390, height: 844 }
      : { width: 1110, height: 760 },
    hasTouch: mobile,
    isMobile: mobile,
  });
  p.setDefaultTimeout(9000);
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  await p.goto("http://127.0.0.1:" + port + "/");
  await p.waitForFunction(() => window.FioniaDebug?.getRenderInfo().actors);
  await p.locator('[data-act="id:create"]').waitFor();
  return p;
};
const settled = (p, role) =>
  p.waitForFunction(
    (r) =>
      FioniaDebug.getState().town?.self.role === r &&
      !FioniaDebug.getState().panel,
    role,
  );
const create = async (p, name, priv, nick) => {
  await click(p, "id:create");
  await p.fill("#idTown", name);
  await p.selectOption("#idPrivacy", priv);
  await click(p, "id:new");
  await p.fill("#idNick", nick);
  await click(p, "id:save");
  await settled(p, "mayor");
};
let a, b;
try {
  await start();
  a = await make();
  b = await make(true);
  await shot(a, "welcome");
  await create(a, "风铃岛", "private", "铃兰");
  await click(b, "id:inbox");
  const number = await b.locator("#idNumber").textContent();
  await app(a, "passport");
  await click(a, "id:send");
  await a.fill("#idTo", number);
  await click(a, "id:deliver");
  await a.locator('[data-act="id:send"]').waitFor();
  await close(a);
  await click(b, "id:inbox");
  await b.locator('[data-act^="id:go:"]').click();
  await b.fill("#idNick", "小梨");
  await b.selectOption("#idSex", "girl");
  await click(b, "id:quiz");
  for (let i = 0; i < 12; i++)
    await click(b, "id:pick:" + [1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1][i]);
  await click(b, "id:use");
  assert.equal(await b.inputValue("#idMbti"), "INFP");
  await click(b, "id:save");
  await settled(b, "council");
  const since = (await get(b)).town.self.since;
  await app(b, "passport");
  await b.locator(".townCard").waitFor();
  await shot(b, "town-id");
  await click(b, "id:edit");
  await b.fill("#idNick", "梨花");
  await b.selectOption("#idMbti", "ENFP");
  await b.selectOption("#idSex", "other");
  await click(b, "id:save");
  await b.locator(".townCard").waitFor();
  await a.waitForFunction(
    () => FioniaDebug.getState().cards[0]?.name === "梨花",
  );
  assert.equal((await get(a)).cards[0].since, since);
  assert.equal((await get(a)).cards[0].mbti, "ENFP");
  await app(a, "friends");
  await a.locator('[data-act^="id:view:"]').click();
  assert.match(await a.locator(".townCard").textContent(), /梨花/);
  await close(a);
  console.log(
    "PASS private invited council, quiz, name and card sync on desktop + touch",
  );
  await b.reload();
  await click(b, "id:home");
  await settled(b, "council");
  assert.equal((await get(b)).town.self.since, since);
  const erase = async (p) => {
    await app(p, "settings");
    await click(p, "eraseSave");
    await p.fill("#idConfirm", "NO");
    await click(p, "id:erase");
    await p.waitForFunction(() =>
      document.getElementById("idAlert")?.textContent.includes("RESET"),
    );
    await p.fill("#idConfirm", "RESET");
    await click(p, "id:erase");
    await p.locator('[data-act="id:create"]').waitFor();
  };
  await erase(b);
  await create(b, "海盐镇", "public", "海星");
  await app(a, "passport");
  await a.locator('[data-act^="id:go:"]').click();
  await a.locator('[data-act^="id:visit:"]').click();
  await settled(a, "visitor");
  await b.waitForFunction(
    () => FioniaDebug.getState().cards[0]?.role === "visitor",
  );
  await app(a, "passport");
  await a.locator(".townCard").waitFor();
  await shot(a, "visit");
  assert.equal(await a.locator('[data-act="id:create"]').count(), 0);
  await click(a, "id:home");
  await settled(a, "mayor");
  assert.equal((await get(a)).town.name, "风铃岛");
  await erase(a);
  await a.locator('[data-act^="id:go:"]').click();
  await a.fill("#idNick", "星星");
  await click(a, "id:save");
  await settled(a, "council");
  assert.equal((await get(a)).town.name, "海盐镇");
  assert.deepEqual(errors, []);
  console.log(
    "PASS reload, confirmation guard, reset, public town, visible tourist, return home, resettle as council",
  );
} catch (e) {
  for (const [p, k] of [
    [a, "desktop"],
    [b, "mobile"],
  ])
    if (p) {
      console.log((await p.locator("#panelBody").textContent()).slice(0, 340));
      await shot(p, "error-" + k);
    }
  throw e;
} finally {
  await browser.close();
  await stop();
  await rm(dir, { recursive: true, force: true });
}
