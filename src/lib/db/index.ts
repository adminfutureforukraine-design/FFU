import "server-only";
import { createClient } from "@supabase/supabase-js";
import { isDemo, requireEnv } from "../env";
import type {
  Achievement, AdminDonation, AdminProduct, AdminProject, DonationResult, Order, OrderStatus, PaidDonation, ProductCard, ProductDetail,
  ProjectCard, ProjectDetail, Rpc, Settings, Stats,
} from "./types";

const store = globalThis as unknown as { __rpc?: Promise<Rpc> };

async function connect(): Promise<Rpc> {
  if (isDemo) {
    const { createLocalDb, localRpc } = await import("./local");
    return localRpc(await createLocalDb());
  }
  const client = createClient(requireEnv("SUPABASE_URL"), requireEnv("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false },
  });
  return async (fn, args) => {
    const { data, error } = await client.rpc(fn, args);
    if (error) throw new Error(`${fn}: ${error.message}`);
    return data;
  };
}

const rpc: Rpc = async (fn, args) => {
  store.__rpc ??= connect().catch((e) => {
    store.__rpc = undefined;
    throw e;
  });
  return (await store.__rpc)(fn, args);
};

export const db = {
  projects: () => rpc<ProjectCard[]>("public_projects"),
  project: (slug: string) => rpc<ProjectDetail | null>("public_project", { p_slug: slug }),
  stats: () => rpc<Stats>("public_stats"),
  settings: () => rpc<Settings>("public_settings"),
  achievements: (limit?: number) => rpc<Achievement[]>("public_achievements", limit ? { p_limit: limit } : {}),
  rate: () => rpc<{ day: string; eurCzk: number } | null>("current_rate"),

  createDonation: (p: Record<string, unknown>) => rpc<{ id: string }>("create_donation", { p }),
  markPaid: (id: string, ref: string, amountCzk: number) =>
    rpc<PaidDonation | null>("mark_donation_paid", { p_id: id, p_ref: ref, p_amount_czk: amountCzk }),
  markRefunded: (ref: string, refunded: number, total: number) =>
    rpc<boolean>("mark_donation_refunded", { p_ref: ref, p_refunded: refunded, p_total: total }),
  donation: (id: string) => rpc<DonationResult | null>("donation_result", { p_id: id }),

  adminProjects: () => rpc<ProjectCard[]>("admin_projects"),
  adminProject: (id: string) => rpc<AdminProject | null>("admin_project", { p_id: id }),
  saveProject: (p: Record<string, unknown>) => rpc<{ id: string }>("admin_save_project", { p }),
  deleteProject: (id: string) => rpc<boolean>("admin_delete_project", { p_id: id }),
  saveUpdate: (p: Record<string, unknown>) => rpc<{ id: string }>("admin_save_update", { p }),
  deleteUpdate: (id: string) => rpc<{ id: string } | null>("admin_delete_update", { p_id: id }),
  saveSettings: (p: Settings) => rpc<Settings>("admin_save_settings", { p }),
  adminAchievements: () => rpc<Achievement[]>("admin_achievements"),
  adminAchievement: (id: string) => rpc<Achievement | null>("admin_achievement", { p_id: id }),
  saveAchievement: (p: Record<string, unknown>) => rpc<{ id: string }>("admin_save_achievement", { p }),
  deleteAchievement: (id: string) => rpc<{ id: string } | null>("admin_delete_achievement", { p_id: id }),
  adminDonations: () => rpc<AdminDonation[]>("admin_donations"),
  isAdmin: (userId: string) => rpc<boolean>("is_admin", { p_user: userId }),

  products: () => rpc<ProductCard[]>("public_products"),
  product: (slug: string) => rpc<ProductDetail | null>("public_product", { p_slug: slug }),
  createOrder: (p: Record<string, unknown>) => rpc<Order>("create_order", { p }),
  markOrderPaid: (id: string, ref: string, amountCzk: number) =>
    rpc<Order | null>("mark_order_paid", { p_id: id, p_ref: ref, p_amount_czk: amountCzk }),
  markOrderRefunded: (ref: string) => rpc<boolean | null>("mark_order_refunded", { p_ref: ref }),
  order: (id: string) => rpc<Order | null>("order_result", { p_id: id }),
  adminProducts: () => rpc<ProductCard[]>("admin_products"),
  adminProduct: (id: string) => rpc<AdminProduct | null>("admin_product", { p_id: id }),
  saveProduct: (p: Record<string, unknown>) => rpc<{ id: string }>("admin_save_product", { p }),
  deleteProduct: (id: string) => rpc<{ id: string } | null>("admin_delete_product", { p_id: id }),
  adminOrders: () => rpc<Order[]>("admin_orders"),
  adminOrder: (id: string) => rpc<Order | null>("admin_order", { p_id: id }),
  setOrder: (id: string, status: OrderStatus, note: string) => rpc<Order>("admin_set_order", { p_id: id, p_status: status, p_note: note }),
};
