// Centralized frontend API base URL.
//
// - Local development: leave VITE_API_URL unset (defaults to "/api", which the
//   Vite dev server proxies to http://localhost:4000 in vite.config.js).
// - Production (Render): set VITE_API_URL to the backend URL including /api,
//   e.g. VITE_API_URL=https://supplyguard-ai-api.onrender.com/api
const configuredBaseUrl = import.meta.env.VITE_API_URL;

export const API_BASE_URL =
  typeof configuredBaseUrl === "string" && configuredBaseUrl.trim()
    ? configuredBaseUrl.trim().replace(/\/+$/, "")
    : "/api";
