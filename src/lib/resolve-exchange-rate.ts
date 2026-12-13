// Resolve Exchange Rate for Transactions
// =======================================
// Shared helper used by both POST /api/transactions and PUT /api/transactions/[id].
//
// Logic:
//   1. Look up the account's currency and the app's default currency.
//   2. If they're the same (or no default currency), return null fields.
//   3. If the user supplied an explicit rate, use it.
//   4. If the user sent null, clear the rate.
//   5. Otherwise, auto-fetch the historical ECB rate from Frankfurter for the
//      transaction date (nearest available trading day).
//   6. If Frankfurter can't be reached, save without a rate and report
//      rateUnavailable so the caller can flag the transaction for review.
//      Saving beats failing: the user keeps their entry and can add the rate
//      later, instead of losing the form to a 500.

import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/prisma";
import { getDefaultCurrency } from "@/lib/default-currency";
import { fetchExchangeRate, applyExchangeRate } from "@/lib/exchange-rate";

// Matches the notes limit in the transaction and import validators. The note
// is skipped rather than pushing notes past it, which would make the
// transaction fail validation the next time it is edited.
const NOTES_MAX_LENGTH = 1000;

export async function resolveExchangeRateFields(
  fromAccountId: string,
  amount: number,
  date: Date,
  explicitRate: number | null | undefined
): Promise<{
  exchangeRate: number | null;
  baseCurrencyAmount: number | null;
  rateUnavailable: boolean;
}> {
  const [account, defaultCurrency] = await Promise.all([
    prisma.account.findUnique({
      where: { id: fromAccountId },
      select: { currency: { select: { code: true } } },
    }),
    getDefaultCurrency(),
  ]);

  const defaultCode = defaultCurrency?.code ?? null;
  const accountCode = account?.currency?.code ?? null;

  // Feature off (no currencies in the system) or already in default currency
  if (!defaultCode || !accountCode || accountCode === defaultCode) {
    return { exchangeRate: null, baseCurrencyAmount: null, rateUnavailable: false };
  }

  // User explicitly cleared the rate
  if (explicitRate === null) {
    return { exchangeRate: null, baseCurrencyAmount: null, rateUnavailable: false };
  }

  let rate = explicitRate;
  if (rate === undefined) {
    try {
      rate = await fetchExchangeRate(date, accountCode, defaultCode);
    } catch (error) {
      console.error("Exchange rate lookup failed, saving without a rate:", error);
      return { exchangeRate: null, baseCurrencyAmount: null, rateUnavailable: true };
    }
  }

  return {
    exchangeRate: rate,
    baseCurrencyAmount: applyExchangeRate(amount, rate),
    rateUnavailable: false,
  };
}

/**
 * The note left on a transaction saved without its exchange rate, in the
 * user's language (next-intl reads the locale cookie in route handlers too).
 */
export async function getRateUnavailableNote(): Promise<string> {
  const t = await getTranslations("transactions");
  return t("rateUnavailableNote");
}

/**
 * Append the rate-unavailable note to the user's notes. Saving twice during
 * an outage must not stack the note, and it is dropped if it doesn't fit.
 */
export function appendRateUnavailableNote(
  notes: string | null | undefined,
  note: string
): string | null {
  if (!notes) return note;
  if (notes.includes(note)) return notes;
  const combined = `${notes}\n\n${note}`;
  return combined.length <= NOTES_MAX_LENGTH ? combined : notes;
}
