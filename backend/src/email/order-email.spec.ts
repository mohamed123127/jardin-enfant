import { buildOrderEmail, type OrderEmailInput } from './order-email.js';

const base: OrderEmailInput = {
  id: 42,
  createdAt: new Date('2026-12-04T10:00:00Z'),
  customerName: 'Amina Benali',
  phone: '0550123456',
  wilaya: { id: 16, nameFr: 'Alger' },
  commune: 'Bab Ezzouar',
  deliveryType: 'home',
  address: '12 rue des Oliviers',
  stopDeskName: null,
  stopDeskAddress: null,
  note: null,
  items: [
    { productName: 'Ensemble', colorName: 'Rouge', sizeName: '3 years', quantity: 2, unitPrice: 2000 },
  ],
  subtotal: 4000,
  discount: 0,
  couponCode: null,
  deliveryFee: 600,
  total: 4600,
  trackingNumber: 'ECOM-1000',
  orderLink: 'https://admin.test/orders',
};

describe('order email', () => {
  it('fills every template variable', () => {
    const params = buildOrderEmail(base);
    expect(params).toMatchObject({
      to_name: "Admin Jardin d'Enfants Store",
      from_name: 'Amina Benali',
      phone: '0550123456',
      subject: 'Nouvelle Commande #42 - Amina Benali (Alger)',
      order_id: '42',
      customer_name: 'Amina Benali',
      customer_phone: '0550123456',
      wilaya_name: 'Alger',
      commune_name: 'Bab Ezzouar',
      delivery_type: 'Domicile',
      agency_name: 'N/A',
      agency_address: 'N/A',
      exact_address: '12 rue des Oliviers',
      total_price: '4 600 DA',
      tracking_number: 'ECOM-1000',
      order_link: 'https://admin.test/orders',
    });
  });

  it('writes the home order in the message', () => {
    const { message } = buildOrderEmail(base);
    expect(message).toContain('NOUVELLE COMMANDE #42');
    expect(message).toContain('• Wilaya : 16 - Alger');
    expect(message).toContain('• Adresse exacte : 12 rue des Oliviers');
    expect(message).toContain('1. Ensemble | Couleur: Rouge | Taille: 3 years | Qté: 2 | Prix: 4 000 DA');
    expect(message).toContain('ARTICLES COMMANDÉS (2)');
    expect(message).toContain('• Tarif Livraison : 600 DA');
    expect(message).toContain('• TOTAL À ENCAISSER À LA LIVRAISON : 4 600 DA');
    expect(message).toContain('• Numéro de suivi : ECOM-1000');
    expect(message).toContain('4 décembre 2026');
  });

  it('names the stop desk and shows free delivery', () => {
    const params = buildOrderEmail({
      ...base,
      deliveryType: 'desk',
      address: null,
      stopDeskName: 'Bureau Alger Centre',
      stopDeskAddress: '1 rue Didouche',
      deliveryFee: 0,
      note: 'Appeler avant',
    });
    expect(params).toMatchObject({
      delivery_type: 'Stop Desk',
      agency_name: 'Bureau Alger Centre',
      agency_address: '1 rue Didouche',
      exact_address: 'N/A',
    });
    expect(params.message).toContain('• Agence Stop Desk : Bureau Alger Centre');
    expect(params.message).toContain('• Tarif Livraison : GRATUIT');
    expect(params.message).toContain('• Remarques Client : Appeler avant');
  });

  it('shows the coupon discount and the amount left to collect', () => {
    const params = buildOrderEmail({ ...base, discount: 700, couponCode: 'ABC234', total: 3900 });
    expect(params.message).toContain('• Coupon ABC234 : -700 DA');
    expect(params.total_price).toBe('3 900 DA');
    expect(buildOrderEmail(base).message).not.toContain('Coupon');
  });

  it('says so when the parcel was not created', () => {
    const params = buildOrderEmail({ ...base, trackingNumber: null });
    expect(params.tracking_number).toBe('');
    expect(params.message).toContain('colis non créé');
  });
});
