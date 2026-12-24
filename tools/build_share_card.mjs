// Builds the free, public musical card the association shares on WhatsApp: /fi/joulu/kortti/
// Same page as the paid online cards (cardPage in src/ecard.js), but static, unsigned, with no
// personal names and with a note that does not claim the card was paid for. Noindex.
// Run: node tools/build_share_card.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { cardPage } from "../src/ecard.js";
import { CARDS } from "../src/cards.js";

const K = "x_toys", URL_ = "https://sydanukrainalle.org/fi/joulu/kortti/";
let h = cardPage({ k: K, l: "fi" });
const sub = (re, to) => {
  if (!re.test(h)) throw new Error("not found: " + re);
  re.lastIndex = 0;
  h = h.replace(re, () => to);
};
const title = "Sinulle on joulukortti 🎄 Avaa ja kuuntele";
sub(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${title}"><meta property="og:url" content="${URL_}">`);
sub(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="Napauta kirjekuorta – kortti avautuu ja ukrainalainen joululaulu ”Štšedryk” soi.">`);
sub(/<h1>[^<]*<\/h1>/, "<h1>Hyvää joulua ja onnellista uutta vuotta!</h1>");
sub(/<p class="note">[\s\S]*?<\/p>/, `<p class="note">* Tähti-kortti, ${CARDS[K].eur} €. Kortin hinnalla ostetaan ${CARDS[K].use.fi}. Koiramme koulutetaan Suomessa humanitaariseen miinanraivaukseen Ukrainassa – jotta perheet voivat turvallisesti palata pelloilleen, kouluihinsa ja leikkikentilleen.</p>`);
sub(/(?<=<div class="cta">[\s\S]*?<a href=")[^"]*/, "/fi/joulu/?utm_source=whatsapp&amp;utm_medium=card&amp;utm_campaign=xmas26#lahjat");
sub(/txt="[^"]*"/, `txt=${JSON.stringify(title)}`);
mkdirSync("public/fi/joulu/kortti", { recursive: true });
writeFileSync("public/fi/joulu/kortti/index.html", h);
console.log("wrote public/fi/joulu/kortti/index.html");
