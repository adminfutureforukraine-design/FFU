import QRCode from "qrcode";
import { isDemo } from "./env";

const ascii = (s: string) => s.normalize("NFD").replace(/[^\x20-\x7e]/g, "").replace(/\*/g, " ");

/** QR Platba podle české normy SPAYD. Bez částky ji dárce doplní v bance. */
export function spayd(p: { iban: string; vs?: string | null; message: string }) {
  const iban = p.iban.replace(/\s/g, "").toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban)) throw new Error("BANK_IBAN nemá tvar IBAN");
  return ["SPD*1.0", `ACC:${iban}`, "CC:CZK", p.vs && `X-VS:${p.vs}`, `MSG:${ascii(p.message).slice(0, 60)}`]
    .filter(Boolean)
    .join("*");
}

/** Null, když není nastavený účet. V testovací verzi QR kód nevede na žádnou platbu. */
export async function bankTransfer(title: string, vs: string | null) {
  const iban = process.env.BANK_IBAN;
  if (!isDemo && !iban) return null;
  const content = isDemo ? "TESTOVACI VERZE - NEPLATIT" : spayd({ iban: iban!, vs, message: title });
  return {
    qr: await QRCode.toDataURL(content, { margin: 1, width: 320 }),
    account: isDemo ? "–" : process.env.BANK_ACCOUNT_LABEL || iban!,
    vs,
    test: isDemo,
  };
}
