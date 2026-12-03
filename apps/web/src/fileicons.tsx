/* File and folder icons from Material Icon Theme (MIT), the set VS Code users know. */
import ts from "material-icon-theme/icons/typescript.svg?raw";
import tsx from "material-icon-theme/icons/react_ts.svg?raw";
import js from "material-icon-theme/icons/javascript.svg?raw";
import jsx from "material-icon-theme/icons/react.svg?raw";
import json from "material-icon-theme/icons/json.svg?raw";
import css from "material-icon-theme/icons/css.svg?raw";
import html from "material-icon-theme/icons/html.svg?raw";
import md from "material-icon-theme/icons/markdown.svg?raw";
import readme from "material-icon-theme/icons/readme.svg?raw";
import py from "material-icon-theme/icons/python.svg?raw";
import rs from "material-icon-theme/icons/rust.svg?raw";
import go from "material-icon-theme/icons/go.svg?raw";
import yaml from "material-icon-theme/icons/yaml.svg?raw";
import svg from "material-icon-theme/icons/svg.svg?raw";
import image from "material-icon-theme/icons/image.svg?raw";
import nodejs from "material-icon-theme/icons/nodejs.svg?raw";
import git from "material-icon-theme/icons/git.svg?raw";
import tune from "material-icon-theme/icons/tune.svg?raw";
import lock from "material-icon-theme/icons/lock.svg?raw";
import table from "material-icon-theme/icons/table.svg?raw";
import word from "material-icon-theme/icons/word.svg?raw";
import pdf from "material-icon-theme/icons/pdf.svg?raw";
import doc from "material-icon-theme/icons/document.svg?raw";
import shell from "material-icon-theme/icons/console.svg?raw";
import vite from "material-icon-theme/icons/vite.svg?raw";
import tsconfig from "material-icon-theme/icons/tsconfig.svg?raw";
import settings from "material-icon-theme/icons/settings.svg?raw";
import license from "material-icon-theme/icons/license.svg?raw";
import folder from "material-icon-theme/icons/folder-base.svg?raw";
import folderOpen from "material-icon-theme/icons/folder-base-open.svg?raw";
import fSrc from "material-icon-theme/icons/folder-src.svg?raw";
import fSrcOpen from "material-icon-theme/icons/folder-src-open.svg?raw";
import fComp from "material-icon-theme/icons/folder-components.svg?raw";
import fCompOpen from "material-icon-theme/icons/folder-components-open.svg?raw";
import fDocs from "material-icon-theme/icons/folder-docs.svg?raw";
import fDocsOpen from "material-icon-theme/icons/folder-docs-open.svg?raw";
import fApp from "material-icon-theme/icons/folder-app.svg?raw";
import fAppOpen from "material-icon-theme/icons/folder-app-open.svg?raw";
import fPkg from "material-icon-theme/icons/folder-packages.svg?raw";
import fPkgOpen from "material-icon-theme/icons/folder-packages-open.svg?raw";
import fPub from "material-icon-theme/icons/folder-public.svg?raw";
import fPubOpen from "material-icon-theme/icons/folder-public-open.svg?raw";
import fDesk from "material-icon-theme/icons/folder-desktop.svg?raw";
import fDeskOpen from "material-icon-theme/icons/folder-desktop-open.svg?raw";

const BY_NAME: Record<string, string> = {
  "package.json": nodejs, "package-lock.json": lock, "pnpm-lock.yaml": lock, "yarn.lock": lock,
  "tsconfig.json": tsconfig, "vite.config.ts": vite, "vite.config.js": vite, "readme.md": readme,
  license: license, "license.md": license, ".gitignore": git, ".gitattributes": git,
};
const BY_EXT: Record<string, string> = {
  ts, mts: ts, cts: ts, tsx, js, mjs: js, cjs: js, jsx, json, jsonc: json, css, scss: css, html, htm: html,
  md, mdx: md, py, rs, go, yaml, yml: yaml, toml: settings, svg, png: image, jpg: image, jpeg: image, gif: image, webp: image, ico: image,
  env: tune, lock, xlsx: table, xls: table, csv: table, tsv: table, docx: word, doc: word, pdf, txt: doc, sh: shell, ps1: shell, bat: shell,
};
const FOLDERS: Record<string, [string, string]> = {
  src: [fSrc, fSrcOpen], lib: [fSrc, fSrcOpen], components: [fComp, fCompOpen], docs: [fDocs, fDocsOpen],
  apps: [fApp, fAppOpen], app: [fApp, fAppOpen], packages: [fPkg, fPkgOpen], node_modules: [fPkg, fPkgOpen],
  public: [fPub, fPubOpen], desktop: [fDesk, fDeskOpen],
};

const clean = (s: string) => s.replace(/<svg /, '<svg width="100%" height="100%" ');

export function fileIconSvg(name: string, dir = false, open = false) {
  const n = name.toLowerCase();
  if (dir) { const f = FOLDERS[n]; return f ? f[open ? 1 : 0] : open ? folderOpen : folder; }
  if (n.startsWith(".env")) return tune;
  return BY_NAME[n] ?? BY_EXT[n.split(".").pop() ?? ""] ?? doc;
}

export function FileIcon({ name, dir, open, size = 16 }: { name: string; dir?: boolean; open?: boolean; size?: number }) {
  return <span className="fi" style={{ width: size, height: size }} dangerouslySetInnerHTML={{ __html: clean(fileIconSvg(name, dir, open)) }} />;
}

export const langOf = (name: string) => {
  const e = name.toLowerCase().split(".").pop() ?? "";
  return ({ ts: "TypeScript", tsx: "TypeScript JSX", js: "JavaScript", mjs: "JavaScript", cjs: "JavaScript", jsx: "JavaScript JSX", json: "JSON", css: "CSS", html: "HTML", md: "Markdown", py: "Python", rs: "Rust", go: "Go", yaml: "YAML", yml: "YAML", csv: "CSV", xlsx: "Spreadsheet" } as Record<string, string>)[e] ?? "Plain text";
};
