export type MenuLink={name:string;href:string};
export type MenuColumn={title:string;icon:string;href:string;links:MenuLink[]};
export type MenuCategory={slug:string;name:string;href:string;columns:MenuColumn[]};

export const menuGroupSlug=(title:string)=>title.toLowerCase().replace(/æ/g,"ae").replace(/ø/g,"o").replace(/å/g,"a").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");

type MenuGroup=[title:string,icon:string,shelfCategory:string,items:[name:string,shelf?:string][]];
const shelf=(category:string,subcategory?:string)=>subcategory?(subcategory.includes("/")?"/sortiment/"+subcategory:"/sortiment/"+category+"/"+subcategory):"/sortiment/"+category;
const makeCategory=(slug:string,name:string,groups:MenuGroup[]):MenuCategory=>({
  slug,name,href:"/sortiment?gruppe="+slug,
  columns:groups.map(([title,icon,categorySlug,items])=>({
    title,icon,href:shelf(categorySlug),
    links:items.map(([label,subcategory])=>({name:label,href:shelf(categorySlug,subcategory)})),
  })),
});

const menu:MenuCategory[]=[
  {
    slug:"pakkebygger",name:"Pakkebygger",href:"/",
    columns:[{title:"Velg modelltype",icon:"inbox-in",href:"/",links:[
      {name:"Bil",href:"/#car"},{name:"Båt",href:"/#boat"},{name:"Drone",href:"/#drone"},{name:"Fly",href:"/#plane"},
    ]}],
  },
  {
    slug:"pakkekonsulent",name:"Pakkekonsulent",href:"/assistent",columns:[],
  },
  makeCategory("radiostyrt","Radiostyrt (RC)",[
    ["Biler","car-side","biler",[["Buggy","alle-elektrobiler"],["Crawler","alle-elektrobiler"],["Monstertruck","alle-elektrobiler"],["Truggy","alle-elektrobiler"],["On-road","alle-elektrobiler"]]],
    ["Båter","ship","bater",[["Racerbåter","elektrobater"],["Seilbåter","seilbater"],["Redningsbåter","elektrobater"]]],
    ["Fly","plane","fly",[["Sjøfly","komplette-flypakker"],["Sport","acro-3d"],["Indoor","komplette-flypakker"],["EDF / Jet","alle-elektrofly"]]],
    ["Helikopter","helicopter","helikopter",[["Skalahelikopter","helikoptre"],["3D-helikopter","helikoptre"],["Helikoptertilbehør","helitilbehor"]]],
    ["Droner","drone","droner",[["Kameradroner","droner-for-industri"],["FPV","droner-for-fpv/ferdigbygget"],["Freestyle","droner-for-fpv/ferdigbygget"],["Racing","droner-for-fpv/ferdigbygget"]]],
  ]),
  makeCategory("rc-utstyr","RC-utstyr og deler",[
    ["Batteri & ladere","battery-full","batteri-ladere",[["Batterier","li-po-for-fpv-race"],["2S","li-po-for-fpv-race"],["3S","li-po-for-fpv-race"],["4S","li-po-for-fpv-race"],["5S og større","li-po-for-fpv-race"],["Ladere","computerladere-lipo-nimh"]]],
    ["Motor & drivverk","gear","motor-tilbehor",[["Elektromotorer","el-motor-esc-tilbehor"],["Børsteløse motorer","el-motor-esc-tilbehor"],["Servoer","el-motor-esc-tilbehor"],["Bilmotorer","bilmotorer"]]],
    ["Radioutstyr","walkie-talkie","radioutstyr",[["Sendere","sendepult-nakkestropp"],["Mottakere","bil-batmottakere"],["Antenner","bil-batmottakere"]]],
    ["Kamera og FPV-utstyr","camera-security","kamerautstyr",[["Kamera","kamera"],["FPV-kamera","fpv-kamera-og-sett"],["Videobriller","fpv-kamera-og-sett"]]],
    ["Verktøy og reservedeler","screwdriver-wrench","verktoy-utstyr-tilbehor",[["Reservedeler","kulelager"],["Verktøy","loddeutstyr"],["Kontakter og kabler","loddeutstyr"]]],
  ]),
  makeCategory("3d-print-maker","3D-print & maker",[
    ["3D-print","3dprint","3d-print",[["3D-printere","3d-printere"],["Filament","3d-printere"],["Resin","3d-printere"],["3D-scannere","3d-scanner"]]],
    ["Maskiner","bore-hole","3d-print",[["CNC-maskiner","cnc-maskiner"],["Laser kutting og gravering","laser-kutte-graveringsmaskiner"]]],
    ["Utstyr","screwdriver-wrench","3d-print",[["Maker-utstyr","cnc-maskiner"],["Tilbehør og options","laser-kutte-graveringsmaskiner"]]],
  ]),
  makeCategory("modellbygging","Modellbygging og modelljernbane",[
    ["Modellbygging","block-brick","modellbygging-lego-byggesett",[["Plastbyggesett","startsett-modellbygging"],["Trebyggesett","startsett-modellbygging"],["Metallbyggesett","startsett-modellbygging"],["Diecast-modeller","startsett-modellbygging"],["LEGO og byggesett","startsett-modellbygging"]]],
    ["Modelljernbane","train","modelljernbane",[["Togsett","alle-togsett"],["Lokomotiv","h0-marklin"],["Skinner","startsett-h0-digital"],["Vogner","startsett-h0-digital"],["Landskap","startsett-g-inne-ute"]]],
  ]),
  makeCategory("energi-elkjoeretoey","Energi og elkjøretøy",[
    ["Solenergi","solar-panel","solenergi",[["Solcellepanel","solceller-og-stromstasjoner"],["Pakkeløsninger","solceller-og-stromstasjoner"],["Strømstasjoner","solceller-og-stromstasjoner"]]],
    ["Elkjøretøy","scooter","sparkesykler-elkjoretoy",[["Sparkesykler","elektrisk-sparkesykkel"],["GoKart","elektrisk-sparkesykkel"],["Elektrisk longboard","elektrisk-sparkesykkel"],["Elbilladere","elektrisk-sparkesykkel"]]],
  ]),
  makeCategory("hobby-fritid","Hobby og fritid",[
    ["Raketter","rocket","raketter",[["Rakett-startsett","rakett-startsett"],["Raketter","raketter-singelmotor"],["Motorer og tilbehør","raketter-multimotor"]]],
    ["Sport, spill og hobby","puzzle","sport-spill-hobby",[["Dart","magnetfiske"],["Frisbeegolf","magnetfiske"],["Magnetfiske","magnetfiske"],["Metalldetektorer","metalldetektorer"],["Miniatyrspill","bengalske-fakler"],["Roboter","metalldetektorer"],["Tenkespill","bengalske-fakler"]]],
  ]),
  makeCategory("snarveier","Tilbud og snarveier",[
    ["Kundesnarveier","badge-percent","outlet",[["Ukens tilbud","demovarer"],["Outlet","demovarer"],["Mine favoritter","bil-tilbehor"],["Gavekort","demovarer"]]],
  ]),
];

export function siteMenu(_products?:unknown):MenuCategory[]{return menu;}
