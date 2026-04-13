# Job Hunter Global (ichki repo nomi: `jobbot`)

**AI yordamida ish qidirish va onlayn platformalarga topshirishni yengillashtiruvchi desktop ekotizim** — bitta profil, HeadHunter (hh.ru) bilan integratsiya, avtomatik qidiruv va topshirish oqimi, Telegram orqali kirish va bildirishnomalar.

---

## Qanday muammoga yechim beradi?

| Muammo | Yechim |
|--------|--------|
| Har bir saytda alohida forma, qayta-qayta bir xil ma’lumot kiritish | Bitta **Job Hunter Global profili** — AI matnlarni (cover letter, rezyume bloki) shu profildan oladi |
| hh.ru da rezyume va vakansiya sahifalari bilan uzoq “qo‘lda” ishlash | **Playwright** orqali brauzer boshqaruvi: kirish, qidiruv, tanlangan vakansiyalarga **ketma-ket topshirish** |
| Motivatsiya xati / qisqa tavsifni har safar qayta yozish | Serverdagi **LLM** (OpenAI / Azure / Claude / Gemini) **cover letter** va **rezyume matnlari**ni generatsiya qiladi |
| Desktop login va bot orqali foydalanuvchini birlashtirish | **Telegram bot** ro‘yxatdan o‘tish, **JWT** bilan desktop ga kirish |
| Marketing va serverni bir joyda ushlab turish | **Landing** sahifa + **REST API** + ixtiyoriy **Docker** deploy |

**Qisqa:** ish izlayotgan odam vaqtini tejaydi, bir xil operatsiyalarni avtomatlashtiradi va AI orqali matn sifatini barqarorlashtiradi — to‘liq “bir tugma — hamma joyga” emas, balki **nazorat sizda**: qidiruv natijalari, tanlov va topshirish bosqichlari ilova orqali boshqariladi.

---

## Hozirgi holatda nima vazifani bajaradi?

Quyidagilar **loyihada allaqachon mavjud** va ishlab chiqilgan funktsiyalar hisoblanadi (versiya **0.1.0** atrofida).

### Desktop ilova (Electron + React)

- **Profil** — shaxsiy ma’lumotlar, tajriba, ta’lim, ko‘nikmalar, havolalar; **matndan AI bilan to‘ldirish** (`parse-profile`).
- **Saytlar (hh.ru)** — brauzerda **hh.ru ga kirish** (persistent Chrome profil), **vakansiya qidiruv** (profil asosida so‘rov), ro‘yxatdan **tanlanganlariga topshirish**; **rezyumeni AI bilan avtomatik to‘ldirish** va **kunlik/AI rezyume tahlili**; topshirish paytida **AI operatsiya** rejimi (overlay + brauzerda ogohlantirish).
- **Topshirish** — alohida oqim (marshrutlar loyihada mavjud).
- **AI Agent** — desktop agent sahifasi (maqsad matni, qadamlar).
- **Statistika / Dashboard** — arizalar va holatlar bilan ishlash.
- **Sozlamalar** — umumiy sozlamalar.
- **Admin panel** — maxsus kalit orqali (`/admin/:accessKey`).
- **Interfeys tillari:** **O‘zbek / Rus / Ingliz** (navigatsiya, **Saytlar**, **Profil** va boshqa bo‘limlar i18n bilan kengaytirilmoqda).

### Backend (`server/` — Express)

- **JWT** autentifikatsiya, **SQLite** (`authDb`) — foydalanuvchilar, arizalar yozuvlari.
- **AI marshrutlari:** cover letter, CV draft, profil parse, hh resume autofill pack, vision planner, profil audit, va boshqalar (`/api/ai/*`).
- **Telegram bot API** — `/api/bot/*` (ro‘yxatdan o‘tish, profil, arizalar, bildirishnomalar uchun).
- **Statik fayllar** — `server/public` (landing sinxronlash skripti orqali).
- **LLM:** `llmChat.ts` orqali **OpenAI**, **Azure OpenAI**, **Anthropic Claude**, **Google Gemini** tanlash.

### Telegram bot (`telegram-bot/`)

- Menyu orqali foydalanuvchi bilan muloqot, API ga `JOBBOT_BOT_SECRET` bilan ulanadi, desktop login ma’lumotlarini berish oqimi.

### Landing (`landing/`)

- Marketing sahifa (ko‘p tilli UI), mahsulot haqida ma’lumot, CTA; serverga joylashda `npm run sync:landing` yoki Docker build ichida `public` ga nusxalanadi.

### Deploy

- **Dockerfile**, **docker-compose** (API + bot), **docs/DEPLOY_SERVER.md**, **deploy/nginx.example.conf**.

---

## Texnik qisqa xulosalar (inglizcha, GitHub uchun)

- **Stack:** Electron 33, React 18, Vite 5, TypeScript, Tailwind, Playwright, Express, better-sqlite3.
- **Flow:** React UI → IPC → Electron main (Playwright / local DB) → HTTP → Node API (AI + auth + bot routes).
- **hh.ru:** User logs in manually in attached Chromium; automation handles search, apply, resume autofill using DOM + optional vision AI.

Batafsil texnik hujjat: [`docs/TEXNIK_ZAMIN.md`](docs/TEXNIK_ZAMIN.md).

---

## Tez boshlash (rivojlantirish)

```bash
# repoda birinchi marta
npm install
npm --prefix server install
npm --prefix telegram-bot install   # botni lokal ishlatish uchun
npm run playwright:install          # Chromium (bir marta)

# .env ni .env.example dan nusxalang va kalitlarni to‘ldiring
cp .env.example .env

# API + Vite (Electron dev odatda shu URL ga ulanadi)
npm run dev
```

- **API** odatda: `http://127.0.0.1:3001`  
- **Vite:** `VITE_API_BASE_URL` / `JOBBOT_API_BASE_URL` `.env` da mos kelishi kerak.

**Production build (desktop installer):**

```bash
npm run build
```

**Faqat server + landing (VPS):**

```bash
npm run build:deploy
# yoki: docs/DEPLOY_SERVER.md → Docker
```

---

## Muhim fayllar

| Fayl / papka | Ma’nosi |
|--------------|---------|
| `.env.example` | Barcha muhit o‘zgaruvchilari namunasi |
| `.env.production.example` | Server / Docker uchun namuna |
| `docs/TEXNIK_ZAMIN.md` | Stack va arxitektura |
| `docs/DEPLOY_SERVER.md` | Serverga chiqarish |
| `electron/main/ipc.ts` | Desktop ↔ main jarayon buyruqlari |
| `server/src/index.ts` | API kirish nuqtasi |

---

## Litsenziya va xavfsizlik

- **MIT** (agar `package.json` boshqacha bo‘lmasa).
- `.env` ni **hech qachon** public repoga qo‘shmang.  
- hh.ru parollari **faqat mahalliy brauzer profilida** saqlanadi; serverga yuborilmaydi.

---

*README loyiha rivojlanishi bilan yangilanadi. Savollar bo‘lsa, `docs/` ichidagi hujjatlar va kod ichidagi izohlarga tayaning.*
