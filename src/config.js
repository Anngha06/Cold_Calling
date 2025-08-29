// Use GAS directly in dev, Vercel proxy in prod
export const API_BASE = import.meta.env.DEV
  ? (import.meta.env.VITE_GAS_URL || "https://script.google.com/macros/s/AKfycbxPijoHxnfzKpRZs3tjNOxb29vGVRqIaidYsfEO0JEw2L1pWzs4jG7-xHad2xLObjylSA/exec")
  : "/api/gas";
