'use client';

import { useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/providers/auth-provider';
import { Sidebar } from './sidebar';
import { Header } from './header';
import { useNavigation } from '../hooks/use-navigation';

export function AppShell({ children }: { children: ReactNode }) {
  const { admin, isLoading } = useAuth();
  const router = useRouter();
  const { pathname, isMobileOpen, isActive, toggleMobileSidebar, closeMobileSidebar } = useNavigation();
  const isLogin = pathname === '/login';

  useEffect(() => {
    if (!isLoading && !admin && !isLogin) router.replace('/login');
  }, [admin, isLoading, isLogin, router]);

  if (isLogin) return <>{children}</>;

  if (isLoading || !admin) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-[#F4F6F8]">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-[#1757DD] border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-full bg-[#F4F6F8] text-slate-900">
      <Sidebar pathname={pathname} isMobileOpen={isMobileOpen} isActive={isActive} onCloseMobile={closeMobileSidebar} />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Header pathname={pathname} onOpenMobile={toggleMobileSidebar} />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
