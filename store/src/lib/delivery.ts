import { FREE_DELIVERY_FROM } from "@/data/delivery";
import type { DeliveryType, DeliveryWilaya } from "./types";

export const baseFee = (wilaya: DeliveryWilaya, mode: DeliveryType) =>
  mode === "home" ? wilaya.homeFee : wilaya.deskFee;

export const offeredModes = (wilaya: DeliveryWilaya): DeliveryType[] =>
  (["home", "desk"] as const).filter((mode) => baseFee(wilaya, mode) != null);

/**
 * The fee of an order that pays `paid` for its clothes, after any coupon. From the free delivery
 * threshold the delivery is free, at home or at the stop desk.
 */
export function deliveryFee(paid: number, wilaya: DeliveryWilaya, mode: DeliveryType) {
  return paid < FREE_DELIVERY_FROM ? baseFee(wilaya, mode) : 0;
}

export const amountToFreeDelivery = (paid: number) => Math.max(0, FREE_DELIVERY_FROM - paid);
