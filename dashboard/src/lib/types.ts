export const COLOR_FAMILIES = [
  "black", "white", "gray", "red", "pink", "orange",
  "yellow", "green", "blue", "purple", "brown", "beige",
] as const;
export type ColorFamily = (typeof COLOR_FAMILIES)[number];

export interface Category {
  id: number;
  nameAr: string;
  nameFr: string;
}

/** A set of products. Each group is a section of the store home page. */
export interface Group {
  id: number;
  nameAr: string;
  nameFr: string;
}

export interface Color {
  id: number;
  nameAr: string;
  nameFr: string;
  hex: string;
  /** The basic color the store filter groups it under. */
  family: ColorFamily;
}

export interface Size {
  id: number;
  name: number;
  /** Top of the age range. Equal to name for a single age. */
  maxName: number;
  unitName: 'months' | 'years';
  order: number;
}

export type Gender = 'boy' | 'girl' | 'unisex';

export interface AgeRange {
  min: number;
  max: number;
  unit: 'months' | 'years';
}

export interface ProductImage {
  id: number;
  path: string;
  colorId: number | null;
  isMain?: boolean;
}

export interface Variant {
  id: number;
  productId: number;
  barcode: number;
  stock: number;
  size: Size;
  color: Color;
}

export interface ProductBase {
  id: number;
  barcode: number;
  name: string;
  description: string;
  purchasePrice: number;
  sellingPrice: number;
  oldPrice: number | null;
  gender: Gender;
  isVisible: boolean;
  createdAt: string;
  updatedAt: string;
  ageRange: AgeRange | null;
  /** The categories the product is in. */
  categoryIds: number[];
  /** The groups (home page sections) the product is in. */
  groupIds: number[];
}

export interface ProductListItem extends ProductBase {
  /** Place in the store, 1 = first. */
  position: number;
  totalStock: number;
  mainImage: ProductImage | null;
}

/** Measurements in cm of one size. null: not filled. */
export interface SizeMeasurement {
  sizeId: number;
  shirtLength: number | null;
  sleeveLength: number | null;
  pantsLength: number | null;
  chestWidth: number | null;
}

/** A suggestion on a product page: another product, a text, and an optional discount on it. */
export interface ProductOffer {
  id: number;
  linkedProductId: number;
  textFr: string;
  textAr: string;
  discountType: 'percent' | 'amount' | null;
  discountValue: number | null;
  linked: { id: number; name: string; sellingPrice: number; oldPrice: number | null; imagePath: string | null };
}

/** What is sent to save an offer. The order of the list is the order shown. */
export interface OfferInput {
  linkedProductId: number;
  textFr: string;
  textAr: string;
  discountType: 'percent' | 'amount' | null;
  discountValue: number | null;
}

export interface ProductDetail extends ProductBase {
  offers: ProductOffer[];
  variants: Variant[];
  images: ProductImage[];
  measurements: SizeMeasurement[];
}

export interface Page<T> {
  data: T[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
}

export interface ProductInput {
  name: string;
  /** Optional: an empty string is stored. */
  description: string;
  purchasePrice: number;
  sellingPrice: number;
  oldPrice: number | null;
  gender: Gender;
  isVisible: boolean;
  categoryIds?: number[];
  groupIds?: number[];
  offers?: OfferInput[];
}

export interface UploadLink {
  path: string;
  uploadUrl: string;
  fields: Record<string, string | number>;
}

// ─── Management side ─────────────────────────────────────────────────────────

export interface Admin {
  id: number;
  name: string;
  email: string;
  createdAt?: string;
}

export interface Wilaya {
  id: number;
  nameFr: string;
  nameAr: string;
  homeFee: number;
  deskFee: number;
}

export type DeliveryType = 'home' | 'desk';
export type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled' | 'returned';

export const ORDER_STATUSES: OrderStatus[] = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled', 'returned'];

/** Where an order can go next. The backend enforces the same table. */
export const NEXT_STATUSES: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipped', 'cancelled'],
  shipped: ['delivered', 'returned'],
  delivered: ['returned'],
  cancelled: [],
  returned: [],
};

export interface OrderItem {
  id: number;
  variantId: number | null;
  productId: number | null;
  productName: string;
  sizeName: string;
  colorName: string;
  unitPrice: number;
  unitCost: number;
  quantity: number;
  /** Image of the product in this line's color, else its main image. null: none, or the product is deleted. */
  imagePath: string | null;
}

export interface Order {
  id: number;
  customerName: string;
  phone: string;
  commune: string;
  address: string | null;
  deliveryType: DeliveryType;
  stopDeskId: string | null;
  stopDeskName: string | null;
  trackingNumber: string | null;
  subtotal: number;
  /** What a coupon took off the clothes. */
  discount: number;
  couponCode: string | null;
  deliveryFee: number;
  total: number;
  status: OrderStatus;
  note: string | null;
  deliveredAt: string | null;
  createdAt: string;
  updatedAt: string;
  wilaya: { id: number; nameFr: string; nameAr: string };
  items: OrderItem[];
  /** The coupon this order earned, to write on the card in the parcel. */
  earnedCoupon: Pick<Coupon, 'code' | 'value' | 'status'> | null;
}

export interface OrderListItem extends Omit<Order, 'items' | 'earnedCoupon'> {
  itemCount: number;
}

export type CouponStatus = 'disabled' | 'used' | 'waiting' | 'expired' | 'active';

export interface Coupon {
  id: number;
  code: string;
  value: number;
  status: CouponStatus;
  /** null: made by hand. */
  earnedOrderId: number | null;
  redeemedOrderId: number | null;
  /** null: it starts when the order that earned it is delivered. */
  expiresAt: string | null;
  createdAt: string;
}

interface CouponSum {
  count: number;
  total: number;
}

export interface CouponStats {
  used: CouponSum;
  /** Active or waiting for a delivery. */
  remaining: CouponSum;
  /** The part of `remaining` that is not delivered yet. */
  waiting: CouponSum;
}

export interface Customer {
  phone: string;
  name: string;
  wilayaId: number;
  wilayaFr: string;
  orders: number;
  delivered: number;
  spent: number;
  lastOrderAt: string;
}

export interface Transaction {
  id: number;
  type: 'income' | 'expense';
  category: string;
  amount: number;
  note: string | null;
  date: string;
}

export interface SaleLine {
  id: number;
  customerName: string;
  deliveredAt: string;
  revenue: number;
  deliveryFee: number;
  costOfGoods: number;
  profit: number;
}

export interface FinanceSummary {
  from: string | null;
  to: string | null;
  deliveredOrders: number;
  revenue: number;
  costOfGoods: number;
  grossProfit: number;
  deliveryFees: number;
  otherIncome: number;
  expenses: number;
  profit: number;
  expensesByCategory: { category: string; amount: number }[];
}

export interface StatsOverview {
  from: string;
  to: string;
  orders: number;
  revenue: number;
  averageOrder: number;
  pendingOrders: number;
  statusCounts: Record<OrderStatus, number>;
  daily: { date: string; orders: number; revenue: number }[];
  topProducts: { name: string; quantity: number; revenue: number }[];
  topWilayas: { wilayaId: number; name: string; orders: number }[];
}

export type Currency = 'DA' | 'USD' | 'EUR' | 'RMB';
export type PriceMode = 'manual' | 'percentage' | 'multiplier' | 'formula';

export interface AppSettings {
  /** New orders give a coupon. */
  couponsEarning: boolean;
  rateUsd: number;
  rateEur: number;
  rateRmb: number;
  defaultShipping: number;
  defaultOtherFees: number;
  defaultCurrency: Currency;
  defaultMode: PriceMode;
  defaultMargin: number;
  defaultMultiplier: number;
  defaultFormula: string;
}

export type NotifyEventType = 'store_opening' | 'promotion' | 'new_collection' | 'other';

export interface NotifyEvent {
  id: number;
  type: NotifyEventType;
  title: string;
  subject: string;
  message: string;
  sendAt: string;
  active: boolean;
  sentAt: string | null;
  createdAt: string;
  signups: number;
  pending: number;
  sent: number;
  failed: number;
}

export interface NotifySubscriber {
  id: number;
  email: string;
  isSubscribed: boolean;
  unsubscribedAt: string | null;
  createdAt: string;
}

export interface NotifySignup {
  id: number;
  eventId: number;
  email: string;
  status: 'pending' | 'sent' | 'failed';
  attempts: number;
  error: string | null;
  sentAt: string | null;
  createdAt: string;
}
