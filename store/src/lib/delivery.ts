import { FREE_DELIVERY_FROM } from "@/data/delivery";
import type { DeliveryType, DeliveryWilaya } from "./types";

export const baseFee = (wilaya: DeliveryWilaya, mode: DeliveryType) =>
  mode === "home" ? wilaya.homeFee : wilaya.deskFee;

export const offeredModes = (wilaya: DeliveryWilaya): DeliveryType[] =>
  (["home", "desk"] as const).filter((mode) => baseFee(wilaya, mode) != null);

/**
 * The fee of an order that pays `paid` for its clothes, after any coupon. From the free delivery
 * threshold the stop desk is free and home delivery costs the wilaya's reduced fee.
 */
export function deliveryFee(paid: number, wilaya: DeliveryWilaya, mode: DeliveryType) {
  if (paid < FREE_DELIVERY_FROM) return baseFee(wilaya, mode);
  return mode === "desk" ? 0 : wilaya.reducedHomeFee;
}

export const amountToFreeDelivery = (paid: number) => Math.max(0, FREE_DELIVERY_FROM - paid);
