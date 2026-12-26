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

<p align="center"><sub><em>English: BongoFoodie is a Swahili-first food ordering experience for Dar es Salaam, with a live menu, anonymous checkout, real-time order tracking, customer–kitchen chat, and a Google-protected staff kitchen.</em></sub></p>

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
- **Mpishi** — msaidizi wa maswali ya menyu, bajeti, mzio na mapishi, akichota pia mapishi kutoka TheMealDB.

### Kwa jiko na wafanyakazi

- **Kuingia kwa Google** — wafanyakazi pekee walio kwenye orodha ya `src/lib/staff.ts` wanaweza kufungua `/admin`; wateja hawahiingii.
- **Dashibodi ya oda** — mauzo ya leo, oda zinazoendelea, wastani na sahani zinazouzwa zaidi; badilisha hali ya oda na ujibu gumzo la mteja.
- **Menyu na picha** — hariri jina, bei, dakika, kiwango cha pilipili, maelezo na mizio; badilisha picha, ficha au ongeza sahani mpya.
- **Mipangilio ya duka** — ada ya usafiri, promo, saa za kufungua, simu, WhatsApp, barua pepe, anwani ya jiko, namba za Lipa Namba na maeneo yanayofanya kazi.

### Arifa kwa jiko

- Oda mpya na ujumbe wa mteja hupiga `POST /api/notify` bila kuzuia kiolesura.
- Barua pepe hutumwa kwa Nodemailer SMTP; SMS kwa Beem Africa ikiwa funguo zimewekwa. Bila funguo, arifa zinarukwa kwa upole na app inaendelea kufanya kazi.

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
  <img src="docs/assets/architecture.svg" alt="Mchoro wa usanifu: mteja na jiko wanatumia BongoFoodie SPA inayozungumza moja kwa moja na Cloud Firestore; Vercel Function /api/notify inasoma oda na kutuma barua pepe kwa SMTP na SMS kwa Beem." width="100%">
</p>

- **SPA** (`src/`) inajengwa na Vite kama faili moja la `dist/index.html` na kutumia `HashRouter`, hivyo link zinafanya kazi kwenye hosting yoyote.
- **Firestore** (`database: default`) ndiyo chanzo cha ukweli: oda, mawasiliano ya oda, gumzo, menyu, mipangilio na picha za sahani. Kila kitu kinasikilizwa kwa `onSnapshot`.
- **`/api/notify`** ni Vercel Function ndogo (`api/notify.ts`) inayosoma oda na mawasiliano kwa REST, kisha kutuma barua pepe au SMS. Ina kikomo cha maombi 30 kwa dakika 10 kwa IP na uthibitishaji mkali wa `orderId`.

## Teknolojia

| Tab | Zana |
| --- | --- |
| Kiolesura | React 19, React Router 7 (`HashRouter`), TypeScript 5, Tailwind CSS 4, GSAP, Lenis, Three.js, Zustand |
| Kujenga | Vite 7 + `vite-plugin-singlefile` |
| Data na uthibitisho | Cloud Firestore + Firebase Auth (Google provider); Firestore Security Rules |
| Arifa | Vercel Function, Nodemailer (SMTP), Beem Africa (SMS, hiari) |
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
- **Wafanyakazi:** orodha ya Gmail iko `src/lib/staff.ts` na lazima iwe sawa na `staff()` ndani ya `firestore.rules`. Majukumu ni `admin` na `waiter`. Ongeza au ondoa barua pepe sehemu zote mbili.
- **Wateja:** hawahitaji akaunti; wanaunda oda na kutuma ujumbe wa gumzo kama wageni.
- **Google sign-in:** washa Google provider kwenye Firebase Auth na uongeze domain yako (mf. `localhost` na domain ya Vercel) kwenye Authorized domains.
- **Rules:** `firestore.rules` inaendelea kwenye database `default`. Zisambaze kwenye Firebase Console (Firestore Database → Rules) au kwa pipeline yako ya Firebase CLI baada ya kila mabadiliko.

### Makusanyiko ya Firestore

| Njia | Maudhui |
| --- | --- |
| `orders/{orderId}` | Oda bila taarifa binafsi: sahani, jumla, eneo, muda, hali |
| `orderContacts/{orderId}` | Jina, simu na landmark — hutenganishwa na oda inayosomeka hadharani |
| `orders/{orderId}/messages/{messageId}` | Gumzo la oda (`customer` au `kitchen`) |
| `config/shop`, `config/menu` | Mipangilio ya duka na menyu inayoweza kuhaririwa |
| `dishImages/{dishId}` | Picha mpya za sahani (data URLs) |

## Arifa: barua pepe na SMS

Weka funguo kwenye Vercel Project Settings → Environment Variables (kwenye mazingira ya ndani unaweza kunakili `.env.example` uwe `.env` kwa `vercel dev`). Kwenye mazingira ya ndani sehemu zote ni hiari: bila funguo, `/api/notify` hurejesha `200` na `email: "skipped"`, `sms: "skipped"`.

| Kigezo | Inahitajika kwa | Maelezo |
| --- | --- | --- |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `KITCHEN_EMAIL` | Barua pepe | SMTP ya kutuma; Gmail inahitaji App Password |
| `MAIL_FROM` | Hiari | Anwani ya mtumaji; kama haipo inatumika `SMTP_USER` |
| `BEEM_API_KEY`, `BEEM_SECRET_KEY`, `BEEM_SENDER`, `KITCHEN_PHONE` | SMS (hiari) | Beem Africa; `KITCHEN_PHONE` inaweza kuwa `0712...` au `2557...` |

**API:** `POST /api/notify` na body `{"kind":"order"|"chat","orderId":"BF-XXXXXX","text":"..."}` (`text` inahitajika kwa `chat`, hadi herufi 400). Huitwa kiotomatiki na app baada ya oda kuundwa na baada ya mteja kutuma ujumbe; hakuna kiolesura kinachosubiri jibu lake.

## Usalama kwa muhtasari

- Oda na gumzo vinaweza kuundwa bila akaunti, lakini kuona oda zote, kusoma `orderContacts`, kuhariri menyu, mipangilio au picha, au kujibu kama jiko kunahitaji barua pepe iliyo kwenye `staff()`.
- Mteja anaweza kuweka alama za `sentAt`, `receivedAt` na `cancelledAt` mara moja tu.
- Ujumbe wa gumzo ni herufi 1–400; `from: "kitchen"` linahitaji `staff()` na oda lazima iwepo. Hakuna `update` wala `delete` ya ujumbe.
- `/api/notify` haitaji funguo za siri upande wa mteja; funguo za SMTP na Beem zinakaa kwenye environment variables za Vercel.

## Kwenye Vercel

`vercel.json` iko tayari: framework `vite`, build `npm run build`, output `dist`, na `api/notify.ts` kama function yenye `maxDuration` 10.

1. Ingiza repo kwenye Vercel (au kimbiza `npx vercel --prod`).
2. Weka environment variables za SMTP/Beem kwenye project ya Vercel.
3. Ongeza domain ya production (mf. `bongofoodie.vercel.app`) kwenye Firebase Auth → Settings → Authorized domains; bila hivyo Google sign-in ya wafanyakazi itakataa domain.

## Muundo wa mradi

```text
api/notify.ts          Vercel Function: barua pepe (SMTP) na SMS (Beem)
brand/                 Logo, icon na files za brand
docs/                  Picha na michoro ya README hii
src/
  components/          Shell, ramani ya jiji, OrderChat na vipengele vya UI
  city/                Jiji la 3D la Dar es Salaam
  data/                Menyu, maeneo ya kufikishia na dataset ya OSM ya Dar
  i18n/copy.ts         Maneno yote ya Kiswahili na English
  lib/                 Firebase, Firestore, auth, gumzo, arifa, mpishi na hesabu za oda
  pages/               Mwanzo, Menyu, Kikapu, Malipo, Oda, Jiko, Mpishi, Taarifa
  store/               Hifadhi za Zustand (kikapu, oda, admin, toast)
tools/build-dar.mjs    Hujenga dataset ya Dar kutoka OpenStreetMap
firestore.rules        Security rules za Firestore
vercel.json            Mipangilio ya Vercel
```

<br>

<div align="center">
  <img src="docs/assets/footer.svg" alt="jiji limeshiba. BongoFoodie — Kijitonyama, Dar es Salaam." width="100%">
</div>

<p align="center"><sub>Vyakula vya Kiafrika, kutoka Kijitonyama hadi mlangoni kwako. · Simu / WhatsApp <a href="https://wa.me/255790942616">+255 790 942 616</a></sub></p>
