import QRCode from "qrcode";
import { isDemo } from "./env";
import { getFund } from "./fund";

const ascii = (s: string) => s.normalize("NFD").replace(/[^\x20-\x7e]/g, "").replace(/\*/g, " ");

/** Kontrola tvaru a kontrolní číslice IBAN. Překlep by poslal dary jinam nebo nikam. */
export function validIban(value: string) {
  const iban = value.replace(/\s/g, "").toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban)) return false;
  const digits = (iban.slice(4) + iban.slice(0, 4)).replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let rest = 0;
  for (const d of digits) rest = (rest * 10 + Number(d)) % 97;
  return rest === 1;
}

/** QR Platba podle české normy SPAYD. Částka v haléřích; bez ní ji dárce doplní v bance. */
export function spayd(p: { iban: string; vs?: string | null; message: string; amount?: number }) {
  const iban = p.iban.replace(/\s/g, "").toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban)) throw new Error("BANK_IBAN nemá tvar IBAN");
  return ["SPD*1.0", `ACC:${iban}`, p.amount && `AM:${(p.amount / 100).toFixed(2)}`, "CC:CZK", p.vs && `X-VS:${p.vs}`, `MSG:${ascii(p.message).slice(0, 60)}`]
    .filter(Boolean)
    .join("*");
}

/** Jde přispět převodem? Bez nastaveného účtu se QR platba nenabízí. */
export async function hasBank() {
  return isDemo || Boolean((await getFund()).iban || process.env.BANK_IBAN);
}

export type BankTransfer = { qr: string; account: string; vs: string | null; test: boolean; amount?: number };

/** Null, když není nastavený účet. V testovací verzi QR kód nevede na žádnou platbu. */
export async function bankTransfer(title: string, vs: string | null, amount?: number): Promise<BankTransfer | null> {
  const fund = await getFund();
  const iban = fund.iban || process.env.BANK_IBAN;
  if (!isDemo && !iban) return null;
  const content = isDemo ? "TESTOVACI VERZE - NEPLATIT" : spayd({ iban: iban!, vs, message: title, amount });
  return {
    amount,
    qr: await QRCode.toDataURL(content, { margin: 1, width: 320 }),
    account: isDemo ? "–" : (fund.iban ? fund.accountLabel : process.env.BANK_ACCOUNT_LABEL) || iban!,
    vs,
    test: isDemo,
  };
}
