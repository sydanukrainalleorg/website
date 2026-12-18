// Card / PayPal payments (Stripe Checkout): Christmas cards and supporting membership (subscriptions).
// Flow: /api/notify (method "card") → Stripe Checkout page → /api/paid (thank-you page) and /api/stripe (webhook).
// After payment the e-card is sent automatically and the team gets a Telegram message.
// Secret: STRIPE_SECRET_KEY (sk_test_… for testing, sk_live_… for real payments).
// Webhook: open https://sydanukrainalle.org/api/stripe/setup once per key (test and live) to register it.

import { ecardButton, sendEcard } from "./ecard.js";

const SITE = "https://sydanukrainalle.org";
const PAGES = { en: "/christmas/", fi: "/fi/joulu/", uk: "/uk/rizdvo/" };
const HOME = { en: "/", fi: "/fi/", uk: "/uk/" };
const DONE = "gmah_done";

function form(obj, prefix, out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null || v === "") continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === "object") form(v, key, out);
    else out.append(key, String(v));
  }
  return out;
}

async function stripe(env, method, path, params) {
  const r = await fetch(`https://api.stripe.com/v1/${path}`, {
    method,
    headers: { authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, ...(params ? { "content-type": "application/x-www-form-urlencoded" } : {}) },
    body: params ? form(params).toString() : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`stripe_${r.status}: ${data?.error?.message || ""}`);
  return data;
}

const tg = (env, body) =>
  fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, ...body }),
  });

// Creates a Checkout Session; returns { ok, checkout } for the browser to open.
export async function startCheckout(env, o) {
  if (!env.STRIPE_SECRET_KEY) return { ok: false, error: "card_not_configured" };
  const page = SITE + (o.need.gift ? (PAGES[o.lang] || PAGES.en) : (HOME[o.lang] || HOME.en));
  const meta = { k: o.key, q: o.qty, l: o.lang, r: o.recipient, re: o.recipientEmail, g: o.greeting, b: o.name, be: o.email, n: o.no, ph: o.phone, co: o.country, src: o.src || "" };
  const s = await stripe(env, "POST", "checkout/sessions", {
    mode: "payment",
    locale: o.lang === "fi" ? "fi" : o.lang === "en" ? "en" : "auto",
    submit_type: "pay",
    customer_email: o.email,
    client_reference_id: o.no,
    success_url: `${SITE}/api/paid?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${page}${o.need.gift ? "#order" : "#support"}`,
    line_items: [{ quantity: o.qty, price_data: { currency: "eur", unit_amount: Math.round(o.need.eur * 100), product_data: { name: o.need[o.lang] || o.need.en, description: "Global Mine Action Hub · Sydän Ukrainalle ry" } } }],
    metadata: meta,
    payment_intent_data: { description: `${o.no} — ${o.need.en}${o.qty > 1 ? ` × ${o.qty}` : ""}`, receipt_email: o.email, metadata: { n: o.no } },
  });
  return { ok: true, checkout: s.url };
}

// Supporting membership: a Stripe subscription (monthly or yearly). Card, Apple Pay, Google Pay, Link and
// PayPal (if PayPal recurring payments are enabled in Stripe) are shown by Stripe automatically.
export async function startMemberCheckout(env, o) {
  if (!env.STRIPE_SECRET_KEY) return { ok: false, error: "card_not_configured" };
  const page = SITE + (HOME[o.lang] || HOME.en);
  const meta = { t: "member", k: o.tier, p: o.period, l: o.lang, b: o.name, be: o.email, n: o.no, ph: o.phone, co: o.country, src: o.src || "" };
  const s = await stripe(env, "POST", "checkout/sessions", {
    mode: "subscription",
    locale: o.lang === "fi" ? "fi" : o.lang === "en" ? "en" : "auto",
    customer_email: o.email,
    client_reference_id: o.no,
    success_url: `${SITE}/api/paid?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${page}#membership`,
    line_items: [{ quantity: 1, price_data: { currency: "eur", unit_amount: Math.round(o.amount * 100), recurring: { interval: o.period === "y" ? "year" : "month" }, product_data: { name: `${o.label} — Sydän Ukrainalle ry` } } }],
    metadata: meta,
    subscription_data: { description: `${o.no} — supporting membership (${o.tierEn})`, metadata: { n: o.no, t: "member", k: o.tier } },
  });
  return { ok: true, checkout: s.url };
}

// Sends the e-card and the Telegram message once per payment (marked on the PaymentIntent).
async function fulfill(env, sessionId, needs, pay) {
  const s = await stripe(env, "GET", `checkout/sessions/${encodeURIComponent(sessionId)}?expand[]=payment_intent&expand[]=subscription`);
  const m = s.metadata || {};
  const res = { paid: s.payment_status === "paid", m, card: null, eur: (s.amount_total || 0) / 100, live: !!s.livemode };
  if (!res.paid) return res;
  if (m.t === "member") return fulfillMember(env, s, res);
  const pi = s.payment_intent;
  if (!pi || pi.metadata?.[DONE]) return { ...res, card: pi?.metadata?.[DONE] || "done" };
  await stripe(env, "POST", `payment_intents/${pi.id}`, { metadata: { [DONE]: "sending" } });

  const need = needs[m.k] || {};
  const c = { k: m.k, q: Number(m.q) || 1, l: m.l, r: m.r, re: m.re, g: m.g, b: m.b, be: m.be, n: m.n };
  let card = { ok: false, to: c.re || c.be };
  if (need.gift && !need.company) {
    try { card = await sendEcard(env, c, needs, pay); } catch (e) { console.log("ecard send failed", e); }
  }
  await stripe(env, "POST", `payment_intents/${pi.id}`, { metadata: { [DONE]: card.ok ? "sent" : "paid" } });

  if (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) {
    const eur = (s.amount_total || 0) / 100;
    const test = s.livemode ? "" : " (ТЕСТОВЫЙ режим Stripe, деньги не списаны)";
    const text =
      `💳 Оплачено онлайн (карта / PayPal)${test} — ${m.n || ""}\n\n` +
      `Вариант: ${need.ru || m.k}${c.q > 1 ? ` × ${c.q}` : ""} (€${eur})\n` +
      (need.gift && !need.company
        ? `E-открытка: ${card.ok ? `✅ отправлена автоматически на ${card.to}${card.copy ? ` (копия покупателю ${card.copy})` : ""}` : "❌ не отправилась — нажмите кнопку ниже"}\n` +
          `Получатель: ${c.r || "сам покупатель"}\nПоздравление: ${c.g || "—"}\n`
        : `Нужно: ${need.company ? "отправить e-открытку и выполнить пакет (логотип, пост, фотоотчёты)" : "связаться с покупателем"}\n`) +
      `\nПокупатель: ${c.b || "—"}\nEmail: ${c.be || "—"}\nТелефон / WhatsApp: ${m.ph || "—"}\nСтрана посетителя: ${m.co || "—"}\nОткуда пришёл: ${m.src || "неизвестно"}\n` +
      `Время (Хельсинки): ${new Date().toLocaleString("ru-RU", { timeZone: "Europe/Helsinki" })}`;
    const body = { text };
    if (need.gift && !need.company && !card.ok && env.TELEGRAM_WEBHOOK_SECRET) {
      try { body.reply_markup = await ecardButton(env.TELEGRAM_WEBHOOK_SECRET, c); } catch {}
    }
    await tg(env, body);
  }
  return { ...res, card: card.ok ? "sent" : "paid", to: card.to, gift: need.gift && !need.company };
}

const TIER_RU = { basic: "Поддерживающий член (€5/мес)", supporter: "Сторонник (€10/мес)", godparent: "Крёстный собаки (€25/мес)", company: "Компания-член (€50/мес)" };

async function fulfillMember(env, s, res) {
  const sub = s.subscription;
  if (!sub || sub.metadata?.[DONE]) return { ...res, member: true };
  await stripe(env, "POST", `subscriptions/${sub.id}`, { metadata: { [DONE]: "sent" } });
  const m = res.m;
  if (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) {
    const test = s.livemode ? "" : " (ТЕСТОВЫЙ режим Stripe, деньги не списаны)";
    const text =
      `🤝💳 Новый поддерживающий член — оплачено онлайн (карта / PayPal)${test}\n\n` +
      `Уровень: ${TIER_RU[m.k] || m.k}\n` +
      `Оплата: ${m.p === "y" ? "раз в год" : "ежемесячно"}, первый платёж €${res.eur}, дальше списывается автоматически\n` +
      `Заявка: ${m.n || "—"}\n` +
      `\nИмя / компания: ${m.b || "—"}\nEmail: ${m.be || "—"}\nТелефон / WhatsApp: ${m.ph || "—"}\nСтрана посетителя: ${m.co || "—"}\nОткуда пришёл: ${m.src || "неизвестно"}\n` +
      `Время (Хельсинки): ${new Date().toLocaleString("ru-RU", { timeZone: "Europe/Helsinki" })}\n\n` +
      `Нужно: утвердить в правлении, внести в реестр членов, отправить приветственное письмо. Отменить подписку: Stripe → Subscriptions.`;
    await tg(env, { text });
  }
  return { ...res, member: true };
}

const WAIT = { en: "We are confirming your payment. You will receive a receipt by email shortly.", fi: "Vahvistamme maksuasi. Saat kuitin sähköpostiisi pian.", uk: "Ми підтверджуємо вашу оплату. Квитанція незабаром надійде вам на пошту." };
const MTHANKS = {
  en: { t: "Thank you!", paid: "Your first membership fee has been received.", msg: "Your fee will now be charged automatically. The board confirms new members and we will send you a welcome email. To stop your membership at any time, just write to info@sydanukrainalle.org.", back: "Back to the website" },
  fi: { t: "Kiitos!", paid: "Ensimmäinen jäsenmaksusi on vastaanotettu.", msg: "Maksu veloitetaan jatkossa automaattisesti. Hallitus hyväksyy uudet jäsenet, ja lähetämme sinulle tervetuloviestin. Voit lopettaa jäsenyyden milloin tahansa kirjoittamalla osoitteeseen info@sydanukrainalle.org.", back: "Takaisin sivustolle" },
  uk: { t: "Дякуємо!", paid: "Ваш перший членський внесок отримано.", msg: "Далі внесок списуватиметься автоматично. Правління підтверджує нових членів, і ми надішлемо вам вітального листа. Припинити членство можна будь-коли: просто напишіть на info@sydanukrainalle.org.", back: "Повернутися на сайт" },
};
const STHANKS = {
  en: { msg: "We will contact you within 1 working day and report back on what your support achieved.", back: "Back to the website" },
  fi: { msg: "Otamme sinuun yhteyttä yhden arkipäivän kuluessa ja kerromme, mitä tukesi on saanut aikaan.", back: "Takaisin sivustolle" },
  uk: { msg: "Ми зв’яжемося з вами протягом одного робочого дня і розповімо, чого досягла ваша підтримка.", back: "Повернутися на сайт" },
};

const THANKS = {
  en: { t: "Thank you!", paid: "Your payment has been received.", sent: (to) => `The Christmas e-card has been sent to ${to}. A receipt is on its way to your email.`, comp: "We will contact you within 1 working day about your company package.", wait: "We are confirming your payment. You will receive the e-card by email shortly.", back: "Back to Christmas cards", share: "Tell your friends: every card helps a mine detection dog get ready for work." },
  fi: { t: "Kiitos!", paid: "Maksusi on vastaanotettu.", sent: (to) => `E-joulukortti on lähetetty osoitteeseen ${to}. Kuitti tulee sähköpostiisi.`, comp: "Otamme yhteyttä yrityspaketistasi yhden arkipäivän kuluessa.", wait: "Vahvistamme maksuasi. Saat e-kortin sähköpostiin pian.", back: "Takaisin joulukortteihin", share: "Kerro ystävillesi: jokainen kortti auttaa miinakoiraa valmistautumaan työhönsä." },
  uk: { t: "Дякуємо!", paid: "Вашу оплату отримано.", sent: (to) => `Різдвяну e-листівку надіслано на ${to}. Квитанція надійде вам на пошту.`, comp: "Ми зв’яжемося з вами щодо пакета для компанії протягом одного робочого дня.", wait: "Ми підтверджуємо вашу оплату. E-листівка незабаром надійде на пошту.", back: "Повернутися до різдвяних листівок", share: "Розкажіть друзям: кожна листівка допомагає собаці-міношукачу підготуватися до роботи." },
};
const esc = (t) => String(t).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));

// Thank-you page after Stripe Checkout.
export async function handlePaid(request, env, needs, pay) {
  const id = new URL(request.url).searchParams.get("session_id") || "";
  let r = { paid: false, m: {} };
  if (env.STRIPE_SECRET_KEY && /^cs_[A-Za-z0-9_]+$/.test(id)) {
    try { r = await fulfill(env, id, needs, pay); } catch (e) { console.log("paid page", e); }
  }
  const lang = THANKS[r.m.l] ? r.m.l : "en";
  const t = THANKS[lang];
  const need = r.m.t === "member" ? {} : needs[r.m.k] || {};
  if (r.m.t === "member" || (r.m.k && !need.gift)) {
    const M = r.m.t === "member" ? MTHANKS[lang] : { ...THANKS[lang], ...STHANKS[lang] };
    const ev = r.paid && r.live ? `<script>gtag('event','purchase',${JSON.stringify({ transaction_id: id, value: r.eur || 0, currency: "EUR", items: [{ item_id: String(r.m.t === "member" ? "member_" + r.m.k : r.m.k), item_name: String(r.m.t === "member" ? "Supporting membership" : need.en || r.m.k), quantity: 1 }] }).replace(/</g, "\\u003c")});</script>` : "";
    const page = `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${M.t} — Global Mine Action Hub</title><script src="/js/consent.js"></script>${ev}</head>
<body style="margin:0;background:#35503A;font-family:Arial,sans-serif;color:#24302A">
<div style="max-width:560px;margin:40px auto;background:#FBF8EF;border-radius:10px;overflow:hidden;border-top:6px solid #C1471D">
<div style="padding:24px 28px"><h1 style="margin:0 0 12px;color:#35503A;font-family:Georgia,serif">${M.t}</h1>
${r.paid ? `<p style="font-size:18px;margin:0 0 10px"><b>${r.m.t === "member" ? M.paid : t.paid}</b>${r.m.n ? ` (${esc(r.m.n)})` : ""}</p>` : ""}
<p style="font-size:16px;line-height:1.5">${r.paid ? M.msg : WAIT[lang]}</p>
<p><a href="${HOME[lang]}" style="display:inline-block;background:#C1471D;color:#fff;text-decoration:none;padding:12px 20px;border-radius:6px">${M.back}</a></p>
<p style="font-size:12px;color:#666">${pay.payee} (Y-tunnus ${pay.businessId}) · ${pay.email}</p></div></div></body></html>`;
    return new Response(page, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
  }
  const msg = !r.paid ? t.wait : need.company ? t.comp : r.card === "sent" ? t.sent(esc(r.to || r.m.re || r.m.be || "")) : t.wait;
  const html = `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${t.t} — Global Mine Action Hub</title><script src="/js/consent.js"></script>${r.paid && r.live ? `<script>gtag('event','purchase',${JSON.stringify({ transaction_id: id, value: r.eur || 0, currency: "EUR", items: [{ item_id: String(r.m.k || "gift"), item_name: String(need.en || r.m.k || "Christmas gift"), quantity: Number(r.m.q) || 1 }] }).replace(/</g, "\\u003c")});</script>` : ""}</head>
<body style="margin:0;background:#1F3526;font-family:Arial,sans-serif;color:#24302A">
<div style="max-width:560px;margin:40px auto;background:#FBF8EF;border-radius:10px;overflow:hidden;border-top:6px solid #B3261E">
<img src="${need.card ? `/img/cards/${esc(r.m.k)}-600.jpg` : "/img/christmas-ecard-600.jpg"}" alt="" style="display:block;width:100%;height:auto">
<div style="padding:24px 28px"><h1 style="margin:0 0 12px;color:#B3261E;font-family:Georgia,serif">🎄 ${t.t}</h1>
${r.paid ? `<p style="font-size:18px;margin:0 0 10px"><b>${t.paid}</b>${r.m.n ? ` (${esc(r.m.n)})` : ""}</p>` : ""}
<p style="font-size:16px;line-height:1.5">${msg}</p>
<p style="font-size:15px;line-height:1.5">${t.share}</p>
<p><a href="${PAGES[lang]}" style="display:inline-block;background:#B3261E;color:#fff;text-decoration:none;padding:12px 20px;border-radius:6px">${t.back}</a></p>
<p style="font-size:12px;color:#666">${pay.payee} (Y-tunnus ${pay.businessId}) · ${pay.email}</p></div></div></body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

// Webhook: the event is re-read from Stripe (so it cannot be forged), then fulfilled as a backup
// for buyers who close the tab before the thank-you page loads.
export async function handleStripeWebhook(request, env, ctx, needs, pay) {
  if (request.method !== "POST" || !env.STRIPE_SECRET_KEY) return new Response("ok");
  let id = "";
  try { id = String((await request.json()).id || ""); } catch {}
  if (!/^evt_[A-Za-z0-9_]+$/.test(id)) return new Response("bad", { status: 400 });
  const ev = await stripe(env, "GET", `events/${id}`).catch(() => null);
  if (!ev) return new Response("unknown", { status: 400 });
  if (ev.type === "checkout.session.completed" || ev.type === "checkout.session.async_payment_succeeded") {
    const sid = ev.data?.object?.id;
    ctx.waitUntil((async () => {
      await new Promise((r) => setTimeout(r, 15000)); // give the thank-you page time to do it first
      try { await fulfill(env, sid, needs, pay); } catch (e) { console.log("webhook fulfill", e); }
    })());
  }
  if (ev.type === "invoice.paid" && ev.data?.object?.billing_reason === "subscription_cycle" && env.TELEGRAM_BOT_TOKEN) {
    const inv = ev.data.object;
    const n = inv.subscription_details?.metadata?.n || inv.parent?.subscription_details?.metadata?.n || "—";
    ctx.waitUntil(tg(env, { text: `🔁 Членский взнос продлён автоматически — €${(inv.amount_paid || 0) / 100}\nЧлен: ${inv.customer_email || "—"}\nЗаявка: ${n}${ev.livemode ? "" : "\n(ТЕСТОВЫЙ режим)"}` }));
  }
  if (ev.type === "invoice.payment_failed" && env.TELEGRAM_BOT_TOKEN) {
    const inv = ev.data.object;
    ctx.waitUntil(tg(env, { text: `⚠️ Не прошло списание членского взноса — €${(inv.amount_due || 0) / 100}\nЧлен: ${inv.customer_email || "—"}\nStripe повторит попытку сам; при необходимости напишите члену.${ev.livemode ? "" : "\n(ТЕСТОВЫЙ режим)"}` }));
  }
  if (ev.type === "customer.subscription.deleted" && env.TELEGRAM_BOT_TOKEN) {
    const sub = ev.data.object;
    ctx.waitUntil(tg(env, { text: `❌ Подписка на членство отменена — заявка ${sub.metadata?.n || "—"}\nНужно: отметить выход в реестре членов.${ev.livemode ? "" : "\n(ТЕСТОВЫЙ режим)"}` }));
  }
  return new Response("ok");
}

const EVENTS = ["checkout.session.completed", "checkout.session.async_payment_succeeded", "invoice.paid", "invoice.payment_failed", "customer.subscription.deleted"];

// One-time: registers the webhook for the current key (idempotent).
export async function handleStripeSetup(request, env) {
  if (!env.STRIPE_SECRET_KEY) return new Response("STRIPE_SECRET_KEY is not set", { status: 500 });
  const url = `${SITE}/api/stripe`;
  const list = await stripe(env, "GET", "webhook_endpoints?limit=100");
  const found = (list.data || []).find((w) => w.url === url);
  if (found) {
    if (EVENTS.every((e) => (found.enabled_events || []).includes(e))) return new Response(`Webhook already registered ✔ (${found.livemode ? "live" : "test"} mode)`, { headers: { "content-type": "text/plain; charset=utf-8" } });
    await stripe(env, "POST", `webhook_endpoints/${found.id}`, { enabled_events: EVENTS, description: "sydanukrainalle.org — payments and memberships" });
    return new Response(`Webhook updated ✔ (${found.livemode ? "live" : "test"} mode): ${EVENTS.join(", ")}`, { headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  const w = await stripe(env, "POST", "webhook_endpoints", { url, enabled_events: EVENTS, description: "sydanukrainalle.org — payments and memberships" });
  return new Response(`Webhook registered ✔ (${w.livemode ? "live" : "test"} mode)`, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
