/* Heavy views load on first use, so the app opens fast: CodeMirror (files), TipTap (docs),
   xterm (terminal) and Settings each live in their own chunk. */
import { lazy, Suspense, type ComponentProps } from "react";

const FileViewL = lazy(() => import("./views/FileView").then((m) => ({ default: m.FileView })));
const DocViewL = lazy(() => import("./views/DocView").then((m) => ({ default: m.DocView })));
const SettingsL = lazy(() => import("./views/Settings").then((m) => ({ default: m.SettingsView })));
const TerminalL = lazy(() => import("./components/Terminal").then((m) => ({ default: m.TerminalPanel })));

const Fallback = () => <div className="lazy-fb" aria-busy="true"><span /></div>;

export const FileView = (p: ComponentProps<typeof FileViewL>) => <Suspense fallback={<Fallback />}><FileViewL {...p} /></Suspense>;
export const DocView = (p: ComponentProps<typeof DocViewL>) => <Suspense fallback={<Fallback />}><DocViewL {...p} /></Suspense>;
export const SettingsView = () => <Suspense fallback={<Fallback />}><SettingsL /></Suspense>;
export const TerminalPanel = (p: ComponentProps<typeof TerminalL>) => <Suspense fallback={<Fallback />}><TerminalL {...p} /></Suspense>;

/** A file's display name (attachments without a file carry theirs in the URL hash). */
export const nameOf = (p: string) => (/^(blob:|data:|https?:)/.test(p) ? decodeURIComponent(p.split("#")[1] ?? "file") : p.split(/[\\/]/).pop() ?? p);
