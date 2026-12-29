import { apiClient, errorMessage } from '@/lib/api-client';
import type {
  Page,
  ProductDetail,
  ProductImage,
  ProductInput,
  ProductListItem,
  SizeMeasurement,
  UploadLink,
  Variant,
} from '@/lib/types';

/** Filters and order of the product list. An empty value means no filter. */
export interface ProductFilters {
  q?: string;
  categoryId?: number;
  gender?: 'boy' | 'girl' | 'unisex';
  visible?: boolean;
  stock?: 'in' | 'out';
  promo?: boolean;
  sort?: 'position' | 'newest' | 'oldest' | 'price_asc' | 'price_desc' | 'name_asc' | 'name_desc';
}

export const productsApi = {
  list: async (page: number, pageSize: number, filters: ProductFilters = {}) =>
    (await apiClient.get<Page<ProductListItem>>('/products', { params: { page, pageSize, ...filters } })).data,

  move: async (id: number, position: number) =>
    (await apiClient.patch<{ id: number; position: number }>(`/products/${id}/position`, { position })).data,

  get: async (id: number) => (await apiClient.get<ProductDetail>(`/products/${id}`)).data,

  create: async (data: Partial<ProductInput>) =>
    (await apiClient.post<ProductDetail>('/products', data)).data,

  update: async (id: number, data: Partial<ProductInput> & { measurements?: SizeMeasurement[] }) =>
    (await apiClient.patch<ProductDetail>(`/products/${id}`, data)).data,

  remove: async (id: number) => {
    await apiClient.delete(`/products/${id}`);
  },

  // ─── Variants ──────────────────────────────────────────────────────────
  addVariant: async (productId: number, data: { sizeId: number; colorId: number; stock: number }) =>
    (await apiClient.post<Variant>(`/products/${productId}/variants`, data)).data,

  setStock: async (productId: number, variantId: number, stock: number) =>
    (await apiClient.patch<Variant>(`/products/${productId}/variants/${variantId}`, { stock })).data,

  removeVariant: async (productId: number, variantId: number) => {
    await apiClient.delete(`/products/${productId}/variants/${variantId}`);
  },

  // ─── Images ────────────────────────────────────────────────────────────
  /**
   * Three steps: ask the backend for a signed upload link, send the file
   * straight to Cloudinary, then register the image on the product.
   */
  uploadImage: async (
    productId: number,
    file: File,
    colorId: number | null,
    isMain: boolean,
  ) => {
    const link = (await apiClient.post<UploadLink>(`/products/${productId}/images/upload-link`)).data;
    const form = new FormData();
    for (const [key, value] of Object.entries(link.fields)) form.append(key, String(value));
    form.append('file', file);
    const res = await fetch(link.uploadUrl, { method: 'POST', body: form });
    if (!res.ok) throw new Error('Image upload to the image store failed');
    return (
      await apiClient.post<ProductImage>(`/products/${productId}/images`, {
        path: link.path,
        colorId,
        isMain,
      })
    ).data;
  },

  updateImage: async (
    productId: number,
    imageId: number,
    data: { colorId?: number | null; isMain?: boolean },
  ) => (await apiClient.patch<ProductImage>(`/products/${productId}/images/${imageId}`, data)).data,

  /** `imageIds` is every image of the product, in the order to show. */
  setImageOrder: async (productId: number, imageIds: number[]) =>
    (await apiClient.put<ProductImage[]>(`/products/${productId}/images/order`, { imageIds })).data,

  removeImage: async (productId: number, imageId: number) => {
    await apiClient.delete(`/products/${productId}/images/${imageId}`);
  },
};

export interface NewProductDraft {
  product: Partial<ProductInput>;
  variants: { sizeId: number; colorId: number; stock: number }[];
  images: { file: File; colorId: number | null; isMain: boolean }[];
  /** Only for sizes of `variants`. */
  measurements: SizeMeasurement[];
}

export interface ProductChanges {
  product: Partial<ProductInput>;
  variants: { id?: number; sizeId: number; colorId: number; stock: number }[];
  images: { id?: number; file?: File; colorId: number | null; isMain: boolean }[];
  /** Only for sizes of `variants`. */
  measurements: SizeMeasurement[];
}

const sortedMeasures = (list: SizeMeasurement[]) =>
  [...list]
    .map((m) => ({ sizeId: m.sizeId, shirtLength: m.shirtLength, sleeveLength: m.sleeveLength, pantsLength: m.pantsLength, chestWidth: m.chestWidth }))
    .sort((a, b) => a.sizeId - b.sizeId);

/** A failed step after the product exists: the product is kept so the rest can be finished by editing. */
export class PartialCreateError extends Error {
  constructor(
    readonly productId: number,
    message: string,
  ) {
    super(message);
  }
}

/**
 * Creates a product with its variants and images. The backend has one endpoint
 * per step, so the order is: product, variants one by one (each takes the next
 * barcode number), then images (a file goes to the image store first).
 */
export async function createFullProduct(
  draft: NewProductDraft,
  onProgress: (message: string) => void,
) {
  onProgress('Creating product…');
  const product = await productsApi.create(draft.product);
  try {
    for (const [i, v] of draft.variants.entries()) {
      onProgress(`Adding variants ${i + 1}/${draft.variants.length}…`);
      await productsApi.addVariant(product.id, v);
    }
    // The product has no variants when it is created, so the backend only takes measurements now.
    if (draft.measurements.length > 0) {
      onProgress('Saving measurements…');
      await productsApi.update(product.id, { measurements: draft.measurements });
    }
    const imageIds: number[] = [];
    for (const [i, img] of draft.images.entries()) {
      onProgress(`Uploading images ${i + 1}/${draft.images.length}…`);
      imageIds.push((await productsApi.uploadImage(product.id, img.file, img.colorId, img.isMain)).id);
    }
    // The files went up in the admin's order, so the backend already has it. Say it anyway: the order does not rest on upload timing.
    if (imageIds.length > 1) {
      onProgress('Saving image order…');
      await productsApi.setImageOrder(product.id, imageIds);
    }
  } catch (err) {
    throw new PartialCreateError(product.id, errorMessage(err));
  }
  return product;
}

/**
 * Saves an edited product by comparing the editor with what is stored, and
 * sending only the difference. Removals go first: they free room under the
 * 999-variant limit and clear the way for a size in another unit.
 */
export async function saveProductChanges(
  original: ProductDetail,
  draft: ProductChanges,
  onProgress: (message: string) => void,
) {
  const id = original.id;
  try {
    onProgress('Saving details…');
    await productsApi.update(id, draft.product);

    const keptVariants = new Set(draft.variants.flatMap((v) => (v.id ? [v.id] : [])));
    for (const v of original.variants.filter((v) => !keptVariants.has(v.id))) {
      onProgress('Removing variants…');
      await productsApi.removeVariant(id, v.id);
    }
    for (const v of draft.variants) {
      const before = v.id ? original.variants.find((o) => o.id === v.id) : undefined;
      if (before && before.stock !== v.stock) {
        onProgress('Updating stock…');
        await productsApi.setStock(id, before.id, v.stock);
      }
    }
    const added = draft.variants.filter((v) => !v.id);
    for (const [i, v] of added.entries()) {
      onProgress(`Adding variants ${i + 1}/${added.length}…`);
      await productsApi.addVariant(id, { sizeId: v.sizeId, colorId: v.colorId, stock: v.stock });
    }

    // After the variants: a size needs a variant to have measurements, and a size without one loses them.
    if (JSON.stringify(sortedMeasures(draft.measurements)) !== JSON.stringify(sortedMeasures(original.measurements))) {
      onProgress('Saving measurements…');
      await productsApi.update(id, { measurements: draft.measurements });
    }

    const keptImages = new Set(draft.images.flatMap((i) => (i.id ? [i.id] : [])));
    for (const img of original.images.filter((i) => !keptImages.has(i.id))) {
      onProgress('Removing images…');
      await productsApi.removeImage(id, img.id);
    }
    for (const img of draft.images) {
      const before = img.id ? original.images.find((o) => o.id === img.id) : undefined;
      if (!before) continue;
      const patch: { colorId?: number | null; isMain?: boolean } = {};
      if (before.colorId !== img.colorId) patch.colorId = img.colorId;
      // Only "make main" is sent: choosing a main image already demotes the old one.
      if (img.isMain && !before.isMain) patch.isMain = true;
      if (Object.keys(patch).length > 0) {
        onProgress('Updating images…');
        await productsApi.updateImage(id, before.id, patch);
      }
    }
    const uploads = draft.images.filter((i) => !i.id && i.file);
    const uploadedIds: number[] = [];
    for (const [i, img] of uploads.entries()) {
      onProgress(`Uploading images ${i + 1}/${uploads.length}…`);
      uploadedIds.push((await productsApi.uploadImage(id, img.file!, img.colorId, img.isMain)).id);
    }

    // The backend now holds the kept images in their old order, then the new ones. Send the order only if the admin's differs.
    const wanted = draft.images.map((i) => i.id ?? uploadedIds[uploads.indexOf(i)]);
    const stored = [...original.images.filter((i) => keptImages.has(i.id)).map((i) => i.id), ...uploadedIds];
    if (wanted.length > 1 && wanted.join() !== stored.join()) {
      onProgress('Saving image order…');
      await productsApi.setImageOrder(id, wanted);
    }
  } catch (err) {
    throw new PartialCreateError(id, errorMessage(err));
  }
}
