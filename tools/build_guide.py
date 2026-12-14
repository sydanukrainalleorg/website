#!/usr/bin/env python3
"""Build the evergreen guide ("Landmines and demining") in EN/FI/UK.

Content lives in guide/*.json (one file per topic, all three languages) and
guide/_sources.json (shared source list). Pages reuse the HTML shell of the
SafeGround page (header, styles, footer, consent.js) and get Article +
BreadcrumbList + FAQPage structured data. The hub page lists every topic.
The sitemap block between <!-- guide:start --> and <!-- guide:end --> is
regenerated.

Inline markup in texts:
  {src:key}            link to a source (label from _sources.json)
  {page:key|text}      link to another guide page in the same language
  {url:/path/|text}    any internal link
"""
import html, json, os, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PUB = ROOT / "public"
GUIDE = ROOT / "guide"
SITE = "https://sydanukrainalle.org"
LANGS = ("en", "fi", "uk")
HOME = {"en": "/", "fi": "/fi/", "uk": "/uk/"}
SHELL = {"en": "safeground/index.html", "fi": "fi/safeground/index.html", "uk": "uk/safeground/index.html"}
LOCALE = {"en": "en_GB", "fi": "fi_FI", "uk": "uk_UA"}
HUB = {"en": "/guide/", "fi": "/fi/opas/", "uk": "/uk/dovidnyk/"}
UI = {
 "en": dict(home="Home", guide="Guide", back="← Guide", updated="updated", sources="Sources", faq="Questions",
            more="More in the guide", photo="Illustrative photo.", kicker="Guide", all="All guide topics →",
            cta=("/dog-handler/", "Become a dog handler"), cta2=("/#contact", "Discuss a partnership")),
 "fi": dict(home="Etusivu", guide="Opas", back="← Opas", updated="päivitetty", sources="Lähteet", faq="Kysymyksiä",
            more="Lisää oppaassa", photo="Kuvituskuva.", kicker="Opas", all="Kaikki oppaan aiheet →",
            cta=("/fi/koiranohjaaja/", "Ryhdy koiranohjaajaksi"), cta2=("/fi/#contact", "Keskustele yhteistyöstä")),
 "uk": dict(home="Головна", guide="Довідник", back="← Довідник", updated="оновлено", sources="Джерела", faq="Питання",
            more="Ще в довіднику", photo="Ілюстративне фото.", kicker="Довідник", all="Усі теми довідника →",
            cta=("/uk/kinolog/", "Стати кінологом"), cta2=("/uk/#contact", "Обговорити партнерство")),
}
MONTHS = {
 "en": ["January","February","March","April","May","June","July","August","September","October","November","December"],
 "fi": None, "uk": ["січня","лютого","березня","квітня","травня","червня","липня","серпня","вересня","жовтня","листопада","грудня"],
}
E = html.escape
warnings = []


def fmt_date(d, lang):
    y, m, dd = (int(x) for x in d.split("-"))
    if lang == "fi":
        return f"{dd}.{m}.{y}"
    if lang == "uk":
        return f"{dd} {MONTHS['uk'][m-1]} {y}"
    return f"{dd} {MONTHS['en'][m-1]} {y}"


def load():
    sources = json.loads((GUIDE / "_sources.json").read_text(encoding="utf-8"))
    hub = json.loads((GUIDE / "_hub.json").read_text(encoding="utf-8"))
    pages = []
    for f in sorted(GUIDE.glob("*.json")):
        if f.name.startswith("_"):
            continue
        p = json.loads(f.read_text(encoding="utf-8"))
        p["key"] = f.stem
        pages.append(p)
    pages.sort(key=lambda p: p.get("order", 99))
    return sources, hub, pages


def url_of(p, lang):
    return p["path"][lang]


def inline(s, lang, sources, pages, used):
    def src(m):
        k = m.group(1)
        if k not in sources:
            warnings.append(f"unknown source {k}")
            return k
        used.add(k)
        return f'<a href="{E(sources[k]["url"])}" rel="noopener" target="_blank">{E(sources[k]["label"])}</a>'
    def page(m):
        k, text = m.group(1), m.group(2)
        tgt = next((p for p in pages if p["key"] == k), None)
        if not tgt:
            warnings.append(f"unknown page {k}")
            return text
        return f'<a href="{url_of(tgt, lang)}">{text}</a>'
    s = re.sub(r"\{src:([a-z0-9_]+)\}", src, s)
    s = re.sub(r"\{page:([a-z0-9_-]+)\|([^}]+)\}", page, s)
    s = re.sub(r"\{url:([^|}]+)\|([^}]+)\}", lambda m: f'<a href="{m.group(1)}">{m.group(2)}</a>', s)
    return s


def plain(s):
    s = re.sub(r"\{src:[a-z0-9_]+\}", "", s)
    s = re.sub(r"\{(?:page|url):[^|}]+\|([^}]+)\}", r"\1", s)
    return html.unescape(re.sub(r"<[^>]+>", "", s)).replace("  ", " ").strip()


def shell_parts(lang):
    s = (PUB / SHELL[lang]).read_text(encoding="utf-8")
    i = s.index("<style>")
    return s[:i], s[i:]


EXTRA_CSS = """
.crumbs{font-size:.9rem;color:var(--muted);margin-bottom:18px}.crumbs a{color:var(--muted)}
.gtable{width:100%;max-width:820px;border-collapse:collapse;margin-top:20px;font-size:.97rem}
.gtable th,.gtable td{text-align:left;padding:10px 12px;border-bottom:1px solid var(--line);vertical-align:top}
.gtable th{font-weight:600;color:var(--muted);font-size:.9rem}
.gtable-wrap{overflow-x:auto;max-width:100%}
.glist{max-width:820px;padding-left:1.2em}.glist li{margin-bottom:8px}
.gcards{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:18px;margin-top:28px}
.gcard{display:block;padding:20px;border:1px solid var(--line);border-radius:10px;background:var(--surface);text-decoration:none;color:var(--ink)}
.gcard:hover{border-color:var(--green-text)}
.gcard b{display:block;font-family:Spectral,Georgia,serif;font-size:1.2rem;margin-bottom:6px;color:var(--green-text)}
.gcard span{font-size:.93rem;color:var(--muted)}
.gnote{color:var(--muted);font-size:.93rem;margin-top:16px;max-width:820px}
"""


def head_for(lang, title, desc, url, og_title, image, ld, og_type="article"):
    head, rest = shell_parts(lang)
    head = re.sub(r"<title>.*?</title>", f"<title>{E(title)}</title>", head)
    head = re.sub(r'(<meta name="description" content=")[^"]*', lambda m: m.group(1) + E(desc), head)
    head = re.sub(r'(<meta property="og:description" content=")[^"]*', lambda m: m.group(1) + E(desc), head)
    head = re.sub(r'(<meta property="og:title" content=")[^"]*', lambda m: m.group(1) + E(og_title), head)
    head = head.replace('<meta property="og:type" content="website">', f'<meta property="og:type" content="{og_type}">')
    head = re.sub(r'(<meta property="og:url" content=")[^"]*', lambda m: m.group(1) + url, head)
    if image:
        head = re.sub(r'(<meta property="og:image" content=")[^"]*', lambda m: m.group(1) + f"{SITE}/img/{image}-1200.webp", head)
        head = re.sub(r'<meta property="og:image:width" content="[^"]*">\n<meta property="og:image:height" content="[^"]*">\n', "", head)
    head = re.sub(r'(<link rel="canonical" href=")[^"]*', lambda m: m.group(1) + url, head)
    head = re.sub(r'<script type="application/ld\+json">.*?</script>\n',
                  "".join(f'<script type="application/ld+json">{json.dumps(x, ensure_ascii=False)}</script>\n' for x in ld),
                  head, flags=re.S)
    rest = rest.replace("</style>", EXTRA_CSS + "</style>", 1)
    return head, rest


def set_hreflang(head, paths):
    for l in LANGS:
        head = re.sub(rf'(<link rel="alternate" hreflang="{l}" href=")[^"]*', lambda m, u=paths[l]: m.group(1) + SITE + u, head)
    head = re.sub(r'(<link rel="alternate" hreflang="x-default" href=")[^"]*', lambda m: m.group(1) + SITE + paths["en"], head)
    return head


def set_header(rest, lang, paths):
    langs = '<nav class="langs" aria-label="Language" style="margin-left:auto">' + "".join(
        f'<a href="{paths[l]}" hreflang="{l}" lang="{l}"' + (' aria-current="true"' if l == lang else "") + f'>{n}</a>'
        for l, n in (("en", "EN"), ("uk", "УКР"), ("fi", "FI"))) + "</nav>"
    rest = re.sub(r'<nav class="langs".*?</nav>', lambda m: langs, rest, count=1, flags=re.S)
    cta = UI[lang]["cta"]
    rest = re.sub(r'(</nav>\n    )<a class="btn" href="[^"]*">[^<]*</a>', lambda m: m.group(1) + f'<a class="btn" href="{cta[0]}">{cta[1]}</a>', rest, count=1)
    return rest


def section(sid, h, body):
    return f'<section id="{sid}">\n  <div class="wrap">\n    <h2>{h}</h2>\n    {body}\n  </div>\n</section>\n\n'


def render_blocks(sec, lang, sources, pages, used):
    I = lambda s: inline(s, lang, sources, pages, used)
    out = []
    for x in sec.get("p", []):
        out.append(f"<p>{I(x)}</p>")
    if "cards" in sec:
        out.append('<div class="three">' + "".join(f"<div><h3>{I(h)}</h3><p>{I(t)}</p></div>" for h, t in sec["cards"]) + "</div>")
    if "steps" in sec:
        out.append('<ol class="path">' + "".join(f"<li><h3>{I(h)}</h3><p>{I(t)}</p></li>" for h, t in sec["steps"]) + "</ol>")
    if "list" in sec:
        out.append('<ul class="glist">' + "".join(f"<li>{I(x)}</li>" for x in sec["list"]) + "</ul>")
    if "timeline" in sec:
        out.append('<ul class="gets">' + "".join(f"<li><strong>{I(d)}</strong>{I(t)}</li>" for d, t in sec["timeline"]) + "</ul>")
    if "table" in sec:
        t = sec["table"]
        out.append('<div class="gtable-wrap"><table class="gtable"><thead><tr>' + "".join(f"<th>{I(c)}</th>" for c in t["head"]) +
                   "</tr></thead><tbody>" + "".join("<tr>" + "".join(f"<td>{I(c)}</td>" for c in r) + "</tr>" for r in t["rows"]) +
                   "</tbody></table></div>")
    for x in sec.get("p2", []):
        out.append(f"<p>{I(x)}</p>")
    if "honest" in sec:
        out.append(f'<div class="honest"><p>{I(sec["honest"])}</p></div>')
    if "note" in sec:
        out.append(f'<p class="gnote">{I(sec["note"])}</p>')
    return "\n    ".join(out)


def figure(image, alt, lang):
    return (f'<figure style="margin:32px 0 0;max-width:760px"><img src="/img/{image}-1200.webp" srcset="/img/{image}-640.webp 640w, /img/{image}-1200.webp 1200w" '
            f'sizes="(max-width:800px) 92vw, 760px" loading="lazy" decoding="async" alt="{E(alt)}" style="width:100%;height:auto;border-radius:10px">'
            f'<figcaption class="step-caption">{E(UI[lang]["photo"])}</figcaption></figure>')


def more_block(cur, lang, pages):
    cards = "".join(f'<a class="gcard" href="{url_of(p, lang)}"><b>{E(p[lang]["nav"])}</b><span>{E(p[lang]["card"])}</span></a>'
                    for p in pages if p["key"] != cur)
    return section("guide-more", UI[lang]["more"], f'<div class="gcards">{cards}</div>\n    <p class="gnote"><a href="{HUB[lang]}">{UI[lang]["all"]}</a></p>')


def build_page(p, lang, sources, pages):
    t = p[lang]
    url = SITE + url_of(p, lang)
    used = set()
    I = lambda s: inline(s, lang, sources, pages, used)
    if len(t["seo_title"]) > 65:
        warnings.append(f"{p['key']}/{lang}: seo_title {len(t['seo_title'])} > 65")
    if not 70 <= len(t["description"]) <= 160:
        warnings.append(f"{p['key']}/{lang}: description {len(t['description'])} chars")
    faq = t.get("faq", [])
    ld = [
      {"@context": "https://schema.org", "@type": "Article", "headline": t["h1"], "description": t["description"],
       "url": url, "mainEntityOfPage": url, "inLanguage": lang, "datePublished": p["published"], "dateModified": p.get("updated", p["published"]),
       "image": f"{SITE}/img/{p['image']}-1200.webp" if p.get("image") else f"{SITE}/og-image.png",
       "keywords": ", ".join(t.get("keywords", [])),
       "author": {"@type": "NGO", "name": "Global Mine Action Hub", "@id": SITE + "/#organization"},
       "publisher": {"@type": "NGO", "name": "Sydän Ukrainalle ry", "url": SITE + "/", "@id": SITE + "/#organization"}},
      {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": UI[lang]["home"], "item": SITE + HOME[lang]},
        {"@type": "ListItem", "position": 2, "name": UI[lang]["guide"], "item": SITE + HUB[lang]},
        {"@type": "ListItem", "position": 3, "name": t["nav"], "item": url}]},
    ]
    if faq:
        ld.append({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": plain(q), "acceptedAnswer": {"@type": "Answer", "text": plain(a)}} for q, a in faq]})
    head, rest = head_for(lang, t["seo_title"], t["description"], url, t.get("og_title", t["h1"]), p.get("image"), ld)
    head = set_hreflang(head, p["path"])
    rest = set_header(rest, lang, p["path"])
    u = UI[lang]
    facts = "".join(f"<div><b>{I(b)}</b><span>{I(s)}</span></div>" for b, s in t.get("facts", []))
    cta = t.get("cta", u["cta"])
    main = (f'<main>\n<section class="hero">\n  <div class="wrap">\n'
            f'    <nav class="crumbs" aria-label="Breadcrumb"><a href="{HOME[lang]}">{u["home"]}</a> › <a href="{HUB[lang]}">{u["guide"]}</a> › {E(t["nav"])}</nav>\n'
            f'    <span class="kicker">{u["kicker"]} · {u["updated"]} {fmt_date(p.get("updated", p["published"]), lang)}</span>\n'
            f'    <h1>{E(t["h1"])}</h1>\n    <p class="lead">{I(t["lead"])}</p>\n'
            f'    <div class="actions"><a class="btn" href="{cta[0]}">{cta[1]}</a><a class="btn ghost" href="#{t["sections"][0]["id"]}">{E(t["sections"][0]["h"])}</a></div>\n'
            + (f'    <div class="facts">{facts}</div>\n' if facts else "") + '  </div>\n</section>\n\n')
    for i, sec in enumerate(t["sections"]):
        body = render_blocks(sec, lang, sources, pages, used)
        if i == 0 and p.get("image"):
            body += "\n    " + figure(p["image"], t.get("image_alt", t["h1"]), lang)
        main += section(sec["id"], I(sec["h"]), body)
    if faq:
        det = "".join(f"<details><summary>{I(q)}</summary><p>{I(a)}</p></details>" for q, a in faq)
        main += f'<section id="faq" class="faq">\n  <div class="wrap">\n    <h2>{u["faq"]}</h2>\n    {det}\n  </div>\n</section>\n\n'
    main += more_block(p["key"], lang, pages)
    order = [k for k in p.get("source_order", [])] + sorted(used - set(p.get("source_order", [])))
    src = "".join(f'<li><a href="{E(sources[k]["url"])}" rel="noopener" target="_blank">{E(sources[k]["label"])}</a></li>' for k in order if k in used)
    main += section("sources", u["sources"], f'<ul class="glist" style="color:var(--muted);font-size:.93rem">{src}</ul>')
    main += "</main>"
    rest = re.sub(r"<main>.*?</main>", lambda m: main, rest, count=1, flags=re.S)
    out = PUB / url_of(p, lang).strip("/") / "index.html"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(head + rest, encoding="utf-8")


def build_hub(hub, lang, pages, sources):
    t = hub[lang]
    url = SITE + HUB[lang]
    u = UI[lang]
    ld = [
      {"@context": "https://schema.org", "@type": "CollectionPage", "name": t["h1"], "description": t["description"], "url": url, "inLanguage": lang,
       "hasPart": [{"@type": "Article", "headline": p[lang]["h1"], "url": SITE + url_of(p, lang)} for p in pages],
       "publisher": {"@type": "NGO", "name": "Sydän Ukrainalle ry", "url": SITE + "/", "@id": SITE + "/#organization"}},
      {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": u["home"], "item": SITE + HOME[lang]},
        {"@type": "ListItem", "position": 2, "name": u["guide"], "item": url}]},
    ]
    if not 70 <= len(t["description"]) <= 160:
        warnings.append(f"hub/{lang}: description {len(t['description'])}")
    head, rest = head_for(lang, t["seo_title"], t["description"], url, t["h1"], None, ld, og_type="website")
    head = set_hreflang(head, HUB)
    rest = set_header(rest, lang, HUB)
    used = set()
    cards = "".join(f'<a class="gcard" href="{url_of(p, lang)}"><b>{E(p[lang]["nav"])}</b><span>{E(p[lang]["card"])}</span></a>' for p in pages)
    main = (f'<main>\n<section class="hero">\n  <div class="wrap">\n'
            f'    <nav class="crumbs" aria-label="Breadcrumb"><a href="{HOME[lang]}">{u["home"]}</a> › {u["guide"]}</nav>\n'
            f'    <span class="kicker">{u["kicker"]}</span>\n    <h1>{E(t["h1"])}</h1>\n    <p class="lead">{inline(t["lead"], lang, sources, pages, used)}</p>\n'
            f'    <div class="gcards">{cards}</div>\n  </div>\n</section>\n\n')
    for sec in t.get("sections", []):
        main += section(sec["id"], sec["h"], render_blocks(sec, lang, sources, pages, used))
    main += "</main>"
    rest = re.sub(r"<main>.*?</main>", lambda m: main, rest, count=1, flags=re.S)
    out = PUB / HUB[lang].strip("/") / "index.html"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(head + rest, encoding="utf-8")


def sitemap(pages, hub_date):
    f = PUB / "sitemap.xml"
    s = f.read_text(encoding="utf-8")
    def entry(paths, lastmod):
        alts = "".join(f'    <xhtml:link rel="alternate" hreflang="{l}" href="{SITE}{paths[l]}"/>\n' for l in LANGS)
        alts += f'    <xhtml:link rel="alternate" hreflang="x-default" href="{SITE}{paths["en"]}"/>\n'
        return "".join(f'  <url><loc>{SITE}{paths[l]}</loc><lastmod>{lastmod}</lastmod>\n{alts}  </url>\n' for l in LANGS)
    block = entry(HUB, hub_date) + "".join(entry(p["path"], p.get("updated", p["published"])) for p in pages)
    block = "<!-- guide:start -->\n" + block + "<!-- guide:end -->\n"
    if "<!-- guide:start -->" in s:
        s = re.sub(r"<!-- guide:start -->.*?<!-- guide:end -->\n", lambda m: block, s, flags=re.S)
    else:
        s = s.replace("<!-- news:start -->", block + "<!-- news:start -->", 1)
    f.write_text(s, encoding="utf-8")


def main():
    sources, hub, pages = load()
    for p in pages:
        for lang in LANGS:
            build_page(p, lang, sources, pages)
    latest = max(p.get("updated", p["published"]) for p in pages)
    for lang in LANGS:
        build_hub(hub, lang, pages, sources)
    sitemap(pages, latest)
    for w in warnings:
        print("WARNING:", w)
    print(f"Built {len(pages)} guide pages + hub × {len(LANGS)} languages.")


if __name__ == "__main__":
    main()
