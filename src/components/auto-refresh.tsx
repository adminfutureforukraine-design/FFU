"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Než dorazí potvrzení platby ze Stripe, stránka se párkrát sama načte znovu. */
export function AutoRefresh({ seconds, times }: { seconds: number; times: number }) {
  const router = useRouter();
  useEffect(() => {
    let left = times;
    const timer = setInterval(() => {
      if (left-- <= 0) clearInterval(timer);
      else router.refresh();
    }, seconds * 1000);
    return () => clearInterval(timer);
  }, [router, seconds, times]);
  return null;
}
