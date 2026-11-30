// Christmas e-card: signed link in the Telegram order message → preview page → send by email.
// Used by worker.js (handleNotify adds the link, /api/ecard shows and sends the card).

const ECARD_T = {
  en: { subj: (b) => `Merry Christmas from ${b}!`, hi: (r) => (r ? `Merry Christmas, ${r}!` : "Merry Christmas!"), wish: (b) => `${b} sends you warm greetings for the coming Christmas and wishes you all the very best — health, joy, success in everything you do, and a peaceful sky for everyone.`, gave: "Along with this card, the Global Mine Action Hub project receives a Christmas gift in your name:", why: "It helps train mine detection dogs in Finland for humanitarian demining in Ukraine — so that families can safely return to their fields, schools and playgrounds.", sign: "With warm wishes,<br>Global Mine Action Hub", ctaH: "Does this idea speak to you?", cta: "Give the same gift to someone you care about — from 5 €. They will receive a Christmas card like this one, and a mine detection dog will get what it needs for its training. Or simply forward this card to your friends.", link: "Choose a gift from 5 €", url: "https://sydanukrainalle.org/christmas/?utm_source=ecard&utm_medium=email&utm_campaign=xmas26#gifts" },
  fi: { subj: (b) => `Hyvää joulua – ${b}`, hi: (r) => (r ? `Hyvää joulua, ${r}!` : "Hyvää joulua!"), wish: (b) => `${b} lähettää sinulle lämpimät terveiset lähestyvän joulun kunniaksi ja toivottaa kaikkea hyvää – terveyttä, iloa, menestystä kaikessa mitä teet ja rauhallista taivasta meille kaikille.`, gave: "Tämän kortin myötä Global Mine Action Hub -hanke saa nimissäsi joululahjan:", why: "Lahja auttaa kouluttamaan Suomessa miinakoiria humanitaariseen miinanraivaukseen Ukrainassa – jotta perheet voivat turvallisesti palata pelloilleen, kouluihinsa ja leikkikentilleen.", sign: "Lämpimin terveisin<br>Global Mine Action Hub", ctaH: "Onko ajatus sinulle läheinen?", cta: "Anna sama lahja jollekulle sinulle tärkeälle – alkaen 5 €. Hän saa tällaisen joulukortin, ja miinakoira saa koulutukseensa tarvittavaa. Voit myös lähettää tämän kortin eteenpäin ystävillesi.", link: "Valitse lahja alkaen 5 €", url: "https://sydanukrainalle.org/fi/joulu/?utm_source=ecard&utm_medium=email&utm_campaign=xmas26#lahjat" },
  uk: { subj: (b) => `Вітання з Різдвом від ${b}`, hi: (r) => (r ? `З Різдвом, ${r}!` : "З Різдвом!"), wish: (b) => `${b} щиро вітає вас із прийдешнім Різдвом і бажає всього найкращого — здоров’я, радості, успіхів у всьому, що ви робите, і мирного неба для всіх.`, gave: "Разом із цією листівкою проєкт Global Mine Action Hub отримує від вашого імені різдвяний подарунок:", why: "Він допомагає навчати у Фінляндії собак-міношукачів для гуманітарного розмінування в Україні — щоб родини могли безпечно повернутися до своїх полів, шкіл і дитячих майданчиків.", sign: "З теплими побажаннями,<br>Global Mine Action Hub", ctaH: "Вам близька ця ідея?", cta: "Подаруйте такий самий подарунок тим, кого цінуєте, — від 5 €. Вони отримають таку різдвяну листівку, а собака-міношукач — те, що потрібно для навчання. Або просто перешліть цю листівку друзям.", link: "Обрати подарунок від 5 €", url: "https://sydanukrainalle.org/uk/rizdvo/?utm_source=ecard&utm_medium=email&utm_campaign=xmas26#podarunky" },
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
  return { inline_keyboard: [[{ text: "✉️ Открытка: посмотреть и отправить", url: `https://sydanukrainalle.org/api/ecard?d=${d}&s=${s}` }]] };
}

export function ecardHtml(c, needs, pay) {
  const t = ECARD_T[c.l] || ECARD_T.en;
  const need = needs[c.k] || {};
  const item = String(need[c.l] || need.en || "").replace(/^[^:]*:\s*/, "") + (c.q > 1 ? ` × ${c.q}` : "");
  const buyer = esc(c.b || "");
  return `<div style="background:#1F3526;padding:24px 12px;font-family:Georgia,'Times New Roman',serif">
<div style="max-width:560px;margin:0 auto;background:#FBF8EF;border-radius:10px;overflow:hidden;border-top:6px solid #B3261E">
<img src="https://sydanukrainalle.org/img/christmas-ecard-600.jpg" width="560" alt="" style="display:block;width:100%;height:auto">
<div style="padding:24px 28px;color:#24302A">
<h1 style="margin:0 0 14px;font-size:28px;color:#B3261E">${esc(t.hi(c.r))}</h1>
<p style="font-size:18px;line-height:1.5;margin:0 0 16px">${t.wish(buyer || "Global Mine Action Hub")}</p>
${c.g ? `<p style="font-size:18px;font-style:italic;border-left:3px solid #D4A23A;padding:4px 0 4px 14px;margin:0 0 18px">“${esc(c.g)}”<br><span style="font-size:14px;font-style:normal">— ${buyer}</span></p>` : ""}
<div style="background:#F3EBD3;border-radius:8px;padding:14px 16px;margin:0 0 18px;font-family:Arial,sans-serif">
<p style="font-size:15px;margin:0 0 6px">🎁 ${t.gave}</p>
<p style="font-size:17px;margin:0 0 8px"><b>${esc(item)}</b></p>
<p style="font-size:14px;line-height:1.5;margin:0">${t.why}</p>
</div>
<div style="border:2px dashed #B3261E;border-radius:8px;padding:16px;margin:0 0 22px;text-align:center;font-family:Arial,sans-serif">
<p style="font-size:18px;font-weight:bold;color:#B3261E;margin:0 0 8px">🎄 ${t.ctaH}</p>
<p style="font-size:15px;line-height:1.5;margin:0 0 14px">${t.cta}</p>
<a href="${t.url}" style="display:inline-block;background:#B3261E;color:#fff;text-decoration:none;padding:12px 22px;border-radius:6px;font-size:16px;font-weight:bold">${t.link}</a>
</div>
<p style="font-size:15px;margin:0;font-family:Arial,sans-serif">${t.sign}</p>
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
  const mail = { from: `Global Mine Action Hub <${pay.email}>`, to: [to], bcc: [pay.email], reply_to: pay.email, subject: t.subj(c.b || "Global Mine Action Hub"), html: ecardHtml(c, needs, pay) };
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
  const card = ecardHtml(c, needs, pay);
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
<p style="margin:0 0 12px">Отправляйте только после того, как оплата пришла на Holvi.<br>Кому: <b>${esc(to)}</b>${copy ? `<br>Копия покупателю: ${esc(copy)}` : ""}</p>
<form method="post"><input type="hidden" name="d" value="${esc(d)}"><input type="hidden" name="s" value="${esc(s)}"><button style="font-size:18px;padding:12px 20px;background:#B3261E;color:#fff;border:0;border-radius:6px;cursor:pointer">✉️ Отправить открытку</button></form></div>${card}`);
}
