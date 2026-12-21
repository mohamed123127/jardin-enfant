import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Message } from "@/components/Message";
import { OrderView } from "@/components/OrderView";
import { getCouponsEarning, getOrderTracking } from "@/lib/api";
import type { OrderTracking } from "@/lib/types";

export const metadata = {
  title: "Votre commande — Jardin d'Enfants",
  robots: { index: false },
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function OrderPage({ params }: PageProps<"/commande/[publicId]">) {
  return (
    <div className="mx-auto max-w-[1100px] px-4 py-8 sm:px-8">
      <Suspense fallback={<div className="h-[520px] animate-pulse rounded-[28px] bg-eid-sand" />}>
        <Order params={params} />
      </Suspense>
    </div>
  );
}

async function Order({ params }: { params: PageProps<"/commande/[publicId]">["params"] }) {
  const { publicId } = await params;
  if (!UUID.test(publicId)) notFound();

  let order: OrderTracking | null = null;
  let failed = false;
  try {
    order = await getOrderTracking(publicId);
  } catch {
    failed = true;
  }

  if (failed) return <Message id="orderLoadError" />;
  if (!order) notFound();
  return <OrderView order={order} couponsEarning={await getCouponsEarning()} />;
}
