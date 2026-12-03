// Swap placeholder photos for generated ones.
// Put each image in designs/assets/ named after its slot (e.g. globi-stay-2.jpg, pipewell-peaks.png),
// then run:  node designs/assets/apply.mjs
// Every <img data-asset="name"> in designs/ whose file exists gets its src pointed at it. Missing files are listed.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const assets = path.dirname(fileURLToPath(import.meta.url));
const designs = path.dirname(assets);
const exts = [".webp", ".jpg", ".jpeg", ".png", ".avif"];
const find = (name) => exts.map((e) => name + e).find((f) => fs.existsSync(path.join(assets, f)));
const pages = [];
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
  const p = path.join(d, e.name);
  if (e.isDirectory() && e.name !== "assets") walk(p); else if (e.name.endsWith(".html")) pages.push(p);
});
walk(designs);

const missing = new Set();
let swapped = 0;
for (const page of pages) {
  const html = fs.readFileSync(page, "utf8");
  const out = html.replace(/<img\b[^>]*\bdata-asset="([^"]+)"[^>]*>/g, (tag, name) => {
    const file = find(name);
    if (!file) { missing.add(name); return tag; }
    const rel = path.relative(path.dirname(page), path.join(assets, file)).split(path.sep).join("/");
    swapped++;
    return tag.replace(/\ssrc="[^"]*"/, ` src="${rel}"`).replace(/\scrossorigin="anonymous"/, "");
  });
  if (out !== html) fs.writeFileSync(page, out);
}
console.log(`swapped ${swapped} image(s)`);
if (missing.size) console.log("still using placeholders:", [...missing].sort().join(", "));
