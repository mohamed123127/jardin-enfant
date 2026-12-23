import type { Metadata } from "next";
import { Suspense } from "react";
import { UnsubscribeView } from "@/components/UnsubscribeView";

export const metadata: Metadata = {
  title: "Désinscription — Jardin d'Enfants",
  robots: { index: false },
};

async function Token({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  return <UnsubscribeView token={typeof token === "string" ? token : ""} />;
}

export default function UnsubscribePage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  return (
    <Suspense>
      <Token searchParams={searchParams} />
    </Suspense>
  );
}
