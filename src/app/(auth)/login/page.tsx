import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentAuth } from "@/lib/auth/session";
import { isSetupRequired } from "@/lib/auth/owner";
import { LoginForm } from "@/components/auth/forms";

export const metadata = { title: "Masuk" };

export default async function LoginPage() {
  if (isSetupRequired()) redirect("/setup");
  const auth = await getCurrentAuth();
  if (auth) redirect("/dashboard");
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" />}>
      <LoginForm />
    </Suspense>
  );
}
