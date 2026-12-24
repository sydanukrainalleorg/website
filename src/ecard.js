// Christmas e-cards (Christmas 2026). The buyer pays for a card of a given value (src/cards.js);
// every value has its own design. After payment the card goes out by email (sendEcard); from
// MUSIC_FROM € the email also links to an animated online card with the carol "Shchedryk" (/api/card).
// The Telegram order message has a signed link to a preview page that can (re)send the card (/api/ecard).

import { CARDS, MUSIC_FROM, cardTitle } from "./cards.js";

const SITE = "https://sydanukrainalle.org";
const PAGES = { en: "/christmas/", fi: "/fi/joulu/", uk: "/uk/rizdvo/" };
const SEC = { en: "gifts", fi: "lahjat", uk: "podarunky" };
const shop = (l, src) => `${SITE}${PAGES[l] || PAGES.en}?utm_source=${src}&utm_medium=email&utm_campaign=xmas26#${SEC[l] || SEC.en}`;

const ECARD_T = {
  en: {
    subj: (b) => `${b} has sent you a Christmas card`,
    hi: (r) => (r ? `Merry Christmas, ${r}!` : "Merry Christmas!"),
    wish: (b) => `${b} has sent you this Christmas card with warm wishes for the holidays — health, joy, success in everything you do, and a peaceful sky for everyone.`,
    open: "▶ Open your musical card", openSub: "Animated card with the Ukrainian carol “Shchedryk” (Carol of the Bells)",
    note: (t) => `* ${t} from Global Mine Action Hub. The money paid for this card buys`,
    why: "Our dogs are trained in Finland for humanitarian demining in Ukraine — so that families can safely return to their fields, schools and playgrounds.",
    sign: "With warm wishes,<br>Global Mine Action Hub",
    ctaH: "Send a card like this", cta: "Christmas cards from 5 € — each value has its own design, and every card helps a mine detection dog get ready for work.", link: "Choose a card",
  },
  fi: {
    subj: (b) => `${b} lähetti sinulle joulukortin`,
    hi: (r) => (r ? `Hyvää joulua, ${r}!` : "Hyvää joulua!"),
    wish: (b) => `${b} lähetti sinulle tämän joulukortin ja lämpimät joulutoivotukset – terveyttä, iloa, menestystä kaikessa mitä teet ja rauhallista taivasta meille kaikille.`,
    open: "▶ Avaa musiikkikortti", openSub: "Animoitu kortti ukrainalaisella joululaululla ”Štšedryk” (Carol of the Bells)",
    note: (t) => `* ${t} Global Mine Action Hubilta. Kortista maksetulla summalla ostetaan`,
    why: "Koiramme koulutetaan Suomessa humanitaariseen miinanraivaukseen Ukrainassa – jotta perheet voivat turvallisesti palata pelloilleen, kouluihinsa ja leikkikentilleen.",
    sign: "Lämpimin terveisin<br>Global Mine Action Hub",
    ctaH: "Lähetä samanlainen kortti", cta: "Joulukortit alkaen 5 € – jokaisella hinnalla on oma kuvansa, ja jokainen kortti auttaa miinakoiraa valmistautumaan työhönsä.", link: "Valitse kortti",
  },
  uk: {
    subj: (b) => `${b} надсилає вам різдвяну листівку`,
    hi: (r) => (r ? `З Різдвом, ${r}!` : "З Різдвом!"),
    wish: (b) => `${b} надсилає вам цю різдвяну листівку з теплими побажаннями — здоров’я, радості, успіхів у всьому, що ви робите, і мирного неба для всіх.`,
    open: "▶ Відкрити музичну листівку", openSub: "Анімована листівка з колядкою «Щедрик» Миколи Леонтовича",
    note: (t) => `* ${t} від Global Mine Action Hub. За кошти, сплачені за цю листівку, ми купуємо`,
    why: "Наших собак навчають у Фінляндії для гуманітарного розмінування в Україні — щоб родини могли безпечно повернутися до своїх полів, шкіл і дитячих майданчиків.",
    sign: "З теплими побажаннями,<br>Global Mine Action Hub",
    ctaH: "Надішліть таку листівку", cta: "Різдвяні листівки від 5 € — у кожної ціни свій дизайн, і кожна листівка допомагає собаці-міношукачу підготуватися до роботи.", link: "Обрати листівку",
  },
};

const VIEW_T = {
  en: { title: "A Christmas card for you", tap: "Tap to open", to: "To", from: "From", music: "Music: “Shchedryk” by Mykola Leontovych (1916), known as Carol of the Bells", play: "▶ Play music", pause: "❚❚ Pause music", shareH: "Share this card", wa: "Share on WhatsApp", copy: "Copy link", copied: "✓ Link copied", more: "Share…", shareText: "A Christmas card from Global Mine Action Hub 🎄" },
  fi: { title: "Joulukortti sinulle", tap: "Avaa napauttamalla", to: "Kenelle", from: "Keneltä", music: "Musiikki: Mykola Leontovytš, ”Štšedryk” (1916), tunnetaan nimellä Carol of the Bells", play: "▶ Soita musiikki", pause: "❚❚ Tauko", shareH: "Jaa tämä kortti", wa: "Jaa WhatsAppissa", copy: "Kopioi linkki", copied: "✓ Linkki kopioitu", more: "Jaa…", shareText: "Joulukortti Global Mine Action Hubilta 🎄" },
  uk: { title: "Різдвяна листівка для вас", tap: "Натисніть, щоб відкрити", to: "Кому", from: "Від", music: "Музика: Микола Леонтович, «Щедрик» (1916)", play: "▶ Увімкнути музику", pause: "❚❚ Пауза", shareH: "Поділитися листівкою", wa: "Поділитися у WhatsApp", copy: "Скопіювати посилання", copied: "✓ Посилання скопійовано", more: "Поділитися…", shareText: "Різдвяна листівка від Global Mine Action Hub 🎄" },
};

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const b64u = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (ch) => ch.charCodeAt(0)));

export async function ecardSign(secret, payload) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "").slice(0, 32);
}

// Returns the Telegram inline button for an order, or null.
export async function ecardButton(secret, order) {
  const d = b64u(JSON.stringify(order));
  const s = await ecardSign(secret, d);
  return { inline_keyboard: [[{ text: "✉️ Открытка: посмотреть и отправить", url: `${SITE}/api/ecard?d=${d}&s=${s}` }]] };
}

// Link to the online (animated, musical) card. Holds no email addresses; signed separately from the
// send link, so a recipient cannot use it to resend the card.
async function viewLink(secret, c) {
  const v = b64u(JSON.stringify({ k: c.k, l: c.l, r: c.r || "", g: c.g || "", b: c.b || "" }));
  return `${SITE}/api/card?v=${v}&s=${await ecardSign(secret, "view:" + v)}`;
}

const waLink = (l, url) => `https://wa.me/?text=${encodeURIComponent((VIEW_T[l] || VIEW_T.en).shareText + "\n" + url)}`;

const hasMusic = (k) => (CARDS[k]?.eur || 0) >= MUSIC_FROM;

export function ecardHtml(c, needs, pay, view) {
  const l = ECARD_T[c.l] ? c.l : "en";
  const t = ECARD_T[l];
  const card = CARDS[c.k] || CARDS.x_day;
  const k = CARDS[c.k] ? c.k : "x_day";
  const col = card.color;
  const buyer = esc(c.b || "");
  return `<div style="background:#1F3526;padding:24px 12px;font-family:Georgia,'Times New Roman',serif">
<div style="max-width:560px;margin:0 auto;background:#FBF8EF;border-radius:10px;overflow:hidden;border-top:6px solid ${col}">
${view ? `<a href="${view}">` : ""}<img src="${SITE}/img/cards/${k}-600.jpg" width="560" alt="${esc(cardTitle(k, l))}" style="display:block;width:100%;height:auto;border:0">${view ? "</a>" : ""}
<div style="padding:24px 28px;color:#24302A">
<h1 style="margin:0 0 14px;font-size:28px;color:${col}">${esc(t.hi(c.r))}</h1>
<p style="font-size:18px;line-height:1.5;margin:0 0 16px">${t.wish(buyer || "Global Mine Action Hub")}<sup>*</sup></p>
${c.g ? `<p style="font-size:18px;font-style:italic;border-left:3px solid #D4A23A;padding:4px 0 4px 14px;margin:0 0 18px">“${esc(c.g)}”<br><span style="font-size:14px;font-style:normal">— ${buyer}</span></p>` : ""}
${view ? `<p style="text-align:center;margin:0 0 22px;font-family:Arial,sans-serif"><a href="${view}" style="display:inline-block;background:${col};color:#fff;text-decoration:none;padding:14px 24px;border-radius:30px;font-size:17px;font-weight:bold">${t.open}</a><br><span style="font-size:13px;color:#55604F">${t.openSub}</span><br><a href="${waLink(l, view)}" style="display:inline-block;margin-top:10px;color:#1E7F4F;font-size:14px;font-weight:bold">💬 ${(VIEW_T[l] || VIEW_T.en).wa}</a></p>` : ""}
<p style="font-size:15px;margin:0 0 20px;font-family:Arial,sans-serif">${t.sign}</p>
<div style="border:2px dashed ${col};border-radius:8px;padding:14px 16px;margin:0 0 18px;text-align:center;font-family:Arial,sans-serif">
<p style="font-size:17px;font-weight:bold;color:${col};margin:0 0 6px">🎄 ${t.ctaH}</p>
<p style="font-size:14px;line-height:1.5;margin:0 0 12px">${t.cta}</p>
<a href="${shop(l, "ecard")}" style="display:inline-block;background:${col};color:#fff;text-decoration:none;padding:10px 20px;border-radius:6px;font-size:15px;font-weight:bold">${t.link}</a>
</div>
<p style="font-size:12px;line-height:1.5;color:#55604F;margin:0;font-family:Arial,sans-serif;border-top:1px solid #DDD5BD;padding-top:10px">${esc(t.note(cardTitle(k, l)))} ${esc(card.use[l] || card.use.en)}. ${esc(t.why)}</p>
</div>
<div style="background:#35503A;color:#F4F0E3;font:12px Arial,sans-serif;padding:10px 28px">Global Mine Action Hub · ${pay.payee} (Y-tunnus ${pay.businessId}) · sydanukrainalle.org</div>
</div></div>`;
}

// Sends the card by email: to the recipient (or the buyer), copy to the buyer, bcc the association.
export async function sendEcard(env, c, needs, pay) {
  const to = c.re || c.be;
  const copy = c.re && c.be && c.re !== c.be ? c.be : "";
  if (!env.RESEND_API_KEY || !to) return { ok: false, to, copy };
  const t = ECARD_T[c.l] || ECARD_T.en;
  const view = hasMusic(c.k) && env.TELEGRAM_WEBHOOK_SECRET ? await viewLink(env.TELEGRAM_WEBHOOK_SECRET, c) : "";
  const mail = { from: `Global Mine Action Hub <${pay.email}>`, to: [to], bcc: [pay.email], reply_to: pay.email, subject: t.subj(c.b || "Global Mine Action Hub"), html: ecardHtml(c, needs, pay, view) };
  if (copy) mail.cc = [copy];
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify(mail),
  });
  return { ok: r.ok, to, copy };
}

// GET: preview + send button. POST: send the card (to recipient, copy to buyer, bcc the association).
export async function handleEcard(request, env, needs, pay) {
  const page = (title, body) => new Response(`<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title></head><body style="margin:0;font-family:Arial,sans-serif;background:#eee">${body}</body></html>`, { headers: { "content-type": "text/html; charset=utf-8" } });
  const box = (h) => `<div style="max-width:600px;margin:30px auto;padding:20px;background:#fff;border-radius:8px">${h}</div>`;
  if (!env.TELEGRAM_WEBHOOK_SECRET) return page("Нет ключа", box("Не настроен секрет TELEGRAM_WEBHOOK_SECRET."));
  const url = new URL(request.url);
  let d = url.searchParams.get("d") || "", s = url.searchParams.get("s") || "";
  if (request.method === "POST") {
    const f = await request.formData();
    d = String(f.get("d") || ""); s = String(f.get("s") || "");
  }
  if (!d || s !== (await ecardSign(env.TELEGRAM_WEBHOOK_SECRET, d))) return page("Ссылка неверна", box("Ссылка повреждена или подделана."));
  let c;
  try { c = JSON.parse(unb64u(d)); } catch { return page("Ошибка", box("Не удалось прочитать данные открытки.")); }
  const to = c.re || c.be;
  const copy = c.re && c.be && c.re !== c.be ? c.be : "";
  const view = hasMusic(c.k) ? await viewLink(env.TELEGRAM_WEBHOOK_SECRET, c) : "";
  const card = ecardHtml(c, needs, pay, view);
  if (request.method === "POST") {
    if (!env.RESEND_API_KEY) return page("Почта не подключена", box("Почтовый сервис не подключён."));
    const r = await sendEcard(env, c, needs, pay);
    if (r.ok && env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) {
      await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text: `✅ E-открытка по заказу ${c.n || ""} отправлена: ${to}${copy ? ` (копия покупателю ${copy})` : ""}` }),
      });
    }
    return page(r.ok ? "Отправлено" : "Ошибка", box(`<h2>${r.ok ? "✅ Открытка отправлена" : "❌ Не удалось отправить"}</h2><p>Кому: <b>${esc(to)}</b>${copy ? `<br>Копия покупателю: ${esc(copy)}` : ""}</p>`));
  }
  return page("Предпросмотр открытки", `<div style="max-width:600px;margin:20px auto;padding:16px;background:#fff;border-radius:8px">
<h2 style="margin:0 0 6px">E-открытка по заказу ${esc(c.n || "")}</h2>
<p style="margin:0 0 12px">Отправляйте только после того, как оплата пришла на Holvi.<br>Кому: <b>${esc(to)}</b>${copy ? `<br>Копия покупателю: ${esc(copy)}` : ""}${view ? `<br><a href="${view}" target="_blank">Открыть музыкальную онлайн-открытку</a>` : ""}</p>
<form method="post"><input type="hidden" name="d" value="${esc(d)}"><input type="hidden" name="s" value="${esc(s)}"><button style="font-size:18px;padding:12px 20px;background:#B3261E;color:#fff;border:0;border-radius:6px;cursor:pointer">✉️ Отправить открытку</button></form></div>${card}`);
}

// The online card: an envelope that opens on tap, falling snow, the card's own design and the carol
// "Shchedryk" played in the browser (public/js/shchedryk.js). View-only, noindex.
export async function handleCardView(request, env) {
  const url = new URL(request.url);
  const v = url.searchParams.get("v") || "", s = url.searchParams.get("s") || "";
  let c = null;
  if (env.TELEGRAM_WEBHOOK_SECRET && v && s === (await ecardSign(env.TELEGRAM_WEBHOOK_SECRET, "view:" + v))) {
    try { c = JSON.parse(unb64u(v)); } catch {}
  }
  if (!c || !CARDS[c.k]) return Response.redirect(`${SITE}/christmas/`, 302);
  return new Response(cardPage(c), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, max-age=600", "x-robots-tag": "noindex" } });
}

export function cardPage(c) {
  const l = VIEW_T[c.l] ? c.l : "en";
  const t = ECARD_T[l], vt = VIEW_T[l], card = CARDS[c.k], col = card.color;
  const buyer = esc(c.b || "Global Mine Action Hub");
  return `<!DOCTYPE html><html lang="${l}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(vt.title)} — Global Mine Action Hub</title><meta name="theme-color" content="#0F2016"><link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta property="og:type" content="website"><meta property="og:site_name" content="Global Mine Action Hub"><meta property="og:title" content="${esc(vt.shareText)}"><meta property="og:description" content="${esc(c.b ? t.subj(c.b) : vt.title)}"><meta property="og:image" content="${SITE}/img/cards/${c.k}-600.jpg">
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;600&family=Spectral:ital,wght@0,600;1,400&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box}html,body{margin:0;min-height:100%}
body{background:radial-gradient(900px 600px at 50% 0%,#2E4A34,#0F2016 70%);color:#F4F0E3;font:400 17px/1.55 "IBM Plex Sans",Arial,sans-serif;overflow-x:hidden}
.snow{position:fixed;inset:0;pointer-events:none;z-index:0}
.snow i{position:absolute;top:-20px;color:#fff;font-style:normal;animation:fall linear infinite}
@keyframes fall{to{transform:translate3d(var(--dx,20px),110vh,0) rotate(360deg)}}
main{position:relative;z-index:1;max-width:760px;margin:0 auto;padding:28px 16px 60px;text-align:center}
.stage{perspective:1400px;margin:10px auto 0;max-width:640px}
.env{position:relative;width:100%;aspect-ratio:3/2;cursor:pointer;border:0;padding:0;background:none;display:block}
.env .back{position:absolute;inset:0;background:${col};border-radius:10px;box-shadow:0 24px 60px rgba(0,0,0,.45)}
.env .front{position:absolute;inset:0;border-radius:10px;background:linear-gradient(146deg,transparent 49.7%,rgba(0,0,0,.14) 50%) left/50% 100% no-repeat,linear-gradient(214deg,transparent 49.7%,rgba(0,0,0,.14) 50%) right/50% 100% no-repeat,${col};z-index:3;transition:opacity .5s .5s}
.opened .front{opacity:0}
.env .flap{position:absolute;left:0;right:0;top:0;height:55%;transform-origin:top;z-index:4;transition:transform .9s ease;clip-path:polygon(0 0,100% 0,50% 100%);background:${col};filter:brightness(1.15)}
.env .seal{position:absolute;left:50%;top:50%;width:76px;height:76px;margin:-38px 0 0 -38px;border-radius:50%;background:#B3261E;z-index:5;display:grid;place-items:center;box-shadow:0 4px 12px rgba(0,0,0,.4);transition:opacity .4s}
.env .seal svg{width:44px;height:44px}
.env .to{position:absolute;left:0;right:0;bottom:12%;z-index:5;font:italic 1.35rem Spectral,serif;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.4);transition:opacity .4s}
.env .tap{position:absolute;left:0;right:0;bottom:-46px;font-size:.95rem;color:#E9D9A6;animation:pulse 1.6s ease-in-out infinite}
@keyframes pulse{50%{opacity:.4}}
.env .card{position:absolute;left:4%;right:4%;top:6%;bottom:6%;z-index:2;border-radius:6px;overflow:hidden;transition:transform 1.1s cubic-bezier(.2,.8,.2,1) .5s;background:#000}
.env .card img{width:100%;height:100%;object-fit:cover;display:block}
.opened .flap{transform:rotateX(180deg);z-index:1}
.opened .seal,.opened .to{opacity:0}.opened .tap{display:none}
.opened .card{transform:translateY(-4%) scale(1.12);z-index:6;box-shadow:0 30px 70px rgba(0,0,0,.6)}
.sparkle{position:absolute;width:6px;height:6px;border-radius:50%;background:#fff;box-shadow:0 0 12px 4px rgba(255,240,190,.9);opacity:0;animation:tw 2.4s ease-in-out infinite;z-index:7;pointer-events:none}
@keyframes tw{0%,100%{opacity:0;transform:scale(.4)}50%{opacity:1;transform:scale(1)}}
.msg{opacity:0;transform:translateY(20px);transition:all .9s ease 1.4s;margin-top:56px;background:#FBF8EF;color:#24302A;border-radius:12px;padding:26px 26px 20px;text-align:left;border-top:6px solid ${col}}
.opened~.msg,.msg.show{opacity:1;transform:none}
.msg h1{font:600 2rem/1.2 Spectral,serif;color:${col};margin:0 0 12px}
.msg p{margin:0 0 14px}
.msg blockquote{margin:0 0 16px;padding:4px 0 4px 14px;border-left:3px solid #D4A23A;font:italic 1.2rem Spectral,serif}
.msg .from{font-size:.95rem;color:#55604F}
.play{font:600 1rem "IBM Plex Sans",sans-serif;background:${col};color:#fff;border:0;border-radius:30px;padding:10px 20px;cursor:pointer}
.small{font-size:.8rem;color:#55604F}
.note{font-size:.82rem;color:#55604F;border-top:1px solid #DDD5BD;padding-top:10px;margin-top:6px}
.cta{display:block;margin:22px auto 0;max-width:640px;background:rgba(244,240,227,.08);border:1px dashed #D4A23A;border-radius:12px;padding:18px;color:#F4F0E3}
.cta b{display:block;font:600 1.3rem Spectral,serif;color:#E9C46A;margin-bottom:6px}
.cta a{display:inline-block;margin-top:10px;background:#B3261E;color:#fff;text-decoration:none;padding:10px 20px;border-radius:6px;font-weight:600}
.share{margin:22px auto 0;max-width:640px;text-align:center}
.share b{display:block;font:600 1.15rem Spectral,serif;color:#E9C46A;margin-bottom:10px}
.share a,.share button{display:inline-block;margin:4px;font:600 1rem "IBM Plex Sans",sans-serif;border:0;border-radius:30px;padding:11px 20px;cursor:pointer;text-decoration:none}
.share .wa{background:#25D366;color:#0B2E17}.share .cp,.share .more{background:#F4F0E3;color:#24302A}
footer{position:relative;z-index:1;text-align:center;font-size:.8rem;color:rgba(244,240,227,.6);padding:0 16px 30px}
footer a{color:inherit}
@media (prefers-reduced-motion:reduce){.snow{display:none}.env .flap,.env .card,.msg{transition:none}}
</style></head><body>
<div class="snow" aria-hidden="true"></div>
<main>
<div class="stage">
<button class="env" id="env" type="button" aria-label="${esc(vt.tap)}">
<span class="back"></span>
<span class="card"><img src="/img/cards/${c.k}-1200.webp" alt="${esc(cardTitle(c.k, l))}"></span>
<span class="front"></span><span class="flap"></span>
<span class="seal"><svg viewBox="-24 -24 48 48" aria-hidden="true"><g fill="none" stroke="#F4F0E3" stroke-width="2.4"><circle r="7"/><circle r="13"/><circle r="19"/></g><circle r="3.2" fill="#F4C46A"/></svg></span>
<span class="to">${c.r ? `${esc(vt.to)}: ${esc(c.r)}` : esc(vt.title)}</span>
<span class="tap">✨ ${esc(vt.tap)} ✨</span>
</button>
</div>
<section class="msg" id="msg">
<h1>${esc(t.hi(c.r))}</h1>
<p>${t.wish(buyer)}<sup>*</sup></p>
${c.g ? `<blockquote>“${esc(c.g)}”<br><span class="from">— ${buyer}</span></blockquote>` : ""}
<p><button class="play" id="play" type="button" data-play="${esc(vt.play)}" data-pause="${esc(vt.pause)}">${esc(vt.pause)}</button></p>
<p class="small">♪ ${esc(vt.music)}</p>
<p class="from">${t.sign}</p>
<p class="note">${esc(t.note(cardTitle(c.k, l)))} ${esc(card.use[l] || card.use.en)}. ${esc(t.why)}</p>
</section>
<div class="share"><b>${esc(vt.shareH)}</b><a class="wa" id="wa" href="#" target="_blank" rel="noopener">💬 ${esc(vt.wa)}</a><button class="cp" id="cp" type="button" data-done="${esc(vt.copied)}">🔗 ${esc(vt.copy)}</button><button class="more" id="more" type="button" hidden>📤 ${esc(vt.more)}</button></div>
<div class="cta"><b>🎄 ${esc(t.ctaH)}</b>${esc(t.cta)}<br><a href="${shop(l, "card")}">${esc(t.link)}</a></div>
</main>
<footer>Global Mine Action Hub · Sydän Ukrainalle ry (Y-tunnus 3543515-1) · <a href="/">sydanukrainalle.org</a></footer>
<script src="/js/shchedryk.js?v=20261224"></script>
<script>
(function(){
  var snow=document.querySelector('.snow');
  if(!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)){
    for(var i=0;i<(innerWidth<700?24:46);i++){var f=document.createElement('i');f.textContent=Math.random()<.5?'❄':'•';
      f.style.left=(Math.random()*100)+'%';f.style.fontSize=(8+Math.random()*14)+'px';f.style.opacity=(.3+Math.random()*.6).toFixed(2);
      f.style.animationDuration=(9+Math.random()*12)+'s';f.style.animationDelay=(-Math.random()*20)+'s';f.style.setProperty('--dx',(Math.random()*80-40)+'px');snow.appendChild(f)}}
  var env=document.getElementById('env'),msg=document.getElementById('msg'),btn=document.getElementById('play'),opened=false;
  function label(){btn.textContent=Shchedryk.playing()?btn.dataset.pause:btn.dataset.play}
  env.addEventListener('click',function(){
    if(opened)return;opened=true;env.classList.add('opened');msg.classList.add('show');
    try{Shchedryk.play();}catch(e){}label();
    var card=env.querySelector('.card');
    for(var i=0;i<14;i++){var s=document.createElement('span');s.className='sparkle';s.style.left=(5+Math.random()*90)+'%';s.style.top=(5+Math.random()*85)+'%';s.style.animationDelay=(1.4+Math.random()*2.4)+'s';env.appendChild(s)}
  });
  btn.addEventListener('click',function(){Shchedryk.playing()?Shchedryk.stop():Shchedryk.play();label()});
  Shchedryk.onend=label;
  var link=location.href,txt=${JSON.stringify(vt.shareText).replace(/</g, '\\u003c')};
  document.getElementById('wa').href='https://wa.me/?text='+encodeURIComponent(txt+'\\n'+link);
  var cp=document.getElementById('cp');
  cp.addEventListener('click',function(){
    function done(){cp.textContent=cp.dataset.done}
    if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(link).then(done,function(){prompt('',link)})}
    else{prompt('',link)}
  });
  var more=document.getElementById('more');
  if(navigator.share){more.hidden=false;more.addEventListener('click',function(){navigator.share({title:document.title,text:txt,url:link}).catch(function(){})})}
})();
</script>
</body></html>`;
}
