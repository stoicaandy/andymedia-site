import type { ServiceDocument, ServicePhoto } from "@/sanity/service-types";
import { technicalServices } from "./service-technical";
import { serviceGallery } from "./service-gallery";
import { stageRentals } from "./stage-rentals";
import { eventProductionAnchor, eventProductionTitle } from "./event-production";

export const servicesTitle = "Servicii Iași | Sonorizare, lumini, LED, scenă și Truss";
export const servicesDescription = "Sonorizare d&b audiotechnik, lumini DMX și ecrane LED. Închiriere podium de scenă, practicabile și Truss în Iași, Moldova și România.";
export const servicePath = "/servicii";
export const serviceId = (anchor: string) => `company-service-${anchor}`;

const gallery = (index: number): ServicePhoto => {
  const { src, alt, title, desc } = serviceGallery[index];
  return { localUrl: src, alt, title, caption: desc };
};
const technicalNavigation = ["Sonorizare", "Conferințe", "Concerte / Spectacole", "Regie & Mixaj", "Lumini", "Ecrane LED"];
const technicalGallery: Record<string, number[]> = { sonorizare: [0], mixaj: [1, 2], lumini: [3, 4, 5], led: [6, 7] };

export const legacyServices: ServiceDocument[] = [
  ...technicalServices.map((service, index): ServiceDocument => ({
    id: serviceId(service.id), anchor: service.id, title: service.title, description: service.subtitle,
    navLabel: technicalNavigation[index], layout: "technical", order: (index + 1) * 10,
    expectation: service.whatClientThinks, risks: service.whatUsuallyHappens, benefits: service.whatWeDo, note: service.keywordsLine,
    image: { localUrl: service.image.src, alt: service.image.alt, title: service.image.title, caption: service.image.desc },
    gallery: (technicalGallery[service.id] ?? []).map(gallery),
    actions: [{ label: "Cere ofertă", href: "/cere-oferta", primary: true }, { label: "Vezi exemple vizuale", href: "#vizual" }],
  })),
  {
    id: serviceId("dj"), anchor: "dj", navLabel: "DJ", order: 70, layout: "commercial",
    title: "DJ evenimente – adaptat cerințelor reale și publicului țintă",
    description: "Un DJ bun nu înseamnă „muzică tare” sau „playlist la întâmplare”. Înseamnă muzică adaptată publicului majoritar de la eveniment și momentelor reale (intrare, dinner, party, after).",
    risksHeading: "De ce e important",
    risks: ["Public diferit = atmosferă diferită (vârstă, stil, energie)", "Flow pe momente (nu “piese bune”, ci piese potrivite)", "Intervenție în timp real: citirea sălii și ajustare"],
    benefits: ["Recomandăm DJ-ul potrivit, în funcție de publicul real", "Aliniem cerințele muzicale cu atmosfera dorită", "Integrare tehnică completă: sunet, lumini și LED"],
    note: "Recomandăm DJ pentru nunți, petreceri private și evenimente corporate în Iași și în alte orașe, în funcție de proiect.",
    image: { localUrl: "/servicii/dj-pioneer.jpg", alt: "Pupitru DJ Pioneer – setup DJ pentru evenimente", title: "Setup DJ (Pioneer)", caption: "Detalii setup + control pe tranziții și energie." },
    actions: [{ label: "Vezi parteneri DJ", href: "/parteneri", primary: true }, { label: "Cere recomandare DJ", href: "/cere-oferta" }, { label: "Vezi echipamentele", href: "/echipamente" }],
  },
  ...stageRentals.map((service, index): ServiceDocument => ({
    id: serviceId(service.id), anchor: service.id, navLabel: service.navLabel, order: 80 + index * 10, layout: "rental",
    title: service.name, description: service.description, inventoryTitle: service.inventoryTitle,
    equipmentNumbers: service.inventory.map(({ nr }) => nr), note: service.application,
    image: { localUrl: service.image.src, alt: service.image.alt, title: service.image.label },
    actions: [{ label: service.action, href: "/cere-oferta", primary: true }, { label: "Vezi inventarul", href: "/echipamente" }, service.related, { label: "Vezi producțiile tehnice din portofoliu", href: "/portofoliu" }],
  })),
  {
    id: serviceId("booking"), anchor: "booking", navLabel: "Booking artiști", order: 100, layout: "commercial",
    title: "Booking artiști & impresariat – recomandări prin parteneri",
    description: "La booking contează două lucruri: artistul potrivit și coordonarea tehnică (input list, backline, soundcheck, logistică). Lucrăm cu parteneri artistici și coordonăm cerințele tehnice ale spectacolului, în funcție de proiect.",
    risksHeading: "Ce primești",
    risks: ["Recomandare artist / trupă potrivită evenimentului și bugetului", "Coordonare tehnică pentru un show fără improvizații", "Planificare: timpi, soundcheck, necesar tehnic"],
    benefitsHeading: "Recomandări prin partenerii ANDYmedia",
    benefits: ["DJ recomandați (pe stiluri / tip eveniment)", "Artiști & trupe live (nunți / corporate / show-uri)", "Recomandări + exemple reale (cu portofoliu)"],
    note: "Descoperă oferta de booking artiști și recomandările de trupe live pentru evenimente în Iași și România.",
    actions: [{ label: "Vezi parteneri (DJ & artiști)", href: "/parteneri", primary: true }, { label: "Cere recomandare booking", href: "/cere-oferta" }, { label: "Vezi echipamentele", href: "/echipamente" }, { label: "Booking artiști", href: "/booking" }],
  },
  {
    id: serviceId("logistica"), anchor: "logistica", navLabel: "Logistică", order: 110, layout: "simple",
    title: "Logistică & echipă tehnică",
    description: "Transport, montaj, demontaj și echipă tehnică pentru evenimente.",
    benefits: ["Transport echipamente (auto 3.5T), montaj și demontaj", "Personal tehnic specializat (audio, lumini, LED, scenă)", "Planificare, cablare, siguranță, coordonare pe eveniment", "Consultanță pentru alegerea soluției potrivite"],
    note: "Cu baza în Iași, lucrăm în Moldova și în întreaga Românie, inclusiv în Bacău, Vaslui, Neamț, Suceava, Botoșani, Roman, Huși, București și Constanța, în funcție de proiect.",
  },
  ...[
    ["productie-tehnica", "Producție tehnică pentru evenimente", "Soluții integrate de sunet, lumini, video și infrastructură tehnică pentru evenimente.", "/portofoliu"],
    ["broadcast", "Broadcast și producție video", "Soluții tehnice audio-video pentru transmisii și evenimente.", "/portofoliu"],
    ["inchiriere-echipamente", "Închiriere echipamente profesionale", "Echipamente audio, lumini, video și sisteme tehnice pentru evenimente.", "/echipamente"],
  ].map(([anchor, title, description, href], index): ServiceDocument => ({
    id: serviceId(anchor), anchor, title, description, navLabel: title, layout: "simple", order: 120 + index * 10,
    actions: [{ label: href === "/echipamente" ? "Vezi inventarul" : "Vezi portofoliul", href }],
  })),
  {
    id: serviceId(eventProductionAnchor), anchor: eventProductionAnchor, navLabel: "Organizare integrală",
    title: eventProductionTitle, description: "De la concept la ultima notă.", order: 150, layout: "simple",
    body: [
      "ANDYmedia oferă servicii integrate de organizare, producție și coordonare a concertelor, festivalurilor, evenimentelor corporate și proiectelor culturale.",
      "Prin resursele tehnice proprii și colaborarea cu o rețea de parteneri specializați, asigurăm toate componentele necesare desfășurării unui eveniment, de la booking artistic și infrastructură scenică până la sonorizare, iluminat, producție video și logistică.",
      "Un singur interlocutor. O singură coordonare. O producție coerentă.",
    ].map((text, index) => ({
      _type: "block", _key: `productie-${index}`, style: "normal",
      children: [{ _type: "span", _key: `text-${index}`, text }],
    })),
    actions: [{ label: "Cere ofertă", href: `/cere-oferta?serviciu=${eventProductionAnchor}`, primary: true }],
  },
];
