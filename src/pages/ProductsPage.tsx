import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeftRight, Heart, MessageCircle, Search, ShoppingBag, Star, Tag, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import { Breadcrumbs } from '../components/Breadcrumbs';
import type { ProductRecord } from './HomePage';

interface RichProduct extends ProductRecord {
  image_url?: string;
  avg_rating?: number;
  review_count?: number;
  sold_count?: number;
}

export function ProductsPage() {
  const { bootstrap, addToCart, wishlistIds, toggleWishlist, notify } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState<RichProduct[]>([]);
  const [query, setQuery] = useState('');
  const [selectedCat, setSelectedCat] = useState(searchParams.get('category') || '');
  const [sortBy, setSortBy] = useState(searchParams.get('sort') || 'featured');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [minRating, setMinRating] = useState('');
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setSelectedCat(searchParams.get('category') || '');
    if (searchParams.get('sort')) setSortBy(searchParams.get('sort')!);
  }, [searchParams]);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (selectedCat) params.set('category', selectedCat);
    if (sortBy) params.set('sort', sortBy);
    if (minPrice) params.set('minPrice', minPrice);
    if (maxPrice) params.set('maxPrice', maxPrice);
    if (inStockOnly) params.set('inStock', '1');
    if (minRating) params.set('minRating', minRating);

    apiRequest<{ products: RichProduct[] }>(`/api/public/products?${params.toString()}`)
      .then((res) => setProducts(res.products))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [query, selectedCat, sortBy, minPrice, maxPrice, inStockOnly, minRating]);

  const categories = bootstrap?.categories || [];
  const totalCount = categories.reduce((sum, c) => sum + (c.product_count ?? 0), 0);

  const selectCategory = (slug: string) => {
    setSelectedCat(slug);
    if (slug) setSearchParams({ category: slug });
    else setSearchParams({});
  };

  const toggleCompare = (id: number) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) {
        notify('You can compare up to 3 products at once.', 'info');
        return prev;
      }
      return [...prev, id];
    });
  };

  const comparedProducts = products.filter((p) => compareIds.includes(p.id));

  return (
    <div className="arch-grid-bg min-h-[75vh]">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-8 py-10 space-y-8">
        <Breadcrumbs items={[{ label: 'Digital Products' }]} />

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.16em] text-brand-gradient">
              Economic Digital Commerce
            </span>
            <h1 className="font-display text-3xl sm:text-4xl text-white mt-1">
              Digital Products &amp; Bundles
            </h1>
            <p className="text-sm text-slate-300 mt-2 max-w-2xl">
              Filter by category, price, availability, or verified rating. Compare up to 3 products side-by-side.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search plugins, kits, SKUs..."
                className="w-full pl-10 pr-4 py-2.5 rounded-full bg-black border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#77BEFF]"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort products"
              className="px-4 py-2.5 rounded-full bg-black border border-white/15 text-xs font-semibold text-white focus:outline-none focus:border-[#77BEFF]"
            >
              <option value="featured">Sort: Featured</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="newest">Newest First</option>
              <option value="popularity">Popularity</option>
              <option value="rating">Highest Rated</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Sticky Category & Advanced Filters Sidebar */}
          <aside className="lg:col-span-3 lg:sticky lg:top-24 self-start card-gradient-frame p-5 space-y-5">
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-white">
                Categories
              </div>
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => selectCategory('')}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between transition border ${
                    selectedCat === ''
                      ? 'bg-[linear-gradient(130deg,#3663D8_0%,#77BEFF_100%)] text-white border-transparent'
                      : 'bg-black/60 text-[#D4D6D7] border-white/10 hover:border-[#77BEFF]/50'
                  }`}
                >
                  <span>All Products</span>
                  <span className="px-2 py-0.5 rounded-full bg-black/40 font-mono text-[10px]">
                    {totalCount}
                  </span>
                </button>

                {categories.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => selectCategory(c.slug)}
                    className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between transition border ${
                      selectedCat === c.slug
                        ? 'bg-[linear-gradient(130deg,#3663D8_0%,#77BEFF_100%)] text-white border-transparent'
                        : 'bg-black/60 text-[#D4D6D7] border-white/10 hover:border-[#77BEFF]/50'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Tag className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{c.name}</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-black/40 font-mono text-[10px] shrink-0">
                      {c.product_count ?? 0}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Price, Availability & Rating Filters */}
            <div className="pt-4 border-t border-white/10 space-y-3 text-xs">
              <div className="font-bold uppercase tracking-wider text-white">Filters</div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  placeholder="Min ₹"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-black border border-white/15 text-white"
                />
                <input
                  type="number"
                  placeholder="Max ₹"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-black border border-white/15 text-white"
                />
              </div>
              <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(e) => setInStockOnly(e.target.checked)}
                />
                Available / In Stock Only
              </label>
              <select
                value={minRating}
                onChange={(e) => setMinRating(e.target.value)}
                aria-label="Minimum rating filter"
                className="w-full px-2.5 py-1.5 rounded-lg bg-black border border-white/15 text-white"
              >
                <option value="">All Ratings</option>
                <option value="4">4★ &amp; Above</option>
                <option value="3">3★ &amp; Above</option>
              </select>
            </div>

            <div className="pt-4 border-t border-white/10 space-y-2.5">
              <Link
                to="/contact"
                className="w-full py-2.5 rounded-full border border-[#77BEFF]/40 bg-[#3663D8]/15 text-[#77BEFF] text-xs font-semibold flex items-center justify-center gap-2 hover:bg-[#3663D8]/30 transition"
              >
                <MessageCircle className="w-3.5 h-3.5" /> Talk to Aman
              </Link>
            </div>
          </aside>

          {/* Products Grid */}
          <div className="lg:col-span-9 space-y-5">
            {compareIds.length > 0 && (
              <div className="card-gradient-frame p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="text-slate-200">
                  <strong>{compareIds.length}</strong> product(s) selected for comparison
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setCompareIds([])}
                    className="px-3 py-1.5 rounded-full border border-white/15 text-slate-300"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCompareModal(true)}
                    className="btn-pill-gradient px-4 py-1.5 font-semibold inline-flex items-center gap-1.5"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" /> Compare Side-by-Side
                  </button>
                </div>
              </div>
            )}

            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-72 rounded-[14px] bg-white/[0.03] border border-white/10 animate-pulse" />
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="card-gradient-frame p-12 text-center">
                <ShoppingBag className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                <p className="text-sm font-semibold text-white">No matching products available</p>
                <p className="text-xs text-slate-400 mt-1">Try clearing your search or price filters.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {products.map((p) => {
                  const effPrice = p.sale_price_inr ?? p.price_inr;
                  const purchasable = p.status === 'published' && p.stock_qty > 0;
                  const wished = wishlistIds.includes(p.id);
                  const compared = compareIds.includes(p.id);

                  return (
                    <div key={p.id} className="card-gradient-frame overflow-hidden flex flex-col justify-between group">
                      <div>
                        {p.image_url && (
                          <Link to={`/products/${p.slug}`} className="block aspect-[16/10] bg-slate-950 border-b border-white/10 overflow-hidden">
                            <img
                              src={p.image_url}
                              alt={`${p.name} preview`}
                              loading="lazy"
                              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                            />
                          </Link>
                        )}

                        <div className="p-5">
                          <div className="flex items-center justify-between gap-2 mb-2.5">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#77BEFF]">
                              {p.category_name || p.product_type}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => toggleCompare(p.id)}
                                title="Compare product"
                                className={`p-1.5 rounded-full border transition ${
                                  compared
                                    ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                                    : 'border-white/10 text-slate-400 hover:text-sky-300'
                                }`}
                              >
                                <ArrowLeftRight className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleWishlist(p.id)}
                                aria-label={wished ? `Remove ${p.name} from wishlist` : `Save ${p.name} to wishlist`}
                                className={`p-1.5 rounded-full border transition ${
                                  wished
                                    ? 'border-rose-500/50 bg-rose-500/15 text-rose-400'
                                    : 'border-white/10 text-slate-400 hover:text-rose-300'
                                }`}
                              >
                                <Heart className={`w-3.5 h-3.5 ${wished ? 'fill-current' : ''}`} />
                              </button>
                            </div>
                          </div>

                          <Link
                            to={`/products/${p.slug}`}
                            className="font-display text-lg text-white group-hover:text-[#77BEFF] transition block"
                          >
                            {p.name}
                          </Link>
                          <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 mt-1">
                            <span>SKU: {p.sku} • v{p.version}</span>
                            {Number(p.review_count || 0) > 0 && (
                              <span className="text-amber-400 inline-flex items-center gap-1">
                                <Star className="w-3 h-3 fill-current" />
                                {Number(p.avg_rating).toFixed(1)} ({p.review_count})
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#D4D6D7] mt-2.5 leading-relaxed line-clamp-3">
                            {p.short_description}
                          </p>
                        </div>
                      </div>

                      <div className="px-5 pb-5 pt-4 border-t border-white/10 space-y-3">
                        <div className="flex items-baseline justify-between">
                          <div>
                            <span className="font-display text-xl text-white">₹{effPrice}</span>
                            {p.sale_price_inr !== null && p.sale_price_inr < p.price_inr && (
                              <span className="text-xs text-slate-500 line-through ml-2">₹{p.price_inr}</span>
                            )}
                            <span className="text-[11px] text-slate-500 ml-2">+{p.tax_percent}% GST</span>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Link
                            to={`/products/${p.slug}`}
                            className="flex-1 text-center py-2.5 rounded-full border border-white/15 hover:border-[#77BEFF] text-xs font-semibold text-white transition"
                          >
                            Details &amp; 3D
                          </Link>
                          <button
                            type="button"
                            disabled={!purchasable}
                            onClick={() =>
                              addToCart({
                                productId: p.id,
                                slug: p.slug,
                                name: p.name,
                                priceInr: effPrice,
                                taxPercent: p.tax_percent,
                                quantity: p.min_qty || 1,
                                minQty: p.min_qty || 1,
                                maxQty: p.max_qty || 10,
                                previewColor: p.preview_color || '#77BEFF',
                              })
                            }
                            className="flex-1 py-2.5 btn-pill-gradient disabled:opacity-40 text-xs font-semibold"
                          >
                            {purchasable ? 'Add to Cart' : p.status.replace('_', ' ')}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Product Comparison Modal */}
      {showCompareModal && comparedProducts.length > 0 && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="max-w-4xl w-full card-gradient-frame p-6 space-y-4 max-h-[90vh] overflow-auto">
            <div className="flex justify-between items-center border-b border-white/10 pb-3">
              <h2 className="font-display text-lg text-white">Product Comparison</h2>
              <button type="button" onClick={() => setShowCompareModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10">
                    <th className="p-2.5 text-slate-400">Attribute</th>
                    {comparedProducts.map((cp) => (
                      <th key={cp.id} className="p-2.5 text-white font-display">{cp.name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-slate-300">
                  <tr>
                    <td className="p-2.5 text-slate-400">Price</td>
                    {comparedProducts.map((cp) => (
                      <td key={cp.id} className="p-2.5 font-mono text-white">₹{cp.sale_price_inr ?? cp.price_inr}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-2.5 text-slate-400">Type / Category</td>
                    {comparedProducts.map((cp) => (
                      <td key={cp.id} className="p-2.5 uppercase">{cp.category_name || cp.product_type}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-2.5 text-slate-400">Version</td>
                    {comparedProducts.map((cp) => (
                      <td key={cp.id} className="p-2.5 font-mono">v{cp.version}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-2.5 text-slate-400">Availability</td>
                    {comparedProducts.map((cp) => (
                      <td key={cp.id} className="p-2.5">{cp.status} ({cp.stock_qty} units)</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-2.5 text-slate-400">Summary</td>
                    {comparedProducts.map((cp) => (
                      <td key={cp.id} className="p-2.5">{cp.short_description}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
