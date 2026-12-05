import { useTranslation } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { PartyPopper } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useMoney } from "@/lib/money";
import type { Task } from "@/hooks/use-stash";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  tasks: Task[];
  balance: number;
  pending: boolean;
  onConfirm: () => Promise<unknown>;
}

const CONFETTI = Array.from({ length: 18 }, (_, i) => i);

export function PayoutDialog({ open, onOpenChange, tasks, balance, pending, onConfirm }: Props) {
  const money = useMoney();
  const { t } = useTranslation();
  const [paid, setPaid] = useState<number | null>(null);
  const done = tasks.filter((t) => t.count > 0);

  useEffect(() => {
    if (open) setPaid(null);
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden rounded-3xl sm:max-w-md">
        <AnimatePresence mode="wait">
          {paid === null ? (
            <motion.div key="confirm" exit={{ opacity: 0, scale: 0.95 }}>
              <DialogHeader>
                <DialogTitle className="font-display text-2xl font-extrabold tracking-tight">
                  {t("payoutTitle", { amount: money(balance) })}
                </DialogTitle>
                <DialogDescription>
                  {t("payoutHint")}
                </DialogDescription>
              </DialogHeader>

              <ul className="mt-5 divide-y divide-border rounded-2xl border bg-secondary/40">
                {done.map((t) => (
                  <li key={t.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                    <span className="text-lg">{t.emoji}</span>
                    <span className="flex-1 font-medium">{t.name}</span>
                    <span className="font-mono text-muted-foreground">×{t.count}</span>
                    <span className="tabular w-20 text-right font-mono font-medium">{money(t.earned)}</span>
                  </li>
                ))}
                <li className="flex items-center justify-between px-4 py-3">
                  <span className="font-display font-bold">{t("total")}</span>
                  <span className="tabular font-display text-lg font-extrabold">{money(balance)}</span>
                </li>
              </ul>

              <div className="mt-6 flex gap-3">
                <Button variant="outline" size="lg" className="flex-1" onClick={() => onOpenChange(false)}>
                  {t("notYet")}
                </Button>
                <Button
                  data-testid="payout-confirm"
                  size="lg"
                  className="flex-1"
                  disabled={pending}
                  onClick={async () => {
                    const amount = balance;
                    try {
                      await onConfirm();
                      setPaid(amount);
                    } catch {
                      toast.error(t("payoutError"));
                    }
                  }}
                >
                  {t("confirmPayout")}
                </Button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="done"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="relative flex flex-col items-center py-6 text-center"
            >
              {CONFETTI.map((i) => {
                const angle = (i / CONFETTI.length) * Math.PI * 2;
                return (
                  <motion.span
                    key={i}
                    initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
                    animate={{
                      x: Math.cos(angle) * 150,
                      y: Math.sin(angle) * 110,
                      opacity: 0,
                      rotate: 220,
                    }}
                    transition={{ duration: 1.1, ease: "easeOut" }}
                    className={`absolute left-1/2 top-16 h-2.5 w-1.5 rounded-sm ${i % 3 === 0 ? "bg-coral" : i % 3 === 1 ? "bg-accent" : "bg-primary"}`}
                  />
                );
              })}
              <div className="grid h-16 w-16 place-items-center rounded-full bg-accent text-accent-foreground">
                <PartyPopper className="h-7 w-7" />
              </div>
              <DialogTitle className="mt-5 font-display text-3xl font-extrabold tracking-tight">
                {t("paid", { amount: money(paid) })}
              </DialogTitle>
              <DialogDescription className="mt-2">
                {t("paidHint")}
              </DialogDescription>
              <Button className="mt-6" size="lg" onClick={() => onOpenChange(false)}>
                {t("done")}
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  );
}
