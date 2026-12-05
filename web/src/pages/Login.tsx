import { useState } from "react";
import { motion } from "framer-motion";
import { Coins, Languages, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LANGUAGES, setLanguage, useTranslation } from "@/lib/i18n";
import { useLogin } from "@/hooks/use-stash";
import { ApiError } from "@/lib/api";

export default function Login() {
  const { t, language } = useTranslation();
  const login = useLogin();
  const [password, setPassword] = useState("");

  const error =
    login.error instanceof ApiError
      ? login.error.status === 401
        ? t("wrongPassword")
        : login.error.status === 429
          ? t("tooManyAttempts")
          : t("loginError")
      : login.error
        ? t("loginError")
        : null;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-sm"
      >
        <div className="grain relative overflow-hidden rounded-[28px] bg-ink p-7 text-ink-foreground shadow-card">
          <div className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-accent/25 blur-3xl" />
          <div className="relative">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-accent text-accent-foreground">
              <Coins className="h-6 w-6" strokeWidth={2.4} />
            </div>
            <p className="mt-5 font-display text-4xl font-extrabold tracking-tighter">MyStash</p>
            <p className="mt-2 text-sm text-ink-foreground/70">{t("appTagline")}</p>
          </div>
        </div>

        <form
          className="mt-4 space-y-4 rounded-[28px] border bg-card p-7 shadow-card"
          onSubmit={(e) => {
            e.preventDefault();
            if (password) login.mutate(password, { onError: () => setPassword("") });
          }}
        >
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight">{t("loginTitle")}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{t("loginHint")}</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">{t("password")}</Label>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                autoFocus
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-12 rounded-xl pl-11 text-base"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "login-error" : undefined}
              />
            </div>
            {error ? (
              <p id="login-error" role="alert" className="text-sm font-medium text-destructive">
                {error}
              </p>
            ) : null}
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={!password || login.isPending}>
            {t("login")}
          </Button>
        </form>

        <div className="mt-5 flex justify-center gap-1">
          <Languages className="mr-1 h-4 w-4 self-center text-muted-foreground" aria-hidden />
          {LANGUAGES.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => setLanguage(l.code)}
              aria-pressed={language === l.code}
              className={`rounded-full px-3 py-1.5 text-sm transition ${language === l.code ? "bg-foreground text-background" : "text-muted-foreground hover:bg-secondary"}`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </motion.div>
    </div>
  );
}
