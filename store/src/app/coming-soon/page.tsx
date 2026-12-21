import type { Metadata } from "next";
import { ComingSoon } from "@/components/eid/ComingSoon";
import { launchTime } from "@/data/launch";
import { getNotifyOpen } from "@/lib/api";

export const metadata: Metadata = {
  title: "Bientôt — Jardin d'Enfants",
  description: "Notre collection de l'Aïd arrive très bientôt.",
};

// After launch the proxy sends /coming-soon back to the home page.
export default async function ComingSoonPage() {
  return <ComingSoon launchAt={launchTime()} canNotify={await getNotifyOpen()} />;
}
