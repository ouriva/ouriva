// Exchange Rate Utility
// =====================
// Wraps the Frankfurter API v2 (api.frankfurter.dev) — free, no API key,
// open source. We pin the ECB provider so every stored rate keeps the same
// source: ~30 currencies including EUR/USD/BRL.
//
// Design:
// - Module-level cache (Map) so bulk imports never hit the network twice
//   for the same date + pair. It lives as long as the server process, so
//   only settled rates (dates before today) are kept forever; "latest" and
//   today's rate expire after an hour because ECB publishes once a day.
// - Frankfurter carries the last published rate forward when a weekend or
//   public holiday is requested. No fallback needed here.
// - fetchTodayRate omits the date to get the latest rate for current
//   dashboard aggregation.

const FRANKFURTER_URL = "https://api.frankfurter.dev/v2";

// Without `providers`, v2 blends rates from 100+ central banks. Pinning ECB
// keeps new rates consistent with the ones already stored on transactions.
const RATE_PROVIDER = "ECB";

// fetch() has no default timeout: a stalled connection would hold the
// dashboard or an import open indefinitely. Covers the body read too.
const RATE_TIMEOUT_MS = 5000;

const UNSETTLED_TTL_MS = 60 * 60 * 1000;

type CacheEntry = { rate: number; expiresAt: number };
const cache = new Map<string, CacheEntry>();

function getCached(key: string): number | undefined {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt <= Date.now()) {
    cache.delete(key);
    return undefined;
  }
  return entry.rate;
}

function setCached(key: string, rate: number, settled: boolean) {
  const expiresAt = settled ? Infinity : Date.now() + UNSETTLED_TTL_MS;
  cache.set(key, { rate, expiresAt });
}

/**
 * Fetch one rate from Frankfurter's single-pair endpoint:
 *   GET /v2/rate/{from}/{to}?providers=ECB[&date=YYYY-MM-DD]
 * which answers { date, base, quote, rate }.
 *
 * The URL is built with the URL API rather than a template string so the
 * currency codes and date are always encoded and can't reshape the request.
 */
async function fetchRate(from: string, to: string, date?: string): Promise<number> {
  const url = new URL(
    `${FRANKFURTER_URL}/rate/${encodeURIComponent(from)}/${encodeURIComponent(to)}`
  );
  url.searchParams.set("providers", RATE_PROVIDER);
  if (date) url.searchParams.set("date", date);

  // The label ends up in error messages that callers log. Strip line breaks
  // so a crafted code or date can't forge extra log lines.
  const label = `${date ?? "latest"} ${from}→${to}`.replace(/[\r\n]/g, "");

  let rate: unknown;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(RATE_TIMEOUT_MS) });
    if (!res.ok) {
      throw new Error(`Frankfurter API error ${res.status} for ${label}`);
    }
    const json = await res.json();
    rate = json?.rate;
  } catch (err) {
    if (err instanceof DOMException && err.name === "TimeoutError") {
      throw new Error(`Frankfurter API timed out after ${RATE_TIMEOUT_MS}ms for ${label}`);
    }
    throw err;
  }

  if (typeof rate !== "number" || !(rate > 0)) {
    throw new Error(`No rate in Frankfurter response for ${label}`);
  }

  return rate;
}

/**
 * Fetch a historical exchange rate for a specific date.
 * Pass a Date or "YYYY-MM-DD" string.
 * Frankfurter falls back to the nearest available trading day automatically.
 *
 * @param date  Transaction date
 * @param from  Source currency code (e.g. "USD")
 * @param to    Target (default) currency code (e.g. "EUR")
 * @returns     Rate: 1 unit of `from` = N units of `to`
 */
export async function fetchExchangeRate(
  date: Date | string,
  from: string,
  to: string
): Promise<number> {
  if (from === to) return 1;

  const dateStr =
    typeof date === "string" ? date : date.toISOString().slice(0, 10);

  const cacheKey = `${dateStr}:${from}:${to}`;
  const cached = getCached(cacheKey);
  if (cached !== undefined) return cached;

  const rate = await fetchRate(from, to, dateStr);
  // Today's rate may not be published yet (Frankfurter carries yesterday's
  // forward), so only earlier dates are safe to keep for good.
  const todayStr = new Date().toISOString().slice(0, 10);
  setCached(cacheKey, rate, dateStr < todayStr);
  return rate;
}

/**
 * Fetch the latest (today's) exchange rate. Used for dashboard balance aggregation.
 */
export async function fetchTodayRate(from: string, to: string): Promise<number> {
  if (from === to) return 1;

  const cacheKey = `latest:${from}:${to}`;
  const cached = getCached(cacheKey);
  if (cached !== undefined) return cached;

  const rate = await fetchRate(from, to);
  setCached(cacheKey, rate, false);
  return rate;
}

/**
 * Multiply amount by exchange rate, rounded to 4 decimal places.
 * Matches the DB column precision (Decimal(14,4)).
 */
export function applyExchangeRate(amount: number, rate: number): number {
  return Math.round(amount * rate * 10000) / 10000;
}
