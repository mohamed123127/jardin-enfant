'use client';

import React from 'react';
import { Menu } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DASHBOARD_NAV_ITEMS } from '../config/nav.config';

interface HeaderProps {
  pathname: string;
  onOpenMobile: () => void;
}

export function Header({ pathname, onOpenMobile }: HeaderProps) {
  const currentItem = DASHBOARD_NAV_ITEMS.find((item) => {
    if (item.href === '/') return pathname === '/';
    return pathname.startsWith(item.href);
  });

  const pageTitle = currentItem?.title || 'Jardin Enfant';

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-[#E5E9EA] bg-white px-4 sm:px-6 shadow-sm">
      {/* Left: Mobile trigger & Page title */}
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={onOpenMobile}
          className="lg:hidden text-slate-500 hover:text-slate-800"
          title="Open Menu"
        >
          <Menu className="h-5 w-5" />
        </Button>

        <div>
          <h1 className="text-base font-bold text-slate-900 leading-tight">
            {pageTitle}
          </h1>
          <p className="text-[11px] text-slate-400 hidden sm:block">
            Catalog & stock management
          </p>
        </div>
      </div>

    </header>
  );
}
