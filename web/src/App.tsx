import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/hooks/use-stash";
import { useTranslation } from "@/lib/i18n";
import Index from "./pages/Index";
import Login from "./pages/Login";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: (count, error: any) => error?.status !== 401 && error?.status !== 403 && count < 2 },
  },
});

function Gate() {
  const { t } = useTranslation();
  const session = useSession();
  if (session.isLoading)
    return (
      <div className="mx-auto max-w-6xl px-4 pt-10">
        <Skeleton className="h-[260px] rounded-[28px]" />
      </div>
    );
  if (session.isError)
    return <p className="mx-auto max-w-md px-6 pt-24 text-center text-sm text-destructive">{t("loginError")}</p>;
  if (!session.data?.authenticated) return <Login />;
  return <Index role={session.data.role ?? "child"} authRequired={session.data.authRequired} />;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <Gate />
    </QueryClientProvider>
  );
}
