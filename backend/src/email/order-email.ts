export interface OrderEmailInput {
  id: number;
  createdAt: Date;
  customerName: string;
  phone: string;
  wilaya: { id: number; nameFr: string };
  commune: string;
  deliveryType: 'home' | 'desk';
  address: string | null;
  stopDeskName: string | null;
  stopDeskAddress: string | null;
  note: string | null;
  items: {
    productName: string;
    colorName: string;
    sizeName: string;
    quantity: number;
    unitPrice: number;
  }[];
  subtotal: number;
  discount: number;
  couponCode: string | null;
  deliveryFee: number;
  total: number;
  trackingNumber: string | null;
  /** Link to the order in the dashboard; empty when the dashboard url is not configured. */
  orderLink: string;
}

/** The variables of the EmailJS template. */
export type OrderEmailParams = Record<string, string>;

const money = (amount: number) =>
  `${String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} DA`;

const orderDate = (date: Date) =>
  date.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Africa/Algiers',
  });

export function buildOrderEmail(order: OrderEmailInput): OrderEmailParams {
  const isHome = order.deliveryType === 'home';
  const pieces = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const lines = order.items
    .map(
      (item, index) =>
        `${index + 1}. ${item.productName} | Couleur: ${item.colorName} | Taille: ${item.sizeName} | Qté: ${item.quantity} | Prix: ${money(item.unitPrice * item.quantity)}`,
    )
    .join('\n');

  const delivery = isHome
    ? `• Adresse exacte : ${order.address ?? 'N/A'}`
    : `• Agence Stop Desk : ${order.stopDeskName ?? 'Non précisée'}\n• Adresse Agence : ${order.stopDeskAddress ?? 'N/A'}`;

  const message = `
========================================
   NOUVELLE COMMANDE #${order.id}
========================================

👤 CLIENT :
• Nom & Prénom : ${order.customerName}
• Numéro Téléphone : ${order.phone}

📍 ADRESSE ET LIVRAISON :
• Wilaya : ${order.wilaya.id} - ${order.wilaya.nameFr}
• Commune : ${order.commune}
• Mode de livraison : ${isHome ? 'Livraison à Domicile' : 'Point Relais (Stop Desk)'}
${delivery}
${order.note ? `• Remarques Client : ${order.note}` : ''}
• Numéro de suivi : ${order.trackingNumber ?? 'colis non créé, à relancer depuis le tableau de bord'}

📦 ARTICLES COMMANDÉS (${pieces}) :
${lines}

💰 RÉCAPITULATIF FINANCIER :
• Sous-total Articles : ${money(order.subtotal)}${order.discount > 0 ? `\n• Coupon ${order.couponCode ?? ''} : -${money(order.discount)}` : ''}
• Tarif Livraison : ${order.deliveryFee === 0 ? 'GRATUIT 🎉' : money(order.deliveryFee)}
• TOTAL À ENCAISSER À LA LIVRAISON : ${money(order.total)}

Date de la commande : ${orderDate(order.createdAt)}
`;

  return {
    to_name: "Admin Jardin d'Enfants Store",
    from_name: order.customerName,
    phone: order.phone,
    subject: `Nouvelle Commande #${order.id} - ${order.customerName} (${order.wilaya.nameFr})`,
    message,
    order_id: String(order.id),
    customer_name: order.customerName,
    customer_phone: order.phone,
    wilaya_name: order.wilaya.nameFr,
    commune_name: order.commune,
    delivery_type: isHome ? 'Domicile' : 'Stop Desk',
    agency_name: order.stopDeskName ?? 'N/A',
    agency_address: order.stopDeskAddress ?? 'N/A',
    exact_address: order.address ?? 'N/A',
    total_price: money(order.total),
    tracking_number: order.trackingNumber ?? '',
    order_link: order.orderLink,
  };
}
