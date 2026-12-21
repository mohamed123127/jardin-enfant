import { formatPriceSpaced as da } from "@/lib/format";

export const order = {
  orderEyebrow: "Commande reçue",
  orderTitle: "Merci, votre commande est enregistrée !",
  orderNumber: (id: number) => `Commande n° ${id}`,
  orderLead:
    "Nous vous appellerons pour la confirmer avant l'expédition. Vous payez en espèces à la réception de votre colis.",
  orderStatus: {
    pending: "En attente de confirmation",
    confirmed: "Confirmée",
    shipped: "Expédiée",
    delivered: "Livrée",
    cancelled: "Annulée",
    returned: "Retournée",
  },
  trackingTitle: "Numéro de suivi",
  trackingCopy: "Copier",
  trackingCopied: "Copié",
  trackingPreparing:
    "Votre colis est en préparation. Votre numéro de suivi s'affichera ici dès qu'il sera prêt : repassez sur cette page un peu plus tard.",
  timelineTitle: "Suivi du colis",
  timelineEmpty: "Le suivi apparaîtra dès que le transporteur aura pris votre colis.",
  orderItems: "Vos articles",
  orderTotal: "Total à payer à la livraison",
  deliveryDetails: "Livraison",
  recipient: "Destinataire",
  deliveryTo: "Livraison à",
  deskPickup: (name: string | null) => (name ? `Retrait au point relais : ${name}` : "Retrait au point relais"),
  orderCouponTitle: "Votre prochain cadeau",
  orderCouponBody: (x: number) =>
    `Le code de votre bon de ${da(x)} DA est sur une carte dans votre colis. Il fonctionne une fois la commande livrée, pendant 1 an.`,
  orderCouponNote: "Plus vous choisissez de pièces hors promo, plus votre bon grandit.",
  orderLoadError: "Impossible de charger votre commande pour le moment. Rechargez la page dans un instant.",
  joinTelegram: "Rejoindre notre canal Telegram",
  joinTelegramSub: "Les nouveautés et les promotions du Jardin d'Enfants.",
};
