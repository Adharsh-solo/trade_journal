const RAW_API_URL = (import.meta.env.VITE_API_URL || "").trim().replace(/\/+$/, "");

function resolveApiBaseUrl() {
  if (!RAW_API_URL) {
    throw new Error(
      "VITE_API_URL is not configured. Set it in frontend/.env (or Vercel environment variables)."
    );
  }

  let parsed;
  try {
    parsed = new URL(RAW_API_URL);
  } catch {
    throw new Error(
      `VITE_API_URL ("${RAW_API_URL}") is not a valid URL. Use an absolute URL like https://your-api.onrender.com.`
    );
  }

  const isLocalHost =
    parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
  if (import.meta.env.PROD && !isLocalHost && parsed.protocol !== "https:") {
    throw new Error("In production, VITE_API_URL must use HTTPS.");
  }

  return RAW_API_URL;
}

export class ApiError extends Error {
  constructor(message, status = 0, fieldErrors = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

const FIELD_LABELS = {
  date: "Date",
  stock: "Stock",
  entry_price: "Entry price",
  exit_price: "Exit price",
  profit_loss: "Profit/Loss",
  month: "Month",
  non_field_errors: "Error",
};

function formatErrorPayload(payload, status) {
  if (!payload || typeof payload !== "object") {
    return {
      message: `Request failed (HTTP ${status}). Please try again.`,
      fieldErrors: null,
    };
  }

  if (typeof payload.detail === "string") {
    return { message: payload.detail, fieldErrors: null };
  }

  const messages = [];
  const fieldErrors = {};
  for (const [key, value] of Object.entries(payload)) {
    const label = FIELD_LABELS[key] || key;
    const text = Array.isArray(value) ? value.join(" ") : String(value);
    fieldErrors[key] = text;
    messages.push(key === "non_field_errors" ? text : `${label}: ${text}`);
  }

  if (messages.length > 0) {
    return { message: messages.join(" • "), fieldErrors };
  }

  return {
    message: `Request failed (HTTP ${status}). Please try again.`,
    fieldErrors: null,
  };
}

async function request(path, password, options = {}) {
  const baseUrl = resolveApiBaseUrl();
  const headers = {
    "X-App-Password": password,
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...options.headers,
  };

  let response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      "Could not reach the server. Check your internet connection and VITE_API_URL."
    );
  }

  if (response.status === 204) {
    return null;
  }

  let payload = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const { message, fieldErrors } = formatErrorPayload(payload, response.status);
    throw new ApiError(message, response.status, fieldErrors);
  }

  return payload;
}

export function fetchTrades(password, month = "") {
  const query = month ? `?month=${encodeURIComponent(month)}` : "";
  return request(`/api/trades/${query}`, password, { method: "GET" });
}

export function createTrade(password, data) {
  return request("/api/trades/", password, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateTrade(password, id, data) {
  return request(`/api/trades/${id}/`, password, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export function deleteTrade(password, id) {
  return request(`/api/trades/${id}/`, password, { method: "DELETE" });
}

export function closeJournal(password, month = "") {
  return request("/api/trades/close/", password, {
    method: "POST",
    body: JSON.stringify(month ? { month } : {}),
  });
}

export function reopenJournalMonth(password, month) {
  return request("/api/trades/reopen/", password, {
    method: "POST",
    body: JSON.stringify({ month }),
  });
}
