const DECIMAL_SIGNED_RE = /^-?\d+(\.\d{1,2})?$/;
const DECIMAL_UNSIGNED_RE = /^\d+(\.\d{1,2})?$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isNoTradeLabel(value) {
  return String(value ?? "").trim().toLowerCase() === "no trade";
}

export function isNoTrade(trade) {
  return (
    isNoTradeLabel(trade?.stock) ||
    trade?.profit_loss === null ||
    trade?.profit_loss === undefined
  );
}

/**
 * Convert a decimal money string (e.g. "-125.40") into exact integer cents (BigInt).
 */
export function decimalToCents(value) {
  const str = String(value ?? "").trim();
  if (!DECIMAL_SIGNED_RE.test(str)) {
    return 0n;
  }
  const negative = str.startsWith("-");
  const unsigned = negative ? str.slice(1) : str;
  const [whole, frac = ""] = unsigned.split(".");
  const cents = BigInt(whole) * 100n + BigInt(frac.padEnd(2, "0"));
  return negative ? -cents : cents;
}

/**
 * Format integer cents (BigInt) with thousands separators and optional leading "+".
 */
export function formatCents(cents, { signed = false } = {}) {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const whole = abs / 100n;
  const frac = String(abs % 100n).padStart(2, "0");
  const wholeFormatted = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const prefix = negative ? "-" : signed && cents > 0n ? "+" : "";
  return `${prefix}${wholeFormatted}.${frac}`;
}

export function formatMoney(value, options = {}) {
  if (value === null || value === undefined || value === "") {
    return "—";
  }
  return formatCents(decimalToCents(value), options);
}

export function getProfitLossTone(value) {
  if (value === null || value === undefined || value === "") {
    return "neutral";
  }
  const cents = decimalToCents(value);
  if (cents > 0n) return "profit";
  if (cents < 0n) return "loss";
  return "neutral";
}

export function todayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Format an ISO date ("YYYY-MM-DD") as "DD-MM-YYYY" for display.
 */
export function formatDisplayDate(value) {
  const str = String(value ?? "").trim();
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return str;
  return `${match[3]}-${match[2]}-${match[1]}`;
}

export function formatMonthLabel(yearMonth) {
  const [y, m] = yearMonth.split("-").map(Number);
  if (!y || !m) return yearMonth;
  const date = new Date(Date.UTC(y, m - 1, 1));
  return date.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/**
 * Compute summary stats strictly from profit_loss values of real trades (excluding "No Trade").
 */
export function computeSummary(trades) {
  let totalCents = 0n;
  let profitCents = 0n;
  let lossCents = 0n;
  let wins = 0;
  let count = 0;

  for (const trade of trades) {
    if (isNoTrade(trade)) continue;
    const cents = decimalToCents(trade.profit_loss);
    count += 1;
    totalCents += cents;
    if (cents > 0n) {
      profitCents += cents;
      wins += 1;
    } else if (cents < 0n) {
      lossCents += cents;
    }
  }

  const winRate = count > 0 ? (wins / count) * 100 : null;

  return {
    count,
    wins,
    totalCents,
    profitCents,
    lossCents,
    winRate,
  };
}

function isBlankOrDash(value) {
  const s = value.trim().toLowerCase();
  return s === "" || s === "-" || s === "—" || s === "no trade";
}

/**
 * Validate fields before sending to the API.
 * For "No Trade" rows, entry/exit/profit_loss may be left blank or set to "No Trade" / "-".
 */
export function validateTradeForm(form) {
  const errors = {};
  const date = (form.date || "").trim();
  const stock = (form.stock || "").trim();
  const entry = (form.entry_price || "").trim();
  const exit = (form.exit_price || "").trim();
  const pl = (form.profit_loss || "").trim();

  if (!date || !DATE_RE.test(date)) {
    errors.date = "Enter a valid date.";
  }
  if (!stock) {
    errors.stock = "Stock is required (or enter \"No Trade\").";
  } else if (stock.length > 32) {
    errors.stock = "Stock must be 32 characters or fewer.";
  }

  if (isNoTradeLabel(stock)) {
    const parseOptionalUnsigned = (val, key) => {
      if (isBlankOrDash(val)) return null;
      if (!DECIMAL_UNSIGNED_RE.test(val)) {
        errors[key] = "Leave blank or enter a non-negative price (up to 2 decimals).";
      }
      return val;
    };
    const parseOptionalSigned = (val, key) => {
      if (isBlankOrDash(val)) return null;
      if (!DECIMAL_SIGNED_RE.test(val)) {
        errors[key] = "Leave blank or enter a valid amount (up to 2 decimals).";
      }
      return val;
    };

    const payload = {
      date,
      stock: "No Trade",
      entry_price: parseOptionalUnsigned(entry, "entry_price"),
      exit_price: parseOptionalUnsigned(exit, "exit_price"),
      profit_loss: parseOptionalSigned(pl, "profit_loss"),
    };

    return {
      valid: Object.keys(errors).length === 0,
      errors,
      payload,
    };
  }

  if (!entry || !DECIMAL_UNSIGNED_RE.test(entry)) {
    errors.entry_price = "Enter a non-negative price (up to 2 decimals).";
  }
  if (!exit || !DECIMAL_UNSIGNED_RE.test(exit)) {
    errors.exit_price = "Enter a non-negative price (up to 2 decimals).";
  }
  if (!pl || !DECIMAL_SIGNED_RE.test(pl)) {
    errors.profit_loss = "Enter a valid amount (negative allowed, up to 2 decimals).";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    payload: {
      date,
      stock,
      entry_price: entry,
      exit_price: exit,
      profit_loss: pl,
    },
  };
}

function escapeCsvCell(value, { guardFormula = false } = {}) {
  let str = String(value ?? "");
  if (guardFormula && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTradesToCsv(trades, monthFilter) {
  const header = ["Date", "Stock", "Entry price", "Exit price", "Profit/Loss"].join(",");
  const rows = trades.map((trade) =>
    [
      escapeCsvCell(trade.date),
      escapeCsvCell(trade.stock, { guardFormula: true }),
      escapeCsvCell(trade.entry_price ?? ""),
      escapeCsvCell(trade.exit_price ?? ""),
      escapeCsvCell(trade.profit_loss ?? ""),
    ].join(",")
  );
  const csv = [header, ...rows].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = monthFilter ? `trades-${monthFilter}.csv` : "trades-all.csv";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
