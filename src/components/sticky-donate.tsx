"use client";

import { useEffect, useState } from "react";
import { Link } from "@/i18n/routing";

type Props = { slug: string; target: string; title: string; progress: string; cta: string };

/**
 * Na mobilu je panel s darem nahoře a po přečtení příběhu je daleko.
 * Jakmile odjede z obrazovky nahoru, u spodního okraje se objeví lišta s tlačítkem.
 */
export function StickyDonate({ slug, target, title, progress, cta }: Props) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const panel = document.getElementById(target);
    if (!panel) return;
    const observer = new IntersectionObserver(([e]) => setShow(!e.isIntersecting && e.boundingClientRect.bottom < 0));
    observer.observe(panel);
    return () => observer.disconnect();
  }, [target]);

  return (
    <div
      aria-hidden={!show}
      inert={!show}
      className={`fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 px-[18px] pt-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_#12395514] backdrop-blur transition-transform duration-200 motion-reduce:transition-none lg:hidden ${show ? "translate-y-0" : "translate-y-full"}`}
    >
      <div className="mx-auto flex max-w-[600px] items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{title}</p>
          <p className="text-[13px] text-muted">{progress}</p>
        </div>
        <Link href={{ pathname: "/prispet", query: { sbirka: slug } }} className="btn btn-primary shrink-0 px-7">{cta}</Link>
      </div>
    </div>
  );
}
