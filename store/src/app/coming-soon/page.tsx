import type { Metadata } from "next";
import { Suspense } from "react";
import { ComingSoon } from "@/components/eid/ComingSoon";
import { launchTime } from "@/data/launch";
import { getNotifyOpen } from "@/lib/api";

export const metadata: Metadata = {
  title: "Bientôt — Jardin d'Enfants",
  description: "Notre collection de l'Aïd arrive très bientôt.",
};

async function WithNotify() {
  return <ComingSoon launchAt={launchTime()} canNotify={await getNotifyOpen()} />;
}

// After launch the proxy sends /coming-soon back to the home page.
export default function ComingSoonPage() {
  return (
    <Suspense fallback={<ComingSoon launchAt={launchTime()} canNotify={false} />}>
      <WithNotify />
    </Suspense>
  );
}
