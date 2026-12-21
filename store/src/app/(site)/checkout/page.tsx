import { Suspense } from "react";
import { CheckoutView } from "@/components/CheckoutView";
import { getCouponsEarning, getDeliveryWilayas } from "@/lib/api";
import type { DeliveryWilaya } from "@/lib/types";

export const metadata = { title: "Commander — Jardin d'Enfants" };

export default function CheckoutPage() {
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-12">
      <Suspense fallback={<div className="h-[600px] animate-pulse rounded-[28px] bg-neutral-200" />}>
        <Checkout />
      </Suspense>
    </div>
  );
}

async function Checkout() {
  let wilayas: DeliveryWilaya[] | null = null;
  try {
    wilayas = await getDeliveryWilayas();
  } catch {}
  const couponsEarning = await getCouponsEarning();
  return <CheckoutView wilayas={wilayas} couponsEarning={couponsEarning} />;
}
