import { useTranslation } from "@/lib/i18n";
import { motion } from "framer-motion";
import { ArrowUpRight, Banknote, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AnimatedAmount } from "./AnimatedAmount";
import { useMoney } from "@/lib/money";

interface Props {
  balance: number;
  doneCount: number;
  lifetimePaid: number;
  /** Missing for the child role: only parents pay out. */
  onPayout?: () => void;
}

export function BalanceHero({ balance, doneCount, lifetimePaid, onPayout }: Props) {
  const money = useMoney();
  const { t } = useTranslation();
  const empty = balance === 0 && doneCount === 0;

  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className="grain relative overflow-hidden rounded-[28px] bg-ink p-6 text-ink-foreground shadow-card sm:p-8"
    >
      {/* glow */}
      <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-accent/25 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 left-10 h-64 w-64 rounded-full bg-coral/10 blur-3xl" />

      <div className="relative flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.2em] text-ink-foreground/60">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
            {t("ready")}
          </p>
          <AnimatedAmount
            cents={balance}
            className="tabular mt-3 block font-display text-6xl font-extrabold leading-none tracking-tighter text-accent sm:text-7xl md:text-8xl"
          />
          <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-foreground/70">
            <span className="flex items-center gap-1.5">
              <CheckCheck className="h-4 w-4 text-accent" />
              <span className="tabular font-semibold text-ink-foreground">{doneCount}</span>
              {t(doneCount === 1 ? "taskDone" : "tasksDone")}
            </span>
            <span className="flex items-center gap-1.5">
              <ArrowUpRight className="h-4 w-4 text-coral" />
              <span className="tabular font-semibold text-ink-foreground">{money(lifetimePaid)}</span>
              {t("lifetimePaid")}
            </span>
          </div>
        </div>

        {onPayout ? (
        <Button
          data-testid="payout-button"
          variant="lime"
          size="xl"
          onClick={onPayout}
          disabled={empty}
          className="w-full md:w-auto"
        >
          <Banknote className="!h-5 !w-5" />
          {t("payOut")}
        </Button>
        ) : null}
      </div>
    </motion.section>
  );
}
