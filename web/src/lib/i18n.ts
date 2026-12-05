import { useEffect, useSyncExternalStore } from "react";

export type Language = "en" | "da";
export const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "da", label: "Dansk" },
] as const;
export const LOCALES: Record<Language, string> = { en: "en-US", da: "da-DK" };

const en = {
  language: "Language", currency: "Currency", pocketMoney: "pocket money",
  ready: "Ready to cash out", taskDone: "task done", tasksDone: "tasks done",
  lifetimePaid: "paid out all-time", payOut: "Pay out", tasks: "Tasks",
  tapHint: "Tap a task each time it's done", loadError: "Couldn't load your tasks. Try refreshing.",
  saveError: "Couldn't save that task", payoutError: "Couldn't save the payout. Please try again.",
  removed: 'Removed "{name}"', markDone: 'Mark "{name}" as done', each: "each",
  tapDone: "Tap when done", undo: "Undo one", taskOptions: "Task options",
  editTask: "Edit task", delete: "Delete", newTask: "New task",
  editHint: "Changes apply to future taps.", newHint: "What's the job, and what's it worth?",
  icon: "Icon", task: "Task", taskPlaceholder: "e.g. Empty the dishwasher",
  reward: "Earns per time", amountPlaceholder: "2.50", saveChanges: "Save changes", addTask: "Add task",
  payoutTitle: "Pay out {amount}?", payoutHint: "Hand over the cash, then every task resets to zero.",
  total: "Total", notYet: "Not yet", confirmPayout: "Confirm payout", paid: "{amount} paid!",
  paidHint: "All tasks are back to zero. Time to start stacking again.", done: "Done",
  deletePayout: "Delete payout", deletePayoutTitle: "Delete payout of {amount}?",
  deletePayoutHint: "This permanently removes this payout from the history and paid-out total. Tasks and your current balance stay unchanged.",
  deletePayoutLabel: "Delete payout of {amount} on {date}", cancel: "Cancel", deleting: "Deleting…",
  payoutDeleted: "Payout deleted", deletePayoutError: "Couldn't delete the payout. Please try again.",
  payouts: "Payouts", noPayouts: "No payouts yet. Your first one will show up here.",
  taskSingular: "task", taskPlural: "tasks", close: "Close",
  password: "Password", login: "Unlock", loginTitle: "Welcome back",
  loginHint: "Enter the family password to open MyStash.", wrongPassword: "That's not the right password.",
  tooManyAttempts: "Too many tries. Wait a few minutes and try again.", loginError: "Couldn't reach MyStash. Check your connection.",
  logout: "Log out", menu: "Menu", exportBackup: "Download backup", childMode: "Kid mode",
  childModeHint: "Ask a parent to add tasks or pay out.", appTagline: "Do the job. Tap the tile. Watch it stack up.",
  USD: "US Dollar", EUR: "Euro", GBP: "British Pound", DKK: "Danish Krone",
  SEK: "Swedish Krona", NOK: "Norwegian Krone", CAD: "Canadian Dollar", AUD: "Australian Dollar",
};

export type TranslationKey = keyof typeof en;
const da: Record<TranslationKey, string> = {
  language: "Sprog", currency: "Valuta", pocketMoney: "lommepenge",
  ready: "Klar til udbetaling", taskDone: "opgave klaret", tasksDone: "opgaver klaret",
  lifetimePaid: "udbetalt i alt", payOut: "Udbetal", tasks: "Opgaver",
  tapHint: "Tryk på en opgave, hver gang den er klaret", loadError: "Dine opgaver kunne ikke indlæses. Prøv at opdatere siden.",
  saveError: "Opgaven kunne ikke gemmes", payoutError: "Udbetalingen kunne ikke gemmes. Prøv igen.",
  removed: 'Fjernede "{name}"', markDone: 'Markér "{name}" som klaret', each: "pr. gang",
  tapDone: "Tryk, når du er færdig", undo: "Fortryd én", taskOptions: "Opgaveindstillinger",
  editTask: "Rediger opgave", delete: "Slet", newTask: "Ny opgave",
  editHint: "Ændringer gælder fremtidige registreringer.", newHint: "Hvad skal du lave, og hvad tjener du på det?",
  icon: "Ikon", task: "Opgave", taskPlaceholder: "f.eks. Tøm opvaskemaskinen",
  reward: "Beløb pr. gang", amountPlaceholder: "2,50", saveChanges: "Gem ændringer", addTask: "Tilføj opgave",
  payoutTitle: "Udbetal {amount}?", payoutHint: "Giv pengene, og bekræft. Så nulstilles alle opgaver.",
  total: "I alt", notYet: "Ikke endnu", confirmPayout: "Bekræft udbetaling", paid: "{amount} udbetalt!",
  paidHint: "Alle opgaver er nulstillet. Klar til at spare op igen!", done: "Færdig",
  deletePayout: "Slet udbetaling", deletePayoutTitle: "Slet udbetaling på {amount}?",
  deletePayoutHint: "Udbetalingen fjernes permanent fra historikken og det samlede udbetalte beløb. Opgaver og din aktuelle saldo ændres ikke.",
  deletePayoutLabel: "Slet udbetaling på {amount} fra {date}", cancel: "Annuller", deleting: "Sletter…",
  payoutDeleted: "Udbetaling slettet", deletePayoutError: "Udbetalingen kunne ikke slettes. Prøv igen.",
  payouts: "Udbetalinger", noPayouts: "Ingen udbetalinger endnu. Din første vises her.",
  taskSingular: "opgave", taskPlural: "opgaver", close: "Luk",
  password: "Adgangskode", login: "Lås op", loginTitle: "Velkommen tilbage",
  loginHint: "Skriv familiens adgangskode for at åbne MyStash.", wrongPassword: "Det er ikke den rigtige adgangskode.",
  tooManyAttempts: "For mange forsøg. Vent et par minutter, og prøv igen.", loginError: "Kunne ikke få forbindelse til MyStash. Tjek din forbindelse.",
  logout: "Log ud", menu: "Menu", exportBackup: "Hent backup", childMode: "Børnetilstand",
  childModeHint: "Spørg en voksen, hvis der skal tilføjes opgaver eller udbetales.", appTagline: "Lav opgaven. Tryk på feltet. Se pengene vokse.",
  USD: "Amerikansk dollar", EUR: "Euro", GBP: "Britisk pund", DKK: "Dansk krone",
  SEK: "Svensk krone", NOK: "Norsk krone", CAD: "Canadisk dollar", AUD: "Australsk dollar",
};
const dictionaries = { en, da };
const KEY = "stash.language";
const listeners = new Set<() => void>();
function browserDefault(): Language {
  const langs = typeof navigator === "undefined" ? [] : navigator.languages ?? [navigator.language];
  return langs.some((l) => /^(da|nb|nn|no|sv)\b/i.test(l)) ? "da" : "en";
}
function read(): Language {
  try {
    const saved = localStorage.getItem(KEY);
    return saved === "da" || saved === "en" ? saved : browserDefault();
  } catch {
    return browserDefault();
  }
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => { if (event.key === KEY || event.key === null) listener(); };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(listener); window.removeEventListener("storage", onStorage); };
}
export function setLanguage(language: string) {
  if (language !== "en" && language !== "da") return;
  try { localStorage.setItem(KEY, language); } catch { /* private mode */ }
  document.documentElement.lang = language;
  listeners.forEach((listener) => listener());
}
export function useLanguage(): Language {
  return useSyncExternalStore(subscribe, read, browserDefault);
}
export function useTranslation() {
  const language = useLanguage();
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  const t = (key: TranslationKey, values: Record<string, string | number> = {}): string =>
    dictionaries[language][key].replace(/\{(\w+)\}/g, (match, name: string) => String(values[name] ?? match));
  return { language, locale: LOCALES[language], t };
}
