#!/usr/bin/env python3
"""Builds the Christmas 2026 gift pages: /christmas/ (EN), /fi/joulu/ (FI), /uk/rizdvo/ (UK).

Visitors buy a gift service (a concrete item of the mine detection dog programme + a personal
Christmas e-card). The order goes to /api/notify, which returns an invoice (Holvi IBAN, reference,
QR code, virtual barcode), emails it as a PDF and notifies the team in Telegram.

Run: python3 tools/build_christmas.py
"""
import json, re, html
from urllib.parse import quote
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "public"
SITE = "https://sydanukrainalle.org"
URLS = {"en": "/christmas/", "fi": "/fi/joulu/", "uk": "/uk/rizdvo/"}
HOMES = {"en": "/", "fi": "/fi/", "uk": "/uk/"}
LOCALE = {"en": "en_GB", "fi": "fi_FI", "uk": "uk_UA"}
CALENDLY = "https://calendly.com/aroi/gmah"

GIFTS = ["x_day", "x_treats", "x_toys", "x_month", "x_vacc", "x_train", "x_vest", "x_puppy"]
# Card prices — keep in sync with src/cards.js (eur) and its names/notes below
PRICES = {"x_day": 5, "x_treats": 10, "x_toys": 25, "x_month": 50, "x_vacc": 100, "x_train": 250,
          "x_vest": 500, "x_puppy": 2500, "c_support": 500, "c_partner": 2500, "c_lead": 5000}
COMPANY = ["c_support", "c_partner", "c_lead"]
MUSIC_FROM = 5
# card name and what the money buys (same texts as src/cards.js)
CARDS = {
  "x_day": ({"en": "Snowflake", "fi": "Lumihiutale", "uk": "Сніжинка"},
            {"en": "a day of food for a mine detection dog in training", "fi": "päivän ruoat koulutuksessa olevalle miinakoiralle", "uk": "день харчування для собаки-міношукача, яка навчається"}),
  "x_treats": ({"en": "Candle", "fi": "Kynttilä", "uk": "Свічка"},
            {"en": "treats the dog earns for every correct find during a week of training", "fi": "palkkaherkut, jotka koira ansaitsee jokaisesta oikeasta löydöstä viikon koulutuksessa", "uk": "ласощі, які собака отримує за кожну правильну знахідку протягом тижня тренувань"}),
  "x_toys": ({"en": "Star", "fi": "Tähti", "uk": "Зірка"},
            {"en": "reward toys and safe scent training aids for a puppy's first search lessons", "fi": "palkkalelut ja turvalliset hajukoulutustarvikkeet pennun ensimmäisiin etsintätunteihin", "uk": "іграшки-нагороди та безпечні засоби для навчання на запах для перших уроків цуценяти"}),
  "x_month": ({"en": "Christmas Tree", "fi": "Joulukuusi", "uk": "Ялинка"},
            {"en": "three weeks of quality food for a working dog in training", "fi": "kolmen viikon laadukkaat ruoat koulutuksessa olevalle työkoiralle", "uk": "три тижні якісного корму для робочої собаки, яка навчається"}),
  "x_vacc": ({"en": "Bells", "fi": "Kellot", "uk": "Дзвіночки"},
            {"en": "vaccinations and a vet check for one puppy", "fi": "yhden pennun rokotukset ja eläinlääkärintarkastus", "uk": "щеплення та ветеринарний огляд для одного цуценяти"}),
  "x_train": ({"en": "Northern Lights", "fi": "Revontulet", "uk": "Північне сяйво"},
            {"en": "a full day of field training for a dog-and-handler team", "fi": "kokonainen maastokoulutuspäivä koira–ohjaaja-parille", "uk": "повний день польового тренування для пари «собака — кінолог»"}),
  "x_vest": ({"en": "Golden", "fi": "Kultainen", "uk": "Золота"},
            {"en": "parts for one prototype of our smart vest, which lets a drone signal the dog to stop", "fi": "osat yhteen älyliivimme prototyyppiin, jonka avulla drooni voi antaa koiralle pysähtymismerkin", "uk": "деталі для одного прототипу нашого розумного жилета, який дає дрону змогу подати собаці сигнал зупинитися"}),
  "x_puppy": ({"en": "Puppy", "fi": "Pentu", "uk": "Цуценя"},
            {"en": "a working-line puppy that starts training in Finland to find landmines in Ukraine", "fi": "työlinjainen pentu, joka aloittaa Suomessa koulutuksen löytääkseen miinoja Ukrainassa", "uk": "цуценя робочих ліній, яке починає навчання у Фінляндії, щоб шукати міни в Україні"}),
}

def card_title(key, lang):
    n = CARDS[key][0][lang]
    return {"en": f"“{n}” card", "fi": f"{n}-kortti", "uk": f"Листівка «{n}»"}[lang]
# card anchors used by Google Ads sitelinks
ANCHORS = {
    "en": {"x_day": "day", "x_month": "food", "x_puppy": "puppy"},
    "fi": {"x_day": "paiva", "x_month": "ruoka", "x_puppy": "pentu"},
    "uk": {"x_day": "den", "x_month": "korm", "x_puppy": "tsutsenia"},
}
SEC = {  # section ids
    "en": {"gifts": "gifts", "how": "ecard", "companies": "companies", "faq": "faq"},
    "fi": {"gifts": "lahjat", "how": "ekortti", "companies": "yritykset", "faq": "kysymykset"},
    "uk": {"gifts": "podarunky", "how": "lystivka", "companies": "kompanii", "faq": "pytannia"},
}

T = {
"en": dict(
  f_rec_email="Recipient's email (optional)",
  f_rec_hint="Don't know the email? Leave it empty: the card comes to you, and you forward it on WhatsApp.",
    festive='A card that does good',
  greet='Merry Christmas!',
  nudge='This Christmas, a card can mean a safer spring for a family in Ukraine.',
  count='{n} days until Christmas Eve',
  count1='1 day until Christmas Eve',
  count0='Merry Christmas! Cards are still available until 7 January.',
  seo_title="Christmas Cards That Help Find Landmines | GMAH",
  desc="Send a musical Christmas e-card from €5 by email or WhatsApp: eight designs. The money buys food, training or a puppy for mine detection dogs.",
  og_title="Christmas cards that help clear Ukraine's fields",
  keywords="charity christmas cards, christmas e-card, musical christmas card, mine detection dogs, humanitarian demining Ukraine",
  nav_btn="Choose a card", home="← Home", kicker="Christmas 2026",
  h1="Christmas cards that help clear Ukraine's fields",
  lead="Buy a Christmas e-card from €5 to €2,500. Every value has its own design, and every card is also an animated online card with the Ukrainian carol “Shchedryk”. We send it to you or straight to the person you choose — and the money buys concrete things for our mine detection dogs.",
  cta1="Choose a card", cta2="For companies",
  facts=[("From €5", "8 designs — one for each value"), ("♪ With music", "every card is animated and plays a carol"), ("Registered association", "Sydän Ukrainalle ry, Finland, Y-tunnus 3543515-1")],
  img_alt="Malinois puppy in a basket with a red bow under a Christmas tree in the snow",
  gifts_h="Choose a card", gifts_p="The price is the price of the card. The note under each card shows what we buy with the money. Prices include no VAT.",
  pick="Choose this card", music_lbl="♪ Musical card", fn="* With the money from this card we buy",
  card_alt="Christmas card design",
  items={
    "x_day": ("A day of food", "One day of food for a mine detection dog in training. You can choose several days."),
    "x_treats": ("Training rewards for a week", "Treats the dog earns for every correct find during a week of training."),
    "x_toys": ("Toys and scent kit", "Reward toys and safe scent training aids for a puppy's first search lessons."),
    "x_month": ("A month of food", "A month of quality food for a working dog in training."),
    "x_vacc": ("Puppy vaccinations", "A full set of vaccinations and a vet check for one puppy."),
    "x_train": ("A day of field training", "A full training day in the field for a dog-and-handler team."),
    "x_vest": ("Smart vest prototype", "Parts for one prototype of our vest that lets a drone signal the dog to stop."),
    "x_puppy": ("A future mine detection puppy", "A working-line puppy that starts training in Finland to find landmines in Ukraine."),
    "c_support": ("Supporter", "Two field training days. Your logo on our partners page and a ready Christmas e-card with your logo for your clients."),
    "c_partner": ("Partner", "A future mine detection puppy named together with your team, everything in Supporter, and photo updates on the puppy's progress."),
    "c_lead": ("Lead partner", "A puppy plus food and vaccinations for our first group of dogs, a thank-you post on our social media and a short video for your staff."),
  },
  how_h="How it works",
  steps=["Choose a card and fill in the form: who it is for and your greeting.",
         "Pay online by card, Apple Pay, Google Pay or PayPal — or get an invoice for a bank transfer to our Holvi account or a crypto payment.",
         "After an online payment, the card goes out by email at once — to you or straight to the person you are giving it to. After a bank transfer, within 1 working day of the payment arriving."],
  deadline="Cards are on sale until 7 January – after online payment the card is emailed right away.",
  f_gift="Card", f_qty="Quantity", f_name="Your name", f_email="Email", f_phone="Phone or WhatsApp (optional)",
  f_rec="Who is the card for? (name on the card, optional)", f_greet="Your greeting on the card (optional)",
  f_pay="Payment method", pay_bank="Bank transfer (SEPA), invoice", pay_card="Card, Apple Pay, Google Pay, PayPal", f_submit_card="Pay securely", redirecting="Opening the secure payment page…",
  f_consent="I agree that Sydän Ukrainalle ry uses my details to send the invoice and the card.",
  f_submit="Get the invoice", total="Total",
  after_pay="After your payment arrives, we send the card within 1 working day.",
  comp_h="For companies: Christmas cards for your clients and team",
  comp_p="Instead of client gifts, send our Christmas cards to your clients, partners and staff — any design and value from the list above.",
  comp_pick="Choose this package",
  matching="Send us the list of recipients and your greeting: we send every card for you and issue one invoice to your company.",
  write="Write to us", subj="Christmas cards for our company",
  book="Book a 15-minute call",
  faq_h="Questions",
  faq=[("Is this a donation?", "No. You buy a Christmas e-card from Sydän Ukrainalle ry at the price shown. The money from the card goes to the dog programme item named under it. The association is not VAT-registered, so prices include no VAT."),
       ("Can I send the card on WhatsApp?", "Yes. Leave the recipient's email empty and the card comes to your own email. Tap “Share on WhatsApp” in it and choose the person — they get a link to the animated card with your greeting and music."),
       ("How are the cards different?", "Each value has its own design — from the Snowflake card at €5 to the Puppy card at €2,500. From the email, every card opens as an animated online card with the Ukrainian carol “Shchedryk” by Mykola Leontovych, known around the world as Carol of the Bells."),
       ("When does the card arrive?", "Straight after an online payment. After a bank transfer, within 1 working day after the payment reaches our account; a SEPA transfer usually takes 1–2 banking days."),
       ("Can I pay from outside Europe?", "Yes: by an international bank transfer to our IBAN or in crypto (Bitcoin, USDT, USDC, ETH, BNB). Choose the method in the form."),
       ("What is the money used for?", "Food, vet care, training and equipment for the dogs at our training base near Iisalmi, Finland. Dogs trained by GMAH are meant for humanitarian demining in Ukraine.")],
  footer="Global Mine Action Hub is a program run within Sydän Ukrainalle ry, a registered Finnish non-profit association (Y-tunnus 3543515-1).",
  privacy="Privacy policy", privacy_url="/privacy/",
),
"fi": dict(
  f_rec_email="Saajan sähköposti (vapaaehtoinen)",
  f_rec_hint="Etkö tiedä sähköpostia? Jätä kenttä tyhjäksi: kortti tulee sinulle, ja voit välittää sen WhatsAppissa.",
    festive='Kortti, joka tekee hyvää',
  greet='Hyvää joulua!',
  nudge='Tänä jouluna joulukortti voi tarkoittaa turvallisempaa kevättä perheelle Ukrainassa.',
  count='Jouluaattoon {n} päivää',
  count1='Jouluaattoon 1 päivä',
  count0='Hyvää joulua! Kortteja voi ostaa vielä 7.1. asti.',
  seo_title="Joulukortit, jotka auttavat löytämään miinoja | GMAH",
  desc="Lähetä musiikillinen e-joulukortti alkaen 5 € sähköpostilla tai WhatsAppissa. Rahoilla ostetaan miinakoirille ruokaa, koulutusta tai pentu.",
  og_title="Joulukortit, jotka auttavat raivaamaan Ukrainan pellot",
  keywords="hyväntekeväisyys joulukortti, sähköinen joulukortti, e-joulukortti, musiikkikortti, miinakoirat, miinanraivaus Ukraina",
  nav_btn="Valitse kortti", home="← Etusivu", kicker="Joulu 2026",
  h1="Joulukortit, jotka auttavat raivaamaan Ukrainan pellot",
  lead="Osta e-joulukortti 5–2 500 eurolla. Jokaisella hinnalla on oma kuvansa, ja jokainen kortti on myös animoitu verkkokortti ukrainalaisella joululaululla ”Štšedryk”. Lähetämme sen sinulle tai suoraan valitsemallesi henkilölle – ja rahoilla ostetaan konkreettisia asioita miinakoirillemme.",
  cta1="Valitse kortti", cta2="Yrityksille",
  facts=[("Alkaen 5 €", "8 kuvaa – oma jokaiselle hinnalle"), ("♪ Musiikilla", "jokainen kortti on animoitu ja soi"), ("Rekisteröity yhdistys", "Sydän Ukrainalle ry, Y-tunnus 3543515-1")],
  img_alt="Malinois-pentu korissa punaisen rusetin kanssa joulukuusen alla lumessa",
  gifts_h="Valitse kortti", gifts_p="Hinta on kortin hinta. Kortin alla kerrotaan, mitä rahoilla ostetaan. Hinnoissa ei ole arvonlisäveroa.",
  pick="Valitse tämä kortti", music_lbl="♪ Musiikkikortti", fn="* Kortin rahoilla ostamme",
  card_alt="Joulukortin kuva",
  items={
    "x_day": ("Päivän ruoat", "Yhden päivän ruoat koulutuksessa olevalle miinakoiralle. Voit valita useamman päivän."),
    "x_treats": ("Palkkaherkut viikoksi", "Herkut, jotka koira ansaitsee jokaisesta oikeasta löydöstä viikon koulutuksen aikana."),
    "x_toys": ("Lelut ja hajusarja", "Palkkalelut ja turvalliset hajukoulutusvälineet pennun ensimmäisiin etsintätunteihin."),
    "x_month": ("Kuukauden ruoat", "Kuukauden laadukkaat ruoat koulutuksessa olevalle työkoiralle."),
    "x_vacc": ("Pennun rokotukset", "Yhden pennun rokotukset ja eläinlääkärintarkastus."),
    "x_train": ("Maastokoulutuspäivä", "Kokonainen koulutuspäivä maastossa koira–ohjaaja-parille."),
    "x_vest": ("Älyliivin prototyyppi", "Osat yhteen liiviprototyyppiin, jonka avulla drooni voi antaa koiralle pysähtymismerkin."),
    "x_puppy": ("Tuleva miinakoiranpentu", "Käyttölinjainen pentu, joka aloittaa koulutuksen Suomessa löytääkseen miinoja Ukrainassa."),
    "c_support": ("Tukija", "Kaksi maastokoulutuspäivää. Logonne kumppanisivullemme ja valmis e-joulukortti logollanne asiakkaillenne."),
    "c_partner": ("Kumppani", "Tuleva miinakoiranpentu, jolle annatte nimen yhdessä tiiminne kanssa, kaikki Tukija-paketin edut sekä kuvapäivitykset pennun edistymisestä."),
    "c_lead": ("Pääkumppani", "Pentu sekä ruoka ja rokotukset ensimmäiselle koiraryhmällemme, kiitosjulkaisu somessa ja lyhyt video henkilöstöllenne."),
  },
  how_h="Näin se toimii",
  steps=["Valitse kortti ja täytä lomake: kenelle kortti on ja tervehdyksesi.",
         "Maksa verkossa kortilla, Apple Paylla, Google Paylla tai PayPalilla – tai hae lasku tilisiirtoa Holvi-tilillemme tai kryptomaksua varten.",
         "Verkkomaksun jälkeen kortti lähtee sähköpostilla heti – sinulle tai suoraan saajalle. Tilisiirron jälkeen yhden arkipäivän kuluessa maksun saapumisesta."],
  deadline="Kortteja voi ostaa 7.1. asti – verkkomaksun jälkeen kortti lähtee sähköpostiin heti.",
  f_gift="Kortti", f_qty="Määrä", f_name="Nimesi", f_email="Sähköposti", f_phone="Puhelin tai WhatsApp (vapaaehtoinen)",
  f_rec="Kenelle kortti on? (nimi korttiin, vapaaehtoinen)", f_greet="Tervehdyksesi korttiin (vapaaehtoinen)",
  f_pay="Maksutapa", pay_bank="Tilisiirto (SEPA), lasku", pay_card="Kortti, Apple Pay, Google Pay, PayPal", f_submit_card="Maksa turvallisesti", redirecting="Avataan suojattu maksusivu…",
  f_consent="Hyväksyn, että Sydän Ukrainalle ry käyttää tietojani laskun ja kortin lähettämiseen.",
  f_submit="Hae lasku", total="Yhteensä",
  after_pay="Kun maksusi on saapunut, lähetämme kortin yhden arkipäivän kuluessa.",
  comp_h="Yrityksille: joulukortit asiakkaille ja henkilöstölle",
  comp_p="Asiakaslahjojen sijaan lähetä joulukorttejamme asiakkaillesi, kumppaneillesi ja henkilöstöllesi – mikä tahansa yllä olevista kuvista ja hinnoista.",
  comp_pick="Valitse tämä paketti",
  matching="Lähetä meille vastaanottajien lista ja tervehdyksesi: lähetämme jokaisen kortin puolestanne ja laskutamme yrityksenne yhdellä laskulla.",
  write="Kirjoita meille", subj="Joulukortit yrityksellemme",
  book="Varaa 15 minuutin puhelu",
  faq_h="Kysymyksiä",
  faq=[("Onko tämä lahjoitus?", "Ei. Ostat Sydän Ukrainalle ry:ltä e-joulukortin ilmoitettuun hintaan. Kortin rahat käytetään sen alla mainittuun koiraohjelman kohteeseen. Yhdistys ei ole alv-rekisterissä, joten hinnoissa ei ole arvonlisäveroa."),
       ("Miten kortit eroavat toisistaan?", "Jokaisella hinnalla on oma kuvansa – 5 euron Lumihiutale-kortista 2 500 euron Pentu-korttiin. Jokainen kortti avautuu sähköpostista myös animoituna verkkokorttina, jossa soi Mykola Leontovytšin ukrainalainen joululaulu ”Štšedryk”, maailmalla tunnettu nimellä Carol of the Bells."),
       ("Voinko lähettää kortin WhatsAppissa?", "Kyllä. Jätä saajan sähköposti tyhjäksi, niin kortti tulee omaan sähköpostiisi. Napauta viestissä ”Jaa WhatsAppissa” ja valitse henkilö – hän saa linkin animoituun korttiin, jossa on tervehdyksesi ja musiikki."),
       ("Milloin kortti tulee?", "Heti verkkomaksun jälkeen. Tilisiirrolla yhden arkipäivän kuluessa siitä, kun maksusi on tilillämme; SEPA-tilisiirto kestää yleensä 1–2 pankkipäivää."),
       ("Voinko maksaa ulkomailta?", "Kyllä: kansainvälisellä tilisiirrolla IBAN-tilillemme tai kryptovaluutalla (Bitcoin, USDT, USDC, ETH, BNB). Valitse maksutapa lomakkeessa."),
       ("Mihin rahat käytetään?", "Koirien ruokaan, eläinlääkäriin, koulutukseen ja varusteisiin koulutustukikohdassamme Iisalmen lähellä. GMAH:n kouluttamat koirat on tarkoitettu humanitaariseen miinanraivaukseen Ukrainassa.")],
  footer="Global Mine Action Hub on Sydän Ukrainalle ry:n ohjelma. Sydän Ukrainalle ry on rekisteröity suomalainen yleishyödyllinen yhdistys (Y-tunnus 3543515-1).",
  privacy="Tietosuojaseloste", privacy_url="/fi/privacy/",
),
"uk": dict(
  f_rec_email="Email отримувача (необов'язково)",
  f_rec_hint="Не знаєте email? Залиште поле порожнім: листівка прийде вам, і ви перешлете її у WhatsApp.",
    festive='Листівка, що робить добро',
  greet='З Різдвом!',
  nudge='Цього Різдва листівка може означати безпечнішу весну для родини в Україні.',
  count='Днів до Святвечора: {n}',
  count1='До Святвечора — 1 день',
  count0='З Різдвом! Листівки можна придбати до 7 січня.',
  seo_title="Різдвяні листівки, що допомагають шукати міни | GMAH",
  desc="Надішліть музичну різдвяну e-листівку від 5 € на email або у WhatsApp. Кошти — на корм, навчання чи цуценя для собак-міношукачів.",
  og_title="Різдвяні листівки, що допомагають очистити поля України",
  keywords="благодійна різдвяна листівка, електронна листівка з Різдвом, музична листівка, Щедрик, собаки-міношукачі, гуманітарне розмінування",
  nav_btn="Обрати листівку", home="← Головна", kicker="Різдво 2026",
  h1="Різдвяні листівки, що допомагають очистити поля України",
  lead="Придбайте різдвяну e-листівку від 5 до 2 500 €. У кожної ціни свій дизайн, і кожна листівка анімована, з «Щедриком» Миколи Леонтовича. Ми надішлемо її вам або одразу тому, кого ви оберете, — а за ці кошти купимо конкретні речі для наших собак-міношукачів.",
  cta1="Обрати листівку", cta2="Для компаній",
  facts=[("Від 5 €", "8 дизайнів — свій для кожної ціни"), ("♪ З музикою", "кожна листівка анімована і звучить"), ("Зареєстрована асоціація", "Sydän Ukrainalle ry, Фінляндія, Y-tunnus 3543515-1")],
  img_alt="Цуценя малінуа в кошику з червоним бантом під ялинкою на снігу",
  gifts_h="Оберіть листівку", gifts_p="Ціна — це ціна листівки. Під кожною листівкою вказано, що ми купимо за ці кошти. Ціни без ПДВ.",
  pick="Обрати цю листівку", music_lbl="♪ Музична листівка", fn="* За кошти з цієї листівки ми купимо",
  card_alt="Дизайн різдвяної листівки",
  items={
    "x_day": ("День харчування", "Харчування на один день для собаки-міношукача, яка проходить навчання. Можна обрати кілька днів."),
    "x_treats": ("Ласощі-нагороди на тиждень", "Ласощі, які собака заробляє за кожну правильну знахідку протягом тижня тренувань."),
    "x_toys": ("Іграшки та набір запахів", "Іграшки-нагороди та безпечні засоби для навчання на запах для перших уроків пошуку цуценяти."),
    "x_month": ("Місяць харчування", "Місяць якісного корму для робочої собаки, яка навчається."),
    "x_vacc": ("Щеплення для цуценяти", "Повний комплект щеплень і ветеринарний огляд для одного цуценяти."),
    "x_train": ("День польового тренування", "Повний день тренування в полі для команди «собака + кінолог»."),
    "x_vest": ("Прототип розумного жилета", "Деталі для одного прототипу жилета, через який дрон подає собаці сигнал зупинитися."),
    "x_puppy": ("Майбутнє цуценя-міношукач", "Цуценя робочої лінії, яке почне навчання у Фінляндії, щоб знаходити міни в Україні."),
    "c_support": ("Прихильник", "Два дні польових тренувань. Ваш логотип на нашій сторінці партнерів і готова різдвяна e-листівка з вашим логотипом для ваших клієнтів."),
    "c_partner": ("Партнер", "Майбутнє цуценя-міношукач, якому ви дасте ім'я разом зі своєю командою, усе з пакета «Прихильник» і фотозвіти про успіхи цуценяти."),
    "c_lead": ("Головний партнер", "Цуценя, а також корм і щеплення для нашої першої групи собак, подяка в соцмережах і коротке відео для ваших працівників."),
  },
  how_h="Як це працює",
  steps=["Оберіть листівку і заповніть форму: кому вона і ваше привітання.",
         "Оплатіть онлайн карткою, Apple Pay, Google Pay або PayPal — або отримайте рахунок для переказу на наш рахунок Holvi чи для криптоплатежу.",
         "Після онлайн-оплати листівка одразу надходить на email — вам або тому, кому ви її даруєте. Після банківського переказу — протягом одного робочого дня після надходження оплати."],
  deadline="Листівки можна купити до 7 січня — після онлайн-оплати листівка одразу надходить на email.",
  f_gift="Листівка", f_qty="Кількість", f_name="Ваше ім'я", f_email="Email", f_phone="Телефон або WhatsApp (необов'язково)",
  f_rec="Кому листівка? (ім'я на листівці, необов'язково)", f_greet="Ваше привітання на листівці (необов'язково)",
  f_pay="Спосіб оплати", pay_bank="Банківський переказ (SEPA), рахунок", pay_card="Картка, Apple Pay, Google Pay, PayPal", f_submit_card="Оплатити безпечно", redirecting="Відкриваємо захищену сторінку оплати…",
  f_consent="Я погоджуюся, що Sydän Ukrainalle ry використає мої дані, щоб надіслати рахунок і листівку.",
  f_submit="Отримати рахунок", total="Разом",
  after_pay="Після надходження оплати ми надішлемо листівку протягом одного робочого дня.",
  comp_h="Для компаній: різдвяні листівки для клієнтів і команди",
  comp_p="Замість подарунків клієнтам надішліть наші різдвяні листівки клієнтам, партнерам і працівникам — будь-який дизайн і ціну зі списку вище.",
  comp_pick="Обрати цей пакет",
  matching="Надішліть нам список отримувачів і ваше привітання: ми розішлемо кожну листівку за вас і виставимо компанії один рахунок.",
  write="Написати нам", subj="Різдвяні листівки для нашої компанії",
  book="Записатися на 15-хвилинний дзвінок",
  faq_h="Запитання",
  faq=[("Це пожертва?", "Ні. Ви купуєте в Sydän Ukrainalle ry різдвяну e-листівку за вказаною ціною. Кошти за листівку йдуть на позицію програми собак, зазначену під нею. Асоціація не є платником ПДВ, тому ціни без ПДВ."),
       ("Чим відрізняються листівки?", "У кожної ціни свій дизайн — від «Сніжинки» за 5 € до «Цуценяти» за 2 500 €. З листа кожна листівка відкривається як анімована онлайн-листівка, у якій звучить «Щедрик» Миколи Леонтовича — у світі його знають як Carol of the Bells."),
       ("Чи можна надіслати листівку у WhatsApp?", "Так. Залиште email отримувача порожнім — листівка прийде на вашу пошту. Натисніть у листі «Поділитися у WhatsApp» і виберіть людину: вона отримає посилання на анімовану листівку з вашим привітанням і музикою."),
       ("Коли прийде листівка?", "Одразу після онлайн-оплати. Після банківського переказу — протягом одного робочого дня після надходження коштів на наш рахунок; SEPA-переказ зазвичай іде 1–2 банківські дні."),
       ("Чи можна оплатити з-за кордону?", "Так: міжнародним переказом на наш IBAN або криптовалютою (Bitcoin, USDT, USDC, ETH, BNB). Оберіть спосіб у формі."),
       ("На що підуть гроші?", "На корм, ветеринарію, навчання та спорядження собак на нашій навчальній базі біля Ійсалмі у Фінляндії. Собаки, яких готує GMAH, призначені для гуманітарного розмінування в Україні.")],
  footer="Global Mine Action Hub — програма асоціації Sydän Ukrainalle ry, зареєстрованої неприбуткової організації у Фінляндії (Y-tunnus 3543515-1).",
  privacy="Політика конфіденційності", privacy_url="/uk/privacy/",
),
}


BOW = ('<svg class="bow" viewBox="0 0 92 60" aria-hidden="true"><path d="M46 30 C30 4 6 6 8 22 C10 36 34 34 46 30Z" fill="#B3261E"/>'
       '<path d="M46 30 C62 4 86 6 84 22 C82 36 58 34 46 30Z" fill="#B3261E"/><path d="M46 30 C30 4 6 6 8 22" fill="none" stroke="#7E1A14" stroke-width="2"/>'
       '<path d="M46 30 C62 4 86 6 84 22" fill="none" stroke="#7E1A14" stroke-width="2"/><path d="M42 32 L30 58 L38 54 L42 60 L46 34Z" fill="#9E211A"/>'
       '<path d="M50 32 L62 58 L54 54 L50 60 L46 34Z" fill="#9E211A"/><circle cx="46" cy="30" r="7" fill="#D4A23A"/></svg>')
TREE = ('<svg viewBox="0 0 34 40" aria-hidden="true"><path d="M17 2 L27 16 H22 L31 28 H3 L12 16 H7Z" fill="#2E5A3A"/><rect x="14.5" y="28" width="5" height="7" fill="#6B4A2B"/>'
        '<circle cx="13" cy="20" r="1.8" fill="#B3261E"/><circle cx="21" cy="23" r="1.8" fill="#D4A23A"/><circle cx="18" cy="13" r="1.5" fill="#B3261E"/><path d="M17 0 l1.2 2.6 2.8.3-2.1 1.9.6 2.8-2.5-1.4-2.5 1.4.6-2.8-2.1-1.9 2.8-.3z" fill="#D4A23A"/></svg>')
BIGTREE = ('<svg class="xmas-tree" viewBox="0 0 150 190" aria-hidden="true"><path d="M75 14 L112 66 H94 L128 112 H104 L142 160 H8 L46 112 H22 L56 66 H38Z" fill="#2E5A3A"/>'
           '<rect x="66" y="160" width="18" height="24" fill="#6B4A2B"/><path d="M50 92 Q75 104 100 88 M36 136 Q75 152 116 132" fill="none" stroke="#D4A23A" stroke-width="2.5"/>'
           '<circle cx="62" cy="80" r="5" fill="#B3261E"/><circle cx="92" cy="104" r="5" fill="#D4A23A"/><circle cx="54" cy="124" r="5" fill="#D4A23A"/><circle cx="100" cy="144" r="6" fill="#B3261E"/><circle cx="76" cy="118" r="4" fill="#F4F0E3"/>'
           '<path d="M75 0 l4.4 9 9.9 1.4-7.2 7 1.7 9.9-8.8-4.7-8.8 4.7 1.7-9.9-7.2-7 9.9-1.4z" fill="#D4A23A"/></svg>')
STAR = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1l2.6 5.6 6.1.6-4.6 4.1 1.3 6-5.4-3.1-5.4 3.1 1.3-6L1.3 7.2l6.1-.6z" fill="#D4A23A"/></svg>'

def money(lang, n):
    s = f"{n:,}".replace(",", " " if lang != "en" else ",")
    return f"€{s}" if lang == "en" else f"{s} €"

e = html.escape
tpl = (ROOT / "dog-handler/index.html").read_text()
css_base = re.search(r"<style>(.*?)</style>", tpl, re.S).group(1)
brand = re.search(r'(<a class="brand".*?</a>)', tpl, re.S).group(1)
home_css = re.search(r"<style>(.*?)</style>", (ROOT / "index.html").read_text(), re.S).group(1)
inv_css = "\n".join(l for l in home_css.splitlines() if re.match(r"\s*(\.need|\.invoice|\.inv-actions|\.codes|@media print)", l))
CSS = css_base + inv_css + """
.hero .wrap.split{display:grid;grid-template-columns:1.1fr .9fr;gap:48px;align-items:center}
@media (max-width:920px){.hero .wrap.split{grid-template-columns:1fr}}
.hero-img{border-radius:14px;overflow:hidden;border:1px solid var(--line)}
.hero-img img{display:block;width:100%;height:auto}
.facts{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:32px}
.facts div{border-top:2px solid var(--orange);padding-top:10px}
.facts b{display:block;font-family:Spectral,serif;font-size:1.25rem}
.facts span{font-size:.9rem;color:var(--muted)}
.kicker{display:inline-block;font-weight:600;color:var(--orange);letter-spacing:.04em;text-transform:uppercase;font-size:.85rem;margin-bottom:10px}
.backhome{color:var(--muted);text-decoration:none;font-size:.95rem}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:16px;margin-top:28px}
.need{scroll-margin-top:90px}
.need.company .price{font-size:1.35rem}
.steps-list{counter-reset:s;list-style:none;padding:0;margin:24px 0;display:grid;gap:14px;max-width:760px}
.steps-list li{counter-increment:s;padding-left:46px;position:relative}
.steps-list li::before{content:counter(s);position:absolute;left:0;top:-2px;width:32px;height:32px;border-radius:50%;background:var(--green);color:var(--on-green);display:grid;place-items:center;font-weight:600}
.deadline{padding:14px 18px;border-left:3px solid var(--orange);background:var(--surface);border-radius:0 8px 8px 0;max-width:760px}
form.order{display:grid;gap:14px;max-width:620px;margin-top:28px;background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:24px}
.row2{display:grid;grid-template-columns:2fr 1fr;gap:14px}
.total{font-weight:600;font-size:1.1rem}
.total b{color:var(--orange)}
.hp{position:absolute;left:-9999px}
.faq dl{max-width:760px}.faq dt{font-weight:600;margin-top:18px}.faq dd{margin:6px 0 0;color:var(--muted)}
@media (max-width:720px){.facts{grid-template-columns:1fr}.row2{grid-template-columns:1fr}}

/* ---------- Christmas decoration ---------- */
:root{--xred:#B3261E;--gold:#D4A23A;--pine:#1F3526}
.hero.xmas{position:relative;overflow:hidden;background:radial-gradient(1200px 500px at 80% -10%,#2E4A34 0%,var(--pine) 60%,#16271C 100%);color:#F4F0E3;padding-top:96px}
.hero.xmas h1,.hero.xmas .lead,.hero.xmas .backhome{color:#F4F0E3}
.hero.xmas .lead{opacity:.9}
.hero.xmas .kicker{color:var(--gold)}
.hero.xmas .btn{background:var(--xred);border-color:var(--xred);color:#fff}
.hero.xmas .btn.ghost{background:transparent;border-color:#F4F0E3;color:#F4F0E3}
.hero.xmas .facts div{background:rgba(244,240,227,.08);border:1px solid rgba(244,240,227,.18);border-top:2px solid var(--gold);color:#F4F0E3}
.hero.xmas .facts b{color:var(--gold)}.hero.xmas .facts span{color:rgba(244,240,227,.8)}
.garland{position:absolute;left:0;right:0;top:0;height:74px;pointer-events:none;z-index:2;
  background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='74' viewBox='0 0 240 74'%3E%3Cpath d='M0 6 Q60 40 120 6 T240 6' fill='none' stroke='%23D4A23A' stroke-width='2'/%3E%3Cpath d='M0 4 Q60 34 120 4 T240 4' fill='none' stroke='%232E5A3A' stroke-width='9' stroke-linecap='round' opacity='.9'/%3E%3Cline x1='60' y1='23' x2='60' y2='40' stroke='%23D4A23A' stroke-width='1.5'/%3E%3Ccircle cx='60' cy='50' r='10' fill='%23B3261E'/%3E%3Ccircle cx='56' cy='46' r='3' fill='%23fff' opacity='.55'/%3E%3Crect x='56' y='38' width='8' height='4' rx='1' fill='%23D4A23A'/%3E%3Cline x1='180' y1='23' x2='180' y2='32' stroke='%23D4A23A' stroke-width='1.5'/%3E%3Ccircle cx='180' cy='41' r='8' fill='%23D4A23A'/%3E%3Ccircle cx='177' cy='38' r='2.5' fill='%23fff' opacity='.6'/%3E%3Crect x='177' y='31' width='6' height='3' rx='1' fill='%23F4F0E3'/%3E%3Ccircle cx='120' cy='9' r='4' fill='%23F4F0E3'/%3E%3Ccircle cx='20' cy='13' r='3' fill='%23D4A23A'/%3E%3Ccircle cx='220' cy='13' r='3' fill='%23D4A23A'/%3E%3C/svg%3E") repeat-x top left}
.snow{position:absolute;inset:0;pointer-events:none;z-index:1;overflow:hidden}
.snow i{position:absolute;top:-24px;color:#fff;font-style:normal;opacity:.85;animation:fall linear infinite;will-change:transform}
@keyframes fall{to{transform:translate3d(var(--dx,20px),110vh,0) rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.snow{display:none}}
.hero.xmas .wrap{position:relative;z-index:3}
.countdown{display:inline-flex;align-items:center;gap:8px;margin-top:18px;padding:8px 14px;border-radius:999px;background:rgba(212,162,58,.16);border:1px solid rgba(212,162,58,.5);color:#F4F0E3;font-weight:500;font-size:.95rem}
.countdown svg{width:18px;height:18px}
.photo-gift{position:relative;transform:rotate(2deg);background:#FBF8EF;padding:12px 12px 44px;border-radius:6px;box-shadow:0 18px 40px rgba(0,0,0,.35)}
.photo-gift img{display:block;width:100%;height:auto;border-radius:3px}
.photo-gift .tag{position:absolute;left:18px;bottom:10px;font:600 1.25rem/1 Spectral,serif;color:var(--xred)}
.photo-gift .bow{position:absolute;right:-18px;top:-26px;width:92px;height:auto;filter:drop-shadow(0 4px 6px rgba(0,0,0,.3))}
.hero.xmas .hero-img{border:0;overflow:visible}
.sec-title{display:flex;align-items:center;gap:12px}
.sec-title svg{width:34px;height:40px;flex:none}
.nudge{font-family:Spectral,serif;font-style:italic;font-size:1.2rem;color:var(--xred);margin:.2em 0 0}
#gifts-sec{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cg fill='none' stroke='%2335503A' stroke-opacity='.07' stroke-width='2' stroke-linecap='round'%3E%3Cpath d='M30 18v24M18 30h24M21.5 21.5l17 17M38.5 21.5l-17 17'/%3E%3Cpath d='M90 78v20M80 88h20M83 81l14 14M97 81l-14 14'/%3E%3C/g%3E%3C/svg%3E")}
.need.giftbox{position:relative;padding-top:34px;overflow:visible;border-top:4px solid var(--xred)}
.need.giftbox::before{content:"";position:absolute;top:-4px;bottom:0;left:50%;width:10px;margin-left:-5px;background:linear-gradient(var(--xred),var(--xred)) no-repeat;opacity:.12;border-radius:2px}
.need.giftbox .bow{position:absolute;top:-22px;left:50%;width:46px;margin-left:-23px}
.need.giftbox .price{color:var(--xred)}
.need.giftbox.is-selected,.need.giftbox:hover{box-shadow:0 0 0 2px var(--gold),0 10px 24px rgba(31,53,38,.12)}
.need.giftbox.company{border-top-color:var(--gold)}
.need.giftbox.company .price{color:var(--green-text)}
.xmas-tree{float:right;width:150px;margin:0 0 16px 24px}
@media (max-width:720px){.xmas-tree{width:96px}.photo-gift .bow{width:70px;right:-8px}}
form.order{border-top:4px solid var(--xred)}
form.order .btn{background:var(--xred);border-color:var(--xred)}
.footer-garland{height:40px;background:inherit}
/* ---------- Christmas cards (one design per price) ---------- */
#gifts-sec .grid{grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:20px}
.need.xcard{display:flex;flex-direction:column;padding:0;overflow:hidden;text-align:left;border-top:0;transition:transform .2s,box-shadow .2s}
.need.xcard .pic{position:relative;display:block;background:#1F3526}
.need.xcard .pic img{display:block;width:100%;height:auto;aspect-ratio:3/2;object-fit:cover}
.need.xcard .music{position:absolute;right:10px;bottom:10px;background:rgba(15,32,22,.82);color:#F4E3B0;font-size:.8rem;font-weight:600;padding:4px 10px;border-radius:999px}
.need.xcard .row{display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:14px 16px 0}
.need.xcard h3{margin:0;font-size:1.15rem}
.need.xcard .price{color:var(--xred);font:600 1.4rem/1 Spectral,serif;white-space:nowrap}
.need.xcard .fn{font-size:.85rem;color:var(--muted);margin:8px 16px 0;line-height:1.45}
.need.xcard .pick{margin:auto 16px 16px;padding-top:12px}
.need.xcard:hover,.need.xcard.is-selected{transform:translateY(-3px);box-shadow:0 0 0 2px var(--gold),0 14px 30px rgba(31,53,38,.18)}
"""

def inv_i18n(lang):
    s = (ROOT / HOMES[lang].lstrip("/") / "index.html").read_text()
    return re.search(r'<script type="application/json" id="inv-i18n">(.*?)</script>', s, re.S).group(1)

def item_name(lang, key):
    return card_title(key, lang) if key in CARDS else T[lang]["items"][key][0]

def card(lang, key, t, company=False):
    anchor = ANCHORS[lang].get(key, key.split("_")[1])
    if key in CARDS:
        music = f'<span class="music">{e(t["music_lbl"])}</span>' if PRICES[key] >= MUSIC_FROM else ""
        return (f'<button type="button" class="need xcard" id="{anchor}" data-key="{key}">'
                f'<span class="pic"><img src="/img/cards/{key}-640.webp" width="640" height="427" loading="lazy" alt="{e(t["card_alt"])}: {e(CARDS[key][0][lang])}">{music}</span>'
                f'<span class="row"><h3>{e(card_title(key, lang))}</h3><span class="price">{money(lang, PRICES[key])}</span></span>'
                f'<p class="fn">{e(t["fn"])}: {e(CARDS[key][1][lang])}.</p>'
                f'<span class="pick">{e(t["pick"])} →</span></button>')
    title, text = t["items"][key]
    return (f'<button type="button" class="need giftbox{" company" if company else ""}" id="{anchor}" data-key="{key}">{BOW}'
            f'<h3>{e(title)}</h3><span class="price">{money(lang, PRICES[key])}</span>'
            f'<p>{e(text)}</p><span class="pick">{e(t["comp_pick"] if company else t["pick"])} →</span></button>')

def page(lang):
    t = T[lang]; s = SEC[lang]; url = SITE + URLS[lang]
    alts = "".join(f'<link rel="alternate" hreflang="{l}" href="{SITE}{u}">\n' for l, u in URLS.items())
    alts += f'<link rel="alternate" hreflang="x-default" href="{SITE}{URLS["en"]}">\n'
    langs = "".join(f'<a href="{URLS[l]}" hreflang="{l}" lang="{l}"{" aria-current=\"true\"" if l == lang else ""}>{n}</a>'
                    for l, n in (("en", "EN"), ("uk", "УКР"), ("fi", "FI")))
    offers = [{"@type": "Offer", "name": item_name(lang, k), "price": str(PRICES[k]), "priceCurrency": "EUR",
               "url": f"{url}#{ANCHORS[lang].get(k, k.split('_')[1])}"} for k in GIFTS]
    ld = {"@context": "https://schema.org", "@type": "WebPage", "name": t["og_title"], "description": t["desc"],
          "url": url, "inLanguage": lang,
          "publisher": {"@type": "NGO", "name": "Sydän Ukrainalle ry", "url": SITE + "/"},
          "mainEntity": {"@type": "OfferCatalog", "name": t["gifts_h"], "itemListElement": offers}}
    faq_ld = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in t["faq"]]}
    opts = "".join(f'<option value="{k}">{e(item_name(lang, k))} — {money(lang, PRICES[k])}</option>' for k in GIFTS)
    copts = "".join(f'<option value="{k}">{e(t["items"][k][0])} — {money(lang, PRICES[k])}</option>' for k in COMPANY)
    comp_label = {"en": "For companies", "fi": "Yrityksille", "uk": "Для компаній"}[lang]
    gifts_label = t["gifts_h"]
    L = json.dumps({"prices": PRICES, "lang": lang, "total": t["total"], "after": t["after_pay"], "count": t["count"], "count1": t["count1"], "count0": t["count0"], "submit_inv": t["f_submit"], "submit_card": t["f_submit_card"], "redirecting": t["redirecting"]}, ensure_ascii=False)
    return f"""<!DOCTYPE html>
<html lang="{lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{e(t["seo_title"])}</title>
<meta name="description" content="{e(t["desc"])}">
<meta name="keywords" content="{e(t["keywords"])}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="theme-color" content="#35503A">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Global Mine Action Hub">
<meta property="og:title" content="{e(t["og_title"])}">
<meta property="og:description" content="{e(t["desc"])}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}/img/christmas-malinois-puppy-1200.webp">
<meta property="og:locale" content="{LOCALE[lang]}">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="{url}">
{alts}<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600&family=Spectral:ital,wght@0,400;0,600;1,400&display=swap" rel="stylesheet">
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
<script type="application/ld+json">{json.dumps(faq_ld, ensure_ascii=False)}</script>
<style>{CSS}</style>
<script src="/js/consent.js"></script>
</head>
<body>
<header class="top">
  <div class="wrap">
    {brand.replace('href="/"', f'href="{HOMES[lang]}"', 1)}
    <nav class="langs" aria-label="Language" style="margin-left:auto">{langs}</nav>
    <a class="btn" href="#{s["gifts"]}">{e(t["nav_btn"])}</a>
  </div>
</header>
<main>
<section class="hero xmas">
  <div class="garland" aria-hidden="true"></div>
  <div class="snow" aria-hidden="true"></div>
  <div class="wrap split">
    <div>
      <a class="backhome" href="{HOMES[lang]}">{e(t["home"])}</a><br><br>
      <span class="kicker">{e(t["kicker"])} · {e(t["festive"])}</span>
      <h1>{e(t["h1"])}</h1>
      <p class="lead">{e(t["lead"])}</p>
      <div class="actions"><a class="btn" href="#{s["gifts"]}">{e(t["cta1"])}</a><a class="btn ghost" href="#{s["companies"]}">{e(t["cta2"])}</a></div>
      <p class="countdown" id="countdown" hidden>{STAR}<span></span></p>
      <div class="facts">{"".join(f"<div><b>{e(a)}</b><span>{e(b)}</span></div>" for a, b in t["facts"])}</div>
    </div>
    <div class="hero-img"><div class="photo-gift">{BOW}<img src="/img/christmas-malinois-puppy-1200.webp" srcset="/img/christmas-malinois-puppy-640.webp 640w, /img/christmas-malinois-puppy-1200.webp 1200w" sizes="(max-width:920px) 100vw, 560px" width="1200" height="800" alt="{e(t["img_alt"])}"><span class="tag">{e(t["greet"])}</span></div></div>
  </div>
</section>

<section id="{s["gifts"]}">
  <div class="wrap" id="gifts-sec">
    <h2 class="sec-title">{TREE}{e(t["gifts_h"])}</h2>
    <p class="nudge">{e(t["nudge"])}</p>
    <p class="lead">{e(t["gifts_p"])}</p>
    <div class="grid">{"".join(card(lang, k, t) for k in GIFTS)}</div>
  </div>
</section>

<section id="{s["how"]}">
  <div class="wrap">
    {BIGTREE}<h2 class="sec-title">{TREE}{e(t["how_h"])}</h2>
    <ol class="steps-list">{"".join(f"<li>{e(x)}</li>" for x in t["steps"])}</ol>
    <p class="deadline">{e(t["deadline"])}</p>
    <form class="order" id="order" novalidate>
      <div class="row2">
        <label>{e(t["f_gift"])}<select id="o-type">{opts}</select></label>
        <label id="o-qty-row" hidden>{e(t["f_qty"])}<input id="o-qty" type="number" min="1" max="1" value="1" inputmode="numeric"></label>
      </div>
      <p class="total">{e(t["total"])}: <b id="o-total"></b></p>
      <label>{e(t["f_name"])}<input id="o-name" autocomplete="name" required></label>
      <label>{e(t["f_email"])}<input id="o-email" type="email" autocomplete="email" required></label>
      <label>{e(t["f_phone"])}<input id="o-phone" type="tel" autocomplete="tel"></label>
      <label>{e(t["f_rec"])}<input id="o-rec" maxlength="100"></label>
      <label>{e(t["f_rec_email"])}<input id="o-rec-email" type="email" autocomplete="off" maxlength="120" aria-describedby="o-rec-hint"><small id="o-rec-hint" style="display:block;margin-top:6px;font-weight:400;line-height:1.4">💬 {e(t["f_rec_hint"])}</small></label>
      <label>{e(t["f_greet"])}<textarea id="o-greet" maxlength="300"></textarea></label>
      <label>{e(t["f_pay"])}<select id="o-pay"><option value="card">{e(t["pay_card"])}</option><option value="bank">{e(t["pay_bank"])}</option><option value="btc">Bitcoin</option><option value="evm">USDT / USDC / ETH / BNB</option></select></label>
      <label class="check"><input type="checkbox" id="o-consent"> {e(t["f_consent"])}</label>
      <input class="hp" id="o-website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <button class="btn" type="submit">{e(t["f_submit_card"])}</button>
      <p class="form-note" id="o-note" role="status"></p>
    </form>
    <div class="invoice" id="invoice" hidden></div>
  </div>
</section>

<section id="{s["companies"]}">
  <div class="wrap">
    <h2 class="sec-title">{TREE}{e(t["comp_h"])}</h2>
    <p class="lead">{e(t["comp_p"])}</p>
    <p style="margin-top:16px">{e(t["matching"])}</p>
    <p class="actions"><a class="btn" href="mailto:info@sydanukrainalle.org?subject={quote(t["subj"])}">{e(t["write"])}</a> <a class="btn ghost" href="{CALENDLY}" target="_blank" rel="noopener">{e(t["book"])}</a></p>
  </div>
</section>

<section id="{s["faq"]}" class="faq">
  <div class="wrap">
    <h2>{e(t["faq_h"])}</h2>
    <dl>{"".join(f"<dt>{e(q)}</dt><dd>{e(a)}</dd>" for q, a in t["faq"])}</dl>
  </div>
</section>
</main>

<footer>
  <div class="wrap">
    <p>{e(t["footer"])}</p>
    <p><a href="mailto:info@sydanukrainalle.org">info@sydanukrainalle.org</a> &nbsp; <a href="{HOMES[lang]}">sydanukrainalle.org</a> &nbsp; <a href="{t["privacy_url"]}">{e(t["privacy"])}</a></p>
  </div>
</footer>

<script type="application/json" id="inv-i18n">{inv_i18n(lang)}</script>
<script type="application/json" id="xm-i18n">{L}</script>
<script src="/js/qrcode.js" defer></script><script src="/js/barcode128.min.js" defer></script>
<script src="/js/christmas.js?v=20261206" defer></script>
</body>
</html>
"""

for lang in URLS:
    out = ROOT / URLS[lang].strip("/") / "index.html"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(page(lang))
    t = T[lang]
    if len(t["seo_title"]) > 65: print("WARNING title", lang, len(t["seo_title"]))
    if not 70 <= len(t["desc"]) <= 160: print("WARNING desc", lang, len(t["desc"]))
    print("wrote", out.relative_to(ROOT.parent))
