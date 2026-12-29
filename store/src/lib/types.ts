export const COLOR_FAMILIES = [
  "black", "white", "gray", "red", "pink", "orange",
  "yellow", "green", "blue", "purple", "brown", "beige",
] as const;
export type ColorFamily = (typeof COLOR_FAMILIES)[number];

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
  unitName: "months" | "years";
  order: number;
}

export interface ProductImage {
  id: number;
  path: string;
  colorId: number | null;
  isMain?: boolean;
}

export interface AgeRange {
  min: number;
  max: number;
  unit: "months" | "years";
}

export interface ProductBase {
  id: number;
  name: string;
  description: string;
  sellingPrice: number;
  oldPrice: number | null;
  gender: "boy" | "girl" | "unisex";
  isVisible: boolean;
  ageRange: AgeRange | null;
  createdAt: string;
  /** The categories the product is in. */
  categoryIds?: number[];
  /** The home page groups the product is in. */
  groupIds?: number[];
}

/** A kind of clothing a product can be in, used by the shop filter. */
/** A group of products chosen by the admin: a section of the home page. */
export interface Group {
  id: number;
  nameFr: string;
  nameAr: string;
}

export interface Category {
  id: number;
  nameFr: string;
  nameAr: string;
}

export interface ProductListItem extends ProductBase {
  mainImage: ProductImage | null;
  /** Total stock over all variants, filled by the list endpoint. */
  totalStock?: number;
  colors?: Pick<Color, "id" | "hex" | "family">[];
  /** Colour and size pairs with at least one piece left. */
  inStock?: { colorId: number; size: number; maxSize: number; unit: "months" | "years" }[];
}

export interface Variant {
  id: number;
  productId: number;
  stock: number;
  size: Size;
  color: Color;
}

/** Garment measurements in cm for one size. Each one is optional. */
export interface SizeMeasurement {
  sizeId: number;
  shirtLength: number | null;
  sleeveLength: number | null;
  pantsLength: number | null;
  chestWidth: number | null;
}

/** A suggestion on a product page: another product to buy with it, maybe at a discount. */
export interface ProductOffer {
  id: number;
  linkedProductId: number;
  textFr: string;
  textAr: string;
  discountType: "percent" | "amount" | null;
  discountValue: number | null;
  linked: { id: number; name: string; sellingPrice: number; oldPrice: number | null; imagePath: string | null };
}

export interface ProductDetail extends ProductBase {
  offers?: ProductOffer[];
  variants: Variant[];
  measurements: SizeMeasurement[];
  images: ProductImage[];
}

export interface Page<T> {
  data: T[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
}

export interface StockLine {
  variantId: number;
  requested: number;
  available: number;
  ok: boolean;
}

export type DeliveryType = "home" | "desk";

export interface DeliveryWilaya {
  id: number;
  nameFr: string;
  nameAr: string;
  homeFee: number | null;
  deskFee: number | null;
  /** The home fee of an order that reaches the free delivery threshold. Null when home is not offered. */
  reducedHomeFee: number | null;
}

export interface Commune {
  id: string;
  name: string;
}

export interface StopDesk {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
}

export type OrderStatus = "pending" | "confirmed" | "shipped" | "delivered" | "cancelled" | "returned";

export interface OrderTrackingItem {
  productId: number | null;
  productName: string;
  sizeName: string;
  colorName: string;
  unitPrice: number;
  oldPrice: number | null;
  quantity: number;
}

export interface OrderTracking {
  id: number;
  publicId: string;
  createdAt: string;
  status: OrderStatus;
  customerName: string;
  phone: string;
  wilaya: { id: number; nameFr: string; nameAr: string };
  commune: string;
  address: string | null;
  deliveryType: DeliveryType;
  stopDeskName: string | null;
  items: OrderTrackingItem[];
  subtotal: number;
  /** What a coupon took off the clothes. */
  discount: number;
  deliveryFee: number;
  total: number;
  trackingNumber: string | null;
  events: { status: string; label: string; at: string }[];
}
