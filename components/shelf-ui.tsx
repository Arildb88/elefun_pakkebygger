import Link from "next/link";
import { ArrowRight, Star } from "lucide-react";
import { discountPercent, productHref, shelfHref, type Shelf, type ShelfCategory, type ShelfProduct } from "@/lib/shelf-types";
import { cleanName, money } from "@/lib/store";
import { AddToCart } from "./cart-controls";

export function StockLine({stock}:{stock:ShelfProduct["stock"]}){
  return <span className={`stock ${stock.inStock?"stock-in":"stock-out"}`}><i aria-hidden/>{stock.label}</span>;
}

export function ShelfCard({product,href,priority=false}:{product:ShelfProduct;href:string;priority?:boolean}){
  const name=cleanName(product.name);
  const off=discountPercent(product);
  return <article className="pcard scard">
    <Link className="pcard-media scard-media" href={href} tabIndex={-1} aria-hidden="true">
      {product.imageUrl&&<img src={product.imageUrl} alt="" loading={priority?"eager":"lazy"}/>}
      {off>0&&<span className="scard-badge">−{off} %</span>}
    </Link>
    <div className="pcard-body">
      {product.brand&&<span className="scard-brand">{product.brand}</span>}
      <h3><Link href={href}>{name}</Link></h3>
      {product.description&&<p className="scard-description">{product.description}</p>}
      <div className="scard-meta">
        <StockLine stock={product.stock}/>
        {product.reviews>0&&<span className="scard-reviews"><Star size={13} aria-hidden/>{product.reviews} <span className="sr-only">omtaler</span></span>}
      </div>
      <div className="pcard-foot">
        <div className="scard-price">
          <strong className="price">{money(product.price)}</strong>
          {product.previousPrice&&<s className="price">{money(product.previousPrice)}</s>}
        </div>
        {product.stock.inStock
          ?<AddToCart product={{id:`elefun-${product.id}`,name:product.name,price:product.price}}/>
          :<span className="btn-secondary scard-ext" aria-disabled="true">Ikke tilgjengelig i prototypen</span>}
      </div>
    </div>
  </article>;
}

export function ShelfNav({category,current}:{category:ShelfCategory;current?:Shelf}){
  return <nav className="shelf-nav" aria-label={`Underkategorier i ${category.name}`}>
    <ul>
      {category.subs.map(s=><li key={s.id}>
        <Link href={shelfHref(category,s)} aria-current={s.id===current?.id?"page":undefined}>{s.name}<small>{s.products.length}</small></Link>
      </li>)}
    </ul>
  </nav>;
}

export function ShelfSection({category,shelf,showAll=false}:{category:ShelfCategory;shelf:Shelf;showAll?:boolean}){
  const href=shelfHref(category,shelf);
  const products=showAll?shelf.products:shelf.products.slice(0,4);
  return <section className="shelf" aria-labelledby={`shelf-${shelf.id}`}>
    <div className="section-head section-head-row">
      <div>
        {shelf.column&&<p className="eyebrow">{shelf.column}</p>}
        <h2 id={`shelf-${shelf.id}`}><Link href={href}>{shelf.name}</Link></h2>
      </div>
      <Link href={href}>Se utvalget ({shelf.products.length}) <ArrowRight size={16} aria-hidden/></Link>
    </div>
    <div className="product-grid shelf-grid">{products.map(p=><ShelfCard key={p.id} product={p} href={productHref(category,shelf,p)}/>)}</div>
  </section>;
}
