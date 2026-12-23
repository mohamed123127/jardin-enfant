import { FREE_DELIVERY_FROM } from "@/data/delivery";
import { formatPriceSpaced as da } from "@/lib/format";

export const offer = {
  offerTitle: "Offre Spéciale Aïd",
  offerHeadline: "Livraison gratuite",
  offerSub: `dès ${da(FREE_DELIVERY_FROM)} DA d'achat.`,
  offerCta: "Profiter de l'offre",
  offerShort: "En profiter",
};
