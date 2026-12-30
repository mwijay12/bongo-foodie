import type { Lang } from "../data/menu";
import type { PhaseId } from "../lib/time";
import type { Stage } from "../lib/shop";
import { useMe } from "../store";

const sw = {
  title: "BongoFoodie: vyakula vya Kiafrika, Dar es Salaam",
  nav: {
    home: "BongoFoodie, nyumbani", homeShort: "Nyumbani", menu: "Menyu", chef: "Mpishi", dar: "Dar yetu", app: "App", help: "Msaada", orders: "Oda", me: "Akaunti", cart: "Kikapu",
    more: "Zaidi", close: "Funga", skip: "Ruka hadi kwenye maudhui", label: "Kurasa", lang: "Read this site in English", open: "Jiko liko wazi", shut: "Jiko limefungwa",
  },
  hero: {
    word: "Jiji lina njaa.", rest: "lina njaa.",
    lead: "Vyakula vya Kiafrika vinavyopikwa Kijitonyama na kuletwa hadi mlangoni kwako, Dar es Salaam.",
    cta: "Agiza chakula", day: "Tembea siku moja Dar",
    open: (now: string, z: string) => `Sasa ni ${now}. Jiko liko wazi hadi ${z}.`,
    shut: (now: string, a: string) => `Sasa ni ${now}. Jiko linafunguliwa ${a}, ila unaweza kuweka oda ya baadaye.`,
    dial: "Sehemu za siku",
  },
  phases: { asubuhi: "Asubuhi", mchana: "Mchana", jioni: "Jioni", usiku: "Usiku" } as Record<PhaseId, string>,
  day: {
    asubuhi: "Daladala zimejaa, jiji linaamka. Chapati za moto zinakusubiri na mchuzi wa kuku.",
    mchana: "Jua liko juu ya Kariakoo. Harufu ya iliki na karafuu ndiyo kengele ya chakula.",
    jioni: "Foleni imeanza Morogoro Road. Wewe kaa, samaki wa nazi aje kwako.",
    usiku: "Taa zimewaka Posta. Mkaa nao umewaka Kijitonyama.",
  } as Record<PhaseId, string>,
  dish: {
    add: "Weka kikapuni", see: "Tazama sahani", quick: (n: string) => `Weka ${n} kikapuni`, added: (n: string) => `${n}: iko kikapuni`,
    minutes: (n: number) => `Dakika ${n}`, minutesLong: "jikoni", kcal: "kcal", protein: "gramu za protini", spice: "Ukali", spices: ["Si kali", "Kali kidogo", "Kali", "Kali sana"],
    extras: "Ongeza", note: "Maelekezo kwa mpishi", noteHint: "Mfano: pilipili pembeni", qty: "Idadi", less: "Punguza", more: "Ongeza moja",
    save: "Hifadhi mabadiliko", inside: "Ndani ya sahani", contains: (a: string) => `Kwa wenye mzio: ina ${a}.`, safe: "Haina nazi, samaki, mayai, ngano wala maziwa kwenye viungo vyake vikuu.",
    fact: "Je, wajua?", pairs: "Inaendana na", next: "Sahani inayofuata", fav: "Weka kwenye vipendwa", unfav: "Toa kwenye vipendwa", missing: "Sahani hii haipo kwenye menyu.",
    from: "Sahani", total: "Jumla",
  },
  names: { title: "Kila nukta ni sahani", body: "Herufi i na j zina nukta. Kwetu, nukta hizo ni chakula. Chagua jina.", all: "Fungua menyu yote" },
  map: {
    title: "Unakaa wapi?", body: "Chagua mtaa wako. Tunapima njia halisi ya barabara kutoka jikoni hadi kwako.", pick: "Mtaa wako", choose: "Chagua mtaa",
    km: (n: number) => `km ${n}`, ride: (n: number) => `Dakika ${n} barabarani`, fee: (s: string) => `Nauli ${s}`, order: (a: string) => `Agiza kuja ${a}`,
    kitchen: "Jiko, Kijitonyama", home: "Kwako", note: "Muda ni makadirio kwa mwendo wa km 23 kwa saa. Foleni inaweza kubadilisha.", credit: "Ramani © wachangiaji wa OpenStreetMap",
    alt: "Ramani ya Dar es Salaam inayoonyesha njia kutoka jikoni",
  },
  steps: {
    title: "Hatua tatu, basi",
    list: [["Chagua sahani", "Ongeza kachumbari, ugali au pilipili. Bei inabadilika papo hapo."], ["Sema unakaa wapi", "Unaona umbali, nauli na muda kabla hujalipa."], ["Weka oda", "Oda yako inaingia jikoni mara moja. Lipa taslimu ikifika, au kwa Lipa Namba."]],
  },
  bongo: {
    title: "Bongo ni Dar", body: "Bongo ni jina la utani la Dar es Salaam, kutoka neno ubongo. Hapa mjini unatumia akili kila siku. Akili nayo inahitaji chakula.", link: "Soma kuhusu jiko letu",
    alt: "Kanisa la Azania Front na bandari ya Dar es Salaam kutoka juu", credit: "Picha: Alex Levis, Pexels",
  },
  ask: { title: "Hujui ule nini?", body: "Mwambie mpishi bajeti yako, haraka yako, au kitu usichokula.", hint: "Mfano: nina 8,000 na nina haraka", send: "Uliza" },
  menu: {
    title: "Kula nini leo?", sub: "Mnara mrefu, bei kubwa. Mnara mfupi, bei ndogo.", all: "Zote", search: "Tafuta sahani au kiungo", sort: "Panga",
    sorts: { sasa: "Zinazofaa sasa", bei: "Bei ndogo kwanza", haraka: "Za haraka kwanza" }, avoid: "Bila", meat: "nyama", kali: "ukali",
    count: (n: number) => (n === 1 ? "Sahani 1" : `Sahani ${n}`), none: "Hakuna sahani inayolingana.", reset: "Ondoa vichujio vyote",
  },
  cart: {
    title: "Kikapu chako", empty: "Kikapu kitupu", emptyBody: "Jiji lina njaa, wewe je? Kwa muda huu Dar inakula hizi.", edit: "Badilisha", remove: "Ondoa", removed: (n: string) => `${n} imeondolewa`, undo: "Rudisha", view: "Fungua kikapu",
    promo: "Msimbo wa punguzo", apply: "Tumia", promoOk: (s: string) => `Umepunguziwa ${s}.`, promoBad: "Msimbo huu haupo. Angalia herufi zake.", promoMain: "Msimbo unahitaji angalau sahani moja ya chakula.", promoOff: "Ondoa msimbo",
    food: "Chakula", delivery: "Nauli", off: "Punguzo", total: "Jumla", go: "Endelea na oda", drink: "Umesahau kinywaji?", more: "Ongeza sahani nyingine",
  },
  checkout: {
    title: "Malizia oda", where: "Wapi?", who: "Nani?", when: "Lini?", pay: "Utalipaje?",
    landmark: "Mahali penyewe", landmarkHint: "Jina la mtaa, nyumba, au alama iliyo karibu", name: "Jina lako", phone: "Namba ya simu", phoneHint: "07XX XXX XXX",
    now: "Mapema iwezekanavyo", nowSub: (n: number) => `Kama dakika ${n} kutoka jiko likithibitisha`, later: "Panga muda", laterSub: "Leo au kesho, ndani ya saa za jiko", slot: "Muda wa kufika", today: "Leo", tomorrow: "Kesho",
    shut: "Jiko limefungwa sasa, kwa hiyo chagua muda wa kufikishiwa.",
    cash: "Taslimu", cashSub: "Unalipa chakula kikifika", lipa: "Lipa Namba", lipaSub: "Jiko linakutumia namba kwenye ujumbe wa oda",
    place: (s: string) => `Weka oda, ${s}`, after: "Oda yako inaingia jikoni mara moja. Tuma ujumbe kwenye ukurasa wa oda ukipenda maelezo ya malipo.",
    emailToggle: "Nitumie risiti kwa barua pepe", emailToggleHint: "Hiari. Ondoa alama kama hutaki barua pepe.", email: "Barua pepe", emailPlaceholder: "jina@gmail.com", emailHint: "Tunatumia barua pepe hii kwa risiti za oda zako pekee.",
    errors: { area: "Chagua mtaa wako.", landmark: "Andika mahali kwa herufi 6 au zaidi, ili dereva akupate.", name: "Andika jina lako.", phone: "Andika namba ya Tanzania, mfano 0712 345 678.", email: "Andika barua pepe sahihi, mfano jina@gmail.com.", slot: "Chagua muda." },
    fix: (n: number) => (n === 1 ? "Kuna sehemu moja ya kurekebisha." : `Kuna sehemu ${n} za kurekebisha.`),
  },
  order: {
    list: "Oda zako", none: "Huna oda bado", noneBody: "Oda zako zitakaa hapa, kwenye simu hii.", staffNone: "Oda mpya zitaonekana hapa mara mteja anapoweka oda.", start: "Fungua menyu", missing: "Hatukuipata oda hii.", loading: "Tunatafuta oda yako...",
    stage: { saved: "Bado haijatumwa", scheduled: "Imepangwa", cooking: "Inapikwa", road: "Iko njiani", due: "Inafika sasa", received: "Umeshiba?", cancelled: "Imeghairiwa" } as Record<Stage, string>,
    say: {
      saved: "Oda imehifadhiwa hapa. Bonyeza Tuma jikoni ili waanze kupika.", scheduled: "Jiko litaanza kupika kabla ya muda uliochagua.", cooking: "Kwa makadirio, sasa chakula kiko jikoni.", road: "Kwa makadirio, bajaji imeondoka Kijitonyama.",
      due: "Kwa makadirio, chakula kinapaswa kuwa kimefika. Kama bado, wapigie jikoni.", received: "Asante kwa kula na jiji.", cancelled: "Oda hii haitapikwa.",
    } as Record<Stage, string>,
    send: "Tuma jikoni", got: "Nimepokea", cancel: "Ghairi oda", again: "Agiza tena", call: "Piga jikoni", copy: "Nakili risiti", copied: "Risiti imenakiliwa", arrive: "Makadirio ya kufika",
    steps: ["Imetumwa", "Inapikwa", "Njiani", "Imefika"], note: "Muda na mahali pa bajaji ni makadirio. Jiko linathibitisha kupitia ujumbe wa oda.",
    receipt: "Risiti", reordered: "Sahani zimerudi kikapuni", placed: (d: string) => `Imewekwa ${d}`,
  },
  chat: {
    title: "Ujumbe wa oda", open: "Ujumbe", hide: "Funga ujumbe", placeholder: "Andika ujumbe kwa jiko...", send: "Tuma",
    empty: "Bado hakuna ujumbe. Uliza kitu chochote kuhusu oda yako.", customer: "Mteja", kitchen: "Jiko", you: "Wewe", failed: "Ujumbe haupatikani kwa sasa.",
  },
  chef: {
    title: "Uliza mpishi", hello: "Karibu! Niambie una shilingi ngapi, una haraka kiasi gani, au kitu usichokula. Nitakuchagulia kutoka kwenye menyu.", note: "Mpishi huyu anajibu kwa kutumia menyu ya BongoFoodie tu.",
    input: "Andika swali lako", send: "Tuma", clear: "Anza upya", you: "Wewe", alt: "Mpishi wa BongoFoodie akiwa ameshika mwiko",
    ai: "AI", aiNote: "Jibu kutoka kwa mpishi wa AI", fail: "Samahani, mpishi hawezi kujibu sasa hivi. Jaribu tena.",
    tries: ["Nina 8,000 na nina haraka", "Sili nyama", "Kitu kikali cha mkaa", "Watu wawili, 25,000", "Mnafika Masaki?"],
  },
  dar: {
    title: "Bongo ni Dar", lead: "Jina letu linatoka mjini. Bongo ni jina la utani la Dar es Salaam, kutoka neno ubongo: akili unayohitaji kuishi hapa.",
    kitchen: "Jiko moja, jiji zima", kitchenBody: "Tunapikia Kijitonyama, wilaya ya Kinondoni, katikati ya njia za kwenda Mwenge, Sinza, Mikocheni na Posta. Kutoka hapo chakula kinasafiri kwa barabara hadi kwako.",
    areas: "Tunafika wapi", areasBody: "Umbali ni wa barabara kutoka jikoni. Chagua mtaa kuuhifadhi kama wako.", chosen: "Mtaa wako",
    city: "Jiji hili ni la kweli", cityBody: "Nyumba 11,598 unazoziona kwenye ukurasa wa mwanzo ni alama halisi za majengo ya Kariakoo, Posta, Upanga na Kivukoni, zilizochorwa na wachangiaji wa OpenStreetMap. Urefu umeongezwa kidogo ili uonekane kutoka baharini.",
    photos: ["Posta na bandari ya Dar es Salaam", "Daraja la Tanzanite wakati wa machweo", "Barabara kuu ya Dar mchana"], photo: "Picha: Alex Levis, Pexels",
  },
  app: {
    title: "jiji mfukoni", lead: "BongoFoodie ipo pia kama app ya Android. Hili ni toleo la maonyesho, 2.0.0.", get: "Pakua APK", size: "MB 48.1", needs: "Android 7.0 na kuendelea", notes: "Maelezo ya toleo",
    how: "Jinsi ya kuiweka", steps: ["Pakua faili kwenye simu yako ya Android.", "Simu ikiuliza, ruhusu browser yako kuweka app.", "Fungua faili na ubonyeze Install."], alt: "Alama ya app ya BongoFoodie",
    installTag: "App ya simu", installTitle: "Weka BongoFoodie kwenye simu yako",
    installLead: "Ongeza kwenye skrini ya nyumbani. Inafunguka kama app, na kikapu chako kinakusubiri hapo.",
    installBtn: "Weka app", installBusy: "Inafungua...", installAccepted: "Inakamilisha usakinishaji...",
    installDone: "BongoFoodie imewekwa. Karibu kwenye jiji mfukoni.", installOn: "Imewekwa kwenye kifaa hiki",
    installNote: "Hakuna duka la app linalohitajika. Kikapu, oda na mpishi wako viko pamoja.",
    installIos: "Kwenye iPhone au iPad: bonyeza Share kwenye Safari, kisha Add to Home Screen.",
    installLater: "Umeamua kuweka baadaye. Unaweza kuipata tena kwenye menyu ya browser yako.",
    installBrowser: "Kwenye Chrome au Safari ya simu, tafuta Install app au Add to Home Screen.",
  },
  help: {
    title: "Tukusaidie nini?", lead: "Jibu la haraka liko hapa. Lisipokuwepo, mtu wa jikoni atakujibu.",
    faq: [
      ["Oda yangu inafikaje jikoni?", "Ukiweka oda, inaingia kwenye daftari la jiko mara moja. Unaweza kufuatilia hatua zake kwenye ukurasa wa oda, na ujumbe wako wowote unamfikia mpishi papo hapo."],
      ["Nalipaje?", "Taslimu chakula kikifika, au kwa Lipa Namba. Ukichagua Lipa Namba, tuma ujumbe kwenye oda yako ili jiko likutumie namba ya kulipia. Usilipe namba uliyoipata kwingine."],
      ["Nauli ni kiasi gani?", "Nauli ni TSh 3,000 kwa oda moja, na inaonekana kwenye kikapu kabla hujaweka oda."],
      ["Naweza kughairi?", "Ndiyo. Bonyeza Ghairi oda kwenye ukurasa wa oda; jiko litaona mara moja. Ukiwa na shaka, tuma ujumbe kwenye oda mapema iwezekanavyo."],
      ["Mnafungua saa ngapi?", "Kila siku kuanzia saa 2 asubuhi hadi saa 4 usiku. Nje ya muda huo unaweza kupanga oda ya baadaye."],
      ["Nina mzio. Nifanyeje?", "Kila sahani inaonyesha kama ina nazi, samaki, mayai, ngano au maziwa. Kwenye menyu unaweza kuziondoa. Mzio wako ukiwa mkali, piga jikoni kwanza."],
      ["Taarifa zangu zinakaa wapi?", "Jina, namba na mahali pako vinatumwa pamoja na oda yako kwenye daftari la jiko, na vinakaa kwenye kifaa hiki. Unaweza kufuta taarifa zako kwenye Akaunti; oda zilizotumwa tayari zinabaki jikoni."],
    ] as [string, string][],
    talk: "Ongea na jiko", wa: "WhatsApp", call: "Piga simu", mail: "Barua pepe", about: "Inahusu oda gani?", noOrder: "Si oda, ni swali", msg: "Ujumbe wako", go: "Fungua WhatsApp", need: "Andika ujumbe kwanza.", hoursV: "Kila siku, saa 2 asubuhi hadi saa 4 usiku",
  },
  me: {
    title: "Akaunti yako", lead: "Tunakumbuka haya kwenye kifaa hiki ili oda inayofuata iwe ya haraka.", save: "Hifadhi", saved: "Imehifadhiwa", favs: "Vipendwa", noFavs: "Bonyeza nyota kwenye sahani yoyote, itakaa hapa.",
    lang: "Lugha", wipe: "Futa taarifa zangu", wipeBody: "Jina, namba, mtaa, vipendwa na oda zako zitaondoka kwenye kifaa hiki. Oda zilizokwenda jikoni zinabaki jikoni.", wipeYes: "Ndiyo, futa zote", wipeNo: "Acha", wiped: "Taarifa zako zimefutwa",
    staffTitle: "Akaunti ya jiko", staffLead: "Wafanyakazi wa jiko huingia kwa Google. Wateja hawahitaji akaunti; kuagiza kunaendelea kama kawaida.",
    staffCompact: "Mfanyakazi wa jiko? Ingia kwa Google kufungua oda na jiko. Wateja hawahitaji akaunti.",
    googleOut: "Hujaingia kwa Google.", googleChecking: "Tunakagua akaunti yako...", google: "Endelea na Google", googleBusy: "Inafungua Google...", googleOther: "Tumia akaunti nyingine",
    googleSigned: "Umeingia kama", googleNoAccess: "Barua pepe hii haina ruhusa ya kuingia jikoni. Tumia akaunti ya Google ya wafanyakazi.",
    openKitchen: "Fungua jiko", staffWhat: "Oda, menyu, picha na mipangilio ya duka viko chini ya akaunti hii.", signOut: "Toka",
  },
  lost: { title: "Umepotea njia", body: "Hata wenyeji wa Dar hupotea. Ukurasa huu haupo.", back: "Rudi mjini" },
  foot: { word: "Jiji limeshiba.", rest: "limeshiba.", kitchen: "Jiko", hours: "Saa za jiko", talk: "Ongea nasi", pages: "Kurasa", map: "Ramani © wachangiaji wa OpenStreetMap, ODbL", code: "Msimbo wa mradi" },
};

export type Copy = typeof sw;

const en: Copy = {
  title: "BongoFoodie: African food in Dar es Salaam",
  nav: {
    home: "BongoFoodie, home", homeShort: "Home", menu: "Menu", chef: "Chef", dar: "Our Dar", app: "App", help: "Help", orders: "Orders", me: "Account", cart: "Basket",
    more: "More", close: "Close", skip: "Skip to content", label: "Pages", lang: "Soma tovuti hii kwa Kiswahili", open: "Kitchen is open", shut: "Kitchen is closed",
  },
  hero: {
    word: "Jiji lina njaa: the city is hungry.", rest: "lina njaa.",
    lead: "The city is hungry. African food, cooked in Kijitonyama and brought to your door in Dar es Salaam.",
    cta: "Order food", day: "Walk through a day in Dar",
    open: (now, z) => `It is ${now} in Dar. The kitchen is open until ${z}.`,
    shut: (now, a) => `It is ${now} in Dar. The kitchen opens at ${a}, but you can order for later.`,
    dial: "Times of day",
  },
  phases: { asubuhi: "Morning", mchana: "Midday", jioni: "Sunset", usiku: "Night" },
  day: {
    asubuhi: "The daladalas are full and the city is waking up. Hot chapati is waiting, with chicken curry.",
    mchana: "The sun is over Kariakoo. The smell of cardamom and cloves is the lunch bell.",
    jioni: "Traffic has started on Morogoro Road. You stay put and let the coconut fish come to you.",
    usiku: "The lights are on in Posta. The charcoal is lit in Kijitonyama.",
  },
  dish: {
    add: "Add to basket", see: "See the dish", quick: (n) => `Add ${n} to basket`, added: (n) => `${n}: in your basket`,
    minutes: (n) => `${n} min`, minutesLong: "in the kitchen", kcal: "kcal", protein: "grams of protein", spice: "Heat", spices: ["Not hot", "A little heat", "Hot", "Very hot"],
    extras: "Add extras", note: "Note for the cook", noteHint: "For example: chilli on the side", qty: "Quantity", less: "One less", more: "One more",
    save: "Save changes", inside: "Inside the dish", contains: (a) => `If you have an allergy: contains ${a}.`, safe: "No coconut, fish, egg, gluten or milk among its main ingredients.",
    fact: "Did you know?", pairs: "Goes well with", next: "Next dish", fav: "Add to favourites", unfav: "Remove from favourites", missing: "This dish is not on the menu.",
    from: "Dish", total: "Total",
  },
  names: { title: "Every dot is a dish", body: "The letters i and j carry dots. Ours are plates of food. Pick a name.", all: "Open the full menu" },
  map: {
    title: "Where do you live?", body: "Pick your area. We measure the actual road from the kitchen to you.", pick: "Your area", choose: "Pick an area",
    km: (n) => `${n} km`, ride: (n) => `${n} min on the road`, fee: (s) => `Delivery ${s}`, order: (a) => `Order to ${a}`,
    kitchen: "Kitchen, Kijitonyama", home: "You", note: "Time is an estimate at 23 km per hour. Traffic can change it.", credit: "Map © OpenStreetMap contributors",
    alt: "Map of Dar es Salaam showing the road from the kitchen",
  },
  steps: {
    title: "Three steps, that is it",
    list: [["Pick a dish", "Add kachumbari, ugali or chilli. The price updates as you go."], ["Tell us where you live", "You see distance, delivery and time before you pay."], ["Place the order", "Your order goes into the kitchen straight away. Pay cash on arrival, or by Lipa Namba."]],
  },
  bongo: {
    title: "Bongo is Dar", body: "Bongo is the nickname of Dar es Salaam, from ubongo, the Swahili word for brain. You use yours every day in this city. It needs feeding.", link: "Read about our kitchen",
    alt: "Azania Front church and the harbour of Dar es Salaam from above", credit: "Photo: Alex Levis, Pexels",
  },
  ask: { title: "Not sure what to eat?", body: "Tell the chef your budget, your hurry, or what you do not eat.", hint: "For example: I have 8,000 and I am in a hurry", send: "Ask" },
  menu: {
    title: "What is Dar eating?", sub: "Tall tower, higher price. Short tower, lower price.", all: "All", search: "Search a dish or ingredient", sort: "Sort",
    sorts: { sasa: "Good right now", bei: "Lowest price first", haraka: "Quickest first" }, avoid: "Without", meat: "meat", kali: "heat",
    count: (n) => (n === 1 ? "1 dish" : `${n} dishes`), none: "No dish matches that.", reset: "Clear all filters",
  },
  cart: {
    title: "Your basket", empty: "Nothing in it yet", emptyBody: "The city is hungry. Are you? At this hour Dar is eating these.", edit: "Edit", remove: "Remove", removed: (n) => `${n} removed`, undo: "Undo", view: "Open basket",
    promo: "Promo code", apply: "Apply", promoOk: (s) => `${s} off.`, promoBad: "That code does not exist. Check the letters.", promoMain: "The code needs at least one dish.", promoOff: "Remove code",
    food: "Food", delivery: "Delivery", off: "Discount", total: "Total", go: "Continue to order", drink: "Forgot a drink?", more: "Add another dish",
  },
  checkout: {
    title: "Finish your order", where: "Where is it going?", who: "Who is it for?", when: "When?", pay: "How will you pay?",
    landmark: "Exact place", landmarkHint: "Street, house, or a landmark nearby", name: "Your name", phone: "Phone number", phoneHint: "07XX XXX XXX",
    now: "As soon as possible", nowSub: (n) => `About ${n} minutes once the kitchen confirms`, later: "Pick a time", laterSub: "Today or tomorrow, within kitchen hours", slot: "Arrival time", today: "Today", tomorrow: "Tomorrow",
    shut: "The kitchen is closed right now, so pick a delivery time.",
    cash: "Cash", cashSub: "You pay when the food arrives", lipa: "Lipa Namba", lipaSub: "The kitchen sends you the number in an order message",
    place: (s) => `Place order, ${s}`, after: "Your order goes into the kitchen straight away. Message the kitchen from the order page if you need payment details.",
    emailToggle: "Email me the receipt", emailToggleHint: "Optional. Untick it if you do not want an email.", email: "Email", emailPlaceholder: "name@example.com", emailHint: "We only use this address for your order receipts.",
    errors: { area: "Pick your area.", landmark: "Describe the place in 6 letters or more so the driver can find you.", name: "Enter your name.", phone: "Enter a Tanzanian number, for example 0712 345 678.", email: "Enter a valid email address, for example name@example.com.", slot: "Pick a time." },
    fix: (n) => (n === 1 ? "One field needs fixing." : `${n} fields need fixing.`),
  },
  order: {
    list: "Your orders", none: "No orders yet", noneBody: "Your orders will stay here, on this device.", staffNone: "New orders will appear here as soon as a customer places one.", start: "Open the menu", missing: "We could not find this order.", loading: "Looking for your order...",
    stage: { saved: "Not sent yet", scheduled: "Scheduled", cooking: "Cooking", road: "On its way", due: "Arriving now", received: "Full yet?", cancelled: "Cancelled" },
    say: {
      saved: "The order is saved here. Tap Send to kitchen so they can start.", scheduled: "The kitchen will start cooking before the time you picked.", cooking: "By our estimate, the food is in the kitchen now.", road: "By our estimate, the bajaji has left Kijitonyama.",
      due: "By our estimate, the food should be with you. If it is not, call the kitchen.", received: "Thank you for eating with the city.", cancelled: "This order will not be cooked.",
    },
    send: "Send to kitchen", got: "I have it", cancel: "Cancel order", again: "Order again", call: "Call the kitchen", copy: "Copy receipt", copied: "Receipt copied", arrive: "Estimated arrival",
    steps: ["Sent", "Cooking", "On the road", "Arrived"], note: "Times and the bajaji's position are estimates. The kitchen confirms in your order messages.",
    receipt: "Receipt", reordered: "The dishes are back in your basket", placed: (d) => `Placed ${d}`,
  },
  chat: {
    title: "Order messages", open: "Messages", hide: "Hide messages", placeholder: "Write a message to the kitchen...", send: "Send",
    empty: "No messages yet. Ask anything about your order.", customer: "Customer", kitchen: "Kitchen", you: "You", failed: "Messages are unavailable right now.",
  },
  chef: {
    title: "Ask the chef", hello: "Karibu! Tell me how many shillings you have, how much of a hurry you are in, or what you do not eat. I will choose from the menu.", note: "This chef answers from the BongoFoodie menu only.",
    input: "Type your question", send: "Send", clear: "Start again", you: "You", alt: "The BongoFoodie chef holding a wooden spoon",
    ai: "AI", aiNote: "Answer from the AI chef", fail: "Sorry, the chef cannot answer right now. Please try again.",
    tries: ["I have 8,000 and I am in a hurry", "No meat", "Something spicy off the grill", "Two people, 25,000", "Do you deliver to Masaki?"],
  },
  dar: {
    title: "Bongo is Dar", lead: "Our name comes from the city. Bongo is the nickname of Dar es Salaam, from ubongo, brain: the thing you need to live here.",
    kitchen: "One kitchen, the whole city", kitchenBody: "We cook in Kijitonyama, Kinondoni, between the roads to Mwenge, Sinza, Mikocheni and Posta. From there the food travels by road to you.",
    areas: "Where we deliver", areasBody: "Distances are by road from the kitchen. Pick an area to save it as yours.", chosen: "Your area",
    city: "This city is real", cityBody: "The 11,598 buildings on the home page are actual footprints from Kariakoo, Posta, Upanga and Kivukoni, mapped by OpenStreetMap contributors. Heights are raised a little so they read from the sea.",
    photos: ["Downtown Dar es Salaam and the harbour", "Tanzanite Bridge at sunset", "A main road in Dar at midday"], photo: "Photo: Alex Levis, Pexels",
  },
  app: {
    title: "jiji mfukoni", lead: "The city in your pocket. BongoFoodie is also an Android app. This is the showcase build, 2.0.0.", get: "Download the APK", size: "48.1 MB", needs: "Android 7.0 and up", notes: "Release notes",
    how: "How to install it", steps: ["Download the file on your Android phone.", "If asked, allow your browser to install apps.", "Open the file and tap Install."], alt: "The BongoFoodie app icon",
    installTag: "Phone app", installTitle: "Put BongoFoodie on your phone",
    installLead: "Add it to your home screen. It opens like an app, with your basket waiting right there.",
    installBtn: "Install app", installBusy: "Opening...", installAccepted: "Finishing installation...",
    installDone: "BongoFoodie is installed. Welcome to the city in your pocket.", installOn: "Installed on this device",
    installNote: "No app store needed. Your basket, orders and chef live together.",
    installIos: "On iPhone or iPad: tap Share in Safari, then Add to Home Screen.",
    installLater: "Maybe later. You can install it again from your browser menu.",
    installBrowser: "In Chrome or Safari on your phone, look for Install app or Add to Home Screen.",
  },
  help: {
    title: "What can we fix?", lead: "The quick answer is here. If it is not, a person in the kitchen will reply.",
    faq: [
      ["How does my order reach the kitchen?", "When you place an order it goes into the kitchen's order book straight away. You can follow each step on the order page, and any message you send reaches the cook immediately."],
      ["How do I pay?", "Cash when the food arrives, or by Lipa Namba. If you pick Lipa Namba, message the kitchen from your order so they can send you the payment number. Do not pay a number you got anywhere else."],
      ["How much is delivery?", "TSh 3,000 per order. You see it in the basket before you place anything."],
      ["Can I cancel?", "Yes. Tap Cancel order on the order page and the kitchen sees it straight away. If in doubt, message the kitchen from the order as early as you can."],
      ["When are you open?", "Every day from 8:00 am to 10:00 pm. Outside those hours you can schedule an order."],
      ["I have an allergy. What should I do?", "Every dish says whether it contains coconut, fish, egg, gluten or milk, and the menu can hide them. If your allergy is severe, call the kitchen first."],
      ["Where is my information kept?", "Your name, number and place are sent with your order to the kitchen's order book, and your details stay on this device. You can delete your information under Account; orders already sent stay with the kitchen."],
    ],
    talk: "Talk to the kitchen", wa: "WhatsApp", call: "Call", mail: "Email", about: "Which order is it about?", noOrder: "Not an order, a question", msg: "Your message", go: "Open WhatsApp", need: "Write a message first.", hoursV: "Every day, 8:00 am to 10:00 pm",
  },
  me: {
    title: "Your account", lead: "We remember this on your device so the next order is quicker.", save: "Save", saved: "Saved", favs: "Favourites", noFavs: "Tap the star on any dish and it will live here.",
    lang: "Language", wipe: "Delete my information", wipeBody: "Your name, number, area, favourites and your order list will be removed from this device. Orders already sent to the kitchen stay with the kitchen.", wipeYes: "Yes, delete everything", wipeNo: "Keep it", wiped: "Your information is deleted",
    staffTitle: "Kitchen account", staffLead: "Kitchen staff sign in with Google. Customers do not need an account; ordering carries on as usual.",
    staffCompact: "Kitchen staff? Sign in with Google to open orders and the kitchen. Customers do not need an account.",
    googleOut: "You are not signed in with Google.", googleChecking: "Checking your account...", google: "Continue with Google", googleBusy: "Opening Google...", googleOther: "Use another account",
    googleSigned: "Signed in as", googleNoAccess: "This email is not allowed into the kitchen. Use the kitchen's Google account.",
    openKitchen: "Open kitchen", staffWhat: "Orders, the menu, photos and shop settings are under this account.", signOut: "Sign out",
  },
  lost: { title: "Umepotea njia: you are lost", body: "Even people from Dar get lost. This page does not exist.", back: "Back to the city" },
  foot: { word: "Jiji limeshiba: the city is full.", rest: "limeshiba.", kitchen: "Kitchen", hours: "Kitchen hours", talk: "Talk to us", pages: "Pages", map: "Map © OpenStreetMap contributors, ODbL", code: "Project code" },
};

export const COPY: Record<Lang, Copy> = { sw, en };
export function useCopy() {
  const lang = useMe((s) => s.lang);
  return { lang, t: COPY[lang] };
}
