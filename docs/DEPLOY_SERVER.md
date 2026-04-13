# Serverga joylash (API + Telegram backend + landing)

Desktop ilova (Electron) alohida: **GitHub Releases**, **Telegram** yoki boshqa kanal orqali tarqatiladi. Serverda faqat **Node API**, **SQLite ma’lumotlar bazasi** va **landing** (statik `index.html`) ishlaydi.

## Nimalar serverda turadi

| Komponent | Tavsif |
|-----------|--------|
| `server/` | Express API: `/api/*`, AI marshrutlari, bot uchun `/api/bot/*` |
| `landing/` | Build vaqtida `server/public/` ichiga nusxalanadi → brauzerda `/` ochiladi |
| SQLite | `JOBBOT_SERVER_DATA_DIR` (Dockerda `/app/data/jobbot-auth.sqlite`) |

## Tez start: Docker (API + landing + Telegram bot)

1. Repozitoriyani serverga yuklang.
2. `cp .env.production.example .env` — `JWT_SECRET`, `JOBBOT_BOT_SECRET`, AI kalitlari, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME` ni to‘ldiring.
3. `docker compose up -d --build` — ishga tushadi: **jobbot-api** (landing + API) va **telegram-bot** (ichki tarmoqda `http://jobbot-api:3001` ga ulanadi).
4. Tekshirish: `curl -s http://127.0.0.1:3001/health`

Brauzer: `http://SERVER_IP:3001/` — landing; API: `http://SERVER_IP:3001/api/...`.

**Faqat API** kerak bo‘lsa (bot boshqa joyda): `docker compose up -d jobbot-api` yoki `docker compose stop telegram-bot`.

**Botni Docker siz** ishga tushirish: loyiha ildizidagi `.env` da `JOBBOT_API_BASE=https://api.sizning-domen.uz` (yoki `http://127.0.0.1:3001`) va `cd telegram-bot && npm ci && npm start`.

HTTPS va domen uchun `deploy/nginx.example.conf` ni asos qilib Nginx + Let’s Encrypt ulang; `proxy_pass` `127.0.0.1:3001` ga qaratiladi.

## Docker siz (PM2 yoki systemd)

```bash
node scripts/sync-landing-to-public.mjs
cd server && npm ci && npm run build
NODE_ENV=production JOBBOT_BIND_HOST=0.0.0.0 JOBBOT_SERVER_DATA_DIR=/var/lib/jobhunter npm start
```

`JOBBOT_BIND_HOST=0.0.0.0` tashqi ulanish uchun majburiy (aks holda faqat localhost).

## Desktop ilova bilan bog‘lash

Foydalanuvchi `.env` yoki build konfigida **server URL** ni ko‘rsatadi:

- `VITE_API_BASE_URL=https://api.sizning-domen.uz`
- yoki Electron main: `JOBBOT_API_BASE_URL` (bir xil ma’no)

Landing ichidagi havolalar (masalan, Telegram orqali yuklab olish) alohida sozlanadi — server URL shart emas.

## Xavfsizlik qisqacha

- `JWT_SECRET` va `JOBBOT_BOT_SECRET` ni kuchli tasodifiy qator qiling.
- Faqat Nginx orqali 443 ochiq qoldiring; `3001` ni tashqariga ochmang (faqat `127.0.0.1`).
- `.env` ni gitga commit qilmang.

## Yangilash

```bash
git pull
docker compose up -d --build
```

Yoki: `sync-landing-to-public.mjs` + `server` qayta `npm run build` + PM2 restart.
