export type MenuLink={name:string;href:string};
export type MenuColumn={title:string;icon:string;links:MenuLink[]};
export type MenuCategory={slug:string;name:string;href:string;columns:MenuColumn[]};

export const menuGroupSlug=(title:string)=>title.toLowerCase().replace(/æ/g,"ae").replace(/ø/g,"o").replace(/å/g,"a").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");

const category=(slug:string,name:string,groups:[string,string,string[]][]):MenuCategory=>({
  slug,name,href:`/kategori/${slug}`,
  columns:groups.map(([title,icon,labels])=>({
    title,icon,
    links:labels.map(label=>({name:label,href:`/kategori/${slug}?underkategori=${menuGroupSlug(label)}`})),
  })),
});

const menu:MenuCategory[]=[
  {
    slug:"pakkebygger",name:"Pakkebygger",href:"/",
    columns:[{title:"Velg modelltype",icon:"inbox-in",links:[
      {name:"Bil",href:"/#car"},{name:"Båt",href:"/#boat"},{name:"Drone",href:"/#drone"},{name:"Fly",href:"/#plane"},
    ]}],
  },
  category("radiostyrt","Radiostyrt (RC)",[
    ["Biler","car-side",["Buggy","Crawler","Monstertruck","Truggy","On-road"]],
    ["Båter","ship",["Racerbåter","Seilbåter","Redningsbåter"]],
    ["Fly","plane",["Sjøfly","Sport","Indoor","EDF / Jet"]],
    ["Helikopter","helicopter",["Skalahelikopter","3D-helikopter","Helikoptertilbehør"]],
    ["Droner","drone",["Kameradroner","FPV","Freestyle","Racing"]],
  ]),
  category("rc-utstyr","RC-utstyr og deler",[
    ["Batteri & ladere","battery-full",["Batterier","2S","3S","4S","5S og større","Ladere"]],
    ["Motor & drivverk","gear",["Elektromotorer","Børsteløse motorer","Servoer","Fartskontrollere"]],
    ["Radioutstyr","walkie-talkie",["Sendere","Mottakere","Antenner"]],
    ["Kamera og FPV-utstyr","camera-security",["FPV-kamera","Videobriller","Videosendere og mottakere"]],
    ["Verktøy og reservedeler","screwdriver-wrench",["Reservedeler","Verktøy","Kontakter og kabler"]],
  ]),
  category("3d-print-maker","3D-print & maker",[
    ["3D-print","3dprint",["3D-printere","Filament","Resin","3D-scannere"]],
    ["Maskiner","bore-hole",["CNC-maskiner","Laser kutting og gravering","UV-printere"]],
    ["Utstyr","screwdriver-wrench",["Maker-utstyr","Tilbehør og options"]],
  ]),
  category("modellbygging","Modellbygging og modelljernbane",[
    ["Modellbygging","block-brick",["Plastbyggesett","Trebyggesett","Metallbyggesett","Diecast-modeller","LEGO og byggesett"]],
    ["Modelljernbane","train",["Togsett","Lokomotiv","Skinner","Vogner","Landskap"]],
  ]),
  category("energi-elkjoeretoey","Energi og elkjøretøy",[
    ["Solenergi","solar-panel",["Solcellepanel","Pakkeløsninger","Invertere","Batteribank"]],
    ["Elkjøretøy","scooter",["Sparkesykler","GoKart","Elektrisk longboard","Elbilladere"]],
  ]),
  category("hobby-fritid","Hobby og fritid",[
    ["Raketter","rocket",["Rakett-startsett","Raketter","Motorer og tilbehør"]],
    ["Sport, spill og hobby","puzzle",["Dart","Frisbeegolf","Magnetfiske","Metalldetektorer","Miniatyrspill","Roboter","Tenkespill"]],
  ]),
  category("snarveier","Tilbud og snarveier",[
    ["Kundesnarveier","badge-percent",["Ukens tilbud","Outlet","Mine favoritter","Gavekort"]],
  ]),
];

export function siteMenu(_products?:unknown):MenuCategory[]{return menu;}
