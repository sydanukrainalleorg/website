# sydanukrainalle.org — rules for Claude

Static site (Global Mine Action Hub / Sydän Ukrainalle ry). `public/` is published by Cloudflare on every push to `main`.
Languages: EN (`/`), FI (`/fi/`), UK (`/uk/`). Every public page exists in all three languages with hreflang links between them.

## Every news item / publication must be SEO-complete

The owner's goal: maximum visibility of the organisation in search engines. Apply these rules to every news item and every new page — no exceptions.

1. **Three languages, one slug.** One file `news/YYYY-MM-DD-slug.json` with `en`, `fi`, `uk`. Slug: lowercase latin, dashes, contains the main keyword (e.g. `poltava-mine-detection-dogs-certified`).
2. **Search title** `seo_title`: ≤ 65 characters, main keyword first, then the specific fact (place, number, date). The visible `title` can be longer.
3. **Meta description** `description`: 70–160 characters, contains the keyword and a concrete fact, reads like an invitation to click.
4. **Keywords** `keywords`: 4–6 phrases people actually search in that language (e.g. "humanitarian demining Ukraine", "miinanraivaus Ukraina", "гуманітарне розмінування", "mine detection dogs", "кінолог"). Check volumes in Google Ads Keyword Planner when in doubt.
5. **Own words only.** Never copy other sites' articles. Short summary of the facts + link(s) to the original source in `sources` + a "Why it matters to us" paragraph (`why`) linking the news to GMAH's work. This is both copyright-safe and what search engines treat as original content.
6. **Facts from primary sources** (government, SESU, UN, operators). Name the date and the source.
7. **Image**: use a relevant image from `public/img/` (`image` + `image_small`); it is shown as "Illustrative photo". Never use photos of real people taken from other sites.
8. **Build**: run `python3 tools/build_news.py`. It must print no `WARNING` lines (it checks title/description length). It generates: list pages, article pages with NewsArticle + BreadcrumbList structured data, breadcrumbs, "More news" internal links, RSS feeds, sitemap with `lastmod` and hreflang, and the "Latest news" block on the home pages.
9. **Update**: when correcting an item later, add `"updated": "YYYY-MM-DD"` — it becomes `dateModified` and the sitemap `lastmod`.
10. **Publish**: commit, push to `main`, then check the live URLs. After publishing, ask Google to index the new URLs in Search Console (URL inspection → Request indexing) and submit them in Bing Webmaster Tools (URL Submission, 100 URLs/day) — both on account alxx.roi@gmail.com, via the browser.
11. **Give the owner a full Russian translation** of every published text (he does not read Finnish and reads little English).

## Payments (Stripe → Holvi) — keep all three flows working
Online payment (card, Apple Pay, Google Pay, PayPal via Stripe Checkout) is the **first, default** option in every payment form; bank transfer (Holvi invoice/reference) and crypto stay as the second option.
- Christmas cards (`/christmas/`, `/fi/joulu/`, `/uk/rizdvo/`): the buyer pays for a **Christmas e-card of a given value** (5–2 500 €, not a "gift"/donation); each value has its own design and a footnote on what the money buys. One-off payment, `/api/notify` method `card` → `startCheckout` → e-card sent automatically. Card list, prices and notes: `src/cards.js` **and** `CARDS`/`PRICES` in `tools/build_christmas.py` (keep in sync); designs drawn by `tools/build_cards.py` → `public/img/cards/`. From `MUSIC_FROM` (25 €) the email links to an animated online card `/api/card` (signed view-only link, noindex, no cookie banner) playing "Shchedryk" from `public/js/shchedryk.js` (Web Audio, public-domain melody, no audio file). Rebuild pages with `python3 tools/build_christmas.py`.
- **No sponsorship calls on the site (owner's decision 04.12.2026).** Support is asked for only through the Christmas cards (plus supporting membership). The `#support` block on the three home pages now just shows four card designs and links to the Christmas page; it must keep the hidden `<script id="inv-i18n">` (read by `tools/build_christmas.py`). The old "sponsor a need" form and the Christmas company sponsor packages (`c_*`) were removed from the pages; their `NEEDS` entries stay in worker.js only for old invoices. Companies buy the same cards for clients/staff by writing to info@. Don't add sponsor/donation wording back (site texts, invoices, chatbot `src/knowledge.js`).
- Supporting membership (`#membership`): `/api/member` method `card` → `startMemberCheckout` → **Stripe subscription** (monthly/yearly). Members leave by email; the admin cancels in Stripe → Subscriptions.
- Code: `src/stripe.js` (checkout, `/api/paid` thank-you pages, webhook `/api/stripe`), `src/worker.js` (`NEEDS`, `TIERS`, handlers). Payment methods are switched on only in Stripe → Settings → Payment methods, never listed in code. `STRIPE_SECRET_KEY` lives only in Cloudflare secrets.
- Webhook events: checkout.session.completed, checkout.session.async_payment_succeeded, invoice.paid, invoice.payment_failed, customer.subscription.deleted. After changing the list or the key, open https://sydanukrainalle.org/api/stripe/setup once.
- Every payment/renewal/failure/cancellation sends a Telegram message to the team (Russian).
- Price change = `NEEDS`/`TIERS` in worker.js **and** the card texts and `<select>` options on all three home pages.
- Support-need cards use `.need[data-key]`, membership cards `.need.tier[data-tier]` — never select plain `.need` in one form's script (that bug hid the payment methods until 03.12.2026).
- After any payment change: create a live checkout session for each flow and open it to confirm the methods shown. Full notes for the owner: project doc `claude/GMAH-аккаунты-и-доступы.md`.

## Site-wide SEO that must stay in place
- Home pages carry NGO + WebSite structured data between `<!-- org-ld:start -->` and `<!-- org-ld:end -->` (name, legal name, Y-tunnus, address, contacts, social profiles in `sameAs`). Keep it in sync with real contacts and social accounts.
- Each page: one `<h1>`, unique `<title>` and meta description, canonical URL, hreflang EN/FI/UK + x-default, Open Graph tags.
- `public/sitemap.xml`: the news part is generated between `<!-- news:start -->` and `<!-- news:end -->`; add new static pages above that block by hand.
- `robots.txt` allows everything and points to the sitemap.
- One host only: the worker 301-redirects `www.sydanukrainalle.org` → `sydanukrainalle.org` (needs `"run_worker_first": true` in wrangler.jsonc — keep it). RSS feeds get `X-Robots-Tag: noindex` from `public/_headers`.
- Home pages: the `<h1>` starts with a keyword line `<span class="h1-kicker">` (the slogan stays visible after it), and each home has a `#faq` block with matching FAQPage JSON-LD. Keep visible FAQ text and JSON-LD in sync.
- Evergreen guide pages (added 14.12.2026): `/mine-detection-dogs/`, `/fi/miinakoirat/`, `/uk/minno-rozshukovi-sobaky/` — Article + BreadcrumbList + FAQPage, every fact linked to its source. Update the "updated" line and `dateModified` when facts change.
- Never remove the `google-site-verification` and `msvalidate.01` meta tags from `public/index.html`: they keep the site verified in Google Search Console and Bing Webmaster Tools (account alxx.roi@gmail.com).
- Analytics: every page loads `/js/consent.js` (cookie banner + Consent Mode v2, Google Ads AW-18556158795, Google Analytics 4 **G-8FQDNFZ226**). Every new page must include `<script src="/js/consent.js"></script>` in `<head>`. After a successful form submission call `gmahConv('<form_name>')` — it sends `generate_lead` to GA4 and the conversion to Google Ads. Never remove the GA4 or Ads IDs. If what is collected changes, update the cookie text in consent.js and section 5 of the privacy policy (EN/FI/UK), and bump the consent key so visitors are asked again.
