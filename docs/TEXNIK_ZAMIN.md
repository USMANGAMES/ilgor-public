# Job Hunter Global — texnik zamin (stack)

## 1. Loyiha maqsadi (qisqa)

**Job Hunter Global** — ish qidirish va HeadHunter (hh.ru) orqali topshirishni yordam beradigan **desktop** ilova: foydalanuvchi profili, mahalliy API orqali LLM xizmatlari, Electron + Playwright bilan brauzerda hh.ru avtomatlashtirish, ixtiyoriy Telegram bildirishnomalar. (Kod bazasida paket/API identifikatorlari `jobbot` nomi bilan saqlanishi mumkin.)

---

## 2. Umumiy arxitektura

| Qatlam | Rol |
|--------|-----|
| **Renderer (UI)** | React 18 + Vite; `window.jobbot` orqali Electron IPC |
| **Main (Electron)** | Oyna, SQLite, Playwright (persistent Chrome profil), HTTP `fetch` → lokal API |
| **Backend (jobbot-server)** | Express REST, JWT, SQLite (auth), AI marshrutlari, bot webhooklari |

Ma’lumot oqimi: **UI → preload (contextBridge) → main `ipc` → Playwright / DB → server `/api/*` (AI, bot)**.

---

## 3. Asosiy texnologiyalar

### Desktop (repo ildizi, `package.json`)

- **Electron** 33 — cross-platform desktop shell  
- **Vite** 5 — dev server va build  
- **vite-plugin-electron** — main/preload/renderer birlashtirish  
- **React** 18 + **react-router-dom** 7  
- **TypeScript** 5  
- **Tailwind CSS** 3 + PostCSS  
- **Playwright** — Chromium boshqaruvi (hh.ru sessiya, qidiruv, topshirish, skrinshot)  
- **better-sqlite3** — mahalliy profil/saytlar ma’lumotlari (native modul, `electron-rebuild`)  
- **electron-store**, **electron-updater**, **dotenv**  
- **lucide-react**, **framer-motion** — UI  

### Backend (`server/`)

- **Node.js** (ESM, `type: "module"`)  
- **Express** 4 — HTTP API  
- **tsx** — devda `watch`  
- **better-sqlite3** — foydalanuvchi auth DB  
- **jsonwebtoken**, **bcryptjs**  
- **cors**, **dotenv**  
- **imapflow** — pochta (agar ishlatilsa)  
- **LLM SDKlar:** `openai`, `@google/generative-ai`, `@anthropic-ai/sdk` — barchasi `server/src/llmChat.ts` orqali yagona `llmChatCompletion` interfeysi  

---

## 4. Papka tuzilishi (asosiy)

```
2 chi loyiha/
├── electron/main/       # Electron main: ipc, db, hh*.ts (login, qidiruv, topshirish, resume)
├── electron/preload/    # contextBridge → window.jobbot
├── src/                 # React UI (@/ alias)
│   ├── pages/           # Saytlar, profil, topshirish va hokazo
│   ├── components/
│   └── types/           # jobbot.d.ts, profile.ts (buildHhSearchQuery va hokazo)
├── server/src/
│   ├── index.ts         # Express kirish, /api/ai/* marshrutlari
│   ├── ai.ts            # Biznes-promptlar + llm chaqiruqlar
│   ├── llmChat.ts       # OpenAI / Claude / Gemini tanlash
│   ├── routesUser.ts, routesBot.ts, authDb.ts, ...
│   └── public/          # statik (agar bor)
├── .env                 # lokal sirl (gitga tushmasligi kerak)
└── .env.example         # namuna o‘zgaruvchilar
```

Build chiqishlari: `dist/` (Vite renderer), `dist-electron/` (main + preload).

---

## 5. Ma’lumot va sessiyalar

- **Mahalliy SQLite (Electron `db.ts`)** — profil JSON, sayt holati (`hh` ulanishi va hokazo).  
- **JWT / auth** — server tomonida `authDb` (ro‘yxatdan o‘tish/kirish API).  
- **hh.ru sessiya** — alohida **persistent Chromium konteksti** (`jobbot-hh-chrome` userData papkasi), Playwright orqali; foydalanuvchi qo‘lda login/2FA.  
- **IPC** — `jobbot:*` handlerlar (`ipc.ts`): profil, hh login, qidiruv, topshirish, resume autofill va hokazo.

---

## 6. Tashqi integratsiyalar

| Tizim | Vositasi |
|--------|-----------|
| **hh.ru** | Playwright: `my_resumes`, qidiruv URL, vision + DOM autofill |
| **AI** | REST: `/api/ai/*` (cover letter, profil parse, hh vision plan, resume pack …) |
| **Telegram** | Server bot marshrutlari + desktop `notify` chaqiruqlari |

---

## 7. AI provayderlari (`llmChat.ts`)

- **Tanlash:** `AI_PROVIDER` = `auto` \| `openai` \| `azure` \| `claude` \| `anthropic` \| `gemini`  
- **Auto tartib:** Azure OpenAI → OpenAI kaliti → **Anthropic** → **Gemini**  
- **Matn modeli:** `getChatModelName()` — masalan `OPENAI_MODEL`, `ANTHROPIC_MODEL`, `GEMINI_MODEL`  
- **Vision (skrinshot):** `getVisionModelName()` — alohida env mumkin  

Batafsil kalitlar: `.env.example`.

---

## 8. Muhim muhit o‘zgaruvchilari (qisqa)

- **Frontend → API:** `VITE_API_BASE_URL` (odatda `http://127.0.0.1:3001`)  
- **Server port:** `PORT`  
- **JWT / bot:** `JWT_SECRET`, `JOBBOT_BOT_SECRET`, `TELEGRAM_BOT_TOKEN` (bot moduliga qarab)  
- **HH avtomatika:** `JOBBOT_HH_VISION`, `JOBBOT_HH_RESUME_VISION_AGENT`, va hokazo (`.env.example`)  

To‘liq ro‘yxat: **`/.env.example`**.

---

## 9. Ishga tushirish

```bash
# ildizda: API + Vite (Electron dev odatda shu bilan)
npm run dev

# faqat server
npm run dev:server

# Playwright brauzeri (bir marta)
npm run playwright:install
```

**Build:** `npm run build` — `tsc` (ildiz), `vite build`, `electron-builder`.

---

## 10. Xavfsizlik eslatmalari

- `.env` va API kalitlarini repoga qo‘shmang.  
- hh.ru parollari **faqat mahalliy Chrome profilida**; serverga yuborilmaydi.  
- CORS `origin: true` — faqat ishonchli muhitda ishlating; productionda cheklash tavsiya etiladi.

---

*Hujjat loyiha holatiga mos ravishda yangilanadi; aniq versiyalar uchun `package.json` va `server/package.json` dagi `dependencies` manba hisoblanadi.*
