// The page that goes on the chain. The server makes it, and the browser makes it again to check the server.
import { PAGE_TOKEN } from "./quote";

export const PAGE_TYPE = "text/html;charset=utf-8";
export const escapeHtml = (s: string) => s.replace(/[&<>"'{}]/g, (c) => `&#${c.charCodeAt(0)};`);
export const pageTemplate = (name: string, engineId: string) =>
  // The link is in two parts: some ord mirrors rewrite "/content/<id>" in HTML to another host, which their own CSP then blocks.
  `<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>${escapeHtml(name)}</title><body><script type=module>let m=${PAGE_TOKEN};(await import("/con"+"tent/${engineId}")).mount(m)</script>`;
