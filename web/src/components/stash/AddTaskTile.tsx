import { useTranslation } from "@/lib/i18n";
import { motion } from "framer-motion";
import { Plus } from "lucide-react";

export function AddTaskTile({ onClick, index }: { onClick: () => void; index: number }) {
  const { t } = useTranslation();
  return (
    <motion.button
      type="button"
      data-testid="add-task"
      onClick={onClick}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: 0.15 + index * 0.05 }}
      whileTap={{ scale: 0.96 }}
      className="group flex min-h-[176px] flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-foreground/15 text-muted-foreground transition hover:border-primary/50 hover:bg-card/60 hover:text-foreground"
    >
      <span className="grid h-12 w-12 place-items-center rounded-full bg-secondary transition group-hover:rotate-90 group-hover:bg-primary group-hover:text-primary-foreground">
        <Plus className="h-5 w-5" />
      </span>
      <span className="font-display text-base font-semibold">{t("newTask")}</span>
    </motion.button>
  );
}
