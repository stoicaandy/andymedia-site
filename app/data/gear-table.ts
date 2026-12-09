
// app/data/gear-table.ts

export type GearRow = {
  nr: number;
  name: string;
  description: string;
  stock: string;
  notes?: string;
};

export const GEAR_TABLE: GearRow[] = [

  // ==================================================
  // AUDIO PROFESIONAL – PA / AMPLIFICARE / MONITORIZARE
  // ==================================================

  {
    nr: 1,
    name: "d&b audiotechnik D80",
    description: "Amplificator profesional cu DSP, 4 canale",
    stock: "2 Buc",
    notes: "Bucată",
  },

  {
    nr: 2,
    name: "d&b audiotechnik D20",
    description: "Amplificator profesional cu DSP, 4 canale",
    stock: "1 Buc",
    notes: "Bucată",
  },

  {
    nr: 3,
    name: "d&b audiotechnik V7P",
    description: "Boxă profesională Point Source – V-Series",
    stock: "2 Buc",
    notes: "Pereche • Amp neincl.",
  },

  {
    nr: 4,
    name: "d&b audiotechnik V10P",
    description: "Boxă profesională Point Source – V-Series",
    stock: "2 Buc",
    notes: "Pereche • Amp neincl.",
  },

  {
    nr: 5,
    name: "d&b audiotechnik V-SUB",
    description: "Subwoofer profesional cardioid – V-Series",
    stock: "6 Buc",
    notes: "Bucată • Amp neincl.",
  },

  {
    nr: 6,
    name: "d&b audiotechnik B6-SUB",
    description: "Subwoofer profesional bass-reflex, 18 inch",
    stock: "2 Buc",
    notes: "Bucată • Amp neincl.",
  },

  {
    nr: 7,
    name: "d&b audiotechnik Y10P",
    description: "Boxă profesională Point Source – Y-Series",
    stock: "4 Buc",
    notes: "Pereche • Amp neincl.",
  },

  {
    nr: 8,
    name: "RCF HDL 20-A",
    description: "Modul activ Line Array pentru sonorizare profesională",
    stock: "8 Buc",
    notes: "Pereche • Active",
  },

  {
    nr: 9,
    name: "d&b audiotechnik M4",
    description: "Monitor profesional de scenă – Wedge",
    stock: "6 Buc",
    notes: "Bucată • Amp neincl.",
  },

  // ==================================================
  // MIXERE DIGITALE / STAGEBOX / RF
  // ==================================================

  {
    nr: 10,
    name: "Midas M32C",
    description: "Mixer digital profesional pentru mixaj live și monitorizare",
    stock: "1 Buc",
    notes: "",
  },

  {
    nr: 11,
    name: "Midas DL32",
    description: "Stagebox digital AES50 – 32 intrări și 16 ieșiri",
    stock: "1 Buc",
    notes: "RACK 4U",
  },

  {
    nr: 12,
    name: "Behringer WING",
    description: "Consolă digitală profesională pentru mixaj live FOH și monitorizare",
    stock: "1 Buc",
    notes: "Fără Stagebox",
  },

  {
    nr: 13,
    name: "Audix AP Wireless",
    description: "Sistem profesional de microfoane wireless",
    stock: "4 Buc",
    notes: "RACK 5U • Set 4 • Pocket",
  },

  {
    nr: 14,
    name: "Shure QLX-D Beta 58A",
    description: "Sistem profesional de microfon digital wireless pentru voce",
    stock: "2 Buc",
    notes: "Bucată • Pocket",
  },

  {
    nr: 15,
    name: "Sennheiser EW IEM G4",
    description: "Sistem wireless profesional de monitorizare In-Ear, cu două receptoare bodypack",
    stock: "1 Buc",
    notes: "Bucată",
  },

  {
    nr: 16,
    name: "the box pro DSX 115 M",
    description: "Monitor activ de scenă – Wedge",
    stock: "2 Buc",
    notes: "Bucată • Active",
  },

  // ==================================================
  // MICROFOANE INSTRUMENTALE / HEADSET
  // ==================================================

  {
    nr: 17,
    name: "the t.bone Ovid CC 100",
    description: "Microfon pentru instrumente muzicale",
    stock: "10 Buc",
    notes: "Set 10 Buc",
  },

  {
    nr: 18,
    name: "the t.bone Lucan CC 200",
    description: "Microfon pentru instrumente muzicale",
    stock: "2 Buc",
    notes: "Bucată",
  },

  {
    nr: 19,
    name: "Shure Beta 98H",
    description: "Microfon condensator pentru instrumente muzicale",
    stock: "1 Buc",
    notes: "Bucată",
  },

  {
    nr: 20,
    name: "DPA 4088",
    description: "Microfon profesional headset cardioid pentru voce și speech",
    stock: "1 Buc",
    notes: "Bucată • Conector Shure",
  },

  {
    nr: 21,
    name: "Shure PG30",
    description: "Microfon headset pentru voce și prezentări",
    stock: "1 Buc",
    notes: "Bucată • Conector Shure",
  },

  {
    nr: 22,
    name: "Shure PG4 + PG1",
    description: "Sistem wireless cu receptor și transmițător bodypack",
    stock: "1 Buc",
    notes: "Bucată",
  },

  // ==================================================
  // PROCESARE AUDIO / INGINERIE / MĂSURĂTORI
  // ==================================================

  {
    nr: 23,
    name: "Waves VST Livebox",
    description: "Sistem de procesare audio live VST – Intel Core i9 Gen 14, Dante și SoundGrid",
    stock: "1 Buc",
    notes: "Bucată",
  },

  {
    nr: 24,
    name: "d&b audiotechnik Y7P",
    description: "Boxă profesională Point Source – Y-Series",
    stock: "2 Buc",
    notes: "Pereche • Amp neincl.",
  },

  {
    nr: 25,
    name: "RCF SUB 8004-AS",
    description: "Subwoofer activ profesional pentru sisteme PA",
    stock: "6 Buc",
    notes: "Bucată • Active",
  },

  {
    nr: 26,
    name: "iSEMcon EMX-7150",
    description: "Microfon profesional de măsură pentru analiză și calibrare acustică",
    stock: "1 Buc",
    notes: "Bucată",
  },

  {
    nr: 27,
    name: "MOTU M4",
    description: "Interfață audio USB – 4 intrări și 4 ieșiri",
    stock: "1 Buc",
    notes: "Bucată",
  },

  // ==================================================
  // LUMINI PROFESIONALE DE SCENĂ
  // ==================================================

  {
    nr: 30,
    name: "10R Pointe 280W",
    description: "Moving Head Beam / Spot pentru iluminat scenic",
    stock: "8 Buc",
    notes: "Pereche",
  },

  {
    nr: 31,
    name: "7R Sharpy",
    description: "Moving Head Beam pentru concerte și spectacole",
    stock: "12 Buc",
    notes: "Pereche",
  },

  {
    nr: 32,
    name: "36 × 18W RGBWA Zoom",
    description: "Moving Head Wash LED cu zoom",
    stock: "12 Buc",
    notes: "Case 4 Buc",
  },

  {
    nr: 33,
    name: "18 × 18W RGBWA",
    description: "PAR LED pentru iluminat arhitectural și ambiental",
    stock: "20 Buc",
    notes: "Case 9 Buc",
  },

  {
    nr: 34,
    name: "SHEHDS RGB Flash",
    description: "Flash LED RGB de 200W pentru efecte scenice",
    stock: "18 Buc",
    notes: "Case 6 Buc",
  },

  {
    nr: 35,
    name: "RETRO 6 × 50W COB LED",
    description: "Bară LED Retro pentru design și efecte scenice",
    stock: "8 Buc",
    notes: "Case 4 Buc",
  },

  // ==================================================
  // ECRANE LED / PRODUCȚIE VIDEO
  // ==================================================

  {
    nr: 36,
    name: "Ecran LED P3.9 Indoor",
    description: "Ecran video LED modular de interior, pixel pitch 3,9 mm",
    stock: "18 mp",
    notes: "Case 3 mp",
  },

  // ==================================================
  // SCENOTEHNICĂ / TRUSS / STRUCTURI
  // ==================================================

  {
    nr: 37,
    name: "Traversă aluminiu 4P 300",
    description: "Grindă Truss din aluminiu, 2 metri",
    stock: "15 Buc",
    notes: "Bucată",
  },

  {
    nr: 38,
    name: "Traversă aluminiu 4P 300",
    description: "Grindă Truss din aluminiu, 3 metri",
    stock: "2 Buc",
    notes: "Bucată",
  },

  {
    nr: 39,
    name: "Traversă aluminiu 4P 300",
    description: "Grindă Truss din aluminiu, 1,5 metri",
    stock: "2 Buc",
    notes: "Bucată",
  },

  {
    nr: 40,
    name: "Traversă aluminiu 3P 300",
    description: "Grindă Truss triunghiulară din aluminiu, 2 metri",
    stock: "5 Buc",
    notes: "Bucată",
  },

  {
    nr: 41,
    name: "Wind Up 85 kg – 3 m",
    description: "Elevator pentru structuri și echipamente scenice",
    stock: "4 Buc",
    notes: "Bucată",
  },

  {
    nr: 42,
    name: "Lift 200 kg – 4 m",
    description: "Elevator pentru structuri și echipamente scenice",
    stock: "4 Buc",
    notes: "Bucată",
  },

  // ==================================================
  // CONTROL VIDEO / CONTROL LUMINI
  // ==================================================

  {
    nr: 43,
    name: "NovaStar LED Video Processor",
    description: "Procesor video și scaler pentru controlul ecranelor LED",
    stock: "2 Buc",
    notes: "Bucată",
  },

  {
    nr: 44,
    name: "Lenovo Laptop Windows",
    description: "Laptop pentru operare tehnică și aplicații multimedia",
    stock: "1 Buc",
    notes: "Bucată",
  },

  {
    nr: 45,
    name: "Apple MacBook M4",
    description: "Laptop Apple Silicon pentru producție și operare tehnică",
    stock: "1 Buc",
    notes: "Bucată",
  },

  {
    nr: 46,
    name: "Avolites Tiger T",
    description: "Consolă profesională de lumini cu software Titan și control DMX",
    stock: "1 Buc",
    notes: "Bucată",
  },

  {
    nr: 47,
    name: "Avolites T1",
    description: "Interfață USB DMX pentru controlul luminilor prin Avolites Titan",
    stock: "1 Buc",
    notes: "Bucată",
  },

  // ==================================================
  // EFECTE SCENICE / ILUMINAT SPECIAL
  // ==================================================

  {
    nr: 48,
    name: "Vertical FOG 1500 RGB",
    description: "Mașină de fum vertical cu iluminare RGB",
    stock: "2 Buc",
    notes: "Bucată",
  },

  {
    nr: 49,
    name: "SHEHDS LEKO LED Profile",
    description: "Proiector LED Profile pentru iluminat scenic",
    stock: "2 Buc",
    notes: "Fără stativ",
  },

  {
    nr: 50,
    name: "ROBE FOG Machine",
    description: "Mașină de fum pentru scenă, cu control DMX",
    stock: "1 Buc",
    notes: "Bucată",
  },

  // ==================================================
  // SCENĂ MODULARĂ
  // ==================================================

  {
    nr: 51,
    name: "Podium modular de scenă",
    description: "Element de scenă 2 × 1 m, înălțime 20 / 40 / 60 cm",
    stock: "12 Buc",
    notes: "Picioare incluse",
  },

];
