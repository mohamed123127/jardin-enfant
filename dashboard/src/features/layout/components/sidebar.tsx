'use client';

import React from 'react';
import { DASHBOARD_NAV_ITEMS } from '../config/nav.config';
import { NavItem } from './nav-item';
import { X, Layers } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LogOut } from 'lucide-react';
import { useAuth } from '@/components/providers/auth-provider';

interface SidebarProps {
  pathname: string;
  isMobileOpen: boolean;
  isActive: (href: string) => boolean;
  onCloseMobile: () => void;
}

export function Sidebar({ isMobileOpen, isActive, onCloseMobile }: SidebarProps) {
  const { admin, logout } = useAuth();

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      {/* Sidebar Container - Clean White with Blue accents */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-white border-r border-[#E5E9EA] text-slate-800 transition-transform duration-200 ease-in-out lg:static lg:translate-x-0 ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="flex h-16 items-center justify-between border-b border-[#E5E9EA] px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-[#1757DD] border border-blue-100">
              <Layers className="h-4.5 w-4.5" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-slate-900 block leading-tight">
                Jardin Enfant
              </span>
              <span className="text-[10px] text-slate-400 font-medium block leading-none">
                Admin
              </span>
            </div>
          </div>

          <Button
            variant="ghost"
            size="icon"
            onClick={onCloseMobile}
            className="lg:hidden text-slate-400 hover:text-slate-800 hover:bg-slate-50"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        {/* Navigation Items */}
        <div className="flex-1 overflow-y-auto px-3 py-5 space-y-1">
          <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Main Menu
          </p>
          {DASHBOARD_NAV_ITEMS.map((item) => (
            <NavItem
              key={item.href}
              item={item}
              isActive={isActive(item.href)}
              onClick={onCloseMobile}
            />
          ))}
        </div>


        <div className="border-t border-[#E5E9EA] p-3.5 bg-slate-50/70">
          <div className="flex items-center gap-3 px-2 py-1.5">
            <div className="w-8 h-8 rounded-full bg-[#1757DD] text-white font-bold text-xs flex items-center justify-center shrink-0">
              {admin?.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900 truncate leading-tight">{admin?.name}</p>
              <p className="text-[10px] text-slate-400 truncate leading-tight">{admin?.email}</p>
            </div>
            <button onClick={logout} title="Sign out" className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
