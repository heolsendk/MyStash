import { useState } from "react";
import { AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { Header } from "@/components/stash/Header";
import { BalanceHero } from "@/components/stash/BalanceHero";
import { TaskCard } from "@/components/stash/TaskCard";
import { AddTaskTile } from "@/components/stash/AddTaskTile";
import { TaskDialog } from "@/components/stash/TaskDialog";
import { PayoutDialog } from "@/components/stash/PayoutDialog";
import { PayoutHistory } from "@/components/stash/PayoutHistory";
import { useTranslation } from "@/lib/i18n";
import { CurrencyContext } from "@/lib/money";
import {
  useCreateTask,
  useDashboard,
  useDeleteTask,
  usePayout,
  useTally,
  useUpdateTask,
  type Role,
  type Task,
} from "@/hooks/use-stash";

interface Props {
  role: Role;
  authRequired: boolean;
}

export default function Index({ role, authRequired }: Props) {
  const { t } = useTranslation();
  const { data, isLoading, isError } = useDashboard();
  const tally = useTally();
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const payout = usePayout();
  const isParent = role === "parent";

  const [taskDialog, setTaskDialog] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [payoutOpen, setPayoutOpen] = useState(false);

  const openNew = () => {
    setEditing(null);
    setTaskDialog(true);
  };

  const saveTask = (v: { name: string; emoji: string; reward: number }) => {
    const opts = { onSuccess: () => setTaskDialog(false), onError: () => toast.error(t("saveError")) };
    if (editing) updateTask.mutate({ id: editing.id, ...v }, opts);
    else createTask.mutate(v, opts);
  };

  const tasks = data?.tasks ?? [];

  return (
    <CurrencyContext.Provider value={data?.currency ?? "DKK"}>
      <div className="mx-auto min-h-screen max-w-6xl px-4 pb-16 pt-6 sm:px-6 lg:px-8 lg:pt-10">
        <Header role={role} authRequired={authRequired} />

        <main className="mt-8 grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="space-y-6">
            {isLoading ? (
              <Skeleton className="h-[260px] rounded-[28px]" />
            ) : (
              <BalanceHero
                balance={data?.balance ?? 0}
                doneCount={data?.doneCount ?? 0}
                lifetimePaid={data?.lifetimePaid ?? 0}
                onPayout={isParent ? () => setPayoutOpen(true) : undefined}
              />
            )}

            <section>
              <div className="mb-4 flex items-baseline justify-between gap-4">
                <h2 className="font-display text-2xl font-extrabold tracking-tight">{t("tasks")}</h2>
                <p className="hidden text-right text-sm text-muted-foreground sm:block">
                  {isParent ? t("tapHint") : t("childModeHint")}
                </p>
              </div>

              {isError ? (
                <p className="rounded-2xl border bg-card p-6 text-sm text-destructive">{t("loadError")}</p>
              ) : isLoading ? (
                <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={i} className="h-[176px] rounded-3xl" />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
                  <AnimatePresence initial={false}>
                    {tasks.map((task, i) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        index={i}
                        canManage={isParent}
                        onTap={() => tally.mutate({ id: task.id, dir: 1 })}
                        onUndo={() => tally.mutate({ id: task.id, dir: -1 })}
                        onEdit={() => {
                          setEditing(task);
                          setTaskDialog(true);
                        }}
                        onDelete={() =>
                          deleteTask.mutate(task.id, {
                            onSuccess: () => toast(t("removed", { name: task.name })),
                          })
                        }
                      />
                    ))}
                  </AnimatePresence>
                  {isParent ? <AddTaskTile onClick={openNew} index={tasks.length} /> : null}
                </div>
              )}
              {!isParent ? (
                <p className="mt-4 text-center text-sm text-muted-foreground sm:hidden">{t("childModeHint")}</p>
              ) : null}
            </section>
          </div>

          <aside>
            <PayoutHistory payouts={data?.payouts ?? []} canManage={isParent} />
          </aside>
        </main>

        {isParent ? (
          <>
            <TaskDialog
              open={taskDialog}
              onOpenChange={setTaskDialog}
              task={editing}
              pending={createTask.isPending || updateTask.isPending}
              onSubmit={saveTask}
            />
            <PayoutDialog
              open={payoutOpen}
              onOpenChange={setPayoutOpen}
              tasks={tasks}
              balance={data?.balance ?? 0}
              pending={payout.isPending}
              onConfirm={() => payout.mutateAsync()}
            />
          </>
        ) : null}
      </div>
    </CurrencyContext.Provider>
  );
}
