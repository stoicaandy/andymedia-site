import type { ArbitraryTypedObject, PortableTextBlock } from "@portabletext/types";
import type { EditorialImage, EditorialVideo } from "./content-types";
import type { ServiceLink } from "./service-types";

export const portfolioPath = "/portofoliu";
export const portfolioServices = [
  "Sonorizare profesională – sistem PA", "Lumini de scenă", "Ecrane LED", "Scenotehnică",
  "Regie tehnică", "Regie de sunet", "Broadcast", "DJ", "Montaj și logistică", "Booking artistic",
];
export const portfolioCategories = ["Corporate", "Producție", "Concert", "Festival", "Conferință", "Sport", "Eveniment privat"];

export type PortfolioPhoto = EditorialImage & { _type: "editorialImage"; _key: string; ratio?: number; blur?: string };
export type PortfolioVideo = EditorialVideo & {
  _type: "portfolioVideo"; _key: string;
};
export type PortfolioProject = {
  serviceLinks?: ServiceLink[];
  _id: string;
  slug: string;
  title: string;
  description: string;
  eventDate?: string;
  location?: string;
  city?: string;
  category?: string;
  artists?: string[];
  collaborators?: string[];
  services?: string[];
  equipment?: string[];
  equipmentRefIds?: string[];
  tags?: string[];
  body?: (PortableTextBlock | ArbitraryTypedObject)[];
  media?: (PortfolioPhoto | PortfolioVideo)[];
  mainImage?: EditorialImage;
  featured?: boolean;
  priority?: number;
  modifiedAt?: string;
  seoTitle?: string;
  seoDescription?: string;
  ogImage?: EditorialImage;
};
