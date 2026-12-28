// A short-lived, private test session. No router changes and no public listener.
import http from "node:http";
import os from "node:os";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { execFileSync, spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { once } from "node:events";

const localPort = Number(process.env.FIONIA_TEST_PORT || 18781);
const local = "127.0.0.1:" + localPort;
const device = execFileSync("/sbin/route", ["-n", "get", "default"], {
  encoding: "utf8",
}).match(/interface:\s+(en\d+)/)?.[1];
const lan = () =>
  os
    .networkInterfaces()
    [device]?.find((v) => v.family === "IPv4" && !v.internal);
const nic = lan();
if (
  !nic ||
  !/^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(nic.address)
)
  throw new Error(
    "请让 Mac 和另一台设备连接同一个受信任的家庭 Wi-Fi，再双击启动。",
  );
const site = nic.address + ":" + localPort;
const pass = randomBytes(12).toString("hex");
const invite = "http://" + site + "/enter/" + pass;
const end = Date.now() + 2 * 60 * 60 * 1000;
const localURL = "http://" + local + "/pair";
const ipv4 = (s) => s.split(".").reduce((v, n) => (v << 8) | Number(n), 0);
const localNet = ipv4(nic.address) & ipv4(nic.netmask);
function qr() {
  try {
    const lib = join(
      dirname(process.execPath),
      "../lib/node_modules/npm/node_modules/qrcode-terminal/vendor/QRCode",
    );
    const require = createRequire(import.meta.url);
    const Code = require(lib);
    const matrix = new Code(-1, require(join(lib, "QRErrorCorrectLevel")).M);
    matrix.addData(invite);
    matrix.make();
    const n = matrix.getModuleCount() + 8;
    const rows = matrix.modules
      .map((row, y) =>
        row
          .map((on, x) =>
            on ? "M" + (x + 4) + " " + (y + 4) + "h1v1h-1z" : "",
          )
          .join(""),
      )
      .join("");
    return (
      '<svg role="img" aria-label="手机扫码进入" viewBox="0 0 ' +
      n +
      " " +
      n +
      '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path d="' +
      rows +
      '" fill="#143f39"/></svg>'
    );
  } catch {
    return "";
  }
}
const code = qr();
const page = `<!doctype html><html lang="zh"><meta charset="utf-8"><title>FIONIA · 私人联机</title>
<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,">
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;background:#dfede1;color:#234b40;display:grid;place-items:center;padding:20px;font:16px/1.65 system-ui,sans-serif}
main{width:min(100%,580px);background:#fffaf0;border-radius:30px;padding:30px;text-align:center;box-shadow:0 16px 55px #17433316}
header{color:#aa5242;font-weight:800;letter-spacing:.19em;font-size:14px}h1{font-size:26px;margin:9px auto}p{margin:7px auto}svg{width:210px;max-width:100%;display:block;margin:14px auto}
a{display:block;width:fit-content;background:#295845;color:white;border-radius:28px;padding:11px 30px;text-decoration:none;font-weight:700;margin:18px auto}small{display:block;color:#587368;margin-top:14px}code{font:13px/1.6 monospace;user-select:all;overflow-wrap:anywhere}
</style>
<main><header>✿　FIONIA　/　RP</header><h1>两台设备，一起逛 Fioni</h1>
<p>在 Mac 上进入游戏，打开游戏里的手机。<br>点「好友房间」→「创建私人房间」。</p>
<a href="/" target="_blank" rel="noopener">在这台 Mac 上玩 ↗</a>
<p>另一台设备连同一 Wi-Fi，${code ? "用相机扫码" : "在浏览器输入下方地址"}。</p>
${code}<code>${invite}</code>
<p>打开「好友房间」，输入刚才的房间码，点「加入房间」。</p>
<small>仅供受信任的家庭网络使用 · 请勿转发二维码<br>请让 Mac 保持唤醒。入口将于 ${new Date(end).toLocaleTimeString("zh-CN", { hour12: false })} 关闭。<br>关闭启动终端或按 Control + C 可提前结束。</small></main></html>`;
const no = (res, msg = "仅限邀请进入，请在 Mac 上打开配对页重新扫码。") => {
  res.writeHead(403, {
    "Content-Type": "text/plain;charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(msg);
};
process.env.PORT = String(localPort);
delete process.env.FIONIA_SAVE_URL;
delete process.env.FIONIA_SAVE_TOKEN;
const { server, serveGame } = await import("./server.mjs");
if (!server.listening) await once(server, "listening");
server.removeListener("request", serveGame);
server.on("request", (req, res) => {
  if (req.headers.host !== local) return no(res);
  if (req.url !== "/pair") return serveGame(req, res);
  res.writeHead(200, {
    "Content-Type": "text/html;charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Security-Policy":
      "default-src 'none';style-src 'unsafe-inline';img-src data:;frame-ancestors 'none'",
    "Referrer-Policy": "no-referrer",
  });
  res.end(page);
});
const bridge = http.createServer((req, res) => {
  if (
    req.headers.host !== site ||
    Date.now() >= end ||
    (ipv4(req.socket.remoteAddress) & ipv4(nic.netmask)) !== localNet
  )
    return no(res);
  if (req.method === "GET" && req.url === "/enter/" + pass) {
    res.writeHead(303, {
      "Set-Cookie":
        "fioniarp=" + pass + "; HttpOnly; SameSite=Lax; Path=/; Max-Age=7200",
      Location: "/",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    });
    return res.end();
  }
  if (!req.headers.cookie?.split(/;\s*/).includes("fioniarp=" + pass))
    return no(res);
  if (req.method === "POST" && req.headers.origin !== "http://" + site)
    return no(res);
  return serveGame(req, res);
});
bridge.listen(localPort, nic.address);
await once(bridge, "listening");
console.log("FIONIA 私人联机 · " + localURL + " · Control + C 停止");
if (!process.env.FIONIA_TEST)
  spawn("/usr/bin/open", [localURL], { stdio: "ignore" }).unref();
setInterval(() => {
  const current = lan();
  if (
    Date.now() >= end ||
    current?.address !== nic.address ||
    current?.netmask !== nic.netmask
  )
    process.exit(0);
}, 5000).unref();
