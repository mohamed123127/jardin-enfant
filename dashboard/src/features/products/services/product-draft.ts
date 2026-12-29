import type { Gender } from '@/lib/types';
import type { DraftImage } from '../components/draft-images';
import type { DraftOffer } from '../components/draft-offers';
import type { DraftMeasures } from '../components/draft-measurements';
import type { PricingState } from '../components/pricing-section';
import type { DraftVariant } from '../components/draft-variants';

/** The whole new-product form, as kept in IndexedDB. Image files are stored as Blobs. */
export interface ProductDraft {
  name: string;
  description: string;
  gender: Gender;
  isVisible: boolean;
  categoryIds?: number[];
  groupIds?: number[];
  offers?: DraftOffer[];
  /** null: the admin never touched pricing, so it follows the shared defaults. */
  pricing: PricingState | null;
  measures: DraftMeasures;
  variants: DraftVariant[];
  images: { key: string; file: Blob; name: string; type: string; colorId: number | null; isMain: boolean }[];
}

const DB_NAME = 'jardin-dashboard';
const STORE = 'drafts';
/** One slot, for a new product only. */
const SLOT = 'new-product';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('IndexedDB is blocked'));
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

const isDraft = (v: unknown): v is ProductDraft => {
  const d = v as Partial<ProductDraft> | null;
  return (
    d != null &&
    typeof d.name === 'string' &&
    typeof d.description === 'string' &&
    typeof d.isVisible === 'boolean' &&
    Array.isArray(d.variants) &&
    Array.isArray(d.images) &&
    d.images.every((i) => i.file instanceof Blob) &&
    typeof d.measures === 'object' &&
    d.measures != null
  );
};

/** Returns null when there is no draft, or storage is unavailable. */
export async function loadProductDraft(): Promise<ProductDraft | null> {
  try {
    const found = await run('readonly', (s) => s.get(SLOT));
    return isDraft(found) ? found : null;
  } catch {
    return null;
  }
}

/** Returns false when the draft could not be stored. */
export async function saveProductDraft(draft: ProductDraft): Promise<boolean> {
  try {
    await run('readwrite', (s) => s.put(draft, SLOT));
    return true;
  } catch {
    return false;
  }
}

export async function clearProductDraft(): Promise<void> {
  try {
    await run('readwrite', (s) => s.delete(SLOT));
  } catch {
    // Nothing to clear when storage is unavailable.
  }
}

/** Files of a draft back into form images, with fresh preview URLs. */
export const draftImagesOf = (draft: ProductDraft): DraftImage[] =>
  draft.images.map(({ key, file, name, type, colorId, isMain }) => {
    const restored = new File([file], name, { type: type || file.type });
    return { key, file: restored, preview: URL.createObjectURL(restored), colorId, isMain };
  });
