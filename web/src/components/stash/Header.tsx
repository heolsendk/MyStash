import { Coins, Download, Languages, LogOut, Menu } from "lucide-react";
import { LANGUAGES, setLanguage, useTranslation } from "@/lib/i18n";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CURRENCIES, useCurrency } from "@/lib/money";
import { useLogout, useSetCurrency, type Currency, type Role } from "@/hooks/use-stash";

interface Props {
  role: Role;
  authRequired: boolean;
}

export function Header({ role, authRequired }: Props) {
  const currency = useCurrency();
  const setCurrency = useSetCurrency();
  const logout = useLogout();
  const { language, t } = useTranslation();
  const isParent = role === "parent";
  const showMenu = authRequired || isParent;

  return (
    <header className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ink text-accent shadow-pop">
          <Coins className="h-5 w-5" strokeWidth={2.4} />
        </div>
        <div className="min-w-0 leading-none">
          <p className="font-display text-2xl font-extrabold tracking-tight">MyStash</p>
          <p className="mt-1 truncate font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            {isParent ? t("pocketMoney") : t("childMode")}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Select value={language} onValueChange={setLanguage}>
          <SelectTrigger
            data-testid="language-select"
            aria-label={t("language")}
            className="h-11 w-auto gap-1.5 rounded-full border-foreground/15 bg-card px-3 text-xs sm:w-[124px]"
          >
            <Languages className="h-4 w-4 shrink-0 text-muted-foreground" />
            <div className="hidden sm:block">
              <SelectValue />
            </div>
            <div className="font-mono uppercase sm:hidden">{language}</div>
          </SelectTrigger>
          <SelectContent>
            {LANGUAGES.map((l) => (
              <SelectItem key={l.code} value={l.code}>
                {l.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {isParent ? (
          <Select value={currency} onValueChange={(c) => setCurrency.mutate(c as Currency)}>
            <SelectTrigger
              data-testid="currency-select"
              aria-label={t("currency")}
              className="h-11 w-[92px] rounded-full border-foreground/15 bg-card font-mono text-xs"
            >
              <SelectValue>{currency}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {CURRENCIES.map((c) => (
                <SelectItem key={c} value={c}>
                  <span className="font-mono">{c}</span>
                  <span className="ml-2 text-muted-foreground">{t(c)}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}

        {showMenu ? (
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={t("menu")}
              data-testid="main-menu"
              className="grid h-11 w-11 place-items-center rounded-full border border-foreground/15 bg-card text-foreground/70 transition hover:text-foreground"
            >
              <Menu className="h-4 w-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="rounded-xl">
              {isParent ? (
                <DropdownMenuItem asChild>
                  <a href="/api/export" download>
                    <Download className="mr-2 h-4 w-4" /> {t("exportBackup")}
                  </a>
                </DropdownMenuItem>
              ) : null}
              {authRequired ? (
                <DropdownMenuItem onClick={() => logout.mutate()} data-testid="logout">
                  <LogOut className="mr-2 h-4 w-4" /> {t("logout")}
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>
    </header>
  );
}
