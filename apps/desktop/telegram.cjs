// Reach your Zero bots from your phone through your own Telegram bot (official Bot API, long polling).
// You create the Telegram bot with @BotFather and paste its token; Zero pairs with exactly one chat (you send
// "/start <code>"), and ignores every other chat. The token stays in ~/.zero/telegram.json, never in the page.
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");

const FILE = path.join(os.homedir(), ".zero", "telegram.json");
const load = () => { try { return JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { return {}; } };
const save = (c) => { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(c, null, 2)); };
let cfg = load();
let polling = false, stopFlag = false, offset = 0, onMessage = () => {}, onStatus = () => {};

async function api(method, body) {
  if (!cfg.token) throw new Error("No Telegram token.");
  const r = await fetch(`https://api.telegram.org/bot${cfg.token}/${method}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}), signal: AbortSignal.timeout(40000) });
  const j = await r.json();
  if (!j.ok) throw new Error(j.description || "Telegram error");
  return j.result;
}

function status() { return { connected: Boolean(cfg.token), paired: Boolean(cfg.chatId), botName: cfg.botName || "", code: cfg.chatId ? "" : cfg.code || "", polling }; }

/** Save a token from @BotFather, check it, and start listening. */
async function connect(token) {
  cfg = { token: String(token || "").trim() };
  try {
    const me = await api("getMe");
    cfg.botName = me.username; cfg.code = String(crypto.randomInt(100000, 999999));
    save(cfg); start();
    return status();
  } catch (e) { cfg = {}; save(cfg); return { ...status(), error: String(e.message) }; }
}
function disconnect() { stopFlag = true; cfg = {}; save(cfg); onStatus(status()); return status(); }

/** Send a message to the paired chat (Telegram caps messages at 4096 characters). */
async function send(text) {
  if (!cfg.token || !cfg.chatId) return { ok: false };
  const t = String(text || "").trim();
  for (let i = 0; i < Math.min(t.length, 12000); i += 3900) await api("sendMessage", { chat_id: cfg.chatId, text: t.slice(i, i + 3900), disable_web_page_preview: true });
  return { ok: true };
}

async function loop() {
  polling = true; stopFlag = false; onStatus(status());
  while (!stopFlag && cfg.token) {
    try {
      const ups = await api("getUpdates", { offset, timeout: 25, allowed_updates: ["message"] });
      for (const u of ups) {
        offset = u.update_id + 1;
        const m = u.message; if (!m?.text) continue;
        const chat = m.chat.id, text = m.text.trim();
        if (!cfg.chatId) {
          // Pairing: only someone who can see the code in Zero can claim this bot.
          if (text === `/start ${cfg.code}` || text === cfg.code) { cfg.chatId = chat; cfg.user = m.from?.first_name || ""; delete cfg.code; save(cfg); onStatus(status()); await api("sendMessage", { chat_id: chat, text: "Connected to Zero. Message a bot by name, e.g. \"Scout: find me…\". /bots lists them." }); }
          else await api("sendMessage", { chat_id: chat, text: "Send the pairing code shown in Zero (Bots → Telegram)." });
          continue;
        }
        if (chat !== cfg.chatId) continue; // everyone else is ignored
        onMessage({ text, from: m.from?.first_name || "" });
      }
    } catch (e) {
      if (/Unauthorized|Not Found/i.test(String(e.message))) { cfg = {}; save(cfg); onStatus({ ...status(), error: "The Telegram token stopped working." }); break; }
      await new Promise((r) => setTimeout(r, 5000));
    }
  }
  polling = false; onStatus(status());
}
function start() { if (!polling && cfg.token) void loop(); }
function init(handlers) { onMessage = handlers.onMessage || onMessage; onStatus = handlers.onStatus || onStatus; start(); }
function dispose() { stopFlag = true; }

module.exports = { init, status, connect, disconnect, send, dispose };
