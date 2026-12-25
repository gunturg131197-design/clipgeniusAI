"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[70dvh] flex-col items-center justify-center px-4 text-center">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
        <AlertTriangle className="size-6" />
      </span>
      <h1 className="mt-4 text-xl font-bold">Terjadi kesalahan</h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        {error.message || "Sesuatu tidak berjalan sesuai rencana. Coba muat ulang halaman."}
      </p>
      {error.digest ? <p className="mt-1 font-mono text-[10px] text-muted-foreground">{error.digest}</p> : null}
      <Button variant="gradient" className="mt-6" onClick={reset}>
        <RotateCcw className="size-4" /> Coba lagi
      </Button>
    </div>
  );
}
