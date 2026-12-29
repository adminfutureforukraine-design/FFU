import type Stripe from "stripe";
import { requireEnv } from "@/lib/env";
import { getStripe, handleStripeEvent } from "@/lib/payments";

export async function POST(request: Request) {
  const stripe = getStripe();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      await request.text(),
      request.headers.get("stripe-signature") ?? "",
      requireEnv("STRIPE_WEBHOOK_SECRET"),
    );
  } catch {
    return new Response("Neplatný podpis", { status: 400 });
  }
  // Když zpracování selže, odpoví se chybou 500 a Stripe zprávu pošle znovu.
  await handleStripeEvent(event, stripe);
  return Response.json({ received: true });
}
