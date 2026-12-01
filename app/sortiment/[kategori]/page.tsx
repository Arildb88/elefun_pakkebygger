import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { SHELF_CATEGORIES, findCategory, productCount } from "@/lib/elefun-shelves";
import { ShelfNav, ShelfSection } from "@/components/shelf-ui";
import { CategoryIcon } from "@/components/category-icons";
import { ProductCard } from "@/components/store-ui";
import { loadCatalog } from "@/lib/catalog";
import { CATEGORIES } from "@/lib/store";

type Params={params:Promise<{kategori:string}>};

const builderCategoryByShelf:Record<string,string>={
  biler:"biler",bater:"baater",droner:"droner","droner-for-fpv":"fpv",fly:"fly",
  "batteri-ladere":"batterier-og-ladere",radioutstyr:"kontrollere",
};

export function generateStaticParams(){return SHELF_CATEGORIES.map(c=>({kategori:c.slug}));}

export async function generateMetadata({params}:Params):Promise<Metadata>{
  const category=findCategory((await params).kategori);
  return category?{title:`${category.name} – Elefun`}:{};
}

export default async function ShelfCategoryPage({params}:Params){
  const category=findCategory((await params).kategori);
  if(!category) notFound();
  const storeSlug=builderCategoryByShelf[category.slug];
  const storeCategory=CATEGORIES.find(c=>c.slug===storeSlug);
  const builderProducts=storeCategory?(await loadCatalog()).filter(storeCategory.match).slice(0,4):[];

  return <main className="store-main">
    <nav className="crumbs" aria-label="Brødsmuler">
      <Link href="/">Forside</Link><ChevronRight size={14} aria-hidden/>
      <Link href="/sortiment">Sortiment</Link><ChevronRight size={14} aria-hidden/>
      <span aria-current="page">{category.name}</span>
    </nav>
    <header className="page-head shelf-head">
      <span className="shelf-head-icon"><CategoryIcon name={category.icon} size={30}/></span>
      <div>
        <h1>{category.name}</h1>
        <p>{productCount(category)} eksempelvarer fordelt på {category.subs.length} underkategorier.</p>
      </div>
    </header>
    {builderProducts.length>0&&<section className="shelf" aria-labelledby="builder-examples">
      <div className="section-head section-head-row"><div><p className="eyebrow">Fra pakkebyggeren</p><h2 id="builder-examples">Modeller som allerede kan velges</h2></div></div>
      <div className="product-grid shelf-grid">{builderProducts.map(p=><ProductCard key={p.id} product={p}/>)}</div>
    </section>}
    <ShelfNav category={category}/>
    {category.subs.map(s=><ShelfSection key={s.id} category={category} shelf={s}/>)}
  </main>;
}
