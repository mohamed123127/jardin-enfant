import { DELIVERY_WILAYAS } from "@/data/delivery";

export const faq = {
  faqEyebrow: "Besoin d'aide ?",
  faqTitle: "Questions fréquentes",
  faqSub: "Les réponses aux questions que l'on nous pose le plus souvent.",
  faqStillTitle: "Vous ne trouvez pas votre réponse ?",
  faqStillText: "Écrivez-nous, nous vous répondons avec plaisir.",
  faqSections: [
    {
      id: "order",
      title: "Commande et paiement",
      items: [
        {
          q: "Comment passer commande sur le site ?",
          a: [
            "Vous pouvez passer commande en suivant ces étapes :",
            "1. Choisissez le produit qui vous plaît.",
            "2. Sélectionnez la couleur et la taille.",
            "3. Consultez le guide des mesures pour vérifier que la taille convient.",
            "4. Cliquez sur « Ajouter au panier ».",
            "5. Cliquez sur l'icône du panier en haut de la page, puis sur « Voir le panier ».",
            "6. Vérifiez vos articles, puis renseignez vos informations : mode de livraison (au point relais ou à domicile, avec une adresse complète et précise), nom et prénom, numéro de téléphone, wilaya, commune, point relais ou adresse. Vérifiez ensuite vos informations, les frais de livraison et le total, puis cliquez sur « Confirmer ».",
            "7. Notre équipe vous contacte pour confirmer la commande et l'expédier.",
          ],
        },
        {
          q: "Comment payer ?",
          a: "Vous payez en espèces au livreur, à la réception de votre colis.",
        },
      ],
    },
    {
      id: "delivery",
      title: "Livraison",
      items: [
        {
          q: "Livrez-vous dans toute l'Algérie ?",
          a: `Oui, nous livrons dans ${DELIVERY_WILAYAS} wilayas.`,
        },
        {
          q: "Livraison à domicile ou en point relais ?",
          a: "Vous choisissez à la commande. À domicile, le livreur vient jusqu'à votre porte. En point relais (Stop Desk), vous récupérez votre colis à l'agence que vous avez choisie.",
        },
        {
          q: "Combien coûte la livraison ?",
          a: "Le prix dépend de votre wilaya et du mode de livraison. Il s'affiche pendant la commande, avant que vous confirmiez.",
        },
      ],
    },
    {
      id: "returns",
      title: "Échange et annulation",
      items: [
        {
          q: "Politique d'échange",
          a: "Votre satisfaction nous importe. En cas de problème avec un article (taille, défaut de fabrication), vous pouvez demander un échange dans les 3 jours suivant la réception. L'article doit être dans son état d'origine, avec son emballage. Les frais de livraison de l'échange sont à votre charge ; si l'erreur vient de nous, c'est la boutique qui les prend en charge.",
        },
        {
          q: "Puis-je annuler ma commande ?",
          a: "Oui, vous pouvez annuler votre commande avant son expédition en contactant notre service client.",
        },
      ],
    },
    {
      id: "size",
      title: "Tailles",
      items: [
        {
          q: "Comment choisir la bonne taille ?",
          a: "Sur chaque produit, le guide des mesures donne les mesures de l'article en centimètres. Comparez-les avec celles d'un vêtement de votre enfant pour trouver la taille qui lui convient le mieux.",
        },
      ],
    },
    {
      id: "quality",
      title: "Qualité et confiance",
      items: [
        {
          q: "Quelle est la qualité des vêtements ?",
          a: "Nous choisissons des vêtements de la meilleure qualité et vérifions chaque article avant l'envoi, pour qu'il n'ait aucun défaut de fabrication.",
        },
        {
          q: "Comment vous contacter ?",
          a: "Par téléphone au 0797 42 38 98, sur WhatsApp, ou par message sur nos réseaux sociaux.",
        },
      ],
    },
  ],
};
