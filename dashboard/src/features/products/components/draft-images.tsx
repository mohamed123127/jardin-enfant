'use client';

import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Star, Trash2, UploadCloud } from 'lucide-react';
import type { Color } from '@/lib/types';

export interface DraftImage {
  key: string;
  /** Set for an image that is already saved. */
  id?: number;
  /** Set for a new image, uploaded when the product is saved. */
  file?: File;
  preview: string;
  colorId: number | null;
  isMain: boolean;
}

/** New images are uploaded when the product is saved. The order of this list is the order of the gallery. */
export function DraftImages({
  colors,
  images,
  onChange,
}: {
  colors: Color[];
  images: DraftImage[];
  onChange: (next: DraftImage[]) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  // The editor owns the preview object URLs: it frees them when the form goes away.
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [overKey, setOverKey] = useState<string | null>(null);

  const addFiles = (files: FileList | File[]) => {
    const picked = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (picked.length === 0) return;
    const hasMain = images.some((i) => i.isMain);
    onChange([
      ...images,
      ...picked.map((file, i) => ({
        key: crypto.randomUUID(),
        file,
        preview: URL.createObjectURL(file),
        colorId: null,
        isMain: !hasMain && i === 0,
      })),
    ]);
    if (fileInput.current) fileInput.current.value = '';
  };

  const remove = (key: string) => {
    const gone = images.find((i) => i.key === key);
    if (gone?.file) URL.revokeObjectURL(gone.preview);
    const rest = images.filter((i) => i.key !== key);
    // The main image went away: the first one left takes over.
    if (gone?.isMain && rest.length > 0) rest[0] = { ...rest[0], isMain: true };
    onChange(rest);
  };

  const move = (key: string, to: number) => {
    const from = images.findIndex((i) => i.key === key);
    if (from < 0 || to < 0 || to >= images.length || to === from) return;
    const next = [...images];
    next.splice(to, 0, next.splice(from, 1)[0]);
    onChange(next);
  };

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); addFiles(e.dataTransfer.files); }}
        onClick={() => fileInput.current?.click()}
        className={`flex flex-col items-center justify-center gap-2 py-10 rounded-2xl border-2 border-dashed cursor-pointer transition-colors ${dragOver ? 'border-[#1757DD] bg-blue-50' : 'border-[#E5E9EA] bg-slate-50 hover:border-[#1757DD]/50'}`}
      >
        <UploadCloud className="w-7 h-7 text-[#1757DD]" />
        <p className="text-xs font-semibold text-slate-700">Drop images here or click to browse</p>
        <p className="text-[11px] text-slate-400">The first one becomes the main image. Assign a color to each photo. Drag a photo, or use the arrows, to set the order.</p>
        <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={(e) => e.target.files && addFiles(e.target.files)} />
      </div>

      {images.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {images.map((img, index) => (
            <div
              key={img.key}
              draggable
              onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', img.key); setDragKey(img.key); }}
              onDragOver={(e) => { if (dragKey) { e.preventDefault(); setOverKey(img.key); } }}
              onDrop={(e) => { e.preventDefault(); if (dragKey) move(dragKey, index); setDragKey(null); setOverKey(null); }}
              onDragEnd={() => { setDragKey(null); setOverKey(null); }}
              className={`rounded-2xl border overflow-hidden bg-white ${overKey === img.key && dragKey !== img.key ? 'border-[#1757DD] ring-2 ring-[#1757DD]/20' : 'border-[#E5E9EA]'} ${dragKey === img.key ? 'opacity-50' : ''}`}
            >
              <div className="relative aspect-square bg-slate-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.preview} alt="" draggable={false} className="w-full h-full object-cover" />
                {img.isMain && <span className="absolute top-2 left-2 rounded-lg bg-[#1757DD] text-white text-[10px] font-bold px-2 py-0.5">Main</span>}
              </div>
              <div className="p-2 space-y-2">
                <select
                  value={img.colorId ?? ''}
                  onChange={(e) => onChange(images.map((i) => (i.key === img.key ? { ...i, colorId: e.target.value ? Number(e.target.value) : null } : i)))}
                  className="h-8 w-full rounded-lg border border-[#E5E9EA] bg-white px-2 text-xs"
                >
                  <option value="">Shared (all colors)</option>
                  {colors.map((c) => <option key={c.id} value={c.id}>{c.nameFr}</option>)}
                </select>
                <div className="flex items-center justify-between">
                  <button type="button" disabled={img.isMain} title="Make main image"
                    onClick={() => onChange(images.map((i) => ({ ...i, isMain: i.key === img.key })))}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-[#1757DD] hover:bg-blue-50 disabled:opacity-30 cursor-pointer">
                    <Star className="w-4 h-4" />
                  </button>
                  <div className="flex items-center gap-0.5">
                    <button type="button" disabled={index === 0} title="Move left" aria-label="Move left" onClick={() => move(img.key, index - 1)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-[#1757DD] hover:bg-blue-50 disabled:opacity-30 cursor-pointer">
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="text-[11px] font-semibold text-slate-400 tabular-nums">{index + 1}</span>
                    <button type="button" disabled={index === images.length - 1} title="Move right" aria-label="Move right" onClick={() => move(img.key, index + 1)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-[#1757DD] hover:bg-blue-50 disabled:opacity-30 cursor-pointer">
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                  <button type="button" title="Remove" onClick={() => remove(img.key)} className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
