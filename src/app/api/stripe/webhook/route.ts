import type Stripe from "stripe";
import { requireEnv } from "@/lib/env";
import { getStripe, handleStripeEvent } from "@/lib/payments";

/** Zprávy od Stripe mají jednotky kB. Větší tělo se ani nečte. */
const MAX_BODY = 512 * 1024;

export async function POST(request: Request) {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_BODY) return new Response("Příliš velké", { status: 413 });
  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response("Neplatný podpis", { status: 400 });

  const body = await request.text();
  if (body.length > MAX_BODY) return new Response("Příliš velké", { status: 413 });

  const stripe = getStripe();
  let event: Stripe.Event;
  try {
    // Ověří podpis i stáří zprávy (výchozí tolerance 5 minut), takže starou zprávu nejde přehrát znovu.
    event = await stripe.webhooks.constructEventAsync(body, signature, requireEnv("STRIPE_WEBHOOK_SECRET"));
  } catch {
    return new Response("Neplatný podpis", { status: 400 });
  }
  // Když zpracování selže, odpoví se chybou 500 a Stripe zprávu pošle znovu.
  await handleStripeEvent(event, stripe);
  return Response.json({ received: true });
}
