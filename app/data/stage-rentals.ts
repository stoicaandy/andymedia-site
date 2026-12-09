import { GEAR_TABLE } from "./gear-table";

export const stageRentals = [
  {
    id: "scena",
    navLabel: "Podium și scenă modulară",
    name: "Închiriere podium, scenă modulară, buteci și practicabile",
    description: "Închiriem podium de scenă și practicabile în Iași, în Moldova și în țară, în funcție de proiect. Poți solicita podiumul separat sau îl putem integra într-o producție tehnică completă.",
    inventory: GEAR_TABLE.filter(({ nr }) => nr === 51),
    inventoryTitle: "Module de podium în inventar",
    application: "Butecile sau practicabilele formează podina scenei. Alegem suprafața, înălțimea și poziționarea în funcție de accesul în locație, vizibilitatea publicului și spațiul necesar artiștilor sau echipamentelor.",
    action: "Cere ofertă pentru podium",
    related: { href: "#truss", label: "Vezi și schela pentru lumini" },
    image: {
      src: "/portofoliu/portf1/1.jpg",
      alt: "Scena cu formație live la Balul Vieții din Iași",
      label: "Scenă pentru trupă live, Balul Vieții din Iași",
    },
  },
  {
    id: "truss",
    navLabel: "Schelă aluminiu și Truss",
    name: "Închiriere schelă de aluminiu, Truss și rigging pentru lumini de scenă",
    description: "Închiriem Truss și schelă de aluminiu pentru lumini de scenă în Iași, în Moldova și în țară, în funcție de proiect. Structurile pot fi solicitate separat sau împreună cu iluminatul, sunetul și ecranele LED.",
    inventory: GEAR_TABLE.filter(({ nr }) => nr >= 37 && nr <= 42),
    inventoryTitle: "Traverse Truss și elevatoare în inventar",
    application: "Pentru o schelă de lumini, stabilim configurația de rigging în funcție de locație, aparatele care trebuie montate și condițiile de montaj. Confirmăm disponibilitatea componentelor pentru data evenimentului.",
    action: "Cere ofertă pentru Truss",
    related: { href: "#lumini", label: "Vezi luminile de scenă" },
    image: {
      src: "/servicii/rig-lights.jpg",
      alt: "Traverse din aluminiu cu corpuri de iluminat montate deasupra unei scene de concert",
      label: "Schelă pentru lumini într-o producție de concert",
    },
  },
];
