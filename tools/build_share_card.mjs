// Builds the free, public musical cards the association shares on WhatsApp:
// /christmas/card/, /fi/joulu/kortti/ and /uk/rizdvo/lystivka/
// Same page as the paid online cards (cardPage in src/ecard.js), but static, unsigned, with no
// personal names and with a note that does not claim the card was paid for. Noindex.
// Run: node tools/build_share_card.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { cardPage } from "../src/ecard.js";
import { CARDS } from "../src/cards.js";

const K = "x_toys", C = CARDS[K];
const PAGES = {
  en: {
    path: "/christmas/card/", shop: "/christmas/", sec: "gifts",
    title: "A Christmas card for you 🎄 Open it and listen",
    desc: "Tap the envelope – the card opens and plays the Ukrainian carol “Shchedryk” (Carol of the Bells).",
    h1: "Merry Christmas and a Happy New Year!",
    note: `* The Star card, €${C.eur}. The price of this card buys ${C.use.en}. Our dogs are trained in Finland for humanitarian demining in Ukraine – so that families can safely return to their fields, schools and playgrounds.`,
  },
  fi: {
    path: "/fi/joulu/kortti/", shop: "/fi/joulu/", sec: "lahjat",
    title: "Sinulle on joulukortti 🎄 Avaa ja kuuntele",
    desc: "Napauta kirjekuorta – kortti avautuu ja ukrainalainen joululaulu ”Štšedryk” soi.",
    h1: "Hyvää joulua ja onnellista uutta vuotta!",
    note: `* Tähti-kortti, ${C.eur} €. Kortin hinnalla ostetaan ${C.use.fi}. Koiramme koulutetaan Suomessa humanitaariseen miinanraivaukseen Ukrainassa – jotta perheet voivat turvallisesti palata pelloilleen, kouluihinsa ja leikkikentilleen.`,
  },
  uk: {
    path: "/uk/rizdvo/lystivka/", shop: "/uk/rizdvo/", sec: "podarunky",
    title: "Для вас різдвяна листівка 🎄 Відкрийте й послухайте",
    desc: "Торкніться конверта — листівка відкриється, і зазвучить «Щедрик» Миколи Леонтовича.",
    h1: "З Різдвом і Новим роком!",
    note: `* Листівка «Зірка», ${C.eur} €. За ціну цієї листівки ми купуємо ${C.use.uk}. Наших собак навчають у Фінляндії для гуманітарного розмінування в Україні — щоб родини могли безпечно повернутися до своїх полів, шкіл і дитячих майданчиків.`,
  },
};

for (const [l, p] of Object.entries(PAGES)) {
  let h = cardPage({ k: K, l });
  const sub = (re, to) => {
    if (!re.test(h)) throw new Error("not found: " + re);
    h = h.replace(re, () => to);
  };
  sub(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${p.title}"><meta property="og:url" content="https://sydanukrainalle.org${p.path}">`);
  sub(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${p.desc}">`);
  sub(/<h1>[^<]*<\/h1>/, `<h1>${p.h1}</h1>`);
  sub(/<p class="note">[\s\S]*?<\/p>/, `<p class="note">${p.note}</p>`);
  sub(/(?<=<div class="cta">[\s\S]*?<a href=")[^"]*/, `${p.shop}?utm_source=whatsapp&amp;utm_medium=card&amp;utm_campaign=xmas26#${p.sec}`);
  sub(/txt="[^"]*"/, `txt=${JSON.stringify(p.title)}`);
  mkdirSync("public" + p.path, { recursive: true });
  writeFileSync(`public${p.path}index.html`, h);
  console.log("wrote public" + p.path + "index.html");
}
