export const editorialModules = [
  { key: "contact", type: "sitePage", label: "Contact și rețele sociale", publicPath: "/" },
  { key: "noutati", type: "news", label: "Noutăți", publicPath: "/noutati", studio: "noutati" },
  { key: "portofoliu", type: "portfolio", label: "Portofoliu", publicPath: "/portofoliu", studio: "portofoliu" },
  { key: "parteneri", type: "partner", label: "Artiști și parteneri", publicPath: "/parteneri" },
  { key: "booking", type: "sitePage", label: "Booking", publicPath: "/booking" },
  { key: "promotii", type: "offer", label: "Oferte și promoții publice", publicPath: "/oferte", studio: "oferte" },
  { key: "servicii", type: "service", label: "Servicii", publicPath: "/servicii", studio: "servicii" },
  { key: "echipamente", type: "equipment", label: "Catalog echipamente", publicPath: "/echipamente", studio: "echipamente" },
  { key: "categorii", type: "equipmentCategory", label: "Categorii echipamente", publicPath: "/echipamente", studio: "categorii-echipamente" },
  { key: "acasa", type: "sitePage", label: "Pagina principală", publicPath: "/" },
  { key: "despre-noi", type: "sitePage", label: "Profil / Despre noi", publicPath: "/despre-noi" },
  { key: "cere-oferta", type: "sitePage", label: "Cerere de ofertă", publicPath: "/cere-oferta" },
] as const;

export const businessModules = [
  { label: "Inventar și stocuri", href: "/gestiune?sectiune=inventar" },
  { label: "Unități fizice și scanare QR", href: "/gestiune/unitati" },
  { label: "Achiziții, flightcase-uri și grupuri", href: "/gestiune/logistica" },
  { label: "Loturi tehnice și configurator LED", href: "/gestiune/loturi-led" },
  { label: "Personal, echipe și transport", href: "/gestiune/echipe" },
  { label: "Patrimoniu intern", href: "/gestiune/patrimoniu" },
  { label: "Documente logistice PDF", href: "/gestiune/documente-logistice" },
  { label: "Tarife de închiriere", href: "/gestiune?sectiune=tarife" },
  { label: "Listă generală de tarife PDF", href: "/gestiune/tarife/lista" },
  { label: "Servicii tarifabile", href: "/gestiune?sectiune=servicii" },
  { label: "Clienți", href: "/gestiune?sectiune=clienti" },
  { label: "Generator oferte PDF", href: "/gestiune/oferte/noua" },
  { label: "Istoric oferte comerciale", href: "/gestiune/oferte" },
  { label: "Proiecte, calendar și furnizori", href: "/gestiune/productie" },
] as const;

export const settingsModules = [
  { label: "Contul meu", href: "/gestiune/cont", detail: "Nume, e-mail, telefon și parolă" },
  { label: "Companie", href: "/gestiune?sectiune=societate", detail: "Date juridice, contact, bancă și IBAN" },
  { label: "Utilizatori și permisiuni", href: "/gestiune?sectiune=utilizatori", detail: "Administratori, tehnicieni și drepturi de acces" },
  { label: "Identitate vizuală", href: "/gestiune?sectiune=identitate", detail: "Logo, antet și documente PDF" },
  { label: "Setări comerciale", href: "/gestiune?sectiune=comercial", detail: "TVA, monedă, închiriere și valabilitatea ofertelor" },
  { label: "Numerotarea documentelor", href: "/gestiune?sectiune=numerotare", detail: "Seria și numărul ofertelor, arhivă" },
  { label: "Integrări", href: "/gestiune?sectiune=integrari", detail: "Sanity, Supabase, Apple Calendar și SMTP" },
  { label: "Backup și securitate", href: "/gestiune?sectiune=securitate", detail: "Copii verificate și protecția accesului" },
] as const;

export const rentalTerm = "Tarifele standard de închiriere acoperă maximum 24 de ore în total, incluzând maximum 10–12 ore de utilizare efectivă la eveniment și timpii aferenți montajului și demontării.";
