import { CartView } from "@/components/CartView";

export const metadata = { title: "Votre panier — Jardin d'Enfants" };

export default function CartPage() {
  return <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:px-12"><CartView /></div>;
}
