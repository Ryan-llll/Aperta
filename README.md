# Aperta

Run it on your own computer. Only the Gemini call needs the internet.

## 1. Install PostgreSQL and create the database

- macOS: `brew install postgresql@16 && brew services start postgresql@16`
- Ubuntu: `sudo apt install postgresql && sudo service postgresql start`
- Windows: install from https://www.postgresql.org/download/windows/

```bash
createdb aperta
```

## 2. Start the backend

```bash
cd backend
cp .env.example .env
```

Put your Gemini key in `backend/.env` (`GEMINI_API_KEY`). If your PostgreSQL needs a user and password,
use `DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/aperta"`.

```bash
npm install
npx prisma db push
npm run seed
npm run dev
```

The API runs on http://localhost:4000.

## 3. Start the frontend

In a second terminal:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open http://localhost:5173 and log in with the demo account: `demo@aperta.app` / `aperta-demo`.

## Demo mode (no database, no backend)

Set `VITE_MOCK=1` in `frontend/.env`, then run `npm install` and `npm run dev` in `frontend`.
It shows the same two demo study sets.

## Checks

From the project folder:

```bash
node scripts/sync-schemas.mjs --check
(cd backend && npm run typecheck && npm test)
(cd frontend && npm run typecheck && npm run build)
```
