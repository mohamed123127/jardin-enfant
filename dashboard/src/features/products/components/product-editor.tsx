'use client';

import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { Boxes, Check, CheckCircle2, DollarSign, FileText, Gift, ImageIcon, Layers, Package, Ruler, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { errorMessage } from '@/lib/api-client';
import { barcodeLabel, formatPrice } from '@/lib/format';
import { imageUrl } from '@/lib/images';
import type { Gender, ProductDetail } from '@/lib/types';
import { useAppSettings, useCategories, useColors, useGroups, useSizes } from '@/features/settings/hooks/use-settings';
import { PartialCreateError } from '../services/products.api';
import { useCreateFullProduct, useSaveProductChanges } from '../hooks/use-products';
import { clearProductDraft, saveProductDraft, type ProductDraft } from '../services/product-draft';
import { DraftImages, type DraftImage } from './draft-images';
import { DraftVariants, type DraftVariant } from './draft-variants';
import { DraftMeasurements, isDressCategory, measuresOf, measuresValid, measurementsToSave, type DraftMeasures } from './draft-measurements';
import { DraftOffers, offersOf, offersProblem, offersToSave, type DraftOffer } from './draft-offers';
import { EMPTY_PRICING, PricingSection, pricingFromSettings, purchasePriceOf, type PricingState } from './pricing-section';

type Section = 'basic' | 'media' | 'pricing' | 'variants' | 'measures' | 'offers';

/** The editor puts its close handler here. Escape and the backdrop of the modal call it. */
export type CloseGuard = MutableRefObject<(() => void) | null>;

/** A saved draft with preview URLs already made for its images. */
export interface RestoredDraft {
  draft: ProductDraft;
  images: DraftImage[];
}

interface Props {
  closeRef: CloseGuard;
  /** New product only: the draft this form starts from. */
  restored?: RestoredDraft;
  /** The stored draft is gone: start the form empty. */
  onDiscardDraft?: () => void;
  /** The saved product to edit. Leave it out to create a new one. */
  product?: ProductDetail;
  onClose: () => void;
  /** Creating: the product exists but a later step failed. The modal reopens it for editing. */
  onPartial: (id: number, message: string) => void;
  /** Editing: a step failed half way. The modal reloads the editor from what is really saved. */
  onFailed?: (message: string) => void;
  /** A message shown above the form, such as what failed in the previous save. */
  notice?: string | null;
}

/** What the pricing tool starts from for a saved product: its purchase price as the cost, in DA. */
const pricingOf = (p: ProductDetail): PricingState => ({
  ...EMPTY_PRICING,
  costAmount: String(p.purchasePrice),
  sellingPrice: String(p.sellingPrice),
  oldPrice: p.oldPrice != null ? String(p.oldPrice) : '',
});

const field =
  'w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E5E9EA] text-slate-800 text-sm placeholder:text-slate-400 focus:outline-none focus:border-[#1757DD] focus:ring-2 focus:ring-[#1757DD]/15 transition-all';

export function ProductEditor({ closeRef, restored: restoredDraft, onDiscardDraft, product, onClose, onPartial, onFailed, notice }: Props) {
  const { data: colors = [] } = useColors();
  const { data: sizes = [] } = useSizes();
  const { data: categories = [] } = useCategories();
  const { data: groups = [] } = useGroups();
  const { data: settings } = useAppSettings();
  const create = useCreateFullProduct();
  const save = useSaveProductChanges();
  const isPending = create.isPending || save.isPending;

  const restored = product ? undefined : restoredDraft;
  const [section, setSection] = useState<Section>('basic');
  const [name, setName] = useState(product?.name ?? restored?.draft.name ?? '');
  const [description, setDescription] = useState(product?.description ?? restored?.draft.description ?? '');
  const [gender, setGender] = useState<Gender>(product?.gender ?? restored?.draft.gender ?? 'unisex');
  const [categoryIds, setCategoryIds] = useState<number[]>(product?.categoryIds ?? restored?.draft.categoryIds ?? []);
  const [groupIds, setGroupIds] = useState<number[]>(product?.groupIds ?? restored?.draft.groupIds ?? []);
  const [isVisible, setIsVisible] = useState(product?.isVisible ?? restored?.draft.isVisible ?? true);
  // A new product starts from the shared defaults, which can arrive after the form opens: until the admin types, the form follows them.
  const defaults = product ? undefined : settings;
  const [pricingEdit, setPricingEdit] = useState<PricingState | null>(restored?.draft.pricing ?? null);
  const pricing = pricingEdit ?? (product ? pricingOf(product) : defaults ? pricingFromSettings(defaults) : EMPTY_PRICING);
  const [measures, setMeasures] = useState<DraftMeasures>(() => restored?.draft.measures ?? measuresOf(product?.measurements ?? []));
  const [offers, setOffers] = useState<DraftOffer[]>(() => restored?.draft.offers ?? offersOf(product?.offers ?? []));
  const [variants, setVariants] = useState<DraftVariant[]>(
    () =>
      product?.variants.map((v) => ({
        id: v.id,
        barcode: v.barcode,
        sizeId: v.size.id,
        colorId: v.color.id,
        stock: v.stock,
      })) ?? restored?.draft.variants ?? [],
  );
  const [images, setImages] = useState<DraftImage[]>(
    () =>
      product?.images.map((i) => ({
        key: `saved-${i.id}`,
        id: i.id,
        preview: imageUrl(i.path, 400) ?? '',
        colorId: i.colorId,
        isMain: Boolean(i.isMain),
      })) ?? restored?.images ?? [],
  );
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);

  // Preview URLs belong to the editor, not to the images section, which comes and goes. Freed once the editor is really gone (not on a dev-mode remount).
  const latestImages = useRef(images);
  const mounted = useRef(false);
  useEffect(() => {
    latestImages.current = images;
  }, [images]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      setTimeout(() => {
        if (!mounted.current) latestImages.current.forEach((i) => i.file && URL.revokeObjectURL(i.preview));
      });
    };
  }, []);

  // A new product with changes asks before it closes. Compared with what the form started from.
  const formKey = JSON.stringify([name, description, gender, categoryIds, groupIds, isVisible, pricingEdit, measures, offers, variants, images.map((i) => [i.key, i.colorId, i.isMain])]);
  const [startKey] = useState(formKey);
  const dirty = !product && formKey !== startKey;
  const [confirming, setConfirming] = useState(false);
  const [draftBusy, setDraftBusy] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);

  const requestClose = () => {
    if (confirming) setConfirming(false);
    else if (dirty && !isPending) setConfirming(true);
    else onClose();
  };
  useEffect(() => {
    closeRef.current = requestClose;
    return () => {
      closeRef.current = null;
    };
  });

  const keepDraft = async () => {
    setDraftBusy(true);
    setDraftError(null);
    const saved = await saveProductDraft({
      name,
      description,
      gender,
      categoryIds,
      groupIds,
      isVisible,
      pricing: pricingEdit,
      measures,
      offers,
      variants,
      images: images.flatMap((i) => (i.file ? [{ key: i.key, file: i.file, name: i.file.name, type: i.file.type, colorId: i.colorId, isMain: i.isMain }] : [])),
    });
    setDraftBusy(false);
    if (saved) onClose();
    else setDraftError('This browser could not store the draft. Keep editing, or discard the changes.');
  };

  const discardChanges = async () => {
    setDraftBusy(true);
    await clearProductDraft();
    onClose();
  };

  const discardDraft = async () => {
    await clearProductDraft();
    onDiscardDraft?.();
  };

  const purchasePrice = purchasePriceOf(pricing);
  const sellingPrice = Math.round(Number(pricing.sellingPrice) || 0);
  const oldPrice = pricing.oldPrice === '' ? null : Math.round(Number(pricing.oldPrice));
  const totalStock = variants.reduce((sum, v) => sum + v.stock, 0);

  const variantColorIds = new Set(variants.map((v) => v.colorId));
  const sizeIds = [...new Set(variants.map((v) => v.sizeId))];

  const imageColors = variantColorIds.size > 0 ? colors.filter((c) => variantColorIds.has(c.id)) : colors;

  // What is still missing, shown as a check next to each section.
  const problems: Partial<Record<Section, string>> = {};
  if (!name.trim()) problems.basic = 'Name is required';
  if (!measuresValid(measures, sizeIds)) problems.measures = 'Measurements are whole numbers of cm, from 1 to 300';
  const offersError = offersProblem(offers, product?.id);
  if (offersError) problems.offers = offersError;
  if (sellingPrice <= 0) problems.pricing = 'Selling price is required';
  else if (oldPrice != null && oldPrice <= sellingPrice) problems.pricing = 'Old price must be higher than the selling price';

  const submit = async () => {
    setError(null);
    const first = (Object.keys(problems) as Section[])[0];
    if (first) {
      setSection(first);
      setError(problems[first] ?? null);
      return;
    }
    const fields = { name: name.trim(), description: description.trim(), purchasePrice, sellingPrice, oldPrice, gender, isVisible, categoryIds, groupIds, offers: offersToSave(offers) };
    const measurements = measurementsToSave(measures, sizeIds);
    const removed = product
      ? product.variants.filter((o) => !variants.some((v) => v.id === o.id)).length
      : 0;
    if (removed > 0 && !confirm(`Delete ${removed} variant${removed > 1 ? 's' : ''}? Their stock is lost.`)) return;
    try {
      if (product) {
        await save.mutateAsync({
          original: product,
          draft: {
            product: fields,
            variants,
            images: images.map(({ id, file, colorId, isMain }) => ({ id, file, colorId, isMain })),
            measurements,
          },
          onProgress: setProgress,
        });
      } else {
        await create.mutateAsync({
          draft: {
            product: fields,
            variants,
            images: images.flatMap(({ file, colorId, isMain }) => (file ? [{ file, colorId, isMain }] : [])),
            measurements,
          },
          onProgress: setProgress,
        });
      }
      if (!product) await clearProductDraft();
      onClose();
    } catch (err) {
      // A new product that reached the backend no longer needs its draft, even if a later step failed.
      if (!product && err instanceof PartialCreateError) await clearProductDraft();
      if (err instanceof PartialCreateError) {
        if (product) onFailed?.(err.message);
        else onPartial(err.productId, err.message);
      } else setError(errorMessage(err));
    } finally {
      setProgress(null);
    }
  };

  const sections: { id: Section; label: string; icon: typeof FileText; done: boolean }[] = [
    { id: 'basic', label: 'Basic Info', icon: FileText, done: !problems.basic },
    { id: 'media', label: 'Media & Images', icon: ImageIcon, done: images.length > 0 },
    { id: 'pricing', label: 'Pricing & Margin', icon: DollarSign, done: !problems.pricing },
    { id: 'variants', label: 'Variants & Stock', icon: Layers, done: variants.length > 0 },
    { id: 'measures', label: 'Measurements', icon: Ruler, done: !problems.measures && measurementsToSave(measures, sizeIds).length > 0 },
    { id: 'offers', label: 'Offers', icon: Gift, done: !problems.offers && offers.length > 0 },
  ];

  return (
    <>
      <div className="px-6 py-5 border-b border-[#E5E9EA] flex items-center justify-between">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#1757DD] border border-blue-100 flex items-center justify-center">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 tracking-tight leading-snug">
              {product ? `Edit Product #${product.id}` : 'Add New Product'}
            </h2>
            <p className="text-xs text-slate-500">
              {product
                ? `Barcode ${barcodeLabel(product.barcode)} · Change anything, then save. Everything is saved together.`
                : 'Details, photos, pricing and the size × color variants. Everything is saved together.'}
            </p>
          </div>
        </div>
        <button type="button" onClick={requestClose} className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer" title="Close">
          <X className="w-5 h-5" />
        </button>
      </div>

      {restored && (
        <div className="mx-6 mt-4 p-3.5 rounded-2xl bg-blue-50 border border-blue-200 text-[#1757DD] text-xs font-medium flex items-center justify-between gap-3">
          <span>Draft restored</span>
          <Button type="button" variant="outline" size="sm" onClick={discardDraft} disabled={isPending}>Discard draft</Button>
        </div>
      )}
      {notice && (
        <div className="mx-6 mt-4 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 text-xs font-medium">{notice}</div>
      )}
      {error && (
        <div className="mx-6 mt-4 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 text-xs font-medium">{error}</div>
      )}

      <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6 bg-slate-50/40 min-h-[480px]">
        <div className="md:col-span-3 space-y-1.5">
          <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider px-3 mb-2">Sections</p>
          {sections.map(({ id, label, icon: Icon, done }) => (
            <button key={id} type="button" onClick={() => setSection(id)}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold text-left cursor-pointer transition-all ${section === id ? 'bg-white text-[#1757DD] border border-blue-200/90 shadow-sm' : 'text-slate-600 hover:bg-white/80 border border-transparent'}`}>
              <span className="flex items-center gap-2.5">
                <Icon className={`w-4 h-4 ${section === id ? 'text-[#1757DD]' : 'text-slate-400'}`} />
                {label}
              </span>
              {done && <CheckCircle2 className="w-3.5 h-3.5 text-[#1757DD]" />}
            </button>
          ))}
        </div>

        <div className="md:col-span-9">
          <div className="rounded-2xl border border-[#E5E9EA] bg-white p-6 shadow-sm min-h-[440px]">
            {section === 'basic' && (
              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Product name <span className="text-rose-500">*</span></label>
                  <input type="text" maxLength={200} placeholder="e.g. Ensemble 2 pièces Marine" value={name} onChange={(e) => setName(e.target.value)} className={field} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Description <span className="font-normal text-slate-400">(optional)</span></label>
                  <textarea rows={4} placeholder="Material, fit, care…" value={description} onChange={(e) => setDescription(e.target.value)} className={`${field} resize-none`} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Gender</label>
                    <select value={gender} onChange={(e) => setGender(e.target.value as Gender)} className={field}>
                      <option value="boy">Boy</option>
                      <option value="girl">Girl</option>
                      <option value="unisex">Unisex</option>
                    </select>
                  </div>
                  <label className="flex items-center gap-2 py-2.5 text-sm text-slate-700 cursor-pointer">
                    <input type="checkbox" checked={isVisible} onChange={(e) => setIsVisible(e.target.checked)} className="w-4 h-4 accent-[#1757DD]" />
                    Visible in the store
                  </label>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Categories <span className="font-normal text-slate-400">(used by the store filter)</span></label>
                  {categories.length === 0 ? (
                    <p className="text-xs text-slate-400">No category yet. Create some in Settings → Categories.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {categories.map((c) => {
                        const on = categoryIds.includes(c.id);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            aria-pressed={on}
                            onClick={() => setCategoryIds(on ? categoryIds.filter((id) => id !== c.id) : [...categoryIds, c.id])}
                            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${on ? 'bg-[#1757DD] border-[#1757DD] text-white' : 'bg-white border-[#E5E9EA] text-slate-600 hover:border-[#1757DD]'}`}
                          >
                            {c.nameFr}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Home groups <span className="font-normal text-slate-400">(each group is a section of the home page)</span></label>
                  {groups.length === 0 ? (
                    <p className="text-xs text-slate-400">No group yet. Create some in Settings → Home groups.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {groups.map((c) => {
                        const on = groupIds.includes(c.id);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            aria-pressed={on}
                            onClick={() => setGroupIds(on ? groupIds.filter((id) => id !== c.id) : [...groupIds, c.id])}
                            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${on ? 'bg-[#1757DD] border-[#1757DD] text-white' : 'bg-white border-[#E5E9EA] text-slate-600 hover:border-[#1757DD]'}`}
                          >
                            {c.nameFr}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                {!product && (
                  <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-100">
                    The 9-digit product barcode and the 12-digit variant barcodes are generated automatically when the product is saved.
                  </p>
                )}
              </div>
            )}

            {section === 'media' && <DraftImages colors={imageColors} images={images} onChange={setImages} />}
            {section === 'pricing' && <PricingSection key={defaults ? 'defaults' : 'none'} state={pricing} onChange={setPricingEdit} defaults={defaults} />}
            {section === 'variants' && <DraftVariants colors={colors} sizes={sizes} variants={variants} onChange={setVariants} />}
            {section === 'offers' && <DraftOffers offers={offers} onChange={setOffers} ownId={product?.id} />}
            {section === 'measures' && <DraftMeasurements sizes={sizes} sizeIds={sizeIds} measures={measures} onChange={setMeasures} isDress={categories.some((c) => categoryIds.includes(c.id) && isDressCategory(c))} />}
          </div>
        </div>
      </div>

      <div className="px-6 py-4 border-t border-[#E5E9EA] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-xs text-slate-500 font-medium">
          <span className="flex items-center gap-1"><Boxes className="w-3.5 h-3.5" /> <strong className="text-[#1757DD]">{totalStock}</strong> units in {variants.length} variants</span>
          <span className="px-3 py-1 rounded-lg bg-blue-50 text-[#1757DD] border border-blue-200/80 font-bold">
            Retail: {formatPrice(totalStock * sellingPrice)}
          </span>
        </div>
        <div className="flex items-center gap-3">
          {progress && <span className="text-xs text-slate-500">{progress}</span>}
          <button type="button" onClick={requestClose} disabled={isPending} className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-50 text-sm font-semibold cursor-pointer disabled:opacity-50">
            Cancel
          </button>
          <button type="button" onClick={submit} disabled={isPending}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1757DD] hover:bg-[#1348BE] text-white text-sm font-bold shadow-sm disabled:opacity-50 cursor-pointer">
            <Check className="w-4 h-4" />
            {isPending ? 'Saving…' : product ? 'Save changes' : 'Create product'}
          </button>
        </div>
      </div>

      {confirming && (
        <Modal title="Close without saving?" subtitle="This product has changes that are not saved." onClose={() => setConfirming(false)} maxWidth="max-w-md">
          {draftError && <p className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs font-medium">{draftError}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setConfirming(false)} disabled={draftBusy}>Keep editing</Button>
            <Button type="button" onClick={keepDraft} isLoading={draftBusy}>Keep draft</Button>
            <Button type="button" variant="destructive" onClick={discardChanges} disabled={draftBusy}>Discard changes</Button>
          </div>
        </Modal>
      )}
    </>
  );
}
