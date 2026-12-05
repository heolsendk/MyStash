import { useTranslation } from "@/lib/i18n";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Minus, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useMoney } from "@/lib/money";
import type { Task } from "@/hooks/use-stash";

interface Props {
  task: Task;
  index: number;
  canManage: boolean;
  onTap: () => void;
  onUndo: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function TaskCard({ task, index, canManage, onTap, onUndo, onEdit, onDelete }: Props) {
  const money = useMoney();
  const { t } = useTranslation();
  const [pops, setPops] = useState<number[]>([]);
  const active = task.count > 0;

  const handleTap = () => {
    const id = Date.now() + Math.random();
    setPops((p) => [...p, id]);
    window.setTimeout(() => setPops((p) => p.filter((x) => x !== id)), 900);
    onTap();
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ duration: 0.45, delay: 0.15 + index * 0.05, ease: [0.22, 1, 0.36, 1] }}
      className="group relative"
    >
      <motion.button
        type="button"
        data-testid={`task-${task.id}`}
        aria-label={t("markDone", { name: task.name })}
        onClick={handleTap}
        whileTap={{ scale: 0.96 }}
        className={cn(
          "relative flex h-full min-h-[176px] w-full flex-col justify-between overflow-hidden rounded-3xl border p-4 sm:p-5 text-left shadow-card transition-colors",
          active
            ? "border-primary/30 bg-card ring-2 ring-accent"
            : "border-border bg-card hover:border-foreground/25",
        )}
      >
        <div className="flex items-start justify-between gap-3 pr-16">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-secondary text-2xl sm:h-12 sm:w-12">
            {task.emoji}
          </span>
        </div>

        <div className="mt-4">
          <p className="font-display text-base font-bold leading-tight tracking-tight sm:text-lg">{task.name}</p>
          <div className="mt-2 flex flex-col items-start gap-2">
            <span className="font-mono text-xs text-muted-foreground sm:text-sm">
              {money(task.reward)} <span className="whitespace-nowrap opacity-60">/ {t("each")}</span>
            </span>
            <AnimatePresence mode="wait" initial={false}>
              {active ? (
                <motion.span
                  key={task.count}
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.4, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 500, damping: 22 }}
                  className="tabular max-w-full rounded-full bg-primary px-2.5 py-1 font-mono text-xs font-medium text-primary-foreground"
                >
                  ×{task.count} · {money(task.earned)}
                </motion.span>
              ) : (
                <motion.span
                  key="idle"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="text-xs font-medium text-muted-foreground/70"
                >
                  {t("tapDone")}
                </motion.span>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* floating +amount */}
        <AnimatePresence>
          {pops.map((id) => (
            <motion.span
              key={id}
              initial={{ opacity: 0, y: 0, scale: 0.8 }}
              animate={{ opacity: 1, y: -46, scale: 1 }}
              exit={{ opacity: 0, y: -70 }}
              transition={{ duration: 0.55, ease: "easeOut" }}
              className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 rounded-full bg-accent px-3 py-1 font-display text-lg font-extrabold text-accent-foreground shadow-card"
            >
              +{money(task.reward)}
            </motion.span>
          ))}
        </AnimatePresence>
      </motion.button>

      {/* controls (siblings of the tile so they never trigger it) */}
      <div className="absolute right-2 top-2 flex items-center gap-0.5 sm:right-3 sm:top-3 sm:gap-1">
        {active ? (
          <button
            type="button"
            data-testid={`undo-${task.id}`}
            aria-label={t("undo")}
            onClick={onUndo}
            className="grid h-9 w-9 place-items-center rounded-full bg-secondary text-foreground/70 transition hover:bg-foreground hover:text-background"
          >
            <Minus className="h-4 w-4" />
          </button>
        ) : null}
        {canManage ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            data-testid={`menu-${task.id}`}
            aria-label={t("taskOptions")}
            className="grid h-9 w-9 place-items-center rounded-full text-foreground/50 transition hover:bg-secondary hover:text-foreground"
          >
            <MoreHorizontal className="h-4 w-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="rounded-xl">
            <DropdownMenuItem onClick={onEdit}>
              <Pencil className="mr-2 h-4 w-4" /> {t("editTask")}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onDelete} className="text-destructive focus:text-destructive">
              <Trash2 className="mr-2 h-4 w-4" /> {t("delete")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        ) : null}
      </div>
    </motion.div>
  );
}
