import { CATS } from "./category-rail";

/** Links on each side of the centred "Boutique" dropdown. */
export const NAV_BEFORE_SHOP = [
  { key: "navHome", href: "/" },
  { key: "navNew", href: "/store?c=new" },
] as const;

export const NAV_AFTER_SHOP = [
  { key: "navPromo", href: "/store?c=promo" },
  { key: "navContact", href: "/#contact" },
] as const;

/** Entries of the "Boutique" dropdown: everything, then each category. */
export const SHOP_MENU = [{ key: "navAllProducts", href: "/store" }, ...CATS.map(({ key, href }) => ({ key, href }))] as const;
