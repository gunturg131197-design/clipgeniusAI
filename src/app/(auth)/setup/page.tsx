import { Suspense } from "react";
import { redirect } from "next/navigation";
import { isSetupRequired } from "@/lib/auth/owner";
import { SetupForm } from "@/components/auth/forms";

export const metadata = { title: "Setup awal" };

export default function SetupPage() {
  if (!isSetupRequired()) redirect("/login");
  return (
    <Suspense fallback={null}>
      <SetupForm />
    </Suspense>
  );
}
