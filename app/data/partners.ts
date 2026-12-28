export type PartnerCategory =
  | "Trupe exclusive"
  | "Trupe colaborări"
  | "DJ"
  | "Foto-Video"
  | "Artiști"
  | "Servicii"
  | "Booking";

export type PartnerLinks = {
  website?: string;
  facebook?: string;
  instagram?: string;
  youtube?: string;
  spotify?: string;
  tiktok?: string;
  contact?: string;
};

export type Partner = {
  id: string;
  name: string;
  city?: string;
  category: PartnerCategory;
  exclusive?: boolean;
  preferred?: boolean;
  since?: string;
  collaborated?: boolean;
  description: string;
  image: string;
  imageAlt?: string;
  imageHotspot?: { x?: number; y?: number };
  tags?: string[];
  links?: PartnerLinks;
  /**
   * Acceptă fie ID (ex: rC35YDt2nDI), fie URL (watch/shorts/youtu.be).
   * Noi extragem automat ID-ul.
   */
  youtubeEmbed?: string;
  video?: import("@/sanity/content-types").EditorialVideo;
  /** 1..10 = sus (featured), 999 = jos */
  priority?: number;
};

export const PARTNERS: Partner[] = [
  {
  id: "directia-5",
  name: "Direcția 5",
  city: "București",
  category: "Trupe colaborări",
  priority: 11.5,
  description:
    "Trupă emblematică a muzicii pop-rock românești, cu peste trei decenii de activitate, hituri care au marcat generații și un show live de excepție. Potrivită pentru evenimente corporate, festivaluri, concerte și evenimente private premium.",
  image: "/parteneri/directia5.jpg",
  tags: ["trupă", "pop-rock", "live", "corporate", "festival", "concert", "premium"],
  links: {
    website: "https://directia5music.ro/",
    facebook: "https://www.facebook.com/directia5official/",
    instagram: "https://www.instagram.com/directia5_official/",
    youtube: "https://www.youtube.com/@directia5official",
    spotify: "https://open.spotify.com/artist/1zri4C0HGYImN6SHbPJ5AC",
    tiktok: "https://www.tiktok.com/@directia5_official",
    contact:
      "https://wa.me/40744634362?text=Salut%21%20ANDYmedia%20a%20recomandat%20contactul%20dumneavoastr%C4%83.%20V%C4%83%20rog%20s%C4%83-mi%20trimite%C8%9Bi%20disponibilitatea%20%C8%99i%20o%20ofert%C4%83%20orientativ%C4%83%20pentru%20eveniment%20(data%2Foras%2Fora%C8%99%2Finterval).%20Mul%C8%9Bumesc%21",
  },
  youtubeEmbed: "https://www.youtube.com/watch?v=0knt2dJviOo",
},
{
  id: "lora",
  name: "LORA",
  city: "București",
  category: "Artiști",
  priority: 16.9,
  description:
    "LORA — una dintre cele mai apreciate voci ale muzicii pop românești, cu numeroase hituri și un show live spectaculos. O prezență scenică puternică, potrivită pentru evenimente corporate, festivaluri și evenimente private.",
  image: "/parteneri/lora.jpg",
  tags: ["artist", "pop", "live", "show", "evenimente", "corporate", "festival", "București"],
  links: {
    instagram: "https://www.instagram.com/loraofficial/",
    facebook: "https://www.facebook.com/LoraOfficial/",
    youtube: "https://www.youtube.com/channel/UCKztGwjJr1IwSDVYo_bAC1Q",
    contact:
      "https://wa.me/40727770550?text=Salut%21%20ANDYmedia%20a%20recomandat%20contactul%20dumneavoastra.%20Va%20rog%20sa-mi%20trimiteti%20disponibilitatea%20si%20o%20oferta%20orientativa%20pentru%20eveniment%20(data%2Foras%2Finterval).%20Multumesc!",
  },
  youtubeEmbed: "https://www.youtube.com/watch?v=JJFOOOyGn6A",
},
{
    id: "trupa-de-weekend-iasi",
    name: "Trupa de Weekend",
    city: "Iași",
    category: "Trupe colaborări",
    exclusive: true,
    since: "2021",
    priority: 56,
    description:
      "Trupă live cu repertoriu versatil (folclor → pop/evergreen). Show disciplinat, energie de scenă și flow bun pentru public mixt. ",
    image: "/parteneri/trupa-de-weekend-iasi.jpg",
    tags: ["party", "live", "evenimente", "cover", "corporate", "nuntă"],
    links: {
      website: "https://trupadeweekend.ro/",
      facebook: "https://www.facebook.com/trupaweekend",
      instagram: "https://www.instagram.com/trupadeweekend/",
      youtube: "https://www.youtube.com/channel/UC-rVV4JUokF9Sstoha35BkA",
      contact:
      "https://wa.me/4043341797?text=Salut%21%20ANDYmedia%20a%20recomandat%20contactul%20dumneavoastr%C4%83.%20V%C4%83%20rog%20s%C4%83-mi%20trimite%C8%9Bi%20disponibilitatea%20%C8%99i%20o%20ofert%C4%83%20orientativ%C4%83%20pentru%20eveniment%20(data%2Foras%2Fora%C8%99%2Finterval).%20Mul%C8%9Bumesc%21",
    },
    youtubeEmbed: "rC35YDt2nDI",
  },
{
  id: "the-bride-stealers-band-iasi",
  name: "The Bride Stealers Band",
  city: "Iași",
  category: "Trupe exclusive",
  exclusive: true,
  priority: 3.1,
  description:
    "The Bride Stealers Band — trupă live din Iași, formată din muzicieni profesioniști, cu un repertoriu versatil, energie scenică și un concept muzical modern. Show dedicat evenimentelor private, nunților, petrecerilor corporate și evenimentelor premium.",
  image: "/parteneri/tbs.jpg",
  tags: ["trupă", "live", "cover", "pop", "rock", "party", "nuntă", "corporate", "evenimente", "Iași"],
  links: {
    facebook: "https://www.facebook.com/TheBrideStealers/",
    instagram: "https://www.instagram.com/thebridestealers/",
    youtube: "https://www.youtube.com/channel/UCovN9MwkIkktiBZZtvrqI8g",
    contact:
      "https://wa.me/40751925291?text=Salut%21%20ANDYmedia%20a%20recomandat%20contactul%20tau.%20Te%20rog%20sa-mi%20trimiti%20disponibilitatea%20si%20o%20oferta%20orientativa%20pentru%20eveniment%20(data%2Foras%2Finterval).%20Multumesc!",
  },
  youtubeEmbed: "https://www.youtube.com/watch?v=tsqESoKzwlU",
},
  {
  id: "dj-marius-voicescu-iasi",
  name: "DJ Marius Voicescu",
  city: "Iași",
  category: "DJ",
  priority: 80,
  description:
    "DJ & MC pentru evenimente în Iași și în țară — seturi personalizate, flow coerent și energie constantă pe ring. Potrivit pentru nunți, botezuri, corporate și petreceri tematice (retro / video party). ",
  image: "/parteneri/marius-voicescu-iasi.jpg",
  tags: ["dj", "mc", "nuntă", "botez", "corporate", "party", "retro", "Iași"],
  links: {
    facebook: "https://www.facebook.com/p/Dj-Marius-Voicescu-Nunti-Iasi-100057072895652/",
    instagram: "https://www.instagram.com/djmariusvoicescu/",
    youtube: "https://www.youtube.com/@djmariusvoicescu3455",
    spotify: undefined,
    tiktok: undefined,
    website: undefined,
    contact:
      "https://wa.me/40741054444?text=Salut%21%20ANDYmedia%20a%20recomandat%20contactul%20tau.%20Te%20rog%20sa-mi%20trimiti%20disponibilitatea%20si%20o%20oferta%20orientativa%20pentru%20eveniment%20(data%2Foras%2Fora%C8%99%2Finterval).%20Mul%C8%9Bumesc%21",
  },
  youtubeEmbed: "https://youtu.be/QFbfbizJZOU",
},
{
  id: "alex-maxim-vocea-romaniei",
  name: "Alex Maxim (Alexandru Ionuț Maxim)",
  city: "Iași",
  category: "Artiști",
  priority: 39,
  description:
    "Artist & performer, cunoscut publicului larg din Vocea României (finalist). Voce puternică, interpretare cu impact și prezență scenică. Potrivit pentru evenimente private, corporate și apariții live, cu repertoriu adaptat publicului și momentului.",
  image: "/parteneri/alex-maxim.jpg",
  tags: ["artist", "live", "Vocea României", "show", "evenimente", "corporate", "nuntă", "Iași"],
  links: {
    instagram: "https://www.instagram.com/alexmaxim.ro/?hl=ro",
    facebook: "https://www.facebook.com/alexmaxim.ro/",
    youtube: "https://www.youtube.com/@ImAlexMaxim",
    tiktok: "https://www.tiktok.com/@alexmaxim.ro",
    contact: "https://www.instagram.com/alexmaxim.ro/?hl=ro",
  },
  youtubeEmbed: "https://youtu.be/Err1svvzAYA",
},
{
  id: "ionut-galani",
  name: "Ionuț Galani",
  city: "Constanța",
  category: "Artiști",
  priority: 38,
  description:
    "Ionuț Galani — artist recunoscut pentru show-ul live de muzică grecească, energie ridicată și momente de ring care „prind” imediat. Format potrivit pentru nunți, evenimente private, corporate și seri tematice (Greek night), cu program adaptat publicului.",
  image: "/parteneri/ionut-galani.jpg",
  tags: ["artist", "muzică grecească", "live", "nuntă", "corporate", "evenimente", "Greek night"],
  links: {
    website: "https://www.ionutgalani.ro/",
    instagram: "https://www.instagram.com/ionutgalani/",
    facebook: "https://www.facebook.com/p/Ionut-Galani-Official-100044224669967/",
    youtube: "https://www.youtube.com/c/IonutGalani",
    spotify: undefined,
    tiktok: undefined,
    contact:
      "https://wa.me/40722226678?text=Salut%21%20ANDYmedia%20a%20recomandat%20contactul%20dumneavoastr%C4%83.%20V%C4%83%20rog%20s%C4%83-mi%20trimite%C8%9Bi%20disponibilitatea%20%C8%99i%20o%20ofert%C4%83%20orientativ%C4%83%20pentru%20eveniment%20(data%2Foras%2Fora%C8%99%2Finterval).%20Mul%C8%9Bumesc%21",
  },
  youtubeEmbed: "https://youtu.be/NisW5bQqfsI",
},
{
  id: "ioana-ignat",
  name: "Ioana Ignat",
  city: "București",
  category: "Artiști",
  priority: 18,
  description:
    "Ioana Ignat — artistă pop cu hituri cunoscute și prezență scenică puternică. Show live potrivit pentru evenimente private, corporate și concerte, cu repertoriu adaptat publicului și momentului.",
  image: "/parteneri/ioana-ignat.jpg",
  tags: ["artist", "pop", "live", "evenimente", "corporate", "concert", "București"],
  links: {
    instagram: "https://www.instagram.com/ioanaignatofficial/",
    facebook: "https://www.facebook.com/Ioanaignatofficial/",
    youtube: "https://www.youtube.com/channel/UC2114LUrKwLVB96aPsaabVQ",
    tiktok: "https://www.tiktok.com/@ioanaignatoficial",
    contact: "https://www.instagram.com/ioanaignatofficial/",
  },
  youtubeEmbed: "https://youtu.be/sRJUTKKmwpI",
},
{
  id: "alina-eremia",
  name: "Alina Eremia",
  city: "București",
  category: "Artiști",
  priority: 12,
  description:
    "Alina Eremia — artistă pop de top din România, cu hituri cunoscute și show live modern, potrivit pentru evenimente private, corporate și festivaluri.",
  image: "/parteneri/alina-eremia-iasi.jpg",
  tags: ["artist", "pop", "live", "evenimente", "corporate", "festival", "București"],
  links: {
    website: "https://alinaeremia.ro/",
    instagram: "https://www.instagram.com/alinaeremia/",
    facebook: "https://www.facebook.com/OfficialAlinaEremia/",
    youtube: "https://www.youtube.com/channel/UCfuFmKmtny4iQmDK6wREP4w",
    contact:
      "https://wa.me/40751144109?text=Salut%21%20ANDYmedia%20a%20recomandat%20contactul%20dumneavoastr%C4%83.%20V%C4%83%20rog%20s%C4%83-mi%20trimite%C8%9Bi%20disponibilitatea%20%C8%99i%20o%20ofert%C4%83%20orientativ%C4%83%20pentru%20eveniment%20(data%2Foras%2Fora%C8%99%2Finterval).%20Mul%C8%9Bumesc%21",
  },
  youtubeEmbed: "https://youtu.be/scl2UJnbk9Q",
},
{
  id: "carlas-dreams",
  name: "Carla’s Dreams",
  city: "Chișinău",
  category: "Trupe colaborări",
  priority: 10,
  description:
    "Carla’s Dreams — proiect muzical de top (MD/RO), cu show live puternic și repertoriu cunoscut. Potrivit pentru evenimente mari (corporate, festival, private premium).",
  image: "/parteneri/carlas-dreams-iasi.jpg",
  tags: ["trupă", "live", "corporate", "festival", "evenimente", "MD", "RO", "show"],
  links: {
    website: "https://www.carlasdreams.com/",
    facebook: "https://www.facebook.com/carlasdreamss/",
    instagram: "https://www.instagram.com/carlasdreams/",
    youtube: "https://www.youtube.com/@CarlasDreamsOfficial",
    spotify: "https://open.spotify.com/album/17nkMuRLEPUTt9xt3gQOgy",
    tiktok: "https://www.tiktok.com/@carlasdreams",
    contact:
      "https://wa.me/40746666313?text=Salut%21%20ANDYmedia%20a%20recomandat%20contactul%20dumneavoastr%C4%83.%20V%C4%83%20rog%20s%C4%83-mi%20trimite%C8%9Bi%20disponibilitatea%20%C8%99i%20o%20ofert%C4%83%20orientativ%C4%83%20pentru%20eveniment%20(data%2Foras%2Fora%C8%99%2Finterval).%20Mul%C8%9Bumesc%21",
  },
  youtubeEmbed: "https://youtu.be/Y-aVSs9ftiM",
},
{
  id: "proconsul",
  name: "Proconsul",
  city: "România",
  category: "Trupe colaborări",
  priority: 11,
  description:
    "Proconsul — una dintre cele mai iubite trupe pop-rock din România, cu un repertoriu cunoscut și un show live potrivit pentru evenimente mari (private, corporate, festival).",
  image: "/parteneri/proconsul-iasi.jpg",
  tags: ["trupă", "pop-rock", "live", "corporate", "festival", "evenimente", "România"],
  links: {
    website: "https://www.proconsul.com.ro/",
    facebook: "https://www.facebook.com/ProconsulOfficial/?locale=ro_RO",
    instagram: "https://www.instagram.com/proconsul_music/",
    youtube: "https://www.youtube.com/channel/UCCJAzWoNFWPhIFXo-j17EPw",
    contact:
      "https://wa.me/40744831410?text=Salut%21%20ANDYmedia%20a%20recomandat%20contactul%20dumneavoastr%C4%83.%20V%C4%83%20rog%20s%C4%83-mi%20trimite%C8%9Bi%20disponibilitatea%20%C8%99i%20o%20ofert%C4%83%20orientativ%C4%83%20pentru%20eveniment%20(data%2Foras%2Fora%C8%99%2Finterval).%20Mul%C8%9Bumesc%21",
  },
  youtubeEmbed: "https://youtu.be/9mTUM9RzPkI",
},
{
  id: "trupa-atelier",
  name: "Trupa Atelier",
  city: "București",
  category: "Trupe colaborări",
  priority: 30,
  description:
    "Trupa Atelier — cover band 100% live pentru nunți, corporate și evenimente private. Repertoriu larg (dance / pop / rock / latino / evergreen / șlagăre românești), cu show dinamic și execuție curată. Booking: 0723 310 310 • Email: contact@trupa-atelier.ro.",
  image: "/parteneri/trupa-atelier.jpg",
  tags: ["cover band", "live", "nuntă", "corporate", "evenimente", "București", "party"],
  links: {
    website: "https://www.trupa-atelier.ro/",
    facebook: "https://www.facebook.com/trupa.atelier/",
    instagram: "https://www.instagram.com/trupaatelier/",
    youtube: "https://www.youtube.com/@TrupaAtelier",
    contact:
      "https://wa.me/40723310310?text=Salut%21%20ANDYmedia%20a%20recomandat%20contactul%20dumneavoastr%C4%83.%20V%C4%83%20rog%20s%C4%83-mi%20trimite%C8%9Bi%20disponibilitatea%20%C8%99i%20o%20ofert%C4%83%20orientativ%C4%83%20pentru%20eveniment%20(data%2Foras%2Fora%C8%99%2Finterval).%20Mul%C8%9Bumesc%21",
  },
  youtubeEmbed: "https://youtu.be/AbSgSofD3Us",
},
{
  id: "pepe",
  name: "Pepe",
  city: "București",
  category: "Artiști",
  priority: 16,
  description:
    "Pepe — artist cu hituri cunoscute și show live energic, potrivit pentru evenimente private, corporate și festivaluri. Repertoriu pop/latin, interacțiune bună cu publicul și program adaptabil (format eveniment). Booking: 0722 825 860.",
  image: "/parteneri/pepe.jpg",
  tags: ["artist", "live", "pop", "latin", "corporate", "festival", "evenimente", "București"],
  links: {
    website: "https://pepe.ro/",
    facebook: "https://www.facebook.com/PepeOnline/",
    instagram: "https://www.instagram.com/official_pepe/",
    youtube: "https://www.youtube.com/channel/UCeEHd3DVXGm4NNxaDDZngKQ",
    contact:
      "https://wa.me/40722825860?text=Salut%21%20ANDYmedia%20a%20recomandat%20contactul%20dumneavoastr%C4%83.%20V%C4%83%20rog%20s%C4%83-mi%20trimite%C8%9Bi%20disponibilitatea%20%C8%99i%20o%20ofert%C4%83%20orientativ%C4%83%20pentru%20eveniment%20(data%2Foras%2Fora%C8%99%2Finterval).%20Mul%C8%9Bumesc%21",
  },
  youtubeEmbed: "https://youtu.be/3RcKxlbcXmY",
},
{
  id: "nico",
  name: "NICO",
  city: "Ploiești",
  category: "Artiști",
  priority: 15,
  description:
    "NICO — una dintre cele mai puternice voci din România, artistă cu carieră solidă și prestație live impecabilă. Repertoriu pop / soul cu impact, potrivit pentru evenimente corporate, festivaluri și apariții speciale, cu interpretare matură și prezență scenică puternică.",
  image: "/parteneri/nico-iasi.jpg",
  tags: ["artist", "live", "pop", "soul", "evenimente", "corporate", "festival", "show"],
  links: {
    website: "https://www.nicomusic.ro/",
    facebook: "https://www.facebook.com/nicomateiofficial/?locale=ro_RO",
    youtube: "http://www.youtube.com/@nicomatei",
    spotify: "https://open.spotify.com/artist/44l7AurZtAVbIdB81Y7IGZ",
    instagram: "https://www.instagram.com/nicomusic.ro/",
    tiktok: "https://www.tiktok.com/@nicomatei",
    contact:
      "https://wa.me/40722456483?text=Salut%21%20ANDYmedia%20a%20recomandat%20contactul%20dumneavoastr%C4%83.%20V%C4%83%20rog%20s%C4%83-mi%20trimite%C8%9Bi%20disponibilitatea%20%C8%99i%20o%20ofert%C4%83%20orientativ%C4%83%20pentru%20eveniment%20(data%2Foras%2Finterval).%20Mul%C8%9Bumesc%21",
  },
  youtubeEmbed: "https://youtu.be/px67CT-_BSs",
},
{
  id: "bogdan-alin-ota",
  name: "Bogdan Alin Ota",
  city: "Bacău",
  category: "Artiști",
  priority: 14,
  description:
    "Bogdan Alin Ota — pianist și compozitor de anvergură internațională (crossover / cinematic / new age), recunoscut pentru concerte sold-out și emoția pe care o transmite live. ",
  image: "/parteneri/bogdan-ota.jpg",
  tags: ["pianist", "compozitor", "crossover", "cinematic", "new age", "live", "corporate", "show premium"],
  links: {
    website: "https://www.bogdanota.com/",
    facebook: "https://www.facebook.com/BogdanOtaOfficial/",
    instagram: "https://www.instagram.com/bogdan_ota/",
    youtube: "https://www.youtube.com/@BogdanOta",
    spotify: "https://open.spotify.com/artist/1O8tCRHNXK1i6SL7VNcGca",
    // Apple Music nu are câmp dedicat în tipul vostru; îl punem în "website" de regulă,
    // dar ca să nu stricăm tipurile, îl punem ca link suplimentar în descriere/website.
    // Dacă vrei, îți extind eu tipul PartnerLinks cu appleMusic.
    contact:
      "https://wa.me/40741550875?text=Salut%21%20ANDYmedia%20a%20recomandat%20contactul%20tau.%20Te%20rog%20sa-mi%20trimiti%20disponibilitatea%20si%20o%20oferta%20orientativa%20pentru%20eveniment%20(data%2Foras%2Finterval).%20Multumesc!",
  },
  youtubeEmbed: "https://youtu.be/RwzzIn3UmIA",
},
{
  id: "andrei-banuta",
  name: "Andrei Bănuță",
  city: "Constanța (Eforie Sud)",
  category: "Artiști",
  priority: 13,
  description:
    "Andrei Bănuță — una dintre cele mai fresh voci din România, cu piese virale și concerte foarte cerute. Stil modern, emoție în interpretare și energie bună live (ideal pentru evenimente private, corporate și festivaluri).",
  image: "/parteneri/andrei-banuta-iasi.jpg",
  tags: ["artist", "live", "pop", "evenimente", "corporate", "festival", "România"],
  links: {
    instagram: "https://www.instagram.com/andrei_banuta/",
    facebook: "https://www.facebook.com/AndreiBanutaOfficial/",
    youtube: "https://www.youtube.com/@AndreiBanuta.",
    spotify: "https://open.spotify.com/artist/7rtpTWA4CYQOAvg9GD2Xr2",
    contact:
      "https://wa.me/40722179782?text=Salut%21%20ANDYmedia%20a%20recomandat%20contactul%20tau.%20Te%20rog%20sa-mi%20trimiti%20disponibilitatea%20si%20o%20oferta%20orientativa%20pentru%20eveniment%20(data%2Foras%2Finterval).%20Multumesc!",
  },
  youtubeEmbed: "https://youtu.be/YsjwcyG15mc",
},
{
  id: "elena-ionescu",
  name: "Elena Ionescu",
  city: "București",
  category: "Artiști",
  priority: 17,
  description:
    "Elena Ionescu — artistă pop (ex-Mandinga) cu show live energic și repertoriu potrivit pentru evenimente private, corporate și festivaluri.",
  image: "/parteneri/elena-ionescu.jpg",
  tags: ["artist", "pop", "live", "evenimente", "corporate", "festival", "București"],
  links: {
    instagram: "https://www.instagram.com/elenaionescumusic/",
    facebook: "https://www.facebook.com/Elena.Ionescu.oficial/",
    youtube: "https://www.youtube.com/@elenaionescuofficial43",
    contact:
      "https://wa.me/40720990989?text=Salut%21%20ANDYmedia%20a%20recomandat%20contactul%20dumneavoastr%C4%83.%20V%C4%83%20rog%20s%C4%83-mi%20trimite%C8%9Bi%20disponibilitatea%20%C8%99i%20o%20ofert%C4%83%20orientativ%C4%83%20pentru%20eveniment%20(data%2Foras%2Fora%C8%99%2Finterval).%20Mul%C8%9Bumesc%21",
  },
  youtubeEmbed: "https://youtu.be/cSpRXk2AifY",
},
{
  id: "andra-botez",
  name: "Andra Botez",
  city: "București",
  category: "Artiști",
  priority: 3,
  description:
    "Andra Botez — voce de jazz/soul și una dintre cele mai respectate prezențe din zona vocală: CVT Certified Practitioner / vocal coach . Finalista Vocea Romaniei 2022 ",
  image: "/parteneri/andra-botez.jpg",
  tags: ["artist", "jazz" , "live", "Vocea României", "show", "evenimente", "corporate", "București"],
  links: {
    instagram: "https://www.instagram.com/andrabotezvoice/",
    facebook: "https://www.facebook.com/AndraBotezOfficial/",
    youtube: "https://www.youtube.com/@andrabotez3909",
    spotify: "https://open.spotify.com/artist/6D13IqlSUTSNtDqs15v0vb",
    website: undefined,
    tiktok: undefined,
    contact:
      "https://wa.me/40747131907?text=Salut%21%20ANDYmedia%20a%20recomandat%20contactul%20tau.%20Te%20rog%20sa-mi%20trimiti%20disponibilitatea%20si%20o%20oferta%20orientativa%20pentru%20eveniment%20(data%2Foras%2Fora%C8%99%2Finterval).%20Mul%C8%9Bumesc%21",
  },
  youtubeEmbed: "https://youtu.be/aHqb_NBnWXA",
},
{
  id: "alexandra-matache",
  name: "Alexandra Matache",
  city: "Iași",
  category: "Artiști",
  priority: 23.9,
  description:
    "Alexandra Matache — interpretă de folclor autentic românesc, doine, colinde și pricesne, soprană și absolventă a Universității Naționale de Arte «George Enescu» din Iași. Laureată a festivalurilor naționale de folclor, participantă la «Vedeta populară» (TVR 1) și fondatoarea Folklopera Music School. Un repertoriu autentic, cu sensibilitate artistică și respect pentru tradițiile românești, potrivit pentru spectacole, festivaluri, concerte de colinde și evenimente culturale.",
  image: "/parteneri/alexandra-matache.jpg",
  tags: [
    "artist",
    "folclor",
    "muzică populară",
    "doine",
    "colinde",
    "pricesne",
    "soprană",
    "live",
    "tradiții",
    "festival",
    "concerte",
    "Iași"
  ],
  links: {
    facebook: "https://www.facebook.com/alexandra.bulancea/",
    youtube: "https://www.youtube.com/watch?v=BMYKgKHi6BU",
    contact:
      "https://wa.me/40787545422?text=Salut%21%20ANDYmedia%20a%20recomandat%20contactul%20dumneavoastra.%20Va%20rog%20sa-mi%20trimiteti%20disponibilitatea%20si%20o%20oferta%20orientativa%20pentru%20eveniment%20(data%2Foras%2Finterval).%20Multumesc!",
  },
  youtubeEmbed: "https://www.youtube.com/watch?v=Cy41Ip7THPE",
},
{
  id: "fetele-din-botosani",
  name: "Fetele din Botoșani",
  city: "Botoșani",
  category: "Artiști",
  priority: 24,
  description:
    "Fetele din Botoșani — proiect folcloric cunoscut, cu repertoriu autentic moldovenesc și momente live pline de energie. Potrivite pentru nunți, evenimente private, spectacole și festivaluri.",
  image: "/parteneri/fetele-din-botosani.jpg",
  tags: ["folclor", "moldovenesc", "live", "nuntă", "evenimente", "spectacol", "festival"],
  links: {
    facebook: "https://www.facebook.com/FeteleDinBotosani/",
    instagram: "https://www.instagram.com/fetele.din.botosani/",
    youtube: "https://www.youtube.com/c/FeteledinBoto%C8%99ani",
    contact:
      "https://wa.me/40748710887?text=Salut%21%20ANDYmedia%20a%20recomandat%20contactul%20dumneavoastr%C4%83.%20V%C4%83%20rog%20s%C4%83-mi%20trimite%C8%9Bi%20disponibilitatea%20%C8%99i%20o%20ofert%C4%83%20orientativ%C4%83%20pentru%20eveniment%20(data%2Foras%2Fora%C8%99%2Finterval).%20Mul%C8%9Bumesc%21",
  },
  youtubeEmbed: "https://youtu.be/xrUl8_RH4LM",
},
{
  id: "nemuritorii",
  name: "Nemuritorii",
  city: "România",
  category: "Trupe colaborări",
  priority: 26,
  description:
    "Nemuritorii — proiect live cu vibe de petrecere și repertoriu care prinde rapid la public (show energic, potrivit pentru evenimente private, corporate și festivaluri). Se adaptează bine pe momente și generează atmosferă de ring. ",
  image: "/parteneri/nemuritorii.jpg",
  tags: ["trupă", "live", "party", "evenimente", "corporate", "festival", "show", "România"],
  links: {
    facebook: "https://www.facebook.com/nemuritoriioficial/?locale=ro_RO",
    youtube: "https://www.youtube.com/@NemuritoriiOfficial",
    spotify: "https://open.spotify.com/artist/4vHs31tvGMxY9iukoRaDcp",
    instagram: "https://www.instagram.com/nemuritorii_official/",
    contact:
      "https://wa.me/40740527699?text=Salut%21%20ANDYmedia%20a%20recomandat%20contactul%20dumneavoastr%C4%83.%20V%C4%83%20rog%20s%C4%83-mi%20trimite%C8%9Bi%20disponibilitatea%20%C8%99i%20o%20ofert%C4%83%20orientativ%C4%83%20pentru%20eveniment%20(data%2Foras%2Finterval).%20Mul%C8%9Bumesc%21",
  },
  youtubeEmbed: "https://youtu.be/qqlVVbsI8Ns",
},
{
  id: "dj-ralmm-iasi",
  name: "DJ RALMM",
  city: "Iași",
  category: "DJ",
  priority: 80,
  description:
    "DJ & producer cu experiență solidă, seturi versatile (club / house / afro / latino) și control bun al energiei pe ring. Potrivit pentru nunți, corporate și party-uri, cu selecție adaptată publicului și momentului.",
  image: "/parteneri/dj-ralm-iasi.jpg",
  tags: ["dj", "producer", "Iași", "club", "house", "afro", "latin", "party", "evenimente"],
  links: {
    facebook: "https://www.facebook.com/RALMM.RO/",
    instagram: "https://www.instagram.com/ralmm.ro/",
    tiktok: "https://www.tiktok.com/@ralmm.ro",
    youtube: "https://www.youtube.com/@ralmmro",
    contact:
      "https://wa.me/40743566030?text=Salut%21%20ANDYmedia%20a%20recomandat%20contactul%20tau.%20Te%20rog%20sa-mi%20trimiti%20disponibilitatea%20si%20o%20oferta%20orientativa%20pentru%20eveniment%20(data%2Foras%2Fora%C8%99%2Finterval).%20Mul%C8%9Bumesc%21",
  },
  youtubeEmbed: "https://youtu.be/JS0PsJkmP8E",
},
{
    id: "soundcheck-band-iasi",
    name: "SoundCheck Band",
    city: "Iași",
    category: "Trupe exclusive",
    exclusive: true,
    since: "2018",
    priority: 1,
    description:
      "Grup de muzicieni licențiați din Iași, pentru publicul care vrea să vadă și să audă «altceva». De la jazz la disco, de la rock la reggae, din anii ’30 până azi — show-ul surprinde de fiecare dată, vizual și auditiv. ",
    image: "/parteneri/soundcheck-band-iasi.jpg",
    tags: ["live", "corporate", "nuntă", "cover band", "jazz", "rock", "disco", "reggae"],
    links: {
      website: "https://www.soundcheckband.ro/",
      youtube: "https://www.youtube.com/c/soundcheckiasi/videos",
      tiktok: "https://www.tiktok.com/@soundcheckband.ro",
      contact:
      "https://wa.me/40742137647?text=Salut%21%20ANDYmedia%20a%20recomandat%20contactul%20dumneavoastr%C4%83.%20V%C4%83%20rog%20s%C4%83-mi%20trimite%C8%9Bi%20disponibilitatea%20%C8%99i%20o%20ofert%C4%83%20orientativ%C4%83%20pentru%20eveniment%20(data%2Foras%2Fora%C8%99%2Finterval).%20Mul%C8%9Bumesc%21",
    },
    youtubeEmbed: "4H0ZJeZGSJg",
  },
 {
  id: "ion-paladi",
  name: "Ion Paladi",
  city: "Chișinău",
  category: "Artiști",
  priority: 20,
  description:
    "Este unul dintre cei mai cunoscuți artiști de muzică populară din Republica Moldova, apreciat pentru repertoriul autentic, vocea inconfundabilă și show-ul live energic. Ideal pentru nunți, evenimente corporate și festivaluri, cu program adaptat publicului și momentului.",
  image: "/parteneri/ion-paladi.jpg",
  tags: ["artist", "muzică populară", "live", "nuntă", "corporate", "festival", "show"],
  links: {
    website: "https://ionpaladi.md/",
    facebook: "https://www.facebook.com/ionpaladi.ro/",
    instagram: "https://www.instagram.com/ionpaladiofficial/",
    youtube: "https://www.youtube.com/@ionpaladiofficial",
    contact:
      "https://wa.me/40755588995?text=Salut%21%20ANDYmedia%20a%20recomandat%20contactul%20dumneavoastr%C4%83.%20V%C4%83%20rog%20s%C4%83-mi%20trimite%C8%9Bi%20disponibilitatea%20%C8%99i%20o%20ofert%C4%83%20orientativ%C4%83%20pentru%20eveniment%20(data%2Foras%2Fora%C8%99%2Finterval).%20Mul%C8%9Bumesc%21",
  },
  youtubeEmbed: "https://youtu.be/xNW-Hfz4lo8",
},
{
  id: "viorica-macovei",
  name: "Viorica Macovei",
  city: "Bucovina",
  category: "Artiști",
  priority: 23,
  description:
    " Este una dintre cele mai apreciate voci ale folclorului bucovinean, iubită pentru autenticitate, emoție și energie pe scenă. Repertoriu bogat (hore, sârbe, cântece de suflet) și prezență scenică puternică, potrivită pentru nunți, spectacole, festivaluri și evenimente private.",
  image: "/parteneri/viorica-macovei-iasi.jpg",
  tags: ["folclor", "Bucovina", "live", "nuntă", "evenimente", "spectacol", "festival"],
  links: {
    website: "https://vioricamacovei.ro/",
    facebook: "https://www.facebook.com/oficialvioricamacovei/?locale=ro_RO",
    instagram: "https://www.instagram.com/oficial_viorica_macovei/",
    youtube: "https://www.youtube.com/@VioricaMacoveiOficial",
    contact:
      "https://wa.me/40744307675?text=Salut%21%20ANDYmedia%20a%20recomandat%20contactul%20dumneavoastr%C4%83.%20V%C4%83%20rog%20s%C4%83-mi%20trimite%C8%9Bi%20disponibilitatea%20%C8%99i%20o%20ofert%C4%83%20orientativ%C4%83%20pentru%20eveniment%20(data%2Foras%2Finterval).%20Mul%C8%9Bumesc%21",
  },
  youtubeEmbed: "https://youtu.be/d62681XF_Ns",
},
{
  id: "mioara-velicu",
  name: "Mioara Velicu",
  city: "Galați",
  category: "Artiști",
  priority: 22,
  description:
    "Legendă a folclorului românesc, voce emblematică și interpretă cu o carieră de peste 6 decenii. Repertoriu autentic, stil inconfundabil și prezență scenică rară, apreciată de generații întregi. Potrivită pentru spectacole, festivaluri și evenimente de gală. Apple Music: https://music.apple.com/ro/artist/mioara-velicu/1460276156",
  image: "/parteneri/mioara-velicu-iasi.jpg",
  tags: ["folclor", "muzică populară", "legendă", "spectacol", "festival", "gală", "live"],
  links: {
    facebook: "https://www.facebook.com/mioaravelicuofficial/?locale=ro_RO",
    instagram: "https://www.instagram.com/mioaravelicu/",
    youtube: "https://www.youtube.com/@mioaravelicu5751",
    spotify: "https://open.spotify.com/artist/1HKgbD6noLi48d8pK0eYN0",
    contact:
      "https://wa.me/40724648042?text=Salut%21%20ANDYmedia%20a%20recomandat%20contactul%20dumneavoastr%C4%83.%20V%C4%83%20rog%20s%C4%83-mi%20trimite%C8%9Bi%20disponibilitatea%20%C8%99i%20o%20ofert%C4%83%20orientativ%C4%83%20pentru%20eveniment%20(data%2Foras%2Finterval).%20Mul%C8%9Bumesc!",
  },
  youtubeEmbed: "https://youtu.be/fsKosMWsUyg",
},
  {
    id: "dj-jonny-black-iasi",
    name: "DJ Jonny Black",
    city: "Iași",
    category: "DJ",
    priority: 90,
    description:
      "DJ adaptat publicului și momentului: warm-up corect, peak-time controlat, flow coerent. Focus pe experiență, nu pe “random playlist”.",
    image: "/parteneri/dj-jonny-black-iasi.jpg",
    tags: ["nuntă", "corporate", "party", "open format"],
    links: {
      facebook: "https://facebook.com/eventiasi",
      tiktok: "https://www.tiktok.com/@johnny.events?_r=1&_t=ZN-93mcjtQZu9W",
      contact:
        "https://wa.me/40757666811?text=Salut%21%20ANDYmedia%20a%20recomandat%20contactul%20tau.%20Te%20rog%20sa-mi%20trimiti%20disponibilitatea%20si%20o%20oferta%20orientativa%20pentru%20eveniment%20(data%2Foras%2Finterval).%20Multumesc!",
    },
  },
  {
  id: "fara-zahar",
  name: "Fără Zahăr",
  city: "Iași",
  category: "Trupe colaborări",
  priority: 17,
  description:
    "Fără Zahăr — trupă de muzică & umor (satiră socială) cu show live foarte energic și repertoriu cunoscut. Potrivită pentru festivaluri, evenimente corporate și spectacole (public mare), cu momente interactive și entertainment garantat. Booking (număr publicat frecvent pentru impresariat): 0756 011 001.",
  image: "/parteneri/fara-zahar.jpg",
  tags: ["trupă", "live", "umor", "satiră", "festival", "corporate", "show", "Iași"],
  links: {
    facebook: "https://www.facebook.com/farazahar/",
    instagram: "https://www.instagram.com/trupafarazahar/",
    youtube: "https://www.youtube.com/channel/UC5DLUvo7x0Jd0HZw4GoBing",
    spotify: "https://open.spotify.com/artist/73sGfnuU0aoVWa1oXgBxcu",
    website: "https://farazahar.bandcamp.com/",
    contact:
      "https://wa.me/40756011001?text=Salut%21%20ANDYmedia%20a%20recomandat%20contactul%20dumneavoastr%C4%83.%20V%C4%83%20rog%20s%C4%83-mi%20trimite%C8%9Bi%20disponibilitatea%20%C8%99i%20o%20ofert%C4%83%20orientativ%C4%83%20pentru%20eveniment%20(data%2Foras%2Finterval).%20Mul%C8%9Bumesc%21",
  },
  youtubeEmbed: "https://youtu.be/vJpHg86tQE0",
},
  {
    id: "smart-music-iasi",
    name: "Smart Music",
    city: "Iași",
    category: "Trupe colaborări",
    collaborated: true,
    priority: 55,
    description:
      "Formație de evenimente (colaborare periodică). Repertoriu pentru petreceri / momente dedicate, livrat curat și adaptat publicului.",
    image: "/parteneri/smart-music-iasi.jpg",
    tags: ["formație", "evenimente", "colaborare", "Iași"],
    links: {
      instagram: "https://www.instagram.com/iasi.smartmusic/",
      facebook: "https://www.facebook.com/iasi.smartmusic/",
      youtube: "https://www.youtube.com/@smartmusiciasi",
      tiktok: "https://www.tiktok.com/@smartmusic.iasi",
      contact:
        "https://wa.me/40742453047?text=Salut%21%20ANDYmedia%20a%20recomandat%20contactul%20tau.%20Te%20rog%20sa-mi%20trimiti%20disponibilitatea%20si%20o%20oferta%20orientativa%20pentru%20eveniment%20(data%2Foras%2Finterval).%20Multumesc!",
    },
    youtubeEmbed: "https://www.youtube.com/shorts/USqoBAt16WU?feature=share",
  },

  {
    id: "booking-in-dezvoltare",
    name: "Booking (în dezvoltare)",
    category: "Booking",
    priority: 999,
    description:
      "Adăugăm constant artiști și formații imediat ce avem contactul lor. Dacă vrei recomandări rapide, trimite-ne detaliile evenimentului.",
    image: "/parteneri/booking-andymedia.jpg",
    tags: ["booking", "artiști", "formații", "DJ"],
    links: {
      contact: "/cere-oferta",
    },
  },
];
