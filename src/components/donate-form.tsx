"use client";

import { useLocale, useTranslations } from "next-intl";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { startDonation, type DonateState } from "@/app/[locale]/actions";
import { Link } from "@/i18n/routing";
import type { Currency } from "@/lib/db/types";
import { DEFAULT_AMOUNT, formatMoney, LIMITS, PRESETS } from "@/lib/money";

type Props = {
  currency: Currency;
  campaigns: { slug: string; title: string }[];
  slug: string;
  amount: string | undefined;
  demo: boolean;
};

export function DonateForm({ currency, campaigns, slug, amount, demo }: Props) {
  const t = useTranslations("donate");
  const e = useTranslations("errors");
  const locale = useLocale();
  const presets = PRESETS[currency];
  const wantsCustom = amount === "jina" || (amount !== undefined && !presets.includes(Number(amount)));
  const [custom, setCustom] = useState(wantsCustom && amount !== "jina" ? (amount ?? "") : "");
  const [preset, setPreset] = useState(wantsCustom ? "" : String(amount ?? DEFAULT_AMOUNT[currency]));
  const [receipt, setReceipt] = useState(false);
  const [state, action, pending] = useActionState<DonateState, FormData>(startDonation, {});
  const formRef = useRef<HTMLFormElement>(null);
  const money = (n: number) => formatMoney(n * 100, currency, locale);

  useEffect(() => {
    if (state.error) formRef.current?.querySelector<HTMLElement>("[aria-invalid], #chyba")?.focus();
  }, [state]);

  /** Hláška stojí přímo pod polem, kterého se týká. Ostatní chyby (platba, limit) jsou nad tlačítkem. */
  const inField = state.error === "amount" || state.error === "email" || state.error === "receipt";
  const message = state.error && (
    <p id="chyba" tabIndex={-1} role="alert" className={inField ? "text-sm font-bold text-danger" : "rounded-control border border-danger bg-danger-soft px-4 py-3 text-danger"}>
      {state.error === "amount" ? e("amount", { min: money(LIMITS[currency].min), max: money(LIMITS[currency].max) }) : e(state.error)}
    </p>
  );
  const describe = (field: DonateState["error"]) => (state.error === field ? { "aria-invalid": true, "aria-describedby": "chyba" } : {});

  return (
    <form
      ref={formRef}
      action={action}
      noValidate
      className="panel flex flex-col gap-6 p-[18px] sm:p-[30px]"
      // Bez tohohle by React po chybě vymazal vyplněná pole.
      onSubmit={(ev) => {
        ev.preventDefault();
        const data = new FormData(ev.currentTarget);
        startTransition(() => action(data));
      }}
    >
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="currency" value={currency} />

      {campaigns.length > 1 ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="sbirka" className="text-sm font-bold">{t("campaign")}</label>
          <select id="sbirka" name="slug" defaultValue={slug} className="field">
            {campaigns.map((c) => <option key={c.slug} value={c.slug}>{c.title}</option>)}
          </select>
        </div>
      ) : (
        <input type="hidden" name="slug" value={slug} />
      )}

      <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-2.5 text-[15px] font-bold">{t("amount")}</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {presets.map((n) => (
            <label key={n} className="amount">
              <input type="radio" name="preset" value={n} className="sr-only" checked={preset === String(n)}
                onChange={() => { setPreset(String(n)); setCustom(""); }} />
              {money(n)}
            </label>
          ))}
        </div>
        <label htmlFor="vlastni" className="mt-1 text-sm font-bold">{t("custom", { currency: currency === "CZK" ? "Kč" : "€" })}</label>
        <input id="vlastni" name="custom" inputMode="decimal" autoComplete="off" className="field" value={custom} autoFocus={wantsCustom}
          onChange={(ev) => {
            setCustom(ev.target.value);
            setPreset(ev.target.value.trim() ? "" : String(DEFAULT_AMOUNT[currency]));
          }}
          {...describe("amount")} />
        {state.error === "amount" && message}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="jmeno" className="text-sm font-bold">{t("name")} <span className="font-normal text-muted">({t("optional")})</span></label>
          <input id="jmeno" name="name" autoComplete="name" maxLength={100} className="field" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="email" className="text-sm font-bold">{t("email")}</label>
          <input id="email" name="email" type="email" autoComplete="email" required className="field" {...describe("email")} />
          {state.error === "email" && message}
          <span className="text-[13px] text-muted">{t("emailHint")}</span>
        </div>
      </div>

      <div className="flex flex-col gap-1 text-[15px]">
        <label className="check"><input type="checkbox" name="anonymous" /><Tick /> <span>{t("anonymous")}</span></label>
        <label className="check"><input type="checkbox" name="receipt" checked={receipt} onChange={(ev) => setReceipt(ev.target.checked)} /><Tick /> <span>{t("receipt")}</span></label>
        {receipt && (
          <div className="menu-open my-2 grid gap-4 rounded-card bg-soft p-4 sm:grid-cols-2">
            {(["receiptName", "receiptId", "receiptAddress"] as const).map((f) => (
              <div key={f} className={`flex flex-col gap-1.5 ${f === "receiptAddress" ? "sm:col-span-2" : ""}`}>
                <label htmlFor={f} className="font-bold">{t(f)} {f === "receiptId" && <span className="font-normal text-muted">({t("optional")})</span>}</label>
                <input id={f} name={f} className="field" autoComplete={f === "receiptAddress" ? "street-address" : "off"} {...(f === "receiptId" ? {} : describe("receipt"))} />
              </div>
            ))}
            {state.error === "receipt" && <div className="sm:col-span-2">{message}</div>}
          </div>
        )}
        <label className="check"><input type="checkbox" name="consent" /><Tick /> <span>{t("consent")}</span></label>
      </div>

      {!inField && message}

      <button type="submit" disabled={pending} className="btn btn-primary min-h-14 text-[17px]">{pending ? t("sending") : t("submit")}</button>
      <p className="text-[13px] text-muted">
        {demo ? t("testNote") : t("stripeNote")} <Link href="/ochrana-udaju" className="link">{t("privacy")}</Link>
      </p>
    </form>
  );
}

/** Čtvereček s fajfkou, která se po zaškrtnutí nakreslí (viz .check v globals.css). */
function Tick() {
  return (
    <span className="check-box" aria-hidden="true">
      <svg viewBox="0 0 24 24" focusable="false"><path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1" /></svg>
    </span>
  );
}
