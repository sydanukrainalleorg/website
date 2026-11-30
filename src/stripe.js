// Card payments (Stripe Checkout) for the Christmas gift services.
// Flow: /api/notify (method "card") → Stripe Checkout page → /api/paid (thank-you page) and /api/stripe (webhook).
// After payment the e-card is sent automatically and the team gets a Telegram message.
// Secret: STRIPE_SECRET_KEY (sk_test_… for testing, sk_live_… for real payments).
// Webhook: open https://sydanukrainalle.org/api/stripe/setup once per key (test and live) to register it.

import { ecardButton, sendEcard } from "./ecard.js";

const SITE = "https://sydanukrainalle.org";
const PAGES = { en: "/christmas/", fi: "/fi/joulu/", uk: "/uk/rizdvo/" };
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
  const page = SITE + (PAGES[o.lang] || PAGES.en);
  const meta = { k: o.key, q: o.qty, l: o.lang, r: o.recipient, re: o.recipientEmail, g: o.greeting, b: o.name, be: o.email, n: o.no, ph: o.phone, co: o.country };
  const s = await stripe(env, "POST", "checkout/sessions", {
    mode: "payment",
    locale: o.lang === "fi" ? "fi" : o.lang === "en" ? "en" : "auto",
    submit_type: "pay",
    customer_email: o.email,
    client_reference_id: o.no,
    success_url: `${SITE}/api/paid?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${page}#order`,
    line_items: [{ quantity: o.qty, price_data: { currency: "eur", unit_amount: Math.round(o.need.eur * 100), product_data: { name: o.need[o.lang] || o.need.en, description: "Global Mine Action Hub · Sydän Ukrainalle ry" } } }],
    metadata: meta,
    payment_intent_data: { description: `${o.no} — ${o.need.en}${o.qty > 1 ? ` × ${o.qty}` : ""}`, receipt_email: o.email, metadata: { n: o.no } },
  });
  return { ok: true, checkout: s.url };
}

// Sends the e-card and the Telegram message once per payment (marked on the PaymentIntent).
async function fulfill(env, sessionId, needs, pay) {
  const s = await stripe(env, "GET", `checkout/sessions/${encodeURIComponent(sessionId)}?expand[]=payment_intent`);
  const m = s.metadata || {};
  const res = { paid: s.payment_status === "paid", m, card: null, eur: (s.amount_total || 0) / 100, live: !!s.livemode };
  if (!res.paid) return res;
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
      `\nПокупатель: ${c.b || "—"}\nEmail: ${c.be || "—"}\nТелефон / WhatsApp: ${m.ph || "—"}\nСтрана посетителя: ${m.co || "—"}\n` +
      `Время (Хельсинки): ${new Date().toLocaleString("ru-RU", { timeZone: "Europe/Helsinki" })}`;
    const body = { text };
    if (need.gift && !need.company && !card.ok && env.TELEGRAM_WEBHOOK_SECRET) {
      try { body.reply_markup = await ecardButton(env.TELEGRAM_WEBHOOK_SECRET, c); } catch {}
    }
    await tg(env, body);
  }
  return { ...res, card: card.ok ? "sent" : "paid", to: card.to, gift: need.gift && !need.company };
}

const THANKS = {
  en: { t: "Thank you!", paid: "Your payment has been received.", sent: (to) => `The Christmas e-card has been sent to ${to}. A receipt is on its way to your email.`, comp: "We will contact you within 1 working day about your company package.", wait: "We are confirming your payment. You will receive the e-card by email shortly.", back: "Back to Christmas gifts", share: "Tell your friends: every gift helps a mine detection dog get ready for work." },
  fi: { t: "Kiitos!", paid: "Maksusi on vastaanotettu.", sent: (to) => `E-joulukortti on lähetetty osoitteeseen ${to}. Kuitti tulee sähköpostiisi.`, comp: "Otamme yhteyttä yrityspaketistasi yhden arkipäivän kuluessa.", wait: "Vahvistamme maksuasi. Saat e-kortin sähköpostiin pian.", back: "Takaisin joululahjoihin", share: "Kerro ystävillesi: jokainen lahja auttaa miinakoiraa valmistautumaan työhönsä." },
  uk: { t: "Дякуємо!", paid: "Вашу оплату отримано.", sent: (to) => `Різдвяну e-листівку надіслано на ${to}. Квитанція надійде вам на пошту.`, comp: "Ми зв’яжемося з вами щодо пакета для компанії протягом одного робочого дня.", wait: "Ми підтверджуємо вашу оплату. E-листівка незабаром надійде на пошту.", back: "Повернутися до різдвяних подарунків", share: "Розкажіть друзям: кожен подарунок допомагає собаці-міношукачу підготуватися до роботи." },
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
  const need = needs[r.m.k] || {};
  const msg = !r.paid ? t.wait : need.company ? t.comp : r.card === "sent" ? t.sent(esc(r.to || r.m.re || r.m.be || "")) : t.wait;
  const html = `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${t.t} — Global Mine Action Hub</title><script src="/js/consent.js"></script>${r.paid && r.live ? `<script>gtag('event','purchase',${JSON.stringify({ transaction_id: id, value: r.eur || 0, currency: "EUR", items: [{ item_id: String(r.m.k || "gift"), item_name: String(need.en || r.m.k || "Christmas gift"), quantity: Number(r.m.q) || 1 }] }).replace(/</g, "\\u003c")});</script>` : ""}</head>
<body style="margin:0;background:#1F3526;font-family:Arial,sans-serif;color:#24302A">
<div style="max-width:560px;margin:40px auto;background:#FBF8EF;border-radius:10px;overflow:hidden;border-top:6px solid #B3261E">
<img src="/img/christmas-ecard-600.jpg" alt="" style="display:block;width:100%;height:auto">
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
  return new Response("ok");
}

// One-time: registers the webhook for the current key (idempotent).
export async function handleStripeSetup(request, env) {
  if (!env.STRIPE_SECRET_KEY) return new Response("STRIPE_SECRET_KEY is not set", { status: 500 });
  const url = `${SITE}/api/stripe`;
  const list = await stripe(env, "GET", "webhook_endpoints?limit=100");
  const found = (list.data || []).find((w) => w.url === url);
  if (found) return new Response(`Webhook already registered ✔ (${found.livemode ? "live" : "test"} mode)`, { headers: { "content-type": "text/plain; charset=utf-8" } });
  const w = await stripe(env, "POST", "webhook_endpoints", { url, enabled_events: ["checkout.session.completed", "checkout.session.async_payment_succeeded"], description: "sydanukrainalle.org — Christmas gifts" });
  return new Response(`Webhook registered ✔ (${w.livemode ? "live" : "test"} mode)`, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
