// API keys the user chooses to give Zero, encrypted with the OS keychain (Electron safeStorage).
// Values never go back to the renderer; agents receive them only as environment variables.
const { safeStorage } = require("electron");
const fs = require("node:fs");
const path = require("node:path");

const ENV = {
  claude: ["ANTHROPIC_API_KEY"],
  codex: ["OPENAI_API_KEY", "CODEX_API_KEY"],
  gemini: ["GEMINI_API_KEY"],
  opencode: ["OPENROUTER_API_KEY"],
  openai: ["OPENAI_API_KEY"],
};

function createKeys(userData) {
  const file = path.join(userData, "zero-keys.json");
  let data = {};
  try { data = JSON.parse(fs.readFileSync(file, "utf8")); } catch { /* none yet */ }
  const save = () => fs.writeFileSync(file, JSON.stringify(data));
  const get = (id) => {
    const v = data[id]?.v;
    if (!v) return null;
    try { return safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(Buffer.from(v, "base64")) : Buffer.from(v, "base64").toString(); } catch { return null; }
  };
  return {
    set(id, key) {
      if (!key) { delete data[id]; save(); return; }
      const enc = safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(key) : Buffer.from(key);
      data[id] = { v: enc.toString("base64"), last4: key.slice(-4), at: Date.now() };
      save();
    },
    status() { return Object.fromEntries(Object.entries(data).map(([k, x]) => [k, { last4: x.last4, at: x.at }])); },
    get,
    /** Env vars for an agent run: only when the user chose the API-key method for that agent. */
    envFor(agent, method) {
      if (method !== "apikey") return {};
      const key = get(agent);
      if (!key) return {};
      return Object.fromEntries((ENV[agent] ?? []).map((n) => [n, key]));
    },
  };
}

async function generateImage(apiKey, prompt, size = "1536x1024") {
  const r = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model: "gpt-image-1", prompt, size, n: 1 }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error?.message || `Image API ${r.status}`);
  return `data:image/png;base64,${j.data[0].b64_json}`;
}

module.exports = { createKeys, generateImage };
