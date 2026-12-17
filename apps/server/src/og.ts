import { escapeHtml } from "./util";

export type PageMeta = { title: string; description: string; url: string; image?: string };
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
