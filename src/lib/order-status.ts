import type { OrderStatus } from "./db/types";

export const ORDER_STATUS: Record<OrderStatus, string> = {
  pending: "Nezaplaceno",
  paid: "Zaplaceno, k odeslání",
  shipped: "Odesláno",
  cancelled: "Zrušeno",
  refunded: "Vráceno",
};
