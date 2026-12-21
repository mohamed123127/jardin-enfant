'use client';

import React from 'react';
import Link from 'next/link';
import { NavItemConfig } from '../config/nav.config';
import { cn } from '@/lib/utils';

interface NavItemProps {
  item: NavItemConfig;
  isActive: boolean;
  onClick?: () => void;
}

export function NavItem({ item, isActive, onClick }: NavItemProps) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onClick}
      className={cn(
        'group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-medium transition-all duration-150 select-none border-l-4',
        isActive
          ? 'bg-blue-50/80 text-[#1757DD] font-semibold border-[#1757DD]'
          : 'border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900',
      )}
    >
      <Icon
        className={cn(
          'h-4 w-4 transition-transform duration-150 group-hover:scale-105',
          isActive ? 'text-[#1757DD]' : 'text-slate-400 group-hover:text-slate-600',
        )}
      />
      <span className="tracking-wide">{item.title}</span>
    </Link>
  );
}
