'use client';

import { useEffect, useRef, useState } from 'react';
import { useScrollLock } from '@/components/ui/modal';
import { ProductEditor, type CloseGuard, type RestoredDraft } from './product-editor';
import { useProduct } from '../hooks/use-products';
import { draftImagesOf, loadProductDraft } from '../services/product-draft';

/** The Add new product form. It opens from the draft left in this browser, if there is one. */
function NewProductEditor({
  closeRef,
  onClose,
  onPartial,
  notice,
}: {
  closeRef: CloseGuard;
  onClose: () => void;
  onPartial: (id: number, message: string) => void;
  notice: string | null;
}) {
  const [loaded, setLoaded] = useState<{ restored?: RestoredDraft; attempt: number } | null>(null);

  useEffect(() => {
    let live = true;
    loadProductDraft().then((draft) => {
      if (live) setLoaded({ restored: draft ? { draft, images: draftImagesOf(draft) } : undefined, attempt: 0 });
    });
    return () => {
      live = false;
    };
  }, []);

  if (!loaded) return <p className="text-xs text-slate-400 py-24 text-center">Loading…</p>;
  return (
    <ProductEditor
      key={loaded.attempt}
      closeRef={closeRef}
      restored={loaded.restored}
      // The editor already deleted the stored draft. A new key starts the form empty.
      onDiscardDraft={() => setLoaded({ attempt: loaded.attempt + 1 })}
      notice={notice}
      onClose={onClose}
      onPartial={onPartial}
    />
  );
}

interface Props {
  isOpen: boolean;
  /** null creates a new product. */
  productId: number | null;
  onClose: () => void;
}

export function ProductModal({ isOpen, productId, onClose }: Props) {
  // A new product that was saved but whose variants or images failed reopens here, to finish the job.
  const [created, setCreated] = useState<{ id: number; message: string } | null>(null);
  // A failed edit reloads the editor from what is really saved, with the reason on top.
  const [failure, setFailure] = useState<{ message: string; version: number } | null>(null);
  const currentId = productId ?? created?.id ?? null;
  const { data: product, isLoading, refetch } = useProduct(isOpen ? currentId : null);

  // The open editor decides whether closing needs a question first.
  const closeRef = useRef<(() => void) | null>(null);
  const close = () => {
    setCreated(null);
    setFailure(null);
    onClose();
  };
  const requestClose = () => (closeRef.current ? closeRef.current() : close());

  useScrollLock(isOpen);
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && requestClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!isOpen) return null;

  const notice = failure?.message
    ? `The last save stopped part way: ${failure.message}. What you see is what is saved now.`
    : created
      ? `The product was created, but a step failed: ${created.message}. Finish the variants and images below.`
      : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-md flex items-start justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={(e) => e.target === e.currentTarget && requestClose()}
    >
      <div className="w-full max-w-5xl my-auto bg-white rounded-3xl border border-[#E5E9EA] shadow-2xl overflow-hidden">
        {currentId && (isLoading || !product) ? (
          <p className="text-xs text-slate-400 py-24 text-center">Loading product…</p>
        ) : currentId ? (
          <ProductEditor
            // A new key rebuilds the editor, so it starts again from the saved product.
            key={`${currentId}-${failure?.version ?? 0}-${product?.updatedAt ?? ''}`}
            closeRef={closeRef}
            product={product}
            notice={notice}
            onClose={close}
            onPartial={(id, message) => setCreated({ id, message })}
            onFailed={async (message) => {
              await refetch();
              setFailure((f) => ({ message, version: (f?.version ?? 0) + 1 }));
            }}
          />
        ) : (
          <NewProductEditor closeRef={closeRef} notice={notice} onClose={close} onPartial={(id, message) => setCreated({ id, message })} />
        )}
      </div>
    </div>
  );
}
