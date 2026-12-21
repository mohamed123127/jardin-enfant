"use client";

import { useEffect } from "react";
import { purchase, purchaseReported, setBuyer } from "@/lib/metaPixel";
import type { OrderTracking } from "@/lib/types";

/** Reports the Purchase to Meta once per order, however often the confirmation page is opened. */
export function PurchaseTracker({ order }: { order: OrderTracking }) {
  useEffect(() => {
    if (purchaseReported(order.id)) return;
    setBuyer({
      phone: order.phone,
      name: order.customerName,
      commune: order.commune,
      wilaya: order.wilaya.nameFr,
    });
    purchase(
      order.id,
      order.items.flatMap((i) =>
        i.productId == null ? [] : [{ id: i.productId, price: i.unitPrice, quantity: i.quantity }],
      ),
      order.total,
    );
  }, [order]);

  return null;
}
