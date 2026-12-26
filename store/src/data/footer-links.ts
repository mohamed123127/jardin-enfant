import type { Dict } from "./translations";
import { TELEGRAM_URL } from "./telegram";

type TextKey = { [K in keyof Dict]: Dict[K] extends string ? K : never }[keyof Dict];

export const FOOTER_QUICK_LINKS: readonly (readonly [TextKey, string])[] = [
  ["navHome", "/"],
  ["navGirls", "/store?c=girl"],
  ["navBoys", "/store?c=boy"],
  ["navNew", "/store?c=new"],
  ["shop", "/store"],
  ["navPromo", "/store?c=promo"],
  ["navContact", "/#contact"],
];

export const FOOTER_ABOUT_LINKS: readonly (readonly [TextKey, string])[] = [
  ["footFaq", "/faq"],
  ["footQuality", "/faq#quality"],
  ["footDelivery", "/faq#delivery"],
  ["footReturns", "/faq#returns"],
  ["footSizeHelp", "/faq#size"],
];

/** Shop profiles, used by the footer and the coming-soon page. */
export const SOCIAL_LINKS = [
  { id: "facebook", label: "Facebook", href: "https://www.facebook.com/profile.php?id=61579701570738" },
  { id: "instagram", label: "Instagram", href: "https://www.instagram.com/jardin_denfants1" },
  { id: "telegram", label: "Telegram", href: TELEGRAM_URL },
] as const;

/** Floating contact button (bottom-right). */
export const WHATSAPP_URL = "https://wa.me/213797423898";
