import { spawn } from "node:child_process";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdir, mkdtemp, readFile, rm, writeFile, copyFile } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const execFileAsync = promisify(execFile);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const htmlPath = path.join(root, "scripts/auth-promo.html");
const outputDir = path.join(root, "client/public/videos");
const videoPath = path.join(outputDir, "trafficflow-auth-promo.mp4");
const posterPath = path.join(outputDir, "trafficflow-auth-promo-poster.jpg");
const width = 1280;
const height = 720;
const fps = 30;
const duration = 12;
const frameCount = fps * duration;
const chromiumPath = process.env.CHROME_BIN || "/usr/bin/chromium";

function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
async function waitForFile(filePath, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try { return await readFile(filePath, "utf8"); } catch { await sleep(100); }
  }
  throw new Error(`Timed out waiting for ${filePath}`);
}
async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`DevTools HTTP ${response.status} for ${url}`);
  return response.json();
}

const tempDir = await mkdtemp(path.join(os.tmpdir(), "trafficflow-promo-"));
const profileDir = path.join(tempDir, "profile");
const framesDir = path.join(tempDir, "frames");
await mkdir(profileDir, { recursive: true });
await mkdir(framesDir, { recursive: true });
await mkdir(outputDir, { recursive: true });

let chrome;
let socket;
try {
  chrome = spawn(chromiumPath, [
    "--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage",
    "--hide-scrollbars", "--force-device-scale-factor=1", "--remote-debugging-port=0",
    "--remote-allow-origins=*", `--user-data-dir=${profileDir}`,
    `--window-size=${width},${height}`, `file://${htmlPath}`,
  ], { stdio: "ignore" });

  const portFile = path.join(profileDir, "DevToolsActivePort");
  const activePort = Number((await waitForFile(portFile)).split("\n")[0]);
  const targets = await getJson(`http://127.0.0.1:${activePort}/json/list`);
  const page = targets.find(target => target.type === "page" && target.url.startsWith("file://"));
  if (!page?.webSocketDebuggerUrl) throw new Error("Chromium did not expose a page target.");

  socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });

  let commandId = 0;
  const pending = new Map();
  socket.addEventListener("message", event => {
    const message = JSON.parse(String(event.data));
    if (!message.id) return;
    const entry = pending.get(message.id);
    if (!entry) return;
    pending.delete(message.id);
    if (message.error) entry.reject(new Error(message.error.message));
    else entry.resolve(message.result);
  });
  function send(method, params = {}) {
    const id = ++commandId;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
  }

  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
  await send("Runtime.evaluate", {
    expression: "Promise.all([document.fonts.ready, ...[...document.images].map(image => image.decode().catch(() => null))]).then(() => true)",
    awaitPromise: true,
  });

  for (let frame = 0; frame < frameCount; frame += 1) {
    const time = frame / fps;
    await send("Runtime.evaluate", { expression: `window.setFrameTime(${time.toFixed(5)})` });
    const capture = await send("Page.captureScreenshot", { format: "jpeg", quality: 90, fromSurface: true, captureBeyondViewport: true });
    await writeFile(path.join(framesDir, `frame-${String(frame).padStart(4, "0")}.jpg`), Buffer.from(capture.data, "base64"));
    if ((frame + 1) % 60 === 0) console.log(`Rendered ${frame + 1}/${frameCount} frames`);
  }

  await copyFile(path.join(framesDir, "frame-0045.jpg"), posterPath);
  await execFileAsync("ffmpeg", [
    "-hide_banner", "-loglevel", "error", "-y", "-framerate", String(fps),
    "-i", path.join(framesDir, "frame-%04d.jpg"), "-frames:v", String(frameCount),
    "-c:v", "libx264", "-preset", "medium", "-crf", "22", "-pix_fmt", "yuv420p",
    "-movflags", "+faststart", "-an", videoPath,
  ]);

  const { stdout } = await execFileAsync("ffprobe", [
    "-v", "error", "-show_entries", "format=duration:stream=codec_name,width,height,r_frame_rate,codec_type",
    "-of", "json", videoPath,
  ]);
  const probe = JSON.parse(stdout);
  const stream = probe.streams?.find(item => item.codec_type === "video");
  const seconds = Number(probe.format?.duration);
  if (!stream || stream.codec_name !== "h264" || stream.width !== width || stream.height !== height || Math.abs(seconds - duration) > 0.06) {
    throw new Error(`Unexpected output properties: ${stdout}`);
  }
  if (probe.streams.some(item => item.codec_type === "audio")) throw new Error("The promotional video must remain silent.");
  console.log(`Created ${videoPath} (${width}x${height}, ${fps} fps, ${seconds.toFixed(2)} s, silent H.264).`);
} finally {
  if (socket && socket.readyState < WebSocket.CLOSING) socket.close();
  if (chrome && chrome.exitCode === null) {
    const exited = new Promise(resolve => chrome.once("exit", resolve));
    chrome.kill("SIGTERM");
    await Promise.race([exited, sleep(3000)]);
    if (chrome.exitCode === null) chrome.kill("SIGKILL");
  }
  await rm(tempDir, { recursive: true, force: true });
}
