"use client";

import { useEffect } from "react";
import { cart } from "@/lib/cart";

/** Po zaplacení se košík vyprázdní. */
export function ClearCart() {
  useEffect(() => cart.clear(), []);
  return null;
}
