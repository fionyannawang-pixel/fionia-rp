// Browser regression on an isolated project path. No real player or cloud traffic.
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE || "playwright-core"
);
const browser = await chromium.launch({
  executablePath:
    process.env.FIONIA_CHROME ||
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  args: ["--enable-webgl", "--ignore-gpu-blocklist"],
});
const root = new URL("../", import.meta.url);
const base = "https://fionia-test.github.io/fionia-rp/";
const live = "https://orange-couscous-96qrr99p794jh94xp-8080.app.github.dev/";
const errors = [],
  apiCalls = [],
  probes = [];
const p = await browser.newPage({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});
p.setDefaultTimeout(12000);
p.on("pageerror", (e) => errors.push(e.message));
let ready = false,
  response = "html";
const click = (k) =>
  p
    .locator('[data-act="' + k + '"]')
    .first()
    .click();
const shot = async (name) => {
  if (process.env.SCREENSHOTS)
    await p.screenshot({ path: process.env.SCREENSHOTS + "/" + name + ".png" });
};
const loaded = () =>
  p.waitForFunction(() => window.FioniaDebug?.getRenderInfo().actors);
await p.context().route("https://**/*", async (r) => {
  const req = r.request(),
    url = req.url();
  if (url === live + "status") {
    probes.push([req.method(), req.postData(), req.headers().referer]);
    return r.fulfill({
      headers: { "access-control-allow-origin": new URL(base).origin },
      status: ready ? 200 : 404,
      contentType: ready ? "application/json" : "text/html",
      body: ready ? '{"service":"fionia-rp"}' : "<html>Not found</html>",
    });
  }
  if (url.includes("/api/")) {
    apiCalls.push(url);
    if (response === "html")
      return r.fulfill({
        status: 405,
        contentType: "text/html",
        body: "<html>Not allowed</html>",
      });
    if (response === "malformed")
      return r.fulfill({
        status: 200,
        contentType: "application/json",
        body: "<html>Proxy</html>",
      });
    return r.fulfill({ json: { public: [] } });
  }
  const urlBase = [base, live].find((a) => url.startsWith(a));
  if (!urlBase) {
    errors.push(url);
    return r.abort();
  }
  const asset = url.slice(urlBase.length) || "index.html";
  return r.fulfill({ path: fileURLToPath(new URL(asset, root)) });
});
try {
  await p.goto(base);
  await loaded();
  await p.locator("#rpGate [data-act='id:refresh']").waitFor();
  assert.match(await p.locator("#rpNote").innerText(), /休眠/);
  await shot("pages-asleep");
  ready = true;
  await click("id:refresh");
  const link = p.locator("#rpGate a");
  await link.waitFor();
  assert.equal(await link.getAttribute("href"), live);
  assert.match(await link.getAttribute("rel"), /noopener/);
  await shot("pages-mobile");
  await click("id:solo");
  await p.locator('[data-panel="phone"]').click();
  await click("passport");
  await click("id:edit");
  await p.fill("#idNick", "雏菊");
  await click("id:save");
  await p.locator(".townCard").waitFor();
  await click("friends");
  await link.waitFor();
  await p.setViewportSize({ width: 1110, height: 760 });
  await p.reload();
  await loaded();
  await link.waitFor();
  await shot("pages-desktop");
  await click("id:solo");
  await p.locator('[data-panel="phone"]').click();
  await click("passport");
  await p.locator(".townCard").waitFor();
  assert.match(await p.locator(".townCard").innerText(), /雏菊/);
  await p.locator("#close").click();
  await click("friends");
  await link.waitFor();
  assert.deepEqual(apiCalls, []);
  assert.ok(probes.length >= 4);
  for (const req of probes) assert.deepEqual(req, ["GET", null, undefined]);
  console.log(
    "PASS Pages: phone, offline fallback, retry, separate local ID, no API traffic",
  );
  const [game] = await Promise.all([p.waitForEvent("popup"), link.click()]);
  game.on("pageerror", (e) => errors.push(e.message));
  await game.locator('[data-act="id:refresh"]').waitFor();
  assert.equal(game.url(), live);
  assert.match(await game.locator("#panelBody").innerText(), /暂时连不上/);
  assert.deepEqual(apiCalls, [live + "api/directory"]);
  response = "malformed";
  await game.locator('[data-act="id:refresh"]').click();
  await game.getByText(/暂时连不上/).waitFor();
  response = "ok";
  await game.locator('[data-act="id:refresh"]').click();
  await game.locator('[data-act="id:create"]').waitFor();
  assert.equal(apiCalls.length, 3);
  await game.close();
  assert.deepEqual(errors, []);
  console.log("PASS Server tab: 405 HTML, broken JSON, retry to real town UI");
} finally {
  await browser.close();
}
