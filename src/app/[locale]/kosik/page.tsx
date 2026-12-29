import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CartCheckout } from "@/components/cart-checkout";
import { db } from "@/lib/db";
import { isDemo } from "@/lib/env";
import { getFund } from "@/lib/fund";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shop");
  return { title: t("cart"), robots: { index: false } };
}

export default async function Cart() {
  const t = await getTranslations("shop");
  const [products, fund] = await Promise.all([db.products(), getFund()]);
  return (
    <div className="wrap flex flex-col gap-6 py-8 sm:pt-10 sm:pb-16">
      <h1 className="text-4xl sm:text-5xl">{t("cart")}</h1>
      <CartCheckout
        products={products}
        prices={{ point: fund.shippingPoint, home: fund.shippingHome }}
        packetaKey={process.env.PACKETA_API_KEY || null}
        demo={isDemo}
      />
    </div>
  );
}
