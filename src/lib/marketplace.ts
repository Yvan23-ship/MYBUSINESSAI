// Types et catalogues partagés du marketplace Économia.
// Extraits d'App.tsx pour permettre la refonte en pages routées sans duplication.
import type { LucideIcon } from "lucide-react";
import { Sprout, Store, ShoppingCart, Home, Briefcase } from "lucide-react";

export type Category = "Agriculture" | "Artisanat" | "Mode" | "Maison" | "Services";

export type Product = {
  id: number;
  title: string;
  category: Category;
  price: number;
  unit?: string;
  location: string;
  seller: string;
  sellerId?: string;
  rating: number;
  reviews: number;
  image: string;
  verified: boolean;
  description: string;
  availability: string;
  status?: "Publié" | "En attente" | "Masqué";
  uploadFile?: File;
  /** Galerie multi-photos (publiée avec l'offre ; listing_images en base) */
  photos?: string[];
  uploadFiles?: File[];
  databaseId?: string;
  trustScore?: number;
  badges?: string[];
};

export const categories: { name: "Tous" | Category; description: string }[] = [
  { name: "Tous", description: "Toutes les offres" },
  { name: "Agriculture", description: "Du producteur au client" },
  { name: "Artisanat", description: "Le savoir-faire local" },
  { name: "Mode", description: "Des créations singulières" },
  { name: "Maison", description: "Pour vos espaces" },
  { name: "Services", description: "Des talents à proximité" },
];

export const categoryIcons: Record<string, LucideIcon> = {
  Agriculture: Sprout,
  Artisanat: Store,
  Mode: ShoppingCart,
  Maison: Home,
  Services: Briefcase,
};

export const allowedCategories: Category[] = ["Agriculture", "Artisanat", "Mode", "Maison", "Services"];

export type Order = {
  id: number;
  productId: number;
  title: string;
  seller: string;
  amount: number;
  status: "Demande envoyée" | "Confirmée" | "Terminée";
  date: string;
};

export const formatPrice = (value: number) =>
  new Intl.NumberFormat("fr-FR").format(value) + " FCFA";
