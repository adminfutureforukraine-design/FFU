export const LOCALES = ["cs", "en", "uk"] as const;
export type Locale = (typeof LOCALES)[number];
export type Currency = "CZK" | "EUR";
export type ProjectStatus = "draft" | "active" | "completed";
/** Text ve více jazycích. Čeština je povinná, ostatní mohou chybět. */
export type Localized = Partial<Record<Locale, string>>;

/** Všechny částky jsou v haléřích nebo centech. */
export type ProjectCard = {
  id: string;
  slug: string;
  title: Localized;
  summary: Localized;
  status: ProjectStatus;
  goal: number;
  raised: number;
  donors: number;
  cover: string | null;
  variableSymbol: string | null;
};
export type BudgetItem = { label: Localized; amount: number };
export type ProjectUpdate = { id: string; date: string; title: Localized; body: Localized; image: string | null };
export type ProjectDetail = ProjectCard & {
  description: Localized;
  budget: BudgetItem[];
  updates: ProjectUpdate[];
  recent: { name: string | null; amount: number; currency: Currency }[];
};
export type AdminProject = ProjectCard & {
  description: Localized;
  budget: BudgetItem[];
  updates: ProjectUpdate[];
  openingCzk: number;
  openingDonors: number;
  hasDonations: boolean;
};

/** Údaje fondu z administrace. Prázdný řetězec znamená „nevyplněno“. */
export type Settings = {
  name: string;
  companyId: string;
  address: string;
  email: string;
  phone: string;
  statute: string;
  reports: string;
  iban: string;
  accountLabel: string;
  facebook: string;
  instagram: string;
  x: string;
  /** Adresa widgetu Donio, například https://donio.cz/widget2/40060. Prázdná = sekce na webu není. */
  donio: string;
  heroImage: string;
  founderImage: string;
  about: Localized;
};

export type Achievement = {
  id: string;
  date: string;
  title: Localized;
  body: Localized;
  image: string | null;
  published: boolean;
  projectId: string | null;
  project: { slug: string; title: Localized } | null;
};
export type Stats = { raised: number; donors: number; completed: number };
export type DonationResult = {
  id: string;
  status: "pending" | "paid" | "refunded";
  name: string | null;
  email: string;
  amount: number;
  currency: Currency;
  provider: "demo" | "stripe";
  project: ProjectCard;
};
export type PaidDonation = {
  id: string;
  email: string;
  name: string | null;
  locale: Locale;
  amount: number;
  currency: Currency;
  projectTitle: Localized;
  slug: string;
  donationCount: number;
  wantsReceipt: boolean;
};
export type AdminDonation = {
  id: string;
  createdAt: string;
  name: string | null;
  email: string;
  amount: number;
  currency: Currency;
  amountCzk: number | null;
  status: DonationResult["status"];
  provider: string;
  anonymous: boolean;
  wantsReceipt: boolean;
  project: string;
};

export type Rpc = <T>(fn: string, args?: Record<string, unknown>) => Promise<T>;
