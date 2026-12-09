
export const SITE = {
  brand: "ANDYmedia",

  fullName: "ANDYmedia – Event Pro Rentals",

  // Domeniul oficial
  url: "https://www.andymedia.ro",

  // Domeniul alternativ Vercel
  urlDev: "https://andymedia-site.vercel.app",

  // Date de contact
  phoneE164: "+40741659564",
  phoneNational: "0741 659 564",

  email: "office@andymedia.ro",

  // Rețele sociale oficiale
  facebook: "https://www.facebook.com/andymediavision/",
  instagram: "https://www.instagram.com/andymedia_events/",
  tiktok: "",
  youtube: "",

  // Localizare și arie de activitate
  city: "Iași",
  county: "Iași",
  region: "Moldova",
  country: "România",
  countryCode: "RO",
  areaServed: "RO",

  priceRange: "$$",

  // Identitate profesională
  professionalName: "Andy Stoica",
  professionalUrl: "https://andystoica.ro",

  // Descriere oficială SEO și GEO
  description:
    "ANDYmedia – Event Pro Rentals. Sonorizare profesională, lumini de scenă, ecrane LED, scenotehnică, broadcast, booking artiști și producție tehnică pentru evenimente în Iași, Moldova și România.",
} as const;

// Domeniul canonic pentru SEO, GEO și sitemap
export const SITE_URL = SITE.url.replace(/\/+$/, "");

// Generare link WhatsApp
export function whatsappUrl(phoneE164: string) {
  const digits = phoneE164.replace(/\D/g, "");
  return `https://wa.me/${digits}`;
}
