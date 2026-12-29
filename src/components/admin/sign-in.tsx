"use client";

import { useActionState } from "react";
import { signIn } from "@/app/admin/actions";

export function SignInForm() {
  const [state, action, pending] = useActionState(signIn, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-sm font-semibold">E-mail<input name="email" type="email" autoComplete="username" required className="field font-normal" /></label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">Heslo<input name="password" type="password" autoComplete="current-password" required className="field font-normal" /></label>
      {state.error && <p role="alert" className="text-danger">{state.error}</p>}
      <button disabled={pending} className="btn btn-primary">Přihlásit se</button>
    </form>
  );
}
