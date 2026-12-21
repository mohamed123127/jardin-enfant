import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PagerProps {
  meta: { page: number; totalPages: number; total: number };
  noun: string;
  onPageChange: (page: number) => void;
}

export function Pager({ meta, noun, onPageChange }: PagerProps) {
  return (
    <div className="flex items-center justify-between border-t border-[#E5E9EA] px-4 py-3 text-xs text-slate-500">
      <span>
        Page {meta.page} of {Math.max(meta.totalPages, 1)} · {meta.total} {noun}
      </span>
      <div className="flex gap-1">
        <button disabled={meta.page <= 1} onClick={() => onPageChange(meta.page - 1)} aria-label="Previous page" className="p-2 rounded-lg border border-[#E5E9EA] disabled:opacity-40 cursor-pointer">
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button disabled={meta.page >= meta.totalPages} onClick={() => onPageChange(meta.page + 1)} aria-label="Next page" className="p-2 rounded-lg border border-[#E5E9EA] disabled:opacity-40 cursor-pointer">
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
