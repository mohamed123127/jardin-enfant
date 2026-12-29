import type { Metadata } from "next";
import { Suspense } from "react";
import { Baloo_2, Cairo, Plus_Jakarta_Sans } from "next/font/google";
import { DELIVERY_WILAYAS } from "@/data/delivery";
import { MetaPixel } from "@/components/MetaPixel";
import { WhatsappButton } from "@/components/WhatsappButton";
import { CartDrawerProvider } from "@/components/CartDrawer";
import { CartProvider } from "@/lib/cart";
import { LangProvider } from "@/lib/i18n";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"] });
const baloo = Baloo_2({ variable: "--font-baloo", subsets: ["latin"], weight: ["600", "700", "800"] });
const cairo = Cairo({ variable: "--font-cairo", subsets: ["arabic", "latin"] });

export const metadata: Metadata = {
  title: "Jardin d'Enfants — Vêtements pour enfants",
  description: `Boutique en ligne de vêtements pour enfants de 0 à 14 ans. Livraison dans les ${DELIVERY_WILAYAS} wilayas, paiement à la livraison.`,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${jakarta.variable} ${cairo.variable} ${baloo.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <LangProvider>
          <CartProvider>
            <CartDrawerProvider>
              {children}
              <WhatsappButton />
            </CartDrawerProvider>
          </CartProvider>
        </LangProvider>
        <Suspense>
          <MetaPixel />
        </Suspense>
      </body>
    </html>
  );
}
