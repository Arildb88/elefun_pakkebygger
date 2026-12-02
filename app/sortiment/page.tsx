import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ChevronRight } from "lucide-react";
import { SHELF_CATEGORIES, categoryHref, formatFetchedAt, productCount } from "@/lib/elefun-shelves";
import { CategoryIcon } from "@/components/category-icons";
import { ProductCard } from "@/components/store-ui";
import { ShelfSection } from "@/components/shelf-ui";
import { siteMenu } from "@/lib/site-menu";
import { loadCatalog } from "@/lib/catalog";
import { CATEGORIES } from "@/lib/store";

export const metadata:Metadata={title:"Sortiment – Elefun",description:"Et utvalg fra Elefuns kategorier, fra 3D-print til modelljernbane."};

const menuShelfGroups:Record<string,string[]>={
  radiostyrt:["biler","bater","droner","droner-for-fpv","fly","helikopter"],
  "rc-utstyr":["batteri-ladere","motor-tilbehor","radioutstyr","kamerautstyr","verktoy-utstyr-tilbehor"],
  "3d-print-maker":["3d-print"],
  modellbygging:["modellbygging-lego-byggesett","modelljernbane"],
  "energi-elkjoeretoey":["solenergi","sparkesykler-elkjoretoy"],
  "hobby-fritid":["raketter","sport-spill-hobby"],
  snarveier:["outlet"],
};

const builderCategoryGroups:Record<string,string[]>={
  radiostyrt:["biler","baater","droner","fpv","fly"],
  "rc-utstyr":["batterier-og-ladere","kontrollere"],
};

type Params={searchParams:Promise<Record<string,string|string[]|undefined>>};

export default async function AssortmentPage({searchParams}:Params){
  const query=await searchParams;
  const group=typeof query.gruppe==="string"?query.gruppe:undefined;
  const menuCategory=group?siteMenu().find(c=>c.slug===group):undefined;
  if(group&&!menuCategory) notFound();
  const included=group?menuShelfGroups[group]??[]:undefined;
  const categories=included?SHELF_CATEGORIES.filter(c=>included.includes(c.slug)):SHELF_CATEGORIES;
  if(group&&!categories.length) notFound();

  const storeSlugs=group?builderCategoryGroups[group]??[]:[];
  const catalog=storeSlugs.length?await loadCatalog():[];
  const builderSets=storeSlugs.flatMap(slug=>{
    const category=CATEGORIES.find(c=>c.slug===slug);
    if(!category) return [];
    const products=catalog.filter(category.match).slice(0,4);
    return products.length?[{category,products}]:[];
  });

  if(group){
    return <main className="store-main">
      <nav className="crumbs" aria-label="Brødsmuler"><Link href="/">Forside</Link><ChevronRight size={14} aria-hidden/><Link href="/sortiment">Sortiment</Link><ChevronRight size={14} aria-hidden/><span aria-current="page">{menuCategory!.name}</span></nav>
      <header className="page-head">
        <h1>{menuCategory!.name}</h1>
        <p>Eksempler på produkter fra relevante kategorier. Produktnavn, bilder og priser er hentet fra Elefuns sortiment {formatFetchedAt()}.</p>
      </header>
      {builderSets.length>0&&<section className="shelf" aria-labelledby="builder-products-title">
        <div className="section-head section-head-row"><div><p className="eyebrow">Fra pakkebyggeren</p><h2 id="builder-products-title">Produkter du kan velge allerede</h2></div></div>
        {builderSets.map(set=><div className="shelf" key={set.category.slug}>
          <div className="section-head"><h3>{set.category.label}</h3></div>
          <div className="product-grid shelf-grid">{set.products.map(product=><ProductCard key={product.id} product={product}/>)}</div>
        </div>)}
      </section>}
      {categories.flatMap(c=>c.subs.map(s=><ShelfSection key={c.slug+"-"+s.slug} category={c} shelf={s} showAll/>))}
    </main>;
  }

  return <main className="store-main">
    <nav className="crumbs" aria-label="Brødsmuler"><Link href="/">Forside</Link><ChevronRight size={14} aria-hidden/><span aria-current="page">Sortiment</span></nav>
    <header className="page-head">
      <h1>Sortiment</h1>
      <p>Et håndplukket utvalg fra {SHELF_CATEGORIES.length} av Elefuns kategorier. Varene og prisene er hentet fra elefun.no {formatFetchedAt()}.</p>
    </header>
    <ul className="cat-tiles">
      {SHELF_CATEGORIES.map(c=>{
        return <li key={c.id}>
          <Link className="cat-tile" href={categoryHref(c)}>
            <span className="cat-tile-icon"><CategoryIcon name={c.icon} size={24}/></span>
            <span className="cat-tile-body">
              <strong>{c.name}</strong>
              <small>{c.subs.map(s=>s.name).join(" · ")}</small>
            </span>
            <span className="cat-tile-count">{productCount(c)} varer <ArrowRight size={15} aria-hidden/></span>
          </Link>
        </li>;
      })}
    </ul>
  </main>;
}
