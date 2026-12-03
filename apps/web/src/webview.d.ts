import "react";
declare module "react" {
  // Electron's <webview> tag, enabled with webviewTag in the desktop shell.
  namespace JSX { interface IntrinsicElements { webview: React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement> & { src?: string }, HTMLElement> } }
}
