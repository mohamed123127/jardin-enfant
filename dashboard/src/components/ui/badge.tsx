import * as React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'secondary' | 'outline' | 'success' | 'warning' | 'destructive';
}

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  const variants = {
    default: 'bg-blue-50 text-[#1757DD] border border-blue-200/80',
    secondary: 'bg-slate-100 text-slate-700 border border-slate-200',
    outline: 'border border-[#E5E9EA] text-slate-600 bg-white',
    success: 'bg-blue-50 text-[#1757DD] border border-blue-200/80',
    warning: 'bg-amber-50 text-amber-700 border border-amber-200/80',
    destructive: 'bg-rose-50 text-rose-700 border border-rose-200/80',
  };

  return (
    <div
      className={cn(
        'inline-flex items-center rounded-lg px-2.5 py-0.5 text-xs font-semibold tracking-wide transition-colors',
        variants[variant],
        className
      )}
      {...props}
    />
  );
}
