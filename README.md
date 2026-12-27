<div align="center">
  <img src="docs/assets/hero.svg" alt="BongoFoodie — jiji lina njaa. Vyakula vya Kiafrika, Dar es Salaam." width="100%">
</div>

<div align="center">
  <a href="https://react.dev"><img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=0B1B33&labelColor=0B1B33" alt="React 19"></a>
  <a href="https://vite.dev"><img src="https://img.shields.io/badge/Vite-7-FFC233?style=for-the-badge&logo=vite&logoColor=0B1B33&labelColor=0B1B33" alt="Vite 7"></a>
  <a href="https://www.typescriptlang.org"><img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=FBFFFE&labelColor=0B1B33" alt="TypeScript 5"></a>
  <a href="https://tailwindcss.com"><img src="https://img.shields.io/badge/Tailwind-4-5FA8D3?style=for-the-badge&logo=tailwindcss&logoColor=0B1B33&labelColor=0B1B33" alt="Tailwind CSS 4"></a>
  <a href="https://firebase.google.com"><img src="https://img.shields.io/badge/Firebase-13-F58220?style=for-the-badge&logo=firebase&logoColor=FBFFFE&labelColor=0B1B33" alt="Firebase 13"></a>
  <a href="https://vercel.com"><img src="https://img.shields.io/badge/Vercel-ready-FBFFFE?style=for-the-badge&logo=vercel&logoColor=0B1B33&labelColor=0B1B33" alt="Vercel ready"></a>
</div>

<br>

<p align="center"><strong>Jiji lina njaa.</strong> BongoFoodie ni jukwaa la kuagiza vyakula vya Kiafrika kutoka jikoni Kijitonyama, Dar es Salaam — menyu yenye ladha ya mtaa, kikapu, malipo, ramani ya kufuatilia oda na gumzo la moja kwa moja na jiko.</p>

<p align="center"><sub><em>English: BongoFoodie is a Swahili-first food ordering experience for Dar es Salaam, with a live menu, anonymous checkout, real-time order tracking, customer–kitchen chat, an AI chef (Inception primary, Agnes fallback, local cook offline), an installable PWA and a Google-protected staff kitchen.</em></sub></p>

<div align="center">
  <img src="docs/assets/divider.svg" alt="" width="100%">
</div>

## Uzoefu wa BongoFoodie

### Kwa mteja

- **Menyu hai** — makundi, utafutaji, vichujio vya viungo na mizio, picha za kila sahani, bei na muda wa kupika.
- **Kikapu na malipo** — punguzo kwa promo code, eneo la kufikishia lenye ramani halisi ya Dar, muda wa kuleta, na malipo ya taslimu au Lipa Namba.
- **Ufuatiliaji wa moja kwa moja** — hatua za `Imetumwa → Inapikwa → Njiani → Imefika`, muda wa kufika unaokadiriwa, na ramani ya dereva anayekaribia.
- **Gumzo na jiko** — ujumbe wa moja kwa moja kwenye kila oda; mteja hahitaji akaunti na hupokea majibu papo hapo.
- **Kiswahili na English** — lugha mbili kote kwenye kiolesura, pamoja na hali ya anga na jiji la 3D linalofuata saa ya Dar es Salaam (asubuhi, mchana, jioni, usiku).
- **Mpishi** — msaidizi wa maswali ya menyu, bajeti, mzio na mapishi. Hujibu kwa AI (Inception kwanza, Agnes kama akiba) akiwa amefungwa kwenye menyu, maeneo na mipangilio halisi ya duka; AI isipopatikana, mpishi wa ndani wa kifaa hujibu papo hapo. Pia huchota mapishi kutoka TheMealDB.
- **Kuweka kwenye simu (PWA)** — BongoFoodie inaweza kusakinishwa kwenye skrini ya nyumbani. Kitufe cha kuweka kinatokea kwenye menyu ya juu wakati browser inaruhusu, pamoja na kadi kwenye `/app`; iPhone/iPad hupata maelekezo ya Share → Add to Home Screen. Shell ya app na aikoni huhifadhiwa kwa matumizi bila mtandao; `/api/*`, Firebase na data binafsi hazihifadhiwi kwenye cache.

### Kwa jiko na wafanyakazi

- **Kuingia kwa Google** — kitufe cha Google kipo kwenye Akaunti (`/akaunti`), kwenye kadi fupi ya wafanyakazi kwenye Malipo (`/malipo`) na Oda (`/oda`), na kwenye lango la jiko (`/admin`). Kadi fupi ya Malipo/Oda haizuii mteja kuagiza bila akaunti. Wafanyakazi walio kwenye orodha ya `src/lib/staff.ts` na `firestore.rules` pekee wanaweza kufungua jiko.
- **Dashibodi ya oda** — mauzo ya leo, oda zinazoendelea, wastani na sahani zinazouzwa zaidi; anza oda ambayo haijatumwa, thibitisha kuwa imefika, ghairi oda na ujibu gumzo la mteja.
- **Menyu na picha** — hariri jina, bei, dakika, kiwango cha pilipili, maelezo na mizio; badilisha picha, ficha au ongeza sahani mpya.
- **Mipangilio ya duka** — ada ya usafiri, promo, saa za kufungua, simu, WhatsApp, barua pepe, anwani ya jiko, namba za Lipa Namba na maeneo yanayofanya kazi.

### Arifa kwa jiko

- Oda mpya na ujumbe wa mteja hupiga `POST /api/notify` bila kuzuia kiolesura.
- Barua pepe hutumwa kwa Nodemailer SMTP. Kwa SMS, unaweza kutumia SIM ya jiko kupitia Android SMS Gateway (bila mtoa huduma wa malipo) au Beem Africa kama funguo zake zimewekwa. Bila funguo, arifa zinarukwa kwa upole na app inaendelea kufanya kazi.

## Picha

<p align="center">
  <img src="docs/screenshots/home.png" alt="Ukurasa wa mwanzo wa BongoFoodie ukiwa na jiji la Dar es Salaam na sahani za kila saa" width="49%">
  <img src="docs/screenshots/menu.png" alt="Menyu ya BongoFoodie ikiwa na makundi, utafutaji na vichujio" width="49%">
</p>
<p align="center"><sub>Mwanzo: jiji la Dar na sahani za kila saa · Menyu: “Kula nini leo?”</sub></p>

<p align="center">
  <img src="docs/screenshots/track.png" alt="Kufuatilia oda: ramani ya njia, hatua za oda na gumzo kati ya mteja na jiko" width="100%">
</p>
<p align="center"><sub>Oda hai: ramani ya njia, hatua za wakati halisi na gumzo la mteja na jiko.</sub></p>

## Jinsi inavyofanya kazi

<p align="center">
  <img src="docs/assets/architecture.svg" alt="Mchoro wa usanifu: mteja na jiko wanatumia BongoFoodie SPA inayozungumza moja kwa moja na Cloud Firestore; Vercel Function /api/notify inasoma oda na kutuma barua pepe kwa SMTP na SMS kwa SIM ya jiko au Beem." width="100%">
</p>

- **SPA** (`src/`) inajengwa na Vite kama faili moja la `dist/index.html` na kutumia `HashRouter`, hivyo link zinafanya kazi kwenye hosting yoyote.
- **Firestore** (`database: default`) ndiyo chanzo cha ukweli: oda, mawasiliano ya oda, gumzo, menyu, mipangilio na picha za sahani. Kila kitu kinasikilizwa kwa `onSnapshot`. Oda mpya huundwa na kutumwa jikoni kiotomatiki (`sentAt`); hali za baadaye (inapikwa, njiani, imefika) zinatokana na muda, na wateja au jiko huthibitisha kupokea (`receivedAt`) au kughairi (`cancelledAt`).
- **`/api/notify`** ni Vercel Function ndogo (`api/notify.ts`) inayosoma oda na mawasiliano kwa REST, kisha kutuma barua pepe au SMS. Ina kikomo cha maombi 30 kwa dakika 10 kwa IP na uthibitishaji mkali wa `orderId`.
- **`/api/ai`** (`api/ai.ts`) ndiyo mpishi wa AI upande wa seva. Inapokea swali, lugha, historia fupi na snapshot ya umma ya menyu/maeneo/mipangilio; inajaribu Inception kisha Agnes kwa funguo zinazozunguka, kisha hurudisha maandishi na hadi sahani 3 za menyu. Funguo hazitoki kwenye browser; kikomo ni maombi 20 kwa dakika kwa IP. AI ikishindikana, kiolesura hutumia `askLocalChef` ya kifaa.
- **PWA** — `public/manifest.webmanifest`, `public/sw.js` na `public/icons/*` hutoa usakinishaji na shell ya offline kwenye build ya production; `src/lib/pwa.ts` husimamia `beforeinstallprompt` na usajili wa service worker.

## Teknolojia

| Tab | Zana |
| --- | --- |
| Kiolesura | React 19, React Router 7 (`HashRouter`), TypeScript 5, Tailwind CSS 4, GSAP, Lenis, Three.js, Zustand |
| Kujenga | Vite 7 + `vite-plugin-singlefile` |
| Data na uthibitisho | Cloud Firestore + Firebase Auth (Google provider); Firestore Security Rules |
| Mpishi AI | Vercel Function `api/ai.ts`; Inception (`mercury-2.5`, kwanza) na Agnes (`agnes-3.0-flash`, akiba), pamoja na mpishi wa ndani wa kifaa |
| Arifa | Vercel Function, Nodemailer (SMTP), Android SMS Gateway (SIM ya jiko, hiari) au Beem Africa (SMS, hiari) |
| PWA | Web App Manifest, service worker (`public/sw.js`), aikoni za kifaa na iOS |
| Ramani na data | Data ya OpenStreetMap ya Dar es Salaam (© waichangiaji wa OpenStreetMap), iliyopakiwa na `tools/build-dar.mjs`; mapishi kutoka TheMealDB |

## Anza kwa haraka

Mahitaji: Node.js 20.19+ (au 22+) na npm.

```bash
git clone https://github.com/mwijay12/bongo-foodie.git
cd bongo-foodie
npm install
npm run dev
```

| Amri | Kazi |
| --- | --- |
| `npm run dev` | Kuanzisha dev server ya Vite |
| `npm run build` | Kujenga `dist/index.html` moja (JS, CSS na picha zote ndani) |
| `npm run preview` | Kuona build ya production |
| `npm run typecheck` | Ukaguzi wa TypeScript bila kutoa faili |

## Firebase na wafanyakazi

- **Mradi:** `bongofoodie` (`src/lib/firebase.ts`), Firestore database `default`. Kama unakili mradi kwa Firebase yako, badilisha project id kwenye `src/lib/firebase.ts`, `api/notify.ts` na `.firebaserc`, kisha uangalie `firestore.rules`.
- **Wafanyakazi:** orodha ya Gmail iko `src/lib/staff.ts` na lazima iwe sawa na `staff()` ndani ya `firestore.rules`. Majukumu ni `admin` na `waiter`. Ongeza au ondoa barua pepe sehemu zote mbili. Akaunti iliyothibitishwa huonyesha jukumu lake na kiungo cha “Fungua jiko” kwenye Akaunti.
- **Wateja:** hawahitaji akaunti; wanaunda oda na kutuma ujumbe wa gumzo kama wageni.
- **Google sign-in:** kitufe cha Google kipo kwenye Akaunti (`/akaunti`) na lango la jiko (`/admin`). Washa Google provider kwenye Firebase Auth na uongeze domain yako (mf. `localhost` na domain ya Vercel) kwenye Authorized domains.
- **Rules:** `firestore.rules` inaendelea kwenye database `default`. Zisambaze kwenye Firebase Console (Firestore Database → Rules) au kwa pipeline yako ya Firebase CLI baada ya kila mabadiliko.

### Makusanyiko ya Firestore

| Njia | Maudhui |
| --- | --- |
| `orders/{orderId}` | Oda bila taarifa binafsi: sahani, jumla, eneo, muda, hali |
| `orderContacts/{orderId}` | Jina, simu, landmark na barua pepe ya risiti (hiari) — hutenganishwa na oda inayosomeka hadharani |
| `orders/{orderId}/messages/{messageId}` | Gumzo la oda (`customer` au `kitchen`) |
| `config/shop`, `config/menu` | Mipangilio ya duka na menyu inayoweza kuhaririwa |
| `dishImages/{dishId}` | Picha mpya za sahani (data URLs) |

## Arifa: barua pepe na SMS

Weka funguo kwenye Vercel Project Settings → Environment Variables (kwenye mazingira ya ndani unaweza kunakili `.env.example` uwe `.env`). Kwenye mazingira ya ndani sehemu zote ni hiari: bila funguo, `/api/notify` hurejesha `200` na `email: "skipped"`, `customerEmail: "skipped"`, `sms: "skipped"`.

Barua pepe za oda ni HTML zenye rangi na logo ya BongoFoodie (pamoja na toleo la maandishi): jiko hupata arifa ya oda mpya au ujumbe wa gumzo (Kiswahili), na mteja anayeweka barua pepe yake kwa hiari kwenye checkout hupata risiti ya oda katika lugha aliyotumia. Jibu la barua ya jiko huelekezwa kwa barua pepe ya mteja kama ameiweka. Mteja anaweza kuacha au kuzima risiti kwenye checkout au kwenye Akaunti. Oda na gumzo za app ya Flutter bado hazipigi `/api/notify`, hivyo arifa za barua pepe/SMS hutumwa na ukurasa wa web pekee.

| Kigezo | Inahitajika kwa | Maelezo |
| --- | --- | --- |
| `INCEPTION_API_KEY` au `INCEPTION_API_KEYS`, `INCEPTION_API_BASE_URL`, `INCEPTION_MODEL`, `INCEPTION_REASONING_EFFORT` | Mpishi AI (kwanza) | Funguo moja au orodha iliyotenganishwa kwa koma; chaguo-msingi `mercury-2.5` na `low` |
| `AGNES_API_KEY` au `AGNES_API_KEYS`, `AGNES_API_BASE_URL`, `AGNES_MODEL` | Mpishi AI (akiba) | Funguo moja au orodha iliyotenganishwa kwa koma; chaguo-msingi `agnes-3.0-flash` |
| `INCEPTION_MAX_TOKENS`, `AGNES_MAX_TOKENS` | Hiari | Ukomo wa tokeni kwa kila mtoa huduma |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `ADMIN_NOTIFICATION_EMAIL` | Barua pepe | SMTP ya kutuma kwa Nodemailer; Gmail inahitaji App Password. Majina ya zamani `MAIL_FROM` → `SMTP_FROM` na `KITCHEN_EMAIL` → `ADMIN_NOTIFICATION_EMAIL` bado yanatumika kama akiba |
| `APP_URL`, `EMAIL_REPLY_TO` | Hiari | `APP_URL` ni link ya oda na jiko ndani ya barua pepe (chaguo-msingi `https://bongo-foodie.vercel.app`; weka `https://bongo.tanzaniareach.com` baada ya subdomain). `EMAIL_REPLY_TO` ni Reply-To ya risiti za mteja (chaguo-msingi `info@tanzaniareach.com`) |
| `SMS_GATEWAY_URL`, `SMS_GATEWAY_USER`, `SMS_GATEWAY_PASS`, `SMS_GATEWAY_SIM` | SMS kupitia simu ya jiko (hiari) | URL kamili ya HTTPS ya kifaa (mf. `https://.../message`), username/password ya Local Server, na SIM 1–3 (hiari). Ikijazwa, Beem haitumiki |
| `BEEM_API_KEY`, `BEEM_SECRET_KEY`, `BEEM_SENDER`, `KITCHEN_PHONE` | SMS kupitia Beem (hiari) | Beem Africa; `KITCHEN_PHONE` inaweza kuwa `0712...` au `2557...` |

**SMS bila mtoa huduma wa malipo (SIM ya jiko):** Pakua na usakinishe app ya open-source [capcom6/android-sms-gateway](https://github.com/capcom6/android-sms-gateway) kwenye simu ya Android yenye SIM ya jiko (Android 6+). Weka `Local Server` mode, idhinisha `SEND_SMS`, kisha washa service na itakuwa inatoa API kama `http://<device-ip>:8080/message` pamoja na username/password. Kwa kuwa Vercel iko mtandaoni, fungua hiyo local server kwa HTTPS tunnel (mf. Cloudflare Tunnel au Tailscale Funnel) na weka URL ya HTTPS kama `SMS_GATEWAY_URL` pamoja na `SMS_GATEWAY_USER`, `SMS_GATEWAY_PASS`, `KITCHEN_PHONE` kwenye Vercel. Kama simu ina SIM mbili, weka `SMS_GATEWAY_SIM=1` au `2`.

- Simu lazima ibaki imewashwa, na internet, na usizime battery optimization ya app; SMS hutumwa kwa kifurushi cha SMS/airtime ya SIM yako, si kifurushi cha intaneti.
- Kikomo cha SMS: arifa moja ni herufi 160; ukishaweka `SMS_GATEWAY_URL`, Beem na funguo zake hazitumiki. Vercel Function inasubiri hadi sekunde 6 kwa kifaa; ikiwa simu iko offline, hali ya SMS inakuwa `failed` lakini oda haizuiliki.
- Usiweke username/password kwenye browser; zinakaa kwenye environment variables za Vercel pekee na hupitishwa kwa HTTPS Basic Auth kwa gateway.

**API:** `POST /api/notify` na body `{"kind":"order"|"chat","orderId":"BF-XXXXXX","text":"..."}` (`text` inahitajika kwa `chat`, hadi herufi 400). Huitwa kiotomatiki na app baada ya oda kutumwa jikoni na baada ya mteja kutuma ujumbe; hakuna kiolesura kinachosubiri jibu lake. Jibu ni `{"ok":true,"email":"sent"|"skipped"|"failed","customerEmail":"sent"|"skipped"|"failed","sms":"sent"|"skipped"|"failed"}`; `customerEmail` hutumwa tu kwa oda zenye barua pepe ya mteja.

**Mpishi AI:** `POST /api/ai` na body `{"q":"...","lang":"sw"|"en","history":[...],"context":{...}}`. Inajaribu Inception kisha Agnes, na hurudisha `{ "ok": true, "text": "...", "dishes": [...], "source": "inception"|"agnes" }`; ikiwa funguo hazipo au hazikubaliki hurudisha `503 {"ok":false,"error":"unavailable"}` na kiolesura huendelea na mpishi wa ndani. Muktadha usio kamili hurudisha `400 {"ok":false,"error":"bad_context"}`. Kikomo ni maombi 20 kwa dakika 10 kwa IP; body hadi 96 KB na muktadha hadi 60 KB. Funguo hazitoki kwenye browser.

**PWA:** `public/manifest.webmanifest` na `public/sw.js` huhifadhi shell ya app kwa matumizi bila mtandao kwenye production; usajili unafanywa na `src/lib/pwa.ts` kwenye build tu (si kwenye dev). Service worker haihifadhi `/api/*`, Firestore, au data binafsi.

## Usalama kwa muhtasari

- Oda na gumzo vinaweza kuundwa bila akaunti, lakini kuona oda zote, kusoma `orderContacts`, kuhariri menyu, mipangilio au picha, au kujibu kama jiko kunahitaji barua pepe iliyo kwenye `staff()`.
- Mteja anaweza kuweka alama za `sentAt`, `receivedAt` na `cancelledAt` mara moja tu.
- Ujumbe wa gumzo ni herufi 1–400; `from: "kitchen"` linahitaji `staff()` na oda lazima iwepo. Hakuna `update` wala `delete` ya ujumbe.
- `/api/notify` na `/api/ai` hazihitaji funguo za siri upande wa mteja; funguo za SMTP, Beem, SMS gateway, Inception na Agnes zinakaa kwenye environment variables za Vercel. Pembejeo zote za API huthibitishwa na kupunguzwa ukubwa kabla ya kutumika.
- Service worker huhifadhi shell ya app pekee; maombi ya `/api/*`, Firestore na taarifa binafsi hayahifadhiwi kwenye cache ya offline.

## Kwenye Vercel

`vercel.json` iko tayari: framework `vite`, build `npm run build`, output `dist`, `api/notify.ts` kama function yenye `maxDuration` 10, na `api/ai.ts` yenye `maxDuration` 30.

1. Ingiza repo kwenye Vercel (au kimbiza `npx vercel --prod`).
2. Weka environment variables za AI (`INCEPTION_*`, `AGNES_*`), SMTP na SMS (`SMS_GATEWAY_*` au `BEEM_*`) kwenye project ya Vercel; angalia `.env.example`.
3. Ongeza domain ya production (mf. `bongo.tanzaniareach.com` na `bongo-foodie.vercel.app`) kwenye Firebase Auth → Settings → Authorized domains; bila hivyo Google sign-in ya wafanyakazi itakataa domain.
   - Vercel → Project → Settings → Domains → ongeza `bongo.tanzaniareach.com`.
   - Cloudflare DNS ya `tanzaniareach.com` → CNAME `bongo` → `cname.vercel-dns.com` (DNS only), kisha subiri HTTPS iwe active.
   - Weka `APP_URL=https://bongo.tanzaniareach.com` kwenye Vercel na redeploy.
4. PWA inahitaji HTTPS (Vercel hutoa kiotomatiki); service worker na install prompt hufanya kazi kwenye build ya production, si kwenye `vite dev`.

## Muundo wa mradi

```text
api/ai.ts              Vercel Function: mpishi AI (Inception kwanza, Agnes akiba)
api/notify.ts          Vercel Function: barua pepe (SMTP) na SMS (SIM ya jiko au Beem)
brand/                 Logo, icon na files za brand
docs/                  Picha na michoro ya README hii
public/                Manifest, service worker, aikoni za PWA na favicon
src/
  components/          Shell, ramani ya jiji, OrderChat, Install, StaffAccess na UI
  city/                Jiji la 3D la Dar es Salaam
  data/                Menyu, maeneo ya kufikishia na dataset ya OSM ya Dar
  i18n/copy.ts         Maneno yote ya Kiswahili na English
  lib/                 Firebase, Firestore, auth, gumzo, arifa, mpishi na hesabu za oda
  pages/               Mwanzo, Menyu, Kikapu, Malipo, Oda, Jiko, Mpishi, Taarifa
  store/               Hifadhi za Zustand (kikapu, oda, admin, toast)
tools/build-dar.mjs    Hujenga dataset ya Dar kutoka OpenStreetMap
.env.example           Mfano wa funguo za AI, SMTP/SMS (bila siri)
firestore.rules        Security rules za Firestore
vercel.json            Mipangilio ya Vercel (ikiwemo maxDuration ya API)
```

<br>

<div align="center">
  <img src="docs/assets/footer.svg" alt="jiji limeshiba. BongoFoodie — Kijitonyama, Dar es Salaam." width="100%">
</div>

<p align="center"><sub>Vyakula vya Kiafrika, kutoka Kijitonyama hadi mlangoni kwako. · Simu / WhatsApp <a href="https://wa.me/255790942616">+255 790 942 616</a></sub></p>

## 📱 Flutter App (Android/iOS)

App ya simu ya Bongo Foodie ipo kwenye folda [`flutter/`](flutter/README.md) — Flutter + Firebase
**project ile ile** (`bongofoodie`), Riverpod, go_router, Hive, na Saa ya Kiswahili.
Inashiriki oda, menyu na mipangilio na web app hii (Firestore moja). Angalia
[`flutter/FIREBASE.md`](flutter/FIREBASE.md) kuunganisha Firebase, na
[`flutter/README.md`](flutter/README.md) kuendesha.
