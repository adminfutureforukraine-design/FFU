import { SignInForm } from "@/components/admin/sign-in";

export default function SignIn() {
  return (
    <main className="mx-auto flex w-full max-w-[400px] flex-col gap-5 px-4 py-20">
      <h1 className="text-3xl">Přihlášení do administrace</h1>
      <SignInForm />
    </main>
  );
}
