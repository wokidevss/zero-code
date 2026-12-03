// Starts the Vite dev server (or reuses one on :5273), then launches Electron against it.
import { spawn } from "node:child_process";
import net from "node:net";

const PORT = 5273;
const URL = `http://localhost:${PORT}`;
const isUp = () => new Promise((res) => { const s = net.connect(PORT, "localhost", () => { s.end(); res(true); }); s.on("error", () => res(false)); });
const sh = process.platform === "win32";

let vite;
if (!(await isUp())) {
  vite = spawn("pnpm", ["--filter", "@zero/web", "dev"], { stdio: "inherit", shell: sh });
  while (!(await isUp())) await new Promise((r) => setTimeout(r, 250));
}
const electron = spawn("pnpm", ["exec", "electron", "."], { stdio: "inherit", shell: sh, env: { ...process.env, ZERO_DEV_URL: URL } });
electron.on("exit", (code) => { vite?.kill(); process.exit(code ?? 0); });
