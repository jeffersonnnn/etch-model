import { escapeHtml } from "./util";

export type PageMeta = { title: string; description: string; url: string; image?: string };
const SITE = "Etch a Model";
const PAGES: Record<string, [title: string, description: string]> = {
  "/": ["Put your AI model on Bitcoin", "Upload a small language model. We write it to Bitcoin in pieces, and a page runs it from the chain."],
  "/etch": [`Upload a model | ${SITE}`, "Send a small language model, compare the small version with your original, and see the full price before you pay."],
  "/gallery": [`Etched models | ${SITE}`, "Small AI models that are stored in Bitcoin blocks. Each one runs in your browser."],
  "/token": [`$ETCH | ${SITE}`, "Holders pay no service fee, and they vote on which community model gets etched next."],
  "/recover": [`Use your recovery file | ${SITE}`, "Finish a job or take your coins back with your recovery file and public Bitcoin APIs."],
};
/** The tags of a page of the site. Null: this path is not one of them. */
export function pageMeta(pathname: string, publicUrl: string): PageMeta | null {
  const p = pathname.replace(/(.)\/$/, "$1");
  const m = Object.hasOwn(PAGES, p) ? PAGES[p]! : null;
  return m && { title: m[0], description: m[1], url: `${publicUrl}${p}`, image: `${publicUrl}/og.png` };
}
/** Puts the title and the Open Graph tags of one page into index.html. All values are escaped here. */
export function fillTags(html: string, m: PageMeta): string {
  const e = escapeHtml;
  const tags = [
    `<meta name="description" content="${e(m.description)}">`, `<meta property="og:type" content="website">`, `<meta property="og:site_name" content="Etch a Model">`,
    `<meta property="og:title" content="${e(m.title)}">`, `<meta property="og:description" content="${e(m.description)}">`, `<meta property="og:url" content="${e(m.url)}">`,
    ...(m.image ? [`<meta property="og:image" content="${e(m.image)}">`, `<meta property="og:image:width" content="1200">`, `<meta property="og:image:height" content="630">`, `<meta name="twitter:card" content="summary_large_image">`, `<meta name="twitter:image" content="${e(m.image)}">`] : []),
  ].join("");
  // Functions, not strings: a "$&" in a name must stay a text.
  const clean = html.replace(/<meta\s[^>]*(?:name="(?:description|twitter:[^"]*)"|property="og:[^"]*")[^>]*>\s*/gi, "").replace(/<title>[\s\S]*?<\/title>/i, "");
  return clean.replace(/<\/head>/i, () => `<title>${e(m.title)}</title>${tags}</head>`);
}
