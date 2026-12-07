import type { Metadata } from "next";
import { LoginForm } from "./LoginForm";
import { Logo } from "@/components/Logo";

export const metadata: Metadata = { title: "Administrator Sign In", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default function LoginPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-stone px-5">
      <div className="w-full max-w-sm bg-white p-8 shadow-sm">
        <Logo size={64} href={null} />
        <h1 className="mt-6 text-3xl">Administrator sign in</h1>
        <p className="mt-1 text-sm text-ash">Authorized Medousa Developers Realty staff only.</p>
        <LoginForm />
      </div>
    </main>
  );
}
