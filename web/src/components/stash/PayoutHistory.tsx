import { useState } from "react";
import { useTranslation } from "@/lib/i18n";
import { motion } from "framer-motion";
import { Receipt, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useMoney } from "@/lib/money";
import { useDeletePayout, type Payout } from "@/hooks/use-stash";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle,
  AlertDialogDescription, AlertDialogFooter, AlertDialogCancel,
} from "@/components/ui/alert-dialog";

export function PayoutHistory({ payouts, canManage }: { payouts: Payout[]; canManage: boolean }) {
  const money = useMoney();
  const { t, locale } = useTranslation();
  const deletion = useDeletePayout();
  const [selected, setSelected] = useState<Payout | null>(null);
  const dateFmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" });

  return (
    <>
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.3 }}
        className="rounded-3xl border bg-card p-5 shadow-card"
      >
        <div className="mb-4 flex items-center gap-2">
          <Receipt className="h-4 w-4 text-muted-foreground" />
          <h2 className="font-display text-lg font-bold tracking-tight">{t("payouts")}</h2>
        </div>
        {payouts.length === 0 ? (
          <p className="rounded-2xl bg-secondary/50 px-4 py-6 text-center text-sm text-muted-foreground">
            {t("noPayouts")}
          </p>
        ) : (
          <ul className="space-y-1" data-testid="payout-history">
            {payouts.map((p) => (
              <li key={p.id} className="flex items-center gap-2 rounded-xl py-2 pl-3 transition hover:bg-secondary/60">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{dateFmt.format(new Date(p.createdAt))}</p>
                  <p className="font-mono text-xs text-muted-foreground">
                    {p.taskCount} {t(p.taskCount === 1 ? "taskSingular" : "taskPlural")}
                  </p>
                </div>
                <span className="tabular font-display text-base font-bold text-primary">{money(p.amount)}</span>
                {canManage ? (
                <Button
                  variant="ghost" size="icon" className="h-11 w-11 shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  data-testid={`delete-payout-${p.id}`}
                  aria-label={t("deletePayoutLabel", { amount: money(p.amount), date: dateFmt.format(new Date(p.createdAt)) })}
                  onClick={() => setSelected(p)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
                ) : <span className="w-3" />}
              </li>
            ))}
          </ul>
        )}
      </motion.section>
      <AlertDialog open={selected !== null} onOpenChange={(open) => { if (!open && !deletion.isPending) setSelected(null); }}>
        <AlertDialogContent className="w-[calc(100%-2rem)] rounded-3xl sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-2xl font-extrabold tracking-tight">
              {t("deletePayoutTitle", { amount: money(selected?.amount ?? 0) })}
            </AlertDialogTitle>
            <AlertDialogDescription>{t("deletePayoutHint")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletion.isPending}>{t("cancel")}</AlertDialogCancel>
            <Button
              variant="destructive" data-testid="delete-payout-confirm" disabled={deletion.isPending || !selected}
              onClick={() => {
                if (!selected) return;
                deletion.mutate(selected.id, {
                  onSuccess: () => { setSelected(null); toast.success(t("payoutDeleted")); },
                  onError: () => toast.error(t("deletePayoutError")),
                });
              }}
            >
              {t(deletion.isPending ? "deleting" : "deletePayout")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
