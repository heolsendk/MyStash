import { useTranslation } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { amountToInput, parseAmount, useCurrency } from "@/lib/money";
import type { Task } from "@/hooks/use-stash";

const EMOJIS = ["✨", "🍽️", "🧺", "🛏️", "🗑️", "🌿", "🐕", "🚗", "📚", "🧹", "🛒", "🪴", "🧽", "👕", "🐈", "💪", "🎒", "🏫", "💇", "🎹", "⚽", "🚲", "🍳", "⭐"];

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  task?: Task | null;
  pending: boolean;
  onSubmit: (v: { name: string; emoji: string; reward: number }) => void;
}

export function TaskDialog({ open, onOpenChange, task, pending, onSubmit }: Props) {
  const currency = useCurrency();
  const { t, language } = useTranslation();
  const [name, setName] = useState<string>("");
  const [emoji, setEmoji] = useState<string>("✨");
  const [amount, setAmount] = useState<string>("");

  useEffect(() => {
    if (open) {
      setName(task?.name ?? "");
      setEmoji(task?.emoji ?? "✨");
      setAmount(task ? amountToInput(task.reward, language) : "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, task]);

  const reward = parseAmount(amount);
  const valid = name.trim().length > 0 && reward !== null;
  const amountInvalid = amount.trim() !== "" && reward === null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-3xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-extrabold tracking-tight">
            {t(task ? "editTask" : "newTask")}
          </DialogTitle>
          <DialogDescription>
            {t(task ? "editHint" : "newHint")}
          </DialogDescription>
        </DialogHeader>

        <form
          className="mt-2 space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid && reward !== null) onSubmit({ name: name.trim(), emoji, reward });
          }}
        >
          <div className="space-y-2">
            <Label>{t("icon")}</Label>
            <div className="grid grid-cols-8 gap-1.5">
              {EMOJIS.map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => setEmoji(e)}
                  aria-pressed={emoji === e}
                  aria-label={e}
                  className={cn(
                    "grid aspect-square place-items-center rounded-xl text-xl transition",
                    emoji === e ? "bg-primary ring-2 ring-accent" : "bg-secondary hover:bg-muted-foreground/15",
                  )}
                >
                  {e}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="task-name">{t("task")}</Label>
            <Input
              id="task-name"
              data-testid="task-name-input"
              placeholder={t("taskPlaceholder")}
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
              className="h-12 rounded-xl text-base"
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="task-reward">{t("reward")}</Label>
            <div className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-mono text-sm text-muted-foreground">
                {currency}
              </span>
              <Input
                id="task-reward"
                data-testid="task-reward-input"
                inputMode="decimal"
                placeholder={t("amountPlaceholder")}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                aria-invalid={amountInvalid}
                className="h-12 rounded-xl pl-16 font-mono text-base aria-[invalid=true]:border-destructive"
              />
            </div>
          </div>

          <Button
            type="submit"
            data-testid="task-save"
            size="lg"
            className="w-full"
            disabled={!valid || pending}
          >
            {t(task ? "saveChanges" : "addTask")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
