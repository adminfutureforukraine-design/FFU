import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { authCookieOptions } from "./auth-cookies";
import { db } from "./db";
import { isDemo, requireEnv } from "./env";

/** V demo režimu je administrace otevřená jen na vlastním počítači, na serveru až s DEMO_ADMIN=1. */
const demoAdmin = isDemo && (process.env.NODE_ENV !== "production" || process.env.DEMO_ADMIN === "1");

export async function supabaseAuth() {
  const jar = await cookies();
  return createServerClient(requireEnv("SUPABASE_URL"), requireEnv("SUPABASE_ANON_KEY"), {
    cookieOptions: authCookieOptions,
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => jar.set(name, value, { ...options, ...authCookieOptions }));
        } catch {
          // Při vykreslování stránky cookies zapsat nejde, prodloužení řeší proxy.ts.
        }
      },
    },
  });
}

/**
 * Volá každá stránka i akce v administraci. Účet musí být i v tabulce admins.
 * getUser() ověřuje token u Supabase, takže podvržená nebo odvolaná cookie neprojde.
 */
export async function requireAdmin() {
  if (isDemo) {
    if (!demoAdmin) redirect("/");
    return { email: "ukázkový správce" };
  }
  const { data } = await (await supabaseAuth()).auth.getUser();
  if (!data.user || !(await db.isAdmin(data.user.id))) redirect("/admin/prihlaseni");
  return { email: data.user.email ?? "" };
}
