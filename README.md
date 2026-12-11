# Kalista Web

React + TypeScript + Vite + Tailwind. Terhubung ke Kalista API (Go/Gin).

```bash
npm install
npm run dev      # http://localhost:5173 (proxy /api dan /auth ke :8080)
npm run build
```

Pastikan backend jalan di `http://localhost:8080` (`go run ./cmd`).

Struktur: `src/lib/api.ts` (axios + refresh token), `src/auth/` (login, hak akses),
`src/components/` (layout, notifikasi, UI dasar), `src/pages/` (satu file per modul).
