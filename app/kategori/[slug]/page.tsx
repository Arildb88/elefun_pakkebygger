import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, ArrowLeft } from "lucide-react";
import { menuGroupSlug, siteMenu } from "@/lib/site-menu";
import { CategoryIcon } from "@/components/category-icons";

export const dynamic="force-dynamic";

type Params={params:Promise<{slug:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>};

export default async function CategoryPage({params,searchParams}:Params){
  const [{slug},query]=await Promise.all([params,searchParams]);
  const gruppe=typeof query.gruppe==="string"?query.gruppe:undefined;
  const underkategori=typeof query.underkategori==="string"?query.underkategori:undefined;
  const category=siteMenu().find(item=>item.slug===slug);
  if(!category||category.slug==="pakkebygger") notFound();

  const group=gruppe?category.columns.find(item=>menuGroupSlug(item.title)===gruppe):undefined;
  if(gruppe&&!group) notFound();
  const leaf=underkategori?category.columns.flatMap(item=>item.links).find(item=>item.href.endsWith(`underkategori=${underkategori}`)):undefined;
  if(underkategori&&!leaf) notFound();

  const title=leaf?.name??group?.title??category.name;
  const groups=group?[group]:category.columns;
  const crumbs=<nav className="crumbs" aria-label="Brødsmuler">
    <Link href="/">Forside</Link><ChevronRight size={14} aria-hidden/>
    {group?<><Link href={category.href}>{category.name}</Link><ChevronRight size={14} aria-hidden/></>:null}
    <span aria-current="page">{title}</span>
  </nav>;

  return <main className="store-main">
    {crumbs}
    <header className="page-head">
      <p className="eyebrow">{category.name}</p>
      <h1>{title}</h1>
      <p>Kategorioversikt i studentprototypen. Produkter legges eventuelt til senere.</p>
    </header>

    {!leaf?(
      <div className="cat-tiles">
        {groups.map(col=>{
          const groupHref=`${category.href}?gruppe=${menuGroupSlug(col.title)}`;
          return <section className="cat-tile" key={col.title}>
            <span className="cat-tile-icon"><CategoryIcon name={col.icon} size={24}/></span>
            <div className="cat-tile-body">
              <strong><Link href={groupHref}>{col.title}</Link></strong>
              <small>{col.links.map((item,index)=><span key={item.href}>{index>0?" · ":""}<Link href={item.href}>{item.name}</Link></span>)}</small>
              <span className="cat-tile-count">Åpne kategori <ChevronRight size={16} aria-hidden/></span>
            </div>
          </section>;
        })}
      </div>
    ):null}

    <section className="empty-category" aria-live="polite">
      <h2>Ingen produkter i denne kategorien ennå</h2>
      <p>Lenken fungerer, men produktutvalget er ikke lagt inn i prototypen.</p>
    </section>
    <p className="back-link"><Link href={group?category.href:"/"}><ArrowLeft size={16} aria-hidden/> Tilbake</Link></p>
  </main>;
}
