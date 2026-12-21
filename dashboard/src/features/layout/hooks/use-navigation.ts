'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';

export function useNavigation() {
  const pathname = usePathname();
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  const isActive = (href: string) => {
    if (href === '/') {
      return pathname === '/';
    }
    return pathname.startsWith(href);
  };

  const toggleMobileSidebar = () => {
    setIsMobileOpen((prev) => !prev);
  };

  const closeMobileSidebar = () => {
    setIsMobileOpen(false);
  };

  return {
    pathname,
    isMobileOpen,
    isActive,
    toggleMobileSidebar,
    closeMobileSidebar,
  };
}
