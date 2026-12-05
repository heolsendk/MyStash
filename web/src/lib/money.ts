import { createContext, useContext } from "react";
import { LOCALES, useLanguage } from "@/lib/i18n";
import type { Currency } from "@/hooks/use-stash";

export const CURRENCIES: Currency[] = ["DKK", "EUR", "USD", "GBP", "SEK", "NOK", "CAD", "AUD"];

/** The family's currency comes from the server and is shared through this context. */
export const CurrencyContext = createContext<Currency>("DKK");
export const useCurrency = () => useContext(CurrencyContext);

export function formatMoney(cents: number, currency: string, locale?: string): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export function useMoney() {
  const currency = useCurrency();
  const language = useLanguage();
  return (cents: number) => formatMoney(cents, currency, LOCALES[language]);
}

/** Show a stored amount in an input box: 250 -> "2.50" (en) or "2,50" (da). */
export function amountToInput(cents: number, language: string): string {
  const s = (cents / 100).toFixed(2);
  return language === "da" ? s.replace(".", ",") : s;
}

/** "2.50" | "2,50" | "1.000,50" | "1,000.50" -> cents, or null if not a valid amount. */
export function parseAmount(input: string): number | null {
  let s = input.replace(/\s/g, "").trim();
  if (!s) return null;
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma > -1 && lastDot > -1) {
    // Whichever comes last is the decimal separator; the other groups thousands.
    s = lastComma > lastDot ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else {
    s = s.replace(",", ".");
  }
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null;
  const n = Math.round(Number(s) * 100);
  return Number.isFinite(n) && n <= 1_000_000 ? n : null;
}
