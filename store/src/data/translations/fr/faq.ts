import { DELIVERY_WILAYAS, FREE_DELIVERY_FROM } from "@/data/delivery";
import { formatPriceSpaced as da } from "@/lib/format";

export const faq = {
  faqEyebrow: "Besoin d'aide ?",
  faqTitle: "Questions fréquentes",
  faqSub: "Les réponses aux questions que l'on nous pose le plus souvent.",
  faqStillTitle: "Vous ne trouvez pas votre réponse ?",
  faqStillText: "Écrivez-nous, nous vous répondons avec plaisir.",
  faqSections: [
    {
      id: "order",
      title: "Commander & payer",
      items: [
        {
          q: "Comment passer commande ?",
          a: "Choisissez un article, sa taille et sa couleur, ajoutez-le au panier, puis confirmez avec votre nom, votre numéro de téléphone, votre wilaya et le mode de livraison. Il n'y a pas de compte à créer.",
        },
        {
          q: "Comment puis-je payer ?",
          a: "Vous payez en espèces au livreur, à la réception de votre colis. Il n'y a aucun paiement en ligne.",
        },
        {
          q: "Le livreur m'appellera-t-il ?",
          a: "Oui, le livreur vous appelle sur le numéro indiqué dans votre commande. Vérifiez-le bien avant de confirmer.",
        },
        {
          q: "Comment fonctionne le bon de réduction ?",
          a: "Le code de votre bon arrive sur une carte dans votre colis. Il fonctionne une fois la commande livrée, pendant 1 an. Vous le saisissez à la commande suivante dans le champ « code de réduction ».",
        },
      ],
    },
    {
      id: "delivery",
      title: "Livraison",
      items: [
        {
          q: "Livrez-vous dans toute l'Algérie ?",
          a: `Oui, nous livrons dans les ${DELIVERY_WILAYAS} wilayas.`,
        },
        {
          q: "Livraison à domicile ou en point relais ?",
          a: "Vous choisissez à la commande. À domicile, le livreur vient jusqu'à votre porte. En point relais (Stop Desk), vous récupérez votre colis à l'agence que vous avez choisie.",
        },
        {
          q: "Combien coûte la livraison ?",
          a: "Le tarif dépend de votre wilaya et du mode de livraison. Il s'affiche pendant la commande, avant que vous ne confirmiez.",
        },
        {
          q: "À partir de quand la livraison est-elle gratuite ?",
          a: `Dès ${da(FREE_DELIVERY_FROM)} DA d'achat, la livraison est gratuite, à domicile comme en point relais.`,
        },
      ],
    },
    {
      id: "returns",
      title: "Échange",
      items: [
        {
          q: "Puis-je échanger un article ?",
          a: "Oui, sous 3 jours, en cas de défaut ou de taille inadaptée.",
        },
        {
          q: "Comment demander un échange ?",
          a: "Contactez-nous par téléphone, par WhatsApp ou par e-mail en indiquant votre numéro de commande. Les coordonnées sont en bas de cette page.",
        },
      ],
    },
    {
      id: "size",
      title: "Tailles",
      items: [
        {
          q: "Comment choisir la bonne taille ?",
          a: "Sur la page d'accueil, le guide des tailles vous propose les articles selon l'âge de votre enfant. Sur chaque article, le guide des mesures donne les mesures du vêtement en cm. Ces mesures sont indicatives.",
        },
        {
          q: "Mon enfant est entre deux tailles, que faire ?",
          a: "Comparez les mesures de votre enfant avec celles du vêtement, ou contactez-nous : nous vous aidons à choisir.",
        },
      ],
    },
    {
      id: "quality",
      title: "Qualité & confiance",
      items: [
        {
          q: "Quelle est la qualité des vêtements ?",
          a: "Nous choisissons des vêtements doux et durables, pour le confort de vos enfants.",
        },
        {
          q: "Comment vous contacter ?",
          a: "Par téléphone au 0797 42 38 98, par e-mail à jardinenfant23@gmail.com, sur WhatsApp, ou sur notre canal Telegram, Facebook et Instagram.",
        },
      ],
    },
  ],
};
