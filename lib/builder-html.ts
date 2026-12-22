// HTML/CSS rules shared by the visual page builder. Bundled into dist/docker/api.mjs, because the runtime image has no node_modules.
/* eslint-disable @typescript-eslint/no-explicit-any -- parse5 nodes and JSON-LD are handled structurally */
import { parseFragment, serialize } from "parse5";

type Node = any;
const removed = new Set(["script", "style", "iframe", "object", "embed", "base", "meta", "link", "noscript", "template", "frame", "frameset", "animate", "set"]);
const unwrapped = new Set(["form", "html", "head", "body"]);
const urlAttributes = new Set(["href", "src", "action", "formaction", "xlink:href", "poster", "background"]);
export const escapeHtml = (value: unknown) =>
  String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
export const safeUrl = (value: string, image = false) => {
  const url = value.replace(/[\u0000-\u0020]+/g, "");
  if (/^(?:#|\/(?![\/\\])|\?)/.test(url)) return true;
  // Images must be local: the public content policy blocks other hosts.
  return image ? /^data:image\/(?:png|jpe?g|webp|gif|svg\+xml)[;,]/i.test(url) : /^(?:https?:\/\/|mailto:|tel:)/i.test(url);
};
const attribute = (node: Node, name: string) => node.attrs?.find((a: any) => a.name === name)?.value as string | undefined;
const walk = (node: Node, visit: (node: Node) => void) => {
  visit(node);
  for (const child of node.childNodes ?? []) walk(child, visit);
};
const clean = (node: Node) => {
  const children: Node[] = [];
  for (const child of node.childNodes ?? []) {
    if (removed.has(child.tagName) || child.nodeName === "#comment") continue;
    clean(child);
    if (unwrapped.has(child.tagName)) {
      for (const inner of child.childNodes) { inner.parentNode = node; children.push(inner); }
      continue;
    }
    if (child.attrs)
      child.attrs = child.attrs.filter((a: any) => {
        const name = (a.prefix ? a.prefix + ":" : "") + a.name.toLowerCase();
        if (/^on/.test(name) || ["srcdoc", "style", "ping"].includes(name)) return false;
        if (name === "srcset") return a.value.split(",").every((part: string) => safeUrl(part.trim().split(/\s+/)[0], true));
        return !urlAttributes.has(name) || safeUrl(a.value, name === "src" || name === "poster");
      });
    children.push(child);
  }
  node.childNodes = children;
};
/** Builder pages are always exactly one <main id="main">; scripts, forms, event handlers and unsafe URLs never survive. */
export function sanitizeBuilderHtml(html: string) {
  const tree: Node = parseFragment(html);
  clean(tree);
  let main: Node = null;
  walk(tree, (n) => { if (!main && n.tagName === "main") main = n; });
  const attrs = (main?.attrs ?? []).filter((a: any) => a.name !== "id" && a.name !== "class");
  const className = main && attribute(main, "class");
  return '<main id="main"' + (className ? ' class="' + escapeHtml(className) + '"' : "") +
    attrs.map((a: any) => " " + a.name + '="' + escapeHtml(a.value) + '"').join("") + ">" + serialize(main ?? tree) + "</main>";
}
export function sanitizeBuilderCss(css: string) {
  if (/<\/|<!--|@import|@charset|expression\s*\(|javascript:|behavior\s*:|-moz-binding|\\/i.test(css)) throw Error("样式中含有不允许的内容（@import、脚本或转义字符）");
  for (const match of css.matchAll(/url\(\s*(["']?)(.*?)\1\s*\)/gi)) if (!safeUrl(match[2], true)) throw Error("背景图片请使用站内图片");
  return css;
}
/** The fixed inquiry form is stored as a marker, so moving it can never change field names or submission. */
export function importBuilderHtml(html: string) {
  const main = html.match(/<main\b[\s\S]*<\/main>/)?.[0] ?? '<main id="main"></main>';
  return main.replace(/<form\b[^>]*id="quote-form"[\s\S]*?<\/form>/, '<div data-zb-dynamic="quote-form"></div>').replace(/<script\b[\s\S]*?<\/script>/gi, "")
    // The public content policy already ignores inline style attributes; drop them so an imported page looks the same.
    .replace(/(<[a-z][^>]*?)\sstyle="[^"]*"/gi, "$1");
}
export function inspectBuilderHtml(html: string) {
  const report = { h1: 0, missingAlt: [] as string[], links: [] as string[], ids: [] as string[], text: "" };
  const visit = (node: Node, heading = false) => {
    if (node.tagName === "h1") report.h1++;
    if (node.tagName === "img" && attribute(node, "alt") === undefined) report.missingAlt.push(attribute(node, "src") ?? "");
    if (node.tagName === "a" && attribute(node, "href")) report.links.push(attribute(node, "href")!);
    if (attribute(node, "id")) report.ids.push(attribute(node, "id")!);
    if (node.nodeName === "#text") report.text += node.value + " ";
    for (const child of node.childNodes ?? []) visit(child, heading);
  };
  visit(parseFragment(html));
  report.text = report.text.replace(/\s+/g, " ").trim();
  return report;
}
/** Fill data-zb-dynamic elements. Attributes become options; a missing renderer leaves the element empty. */
export async function renderDynamic(html: string, render: (name: string, options: Record<string, string>) => Promise<string | null>) {
  if (!html.includes("data-zb-dynamic")) return html;
  const tree: Node = parseFragment(html), jobs: Promise<void>[] = [];
  walk(tree, (node) => {
    const name = attribute(node, "data-zb-dynamic");
    if (!name) return;
    const options = Object.fromEntries(node.attrs.filter((a: any) => a.name.startsWith("data-") && a.name !== "data-zb-dynamic").map((a: any) => [a.name.slice(5), a.value]));
    jobs.push(render(name, options).then((content) => {
      const fragment: Node = parseFragment(content ?? "");
      for (const child of fragment.childNodes) child.parentNode = node;
      node.childNodes = fragment.childNodes;
    }));
  });
  await Promise.all(jobs);
  return serialize(tree);
}
export type BuilderPage = { path: string; title: string; description: string; noindex: boolean; html: string; isNew: boolean; bodyClass?: string; styles: string[] };
/** Put a builder page into the site's normal header/footer shell and keep its SEO data consistent. */
export function assembleBuilderPage(shell: string, page: BuilderPage, origin: string) {
  let html = shell.replace(/<main\b[\s\S]*<\/main>/, () => page.html);
  const title = escapeHtml(page.title), description = escapeHtml(page.description), url = origin + page.path;
  const meta = (pattern: RegExp, value: string) => { html = html.replace(pattern, (_, open) => open + value); };
  if (page.title) {
    html = html.replace(/<title>[\s\S]*?<\/title>/, () => "<title>" + title + "</title>");
    meta(/(<meta (?:property="og:title"|name="twitter:title") content=")[^"]*/g, title);
  }
  if (page.description) meta(/(<meta (?:name="(?:description|twitter:description)"|property="og:description") content=")[^"]*/g, description);
  if (page.noindex) meta(/(<meta name="robots" content=")[^"]*/, "noindex,follow");
  html = html.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/g, (whole, open, json, close) => {
    try {
      let nodes: any[] = [JSON.parse(json)].flat();
      if (page.isNew) {
        nodes = nodes.filter((n) => ["Organization", "WebSite"].includes(n["@type"]));
        nodes.push(
          { "@context": "https://schema.org", "@type": "WebPage", "@id": url + "#webpage", url, name: page.title, description: page.description, inLanguage: "en", isPartOf: { "@id": origin + "/#website" }, publisher: { "@id": origin + "/#organization" } },
          { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Home", item: origin + "/" }, { "@type": "ListItem", position: 2, name: page.title, item: url }] },
        );
      } else for (const node of nodes) if (["WebPage", "CollectionPage", "ProfilePage"].includes(node["@type"])) { if (page.title) node.name = page.title; if (page.description) node.description = page.description; }
      return open + JSON.stringify(nodes).replaceAll("<", "\\u003c") + close;
    } catch { return whole; }
  });
  if (page.isNew) {
    html = html.replace(/<body[^>]*>/, () => page.bodyClass ? '<body class="' + escapeHtml(page.bodyClass) + '">' : "<body>");
    meta(/(<link rel="canonical" href=")[^"]*/, escapeHtml(url));
    meta(/(<meta property="og:url" content=")[^"]*/, escapeHtml(url));
    meta(/(<meta (?:property="og:image:alt"|name="twitter:image:alt") content=")[^"]*/g, title);
    // A new page exists in English only.
    html = html.replace(/<link rel="alternate"[^>]*>/g, "").replace(/<nav class="language-switcher"[\s\S]*?<\/nav>/, "").replace(/<script src="\/i18n\.js" defer><\/script>/, "").replace(/(<header class="site-header">[\s\S]*?<\/header>)/, (header) => header.replaceAll(' aria-current="page"', ""));
  }
  return html.replace("</head>", () => page.styles.map((href) => '<link rel="stylesheet" href="' + href + '">').join("") + "</head>");
}
