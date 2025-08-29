
Local development
-----------------
- Put your Apps Script URL in a .env file as VITE_GAS_URL (see .env.example).
- During `npm run dev` the app will call VITE_GAS_URL directly.
- In production (Vercel) it calls /api/gas which proxies to GAS and fixes CORS.
