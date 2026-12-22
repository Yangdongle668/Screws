// Each function returns trusted HTML built from the site's own pages. Options come from the editor and are untrusted.
const limit = (value, fallback, maximum) => Math.min(Math.max(Number.parseInt(value, 10) || fallback, 1), maximum);
const grid = (cards) => (cards.length ? '<div class="catalog-grid">' + cards.join('') + '</div>' : '');
export const dynamic = {
  // The form comes from the site's own pages, so fields, limits and submission always stay in step.
  // A page that ships its own version (the homepage, whose script expects those fields) keeps that version.
  'quote-form': async (options, { page }) => {
    const form = async (path) => (await page(path)).match(/<form\b[^>]*id="quote-form"[\s\S]*?<\/form>/)?.[0];
    return (await form(options.page || '/request-a-quote/')) ?? (await form('/request-a-quote/')) ?? '';
  },
  'latest-articles': async (options, { page }) => grid([...(await page('/blog/')).matchAll(/<a class="article-card"[\s\S]*?<\/a>/g)].slice(0, limit(options.count, 3, 12)).map((m) => m[0])),
  'product-cards': async (options, { page }) => {
    const cards = [...(await page('/products/')).matchAll(/<a class="catalog-card" href="\/products\/([^/"]+)\/"[\s\S]*?<\/a>/g)];
    const wanted = (options.items ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    const selected = wanted.length ? wanted.map((slug) => cards.find((c) => c[1] === slug)).filter(Boolean) : cards;
    return grid(selected.slice(0, limit(options.count, 6, 27)).map((m) => m[0]));
  },
};
