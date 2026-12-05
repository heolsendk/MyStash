import { useEffect, useState } from "react";
import { animate } from "framer-motion";
import { useMoney } from "@/lib/money";

export function AnimatedAmount({ cents, className }: { cents: number; className?: string }) {
  const money = useMoney();
  const [shown, setShown] = useState<number>(cents);

  useEffect(() => {
    const controls = animate(shown, cents, {
      duration: 0.6,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setShown(Math.round(v)),
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cents]);

  return <span className={className}>{money(shown)}</span>;
}
