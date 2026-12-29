"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link } from "@/i18n/routing";
import type { ProductCard } from "@/lib/db/types";
import { formatMoney, pickText } from "@/lib/money";

const STEP_MS = 3500;
const MOTION = "(prefers-reduced-motion: reduce)";
const subscribeMotion = (cb: () => void) => {
  const m = matchMedia(MOTION);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/**
 * Nekonečný karusel produktů (knihovna č. 3: zvětšení karty uprostřed).
 * Seznam je vykreslený třikrát za sebou a začíná se v prostřední kopii. Když posun dojede do krajní kopie,
 * bez animace se vrátí o jednu kopii zpět, takže to vypadá, že karusel jede pořád dokola.
 * Samo se posouvá jen když: návštěvník nemá omezení pohybu, nic nezastavil, není nad ním myš ani fokus
 * a karusel je na obrazovce (WCAG 2.2.2: pohyb jde zastavit tlačítkem).
 */
export function ShopCarousel({ products }: { products: ProductCard[] }) {
  const t = useTranslations("shop");
  const locale = useLocale();
  const track = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [hold, setHold] = useState(false);
  const [visible, setVisible] = useState(false);
  const reduced = useSyncExternalStore(subscribeMotion, () => matchMedia(MOTION).matches, () => true);
  const n = products.length;

  const geometry = useCallback(() => {
    const el = track.current;
    if (!el || el.children.length < 2 * n + 1) return null;
    const first = el.children[0] as HTMLElement;
    const second = el.children[1] as HTMLElement;
    const copy = el.children[n] as HTMLElement;
    return { el, step: second.offsetLeft - first.offsetLeft, set: copy.offsetLeft - first.offsetLeft, card: first.offsetWidth };
  }, [n]);

  /** Vycentruje kartu `i` prostřední kopie (bez animace). */
  const jumpTo = useCallback((i: number) => {
    const g = geometry();
    if (!g) return;
    const target = (g.el.children[n + i] as HTMLElement).offsetLeft - (g.el.clientWidth - g.card) / 2;
    g.el.scrollTo({ left: target, behavior: "instant" });
  }, [geometry, n]);

  // Po každém doběhnutí posunu: z krajní kopie zpět do prostřední.
  const normalize = useCallback(() => {
    const g = geometry();
    if (!g) return;
    const mid = g.el.scrollLeft;
    const start = (g.el.children[n] as HTMLElement).offsetLeft - (g.el.clientWidth - g.card) / 2;
    if (mid < start - g.step / 2) g.el.scrollTo({ left: mid + g.set, behavior: "instant" });
    else if (mid > start + g.set - g.step / 2) g.el.scrollTo({ left: mid - g.set, behavior: "instant" });
  }, [geometry, n]);

  const move = useCallback((dir: 1 | -1) => {
    const g = geometry();
    if (g) g.el.scrollBy({ left: dir * g.step, behavior: reduced ? "instant" : "smooth" });
  }, [geometry, reduced]);

  useEffect(() => {
    jumpTo(0);
    const el = track.current!;
    // scrollend umí většina prohlížečů, jinak se pozná podle toho, že se chvíli nic nehýbe.
    let timer: number | undefined;
    const onScroll = () => { window.clearTimeout(timer); timer = window.setTimeout(normalize, 140); };
    el.addEventListener("scroll", onScroll, { passive: true });
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.4 });
    io.observe(el);
    const onResize = () => jumpTo(0);
    window.addEventListener("resize", onResize);
    return () => {
      el.removeEventListener("scroll", onScroll);
      io.disconnect();
      window.removeEventListener("resize", onResize);
      window.clearTimeout(timer);
    };
  }, [jumpTo, normalize]);

  const running = !paused && !hold && visible && !reduced;
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => { if (!document.hidden) move(1); }, STEP_MS);
    return () => window.clearInterval(id);
  }, [running, move]);

  const copies = [0, 1, 2];
  const icon = "grid size-11 place-items-center rounded-full border border-line bg-white text-ink transition-colors hover:border-ink";
  return (
    <div
      className="flex flex-col gap-4"
      onPointerEnter={(e) => e.pointerType === "mouse" && setHold(true)}
      onPointerLeave={() => setHold(false)}
      onFocus={() => setHold(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setHold(false)}
    >
      <div
        ref={track}
        role="region"
        aria-roledescription={t("carousel")}
        aria-label={t("carousel")}
        tabIndex={0}
        className="loop-strip -mx-[18px] grid snap-x snap-mandatory auto-cols-[78%] grid-flow-col gap-4 overflow-x-auto px-[18px] py-3 [scrollbar-width:none] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue min-[560px]:auto-cols-[calc((100%-2rem)/3)] min-[560px]:mx-0 min-[560px]:px-0 sm:gap-4 [&::-webkit-scrollbar]:hidden"
      >
        {copies.flatMap((c) =>
          products.map((p, i) => {
            const clone = c !== 1;
            const title = pickText(p.title, locale).text;
            return (
              <article
                key={`${c}-${p.id}`}
                aria-hidden={clone || undefined}
                aria-label={clone ? undefined : `${i + 1} / ${n}`}
                className="group relative flex snap-center flex-col overflow-hidden rounded-card border border-line bg-white transition-shadow hover:shadow-panel"
              >
                <div className="aspect-square overflow-hidden bg-soft">
                  {p.image && <img src={p.image} alt="" loading={c === 1 ? "eager" : "lazy"} className="card-photo size-full object-cover" draggable={false} />}
                </div>
                <div className="flex flex-1 flex-col gap-1 p-4">
                  <h3 className="text-[17px] leading-snug">
                    <Link href={{ pathname: "/obchod/[slug]", params: { slug: p.slug } }} tabIndex={clone ? -1 : undefined}
                      className="outline-none after:absolute after:inset-0 after:content-['']">{title}</Link>
                  </h3>
                  <p className="mt-auto pt-1 text-lg font-bold">{formatMoney(p.price, "CZK", locale)}</p>
                </div>
              </article>
            );
          }),
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button type="button" className={icon} aria-label={t("prev")} onClick={() => move(-1)}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 6l-6 6 6 6" /></svg>
          </button>
          <button type="button" className={icon} aria-label={paused ? t("play") : t("pause")} aria-pressed={paused} onClick={() => setPaused((v) => !v)}>
            {paused ? (
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 26 30" fill="currentColor" style={{ translate: "calc(100% / 6) 0" }}><path d="M0 0 L26 15 L0 30 Z" /></svg>
            ) : (
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="4" width="5" height="16" rx="1" /><rect x="14" y="4" width="5" height="16" rx="1" /></svg>
            )}
          </button>
          <button type="button" className={icon} aria-label={t("next")} onClick={() => move(1)}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
          </button>
        </div>
        <Link href="/obchod" className="btn btn-primary">{t("goShop")} →</Link>
      </div>
    </div>
  );
}
