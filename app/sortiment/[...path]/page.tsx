import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { CategoryIcon } from "@/components/category-icons";
import { AddToCart } from "@/components/cart-controls";
import { ShelfCard, ShelfNav, StockLine } from "@/components/shelf-ui";
import {
  SHELF_CATEGORIES,
  findCategory,
  findProduct,
  findShelf,
  formatFetchedAt,
  productCount,
  type Shelf,
  type ShelfCategory,
  type ShelfProduct,
} from "@/lib/elefun-shelves";
import { cleanName, money } from "@/lib/store";

type Params = { params: Promise<{ path: string[] }> };

function Crumbs({ category, shelf, product }: {
  category: ShelfCategory;
  shelf?: Shelf;
  product?: ShelfProduct;
}) {
  return (
    <nav className="crumbs" aria-label="Brødsmuler">
      <Link href="/">Forside</Link><ChevronRight size={14} aria-hidden />
      <Link href="/sortiment">Sortiment</Link><ChevronRight size={14} aria-hidden />
      {shelf ? <Link href={`/sortiment/${category.slug}`}>{category.name}</Link> : <span aria-current="page">{category.name}</span>}
      {shelf && <><ChevronRight size={14} aria-hidden />{product ? <Link href={`/sortiment/${category.slug}/${shelf.slug}`}>{shelf.name}</Link> : <span aria-current="page">{shelf.name}</span>}</>}
      {product && <><ChevronRight size={14} aria-hidden /><span aria-current="page">{cleanName(product.name)}</span></>}
    </nav>
  );
}

export default async function ShelfRoute({ params }: Params) {
  const { path } = await params;
  if (path.length < 1 || path.length > 3) notFound();

  const category = findCategory(path[0]);
  if (!category) notFound();

  const shelf = path[1] ? findShelf(category, path[1]) : undefined;
  if (path[1] && !shelf) notFound();

  const product = shelf && path[2] ? findProduct(category, shelf, path[2]) : undefined;
  if (path[2] && !product) notFound();

  if (product && shelf) {
    const related = shelf.products.filter((item) => item.id !== product.id).slice(0, 4);
    return (
      <main className="store-main">
        <Crumbs category={category} shelf={shelf} product={product} />
        <article className="product-detail" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))", gap: "2rem", alignItems: "start", marginBlock: "2rem" }}>
          <div className="product-detail-media" style={{ background: "#f1f5f9", borderRadius: "1rem", minHeight: "320px", display: "grid", placeItems: "center", padding: "1.5rem" }}>
            {product.imageUrl
              ? <img src={product.imageUrl} alt={cleanName(product.name)} style={{ maxHeight: "420px", maxWidth: "100%", objectFit: "contain" }} />
              : <CategoryIcon name={category.icon ?? ""} size={56} />}
          </div>
          <div>
            <p className="eyebrow">{category.name} · {shelf.name}</p>
            {product.brand && <p className="scard-brand">{product.brand}</p>}
            <h1 className="text-3xl font-bold">{cleanName(product.name)}</h1>
            <p className="mt-4 text-3xl font-bold">{money(product.price)}</p>
            <div className="mt-3"><StockLine stock={product.stock} /></div>
            {product.description && <p className="mt-5 text-slate-700">{product.description}</p>}
            <div className="mt-6">
              {product.stock.inStock
                ? <AddToCart product={{ id: `elefun-${product.id}`, name: product.name, price: product.price }} variant="full" />
                : <span className="btn-secondary scard-ext" aria-disabled="true">Ikke tilgjengelig i prototypen</span>}
            </div>
            <p className="mt-4 text-sm text-slate-500">Produktinformasjon og pris er eksempeldata fra Elefun-katalogen, sist hentet {formatFetchedAt()}.</p>
          </div>
        </article>
        {related.length > 0 && <section className="shelf">
          <div className="section-head"><h2>Flere produkter i {shelf.name}</h2></div>
          <div className="product-grid shelf-grid">
            {related.map(item => <ShelfCard key={item.id} product={item} href={`/sortiment/${category.slug}/${shelf.slug}/${item.id}`} />)}
          </div>
        </section>}
      </main>
    );
  }

  if (shelf) {
    return (
      <main className="store-main">
        <Crumbs category={category} shelf={shelf} />
        <header className="page-head">
          <h1>{shelf.name}</h1>
          <p>{category.name} · {shelf.products.length} eksempelprodukter. Utvalget og prisene er hentet {formatFetchedAt()}.</p>
        </header>
        <ShelfNav category={category} current={shelf} />
        <div className="product-grid shelf-grid">
          {shelf.products.map(item => <ShelfCard key={item.id} product={item} href={`/sortiment/${category.slug}/${shelf.slug}/${item.id}`} />)}
        </div>
      </main>
    );
  }

  return (
    <main className="store-main">
      <Crumbs category={category} />
      <header className="page-head">
        <h1>{category.name}</h1>
        <p>{productCount(category)} eksempelprodukter fordelt på {category.subs.length} underkategorier. Utvalget og prisene er hentet {formatFetchedAt()}.</p>
      </header>
      <ShelfNav category={category} />
      {category.subs.map(sub => (
        <section className="shelf" key={sub.id}>
          <div className="section-head section-head-row">
            <h2><Link href={`/sortiment/${category.slug}/${sub.slug}`}>{sub.name}</Link></h2>
            <Link href={`/sortiment/${category.slug}/${sub.slug}`}>Se utvalget ({sub.products.length}) <ChevronRight size={16} aria-hidden /></Link>
          </div>
          <div className="product-grid shelf-grid">
            {sub.products.slice(0, 4).map(item => <ShelfCard key={item.id} product={item} href={`/sortiment/${category.slug}/${sub.slug}/${item.id}`} />)}
          </div>
        </section>
      ))}
      <section className="cat-tiles" aria-label="Andre kategorier">
        <h2>Flere kategorier</h2>
        <ul>
          {SHELF_CATEGORIES.filter(item => item.slug !== category.slug).slice(0, 8).map(item => (
            <li key={item.id}><Link className="cat-tile" href={`/sortiment/${item.slug}`}>
              <span className="cat-tile-icon"><CategoryIcon name={item.icon ?? ""} size={24} /></span>
              <span className="cat-tile-body"><strong>{item.name}</strong><small>{item.subs.length} underkategorier</small></span>
            </Link></li>
          ))}
        </ul>
      </section>
    </main>
  );
}
