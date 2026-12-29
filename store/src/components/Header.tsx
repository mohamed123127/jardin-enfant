"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { NAV_AFTER_SHOP, NAV_BEFORE_SHOP, SHOP_MENU_END, SHOP_MENU_START } from "@/data/nav";
import { useCart } from "@/lib/cart";
import { useCartDrawer } from "./CartDrawer";
import { useLang } from "@/lib/i18n";
import type { Category } from "@/lib/types";
import { Logo } from "./Logo";

type MenuItem = { key: string; href: string; label: string };


export function Header({ categories = [] }: { categories?: Category[] }) {
  const { count } = useCart();
  const drawer = useCartDrawer();
  const path = usePathname();
  // On the cart and checkout pages the icon goes to the cart page; elsewhere it opens the side bar.
  const sideBar = path !== "/cart" && path !== "/checkout";
  const { lang, setLang, t } = useLang();
  const shopMenu: MenuItem[] = [
    ...SHOP_MENU_START.map((n) => ({ ...n, label: t[n.key] })),
    ...categories.map((c) => ({ key: `cat-${c.id}`, href: `/store?cat=${c.id}`, label: lang === "ar" ? c.nameAr : c.nameFr })),
    ...SHOP_MENU_END.map((n) => ({ ...n, label: t[n.key] })),
  ];
  const pathname = usePathname();
  const [menu, setMenu] = useState(false);
  const [mobileShop, setMobileShop] = useState(false);
  const isActive = (href: string) => href === "/" && pathname === "/";

  return (
    <header className="sticky top-0 z-30 bg-eid-cream/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-4 px-4 md:h-[76px] md:px-8 lg:px-12">
        <button
          type="button"
          onClick={() => setMenu((v) => !v)}
          aria-expanded={menu}
          aria-label={menu ? t.closeMenu : t.openMenu}
          className="-ms-2 p-2 text-eid-green lg:hidden"
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
            {menu ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>

        <Link href="/" aria-label={t.brand} className="max-lg:mx-auto lg:me-4">
          <Logo className="w-[112px] md:w-[140px]" />
        </Link>

        <nav className="hidden flex-1 grid-cols-[1fr_auto_1fr] items-center gap-6 lg:grid xl:gap-10" aria-label="Main">
          <div className="flex justify-end gap-6 xl:gap-8">
            {NAV_BEFORE_SHOP.map((n) => (
              <NavLink key={n.key} href={n.href} active={isActive(n.href)}>{t[n.key]}</NavLink>
            ))}
          </div>
          <ShopDropdown label={t.shop} items={shopMenu} />
          <div className="flex justify-start gap-6 xl:gap-8">
            {NAV_AFTER_SHOP.map((n) => (
              <NavLink key={n.key} href={n.href} active={isActive(n.href)}>{t[n.key]}</NavLink>
            ))}
          </div>
        </nav>

        <div className="flex items-center gap-1 text-eid-green sm:gap-2 max-lg:ms-0 lg:ms-0">
          <button
            type="button"
            onClick={() => setLang(lang === "fr" ? "ar" : "fr")}
            aria-label={t.switchLang}
            className="me-1 rounded-full border border-eid-green/20 px-2.5 py-1 text-xs font-bold hover:border-eid-gold"
          >
            {lang === "fr" ? "عربي" : "FR"}
          </button>
          <IconButton label={t.search} className="max-sm:hidden">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </IconButton>
          <IconButton label={t.account} className="max-sm:hidden">
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" />
          </IconButton>
          <Link
            href="/cart"
            aria-label={`${t.cart} (${count})`}
            className="relative p-2"
            onClick={(e) => {
              if (!sideBar) return;
              e.preventDefault();
              drawer.open();
            }}
          >
            <CartIcon className="h-6 w-6" />
            <span className="absolute end-0 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-eid-gold px-1 text-[10px] font-extrabold text-eid-green">
              {count}
            </span>
          </Link>
        </div>
      </div>

      {menu && (
        <nav className="border-t border-eid-line bg-eid-cream px-4 pb-4 lg:hidden" aria-label="Mobile">
          {NAV_BEFORE_SHOP.map((n) => (
            <MobileLink key={n.key} href={n.href} onClick={() => setMenu(false)}>{t[n.key]}</MobileLink>
          ))}
          <div className="flex w-full items-center justify-between border-b border-eid-line text-sm font-semibold text-eid-ink">
            <Link href="/store" onClick={() => setMenu(false)} className="flex-1 py-3">
              {t.shop}
            </Link>
            <button
              type="button"
              onClick={() => setMobileShop((v) => !v)}
              aria-expanded={mobileShop}
              aria-label={t.shop}
              className="px-2 py-3"
            >
              <Chevron open={mobileShop} />
            </button>
          </div>
          {mobileShop && (
            <div className="border-b border-eid-line bg-eid-sand/40 ps-4">
              {shopMenu.map((n) => (
                <MobileLink key={n.key} href={n.href} onClick={() => setMenu(false)} last>{n.label}</MobileLink>
              ))}
            </div>
          )}
          {NAV_AFTER_SHOP.map((n) => (
            <MobileLink key={n.key} href={n.href} onClick={() => setMenu(false)}>{t[n.key]}</MobileLink>
          ))}
        </nav>
      )}
    </header>
  );
}

function NavLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={`relative whitespace-nowrap py-2 text-[13px] font-semibold text-eid-ink hover:text-eid-green ${
        active ? "after:absolute after:inset-x-0 after:-bottom-0.5 after:h-0.5 after:rounded-full after:bg-eid-gold" : ""
      }`}
    >
      {children}
    </Link>
  );
}

function MobileLink({ href, onClick, last, children }: { href: string; onClick: () => void; last?: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={`block py-3 text-sm font-semibold text-eid-ink ${last ? "" : "border-b border-eid-line"}`}
    >
      {children}
    </Link>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

/** Centred "Boutique" menu: opens on hover, click or keyboard focus. */
function ShopDropdown({ label, items }: { label: string; items: MenuItem[] }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={root} className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <div
        className={`flex items-center gap-1 whitespace-nowrap py-2 text-[13px] font-semibold ${
          open ? "text-eid-green" : "text-eid-ink hover:text-eid-green"
        }`}
      >
        {/* The word goes straight to the shop; the arrow (and hovering) opens the menu. */}
        <Link href="/store" onClick={() => setOpen(false)}>
          {label}
        </Link>
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={label}
          onClick={() => setOpen((v) => !v)}
        >
          <Chevron open={open} />
        </button>
      </div>
      {open && (
        <div className="absolute start-1/2 top-full z-40 w-56 -translate-x-1/2 pt-2 rtl:translate-x-1/2">
          <ul role="menu" className="overflow-hidden rounded-2xl bg-white py-2 shadow-xl ring-1 ring-eid-line">
            {items.map((n, i) => (
              <li key={n.key} role="none" className={i === 0 ? "mb-1 border-b border-eid-line pb-1" : ""}>
                <Link
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  href={n.href}
                  className={`block px-5 py-2 text-[13px] hover:bg-eid-sand hover:text-eid-green ${i === 0 ? "font-bold text-eid-green" : "font-medium text-eid-ink"}`}
                >
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function IconButton({ label, className = "", children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} className={`p-2 ${className}`}>
      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {children}
      </svg>
    </button>
  );
}

export function CartIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M5 8h14l-1 12H6z" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" />
    </svg>
  );
}
