/**
 * Sublimatio Frontend API Service for NestJS Backend
 * Handles authentication, pairing and payload operations against the API.
 */

export const API_BASE = (import.meta.env.VITE_API_URL ?? "http://localhost:3000").replace(/\/$/, "");
const PAYLOADS_URL = `${API_BASE}/payloads`;

// Stable client-side auth store. The token is read on every request so a
// newly issued (or revoked) token is picked up without a page reload.
export const TOKEN_STORAGE_KEY = "sublimatio_token";
export const USER_STORAGE_KEY = "sublimatio_user";
export const SCOPE_STORAGE_KEY = "sublimatio_scope";
export const UNAUTHORIZED_EVENT = "sublimatio:unauthorized";

/** Authorization header for protected requests. */
export function authHeaders() {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** Persist the session returned by login or a pairing token exchange. */
export function storeAuth({ accessToken, user, scope }) {
  localStorage.setItem(TOKEN_STORAGE_KEY, accessToken);
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user ?? null));
  const resolvedScope = scope || (user ? "desktop" : "mobile");
  localStorage.setItem(SCOPE_STORAGE_KEY, resolvedScope);
}

/**
 * Drop the stored session. Called on 401 from a protected endpoint and on
 * explicit logout; the event lets React sync its auth state.
 */
export function clearStoredAuth() {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);
  localStorage.removeItem(SCOPE_STORAGE_KEY);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  }
}

export function getStoredAuth() {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  const storedScope = localStorage.getItem(SCOPE_STORAGE_KEY);
  return {
    token,
    user: readStoredUser(),
    scope: storedScope || (token ? "desktop" : null),
  };
}

async function readBody(res) {
  try {
    return await res.json();
  } catch {
    return {};
  }
}

function messageFromBody(body, fallback) {
  const message = body?.message;
  if (Array.isArray(message)) return message.join(" | ");
  if (typeof message === "string" && message) return message;
  return fallback;
}

function apiError(res, body, fallback) {
  const error = new Error(messageFromBody(body, fallback));
  error.status = res.status;
  error.response = body;
  return error;
}

/** Nest validation errors return an array of messages; flatten for the UI. */
async function postJson(url, body, fallback, headers = {}) {
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...headers,
    },
    body: JSON.stringify(body ?? {}),
  });
  const data = await readBody(res);
  if (!res.ok) throw apiError(res, data, fallback);
  return data;
}

/** Register a user. The backend returns the public user, not a token. */
export async function registerApi({ name, email, password }) {
  return postJson(
    `${API_BASE}/auth/register`,
    { name, email, password },
    "Gagal mendaftar (register)",
  );
}

/** Log in and receive { accessToken, user, scope }. */
export async function loginApi({ email, password, clientType = "desktop" }) {
  return postJson(
    `${API_BASE}/auth/login`,
    { email, password, clientType },
    "Gagal masuk (login)",
  );
}

/** A 401 invalidates the local session and notifies the UI. */
function handleUnauthorized(res) {
  if (res.status === 401) clearStoredAuth();
}

/**
 * Fetch all active payloads from NestJS backend buffer (desktop scope).
 */
export async function fetchPayloadsApi() {
  const res = await fetch(PAYLOADS_URL, { headers: authHeaders() });
  handleUnauthorized(res);
  if (!res.ok) {
    throw apiError(res, {}, `Gagal mengambil data dari server (${res.status} ${res.statusText})`);
  }
  return res.json();
}

/**
 * Transmit / create a new payload to NestJS backend (mobile scope).
 */
export async function createPayloadApi(payload) {
  const res = await fetch(PAYLOADS_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...authHeaders(),
    },
    body: JSON.stringify(payload),
  });

  const data = await readBody(res);
  handleUnauthorized(res);
  if (!res.ok) {
    throw apiError(res, data, `Gagal membuat payload (${res.status})`);
  }
  return data;
}

/** Desktop creates a real pairing session for the QR code. */
export async function createPairingSessionApi() {
  return postJson(
    `${API_BASE}/pairing/sessions`,
    {},
    "Gagal membuat sesi pairing",
    authHeaders(),
  );
}

/** Desktop asks for the LAN address shown in the QR link. */
export async function fetchPairingInfoApi() {
  const res = await fetch(`${API_BASE}/pairing/info`, { headers: authHeaders() });
  handleUnauthorized(res);
  if (!res.ok) {
    throw apiError(res, {}, `Gagal membaca info jaringan (${res.status})`);
  }
  return res.json();
}

/** Public lookup of a pairing code before token exchange. */
export async function fetchPairingStatusApi(code) {
  const res = await fetch(
    `${API_BASE}/pairing/sessions/${encodeURIComponent(code)}`,
    { headers: { Accept: "application/json" } },
  );
  const data = await readBody(res);
  if (!res.ok) {
    throw apiError(res, data, `Gagal memeriksa kode pairing (${res.status})`);
  }
  return data;
}

/** Public exchange of a valid pairing code for a 2 hour mobile token. */
export async function exchangePairingTokenApi(code) {
  return postJson(
    `${API_BASE}/pairing/sessions/${encodeURIComponent(code)}/token`,
    {},
    "Kode pairing tidak valid",
  );
}
