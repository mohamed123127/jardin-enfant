'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ImageIcon } from 'lucide-react';
import { imageUrl } from '@/lib/images';

const ZOOM = 4;
const GAP = 8;

/**
 * A small product image. Hovering it shows the same image at 4 times its size, in a
 * floating preview on the page body, so no modal or scroll area can clip it. The
 * preview stays inside the viewport. No image path: a neutral placeholder, no preview.
 */
export function ProductThumb({ path }: { path: string | null | undefined }) {
  const [rect, setRect] = useState<DOMRect | null>(null);
  const small = path ? imageUrl(path, 120) : null;
  const large = path ? imageUrl(path, 400) : null;

  // The preview is placed from the thumb's position at hover time: drop it if the page moves.
  useEffect(() => {
    if (!rect) return;
    const hide = () => setRect(null);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    return () => {
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
    };
  }, [rect]);

  let preview: React.ReactNode = null;
  if (rect && large) {
    const size = rect.width * ZOOM;
    const room = (n: number, max: number) => Math.min(Math.max(n, GAP), Math.max(max - size - GAP, GAP));
    const right = rect.right + GAP;
    const left = right + size + GAP <= window.innerWidth ? right : rect.left - GAP - size;
    preview = createPortal(
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={large}
        alt=""
        style={{
          left: room(left, window.innerWidth),
          top: room(rect.top + rect.height / 2 - size / 2, window.innerHeight),
          width: size,
          height: size,
        }}
        className="fixed z-[100] pointer-events-none rounded-2xl object-cover bg-white border border-[#E5E9EA] shadow-2xl"
      />,
      document.body,
    );
  }

  return (
    <div
      className="w-11 h-11 rounded-xl bg-slate-100 border border-[#E5E9EA] overflow-hidden flex items-center justify-center shrink-0"
      onMouseEnter={(e) => small && setRect(e.currentTarget.getBoundingClientRect())}
      onMouseLeave={() => setRect(null)}
    >
      {small ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={small} alt="" className="w-full h-full object-cover" />
      ) : (
        <ImageIcon className="w-4 h-4 text-slate-300" />
      )}
      {preview}
    </div>
  );
}
