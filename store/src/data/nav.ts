/** Links on each side of the centred "Boutique" dropdown. */
export const NAV_BEFORE_SHOP = [
  { key: "navHome", href: "/" },
  { key: "navNew", href: "/store?c=new" },
] as const;

export const NAV_AFTER_SHOP = [
  { key: "navFaq", href: "/faq" },
  { key: "navContact", href: "/#contact" },
] as const;

/** The "Boutique" dropdown: everything, boys, girls, the categories of the admin, then the promotions. */
export const SHOP_MENU_START = [
  { key: "navAllProducts", href: "/store" },
  { key: "navBoys", href: "/store?c=boy" },
  { key: "navGirls", href: "/store?c=girl" },
] as const;
export const SHOP_MENU_END = [{ key: "navPromo", href: "/store?c=promo" }] as const;
