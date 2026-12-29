import "server-only";
import { cache } from "react";
import { db } from "./db";
import type { Settings } from "./db/types";

/** Pro případ, že v databázi nějaké pole chybí. Skutečné hodnoty upravuje správce v Administrace → Údaje fondu. */
const DEFAULTS: Settings = {
  name: "Nadační fond Future for Ukraine",
  companyId: "",
  address: "",
  email: "",
  phone: "",
  statute: "",
  reports: "",
  iban: "",
  accountLabel: "",
  facebook: "",
  instagram: "",
  x: "",
  donio: "",
  heroImage: "",
  founderImage: "",
  shippingPoint: 149,
  shippingHome: 149,
  shopTerms: "",
  about: {},
};

/** Údaje fondu pro patičku, platbu převodem a úvodní stránku. Během jednoho požadavku se načtou jednou. */
export const getFund = cache(async (): Promise<Settings> => ({ ...DEFAULTS, ...(await db.settings()) }));
