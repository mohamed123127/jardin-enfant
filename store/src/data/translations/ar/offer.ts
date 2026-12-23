import { FREE_DELIVERY_FROM } from "@/data/delivery";
import { formatPriceSpaced as da } from "@/lib/format";

export const offer = {
  offerTitle: "عرض العيد الخاص",
  offerHeadline: "توصيل مجاني",
  offerSub: `ابتداءً من ${da(FREE_DELIVERY_FROM)} دج.`,
  offerCta: "استفد من العرض",
  offerShort: "استفد منه",
};
