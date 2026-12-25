// Christmas 2026: the cards sold on /christmas/, /fi/joulu/, /uk/rizdvo/.
// The buyer pays for a Christmas e-card of a given value; each value has its own design
// (public/img/cards/<key>-*.{webp,jpg}, drawn by tools/build_cards.py) and a note on what the money buys.
// Prices here must match PRICES in tools/build_christmas.py.

export const MUSIC_FROM = 5; // € — from this price (= every card since 25.12.2026) the card also has an online animated version with music

export const CARDS = {
  x_day: { eur: 5, color: "#4E7FA8",
    name: { en: "Snowflake", fi: "Lumihiutale", uk: "Сніжинка", ru: "Снежинка" },
    use: { en: "a day of food for a mine detection dog in training", fi: "päivän ruoat koulutuksessa olevalle miinakoiralle", uk: "день харчування для собаки-міношукача, яка навчається", ru: "день корма для собаки-миноискателя" } },
  x_treats: { eur: 10, color: "#B3261E",
    name: { en: "Candle", fi: "Kynttilä", uk: "Свічка", ru: "Свеча" },
    use: { en: "treats the dog earns for every correct find during a week of training", fi: "palkkaherkut, jotka koira ansaitsee jokaisesta oikeasta löydöstä viikon koulutuksessa", uk: "ласощі, які собака отримує за кожну правильну знахідку протягом тижня тренувань", ru: "лакомства-награды за правильные находки на неделю тренировок" } },
  x_toys: { eur: 25, color: "#22305A",
    name: { en: "Star", fi: "Tähti", uk: "Зірка", ru: "Звезда" },
    use: { en: "reward toys and safe scent training aids for a puppy's first search lessons", fi: "palkkalelut ja turvalliset hajukoulutustarvikkeet pennun ensimmäisiin etsintätunteihin", uk: "іграшки-нагороди та безпечні засоби для навчання на запах для перших уроків цуценяти", ru: "игрушки-награды и безопасный набор запахов для первых уроков щенка" } },
  x_month: { eur: 50, color: "#7A1A16",
    name: { en: "Christmas Tree", fi: "Joulukuusi", uk: "Ялинка", ru: "Ёлка" },
    use: { en: "three weeks of quality food for a working dog in training", fi: "kolmen viikon laadukkaat ruoat koulutuksessa olevalle työkoiralle", uk: "три тижні якісного корму для робочої собаки, яка навчається", ru: "три недели качественного корма для рабочей собаки" } },
  x_vacc: { eur: 100, color: "#1F3526",
    name: { en: "Bells", fi: "Kellot", uk: "Дзвіночки", ru: "Колокольчики" },
    use: { en: "vaccinations and a vet check for one puppy", fi: "yhden pennun rokotukset ja eläinlääkärintarkastus", uk: "щеплення та ветеринарний огляд для одного цуценяти", ru: "прививки и ветосмотр для одного щенка" } },
  x_train: { eur: 250, color: "#0B2A3A",
    name: { en: "Northern Lights", fi: "Revontulet", uk: "Північне сяйво", ru: "Северное сияние" },
    use: { en: "a full day of field training for a dog-and-handler team", fi: "kokonainen maastokoulutuspäivä koira–ohjaaja-parille", uk: "повний день польового тренування для пари «собака — кінолог»", ru: "полный день полевой тренировки для пары «собака — кинолог»" } },
  x_vest: { eur: 500, color: "#8A5A10",
    name: { en: "Golden", fi: "Kultainen", uk: "Золота", ru: "Золотая" },
    use: { en: "parts for one prototype of our smart vest, which lets a drone signal the dog to stop", fi: "osat yhteen älyliivimme prototyyppiin, jonka avulla drooni voi antaa koiralle pysähtymismerkin", uk: "деталі для одного прототипу нашого розумного жилета, який дає дрону змогу подати собаці сигнал зупинитися", ru: "детали для одного прототипа умного жилета (дрон подаёт собаке сигнал «стоп»)" } },
  x_puppy: { eur: 2500, color: "#B3261E",
    name: { en: "Puppy", fi: "Pentu", uk: "Цуценя", ru: "Щенок" },
    use: { en: "a working-line puppy that starts training in Finland to find landmines in Ukraine", fi: "työlinjainen pentu, joka aloittaa Suomessa koulutuksen löytääkseen miinoja Ukrainassa", uk: "цуценя робочих ліній, яке починає навчання у Фінляндії, щоб шукати міни в Україні", ru: "щенок рабочих линий, который начнёт обучение в Финляндии для поиска мин в Украине" } },
};

// Full card title in a language, e.g. Christmas card “Snowflake”.
export function cardTitle(key, lang) {
  const c = CARDS[key];
  if (!c) return "";
  const n = c.name[lang] || c.name.en;
  return { en: `Christmas card “${n}”`, fi: `Joulukortti ”${n}”`, uk: `Різдвяна листівка «${n}»`, ru: `Рождественская открытка «${n}»` }[lang] || `Christmas card “${n}”`;
}

// NEEDS entries for worker.js (invoice line, Stripe product name, Telegram).
export function cardNeeds() {
  const out = {};
  for (const [k, c] of Object.entries(CARDS)) {
    out[k] = { gift: true, card: true, eur: c.eur, en: cardTitle(k, "en"), fi: cardTitle(k, "fi"), uk: cardTitle(k, "uk"), ru: `${cardTitle(k, "ru")} — ${c.use.ru}` };
  }
  return out;
}
