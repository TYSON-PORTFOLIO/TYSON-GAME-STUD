import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  FileCode2,
  Heart,
  ShieldCheck,
  ShoppingCart,
  Star,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useApp } from '../context/AppContext';
import { ThreeProductVault } from '../components/ThreeProductVault';
import { Breadcrumbs } from '../components/Breadcrumbs';

interface ProductVariant {
  id: number;
  name: string;
  sku_suffix: string;
  price_delta_inr: number;
  stock_qty: number;
  is_default: number;
}

interface ProductImage {
  id: number;
  image_url: string;
  angle_label: string;
  alt_text: string;
}

interface ProductReview {
  id: number;
  customer_name: string;
  rating: number;
  comment: string;
  is_verified_purchase: number;
  created_at: string;
}

interface ProductDetailData {
  product: {
    id: number;
    sku: string;
    name: string;
    slug: string;
    short_description: string;
    description: string;
    specifications_json: string;
    category_name: string | null;
    product_type: string;
    price_inr: number;
    sale_price_inr: number | null;
    discount_percent: number;
    tax_percent: number;
    status: string;
    min_qty: number;
    max_qty: number;
    stock_qty: number;
    download_limit: number;
    access_expiry_days: number;
    preview_color: string;
    version: string;
    image_url: string;
    digital_file_name: string;
    digital_file_size: number;
  };
  bundleItems: Array<{
    id: number;
    name: string;
    slug: string;
    version: string;
    price_inr: number;
    quantity: number;
  }>;
  variants: ProductVariant[];
  images: ProductImage[];
  reviews: ProductReview[];
  relatedProducts?: Array<{
    id: number;
    name: string;
    slug: string;
    short_description: string;
    price_inr: number;
    sale_price_inr: number | null;
    image_url: string;
  }>;
}

export function ProductDetailPage() {
  const { slug } = useParams();
  const { user, addToCart, wishlistIds, toggleWishlist, recordRecentlyViewed, notify } = useApp();
  const [data, setData] = useState<ProductDetailData | null>(null);
  const [error, setError] = useState('');
  const [qty, setQty] = useState(1);
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<'3d' | number>('3d');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  const loadProduct = () => {
    setError('');
    apiRequest<ProductDetailData>(`/api/public/products/${slug}`)
      .then((res) => {
        setData(res);
        setQty(res.product.min_qty || 1);
        const defVar = res.variants?.find((v) => v.is_default) || res.variants?.[0];
        setSelectedVariantId(defVar ? defVar.id : null);
        recordRecentlyViewed({
          id: res.product.id,
          slug: res.product.slug,
          name: res.product.name,
          priceInr: res.product.sale_price_inr ?? res.product.price_inr,
          imageUrl: res.product.image_url,
        });
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Product unavailable.'));
  };

  useEffect(() => {
    loadProduct();
  }, [slug]);

  useEffect(() => {
    if (!data?.product) return;
    const prod = data.product;
    const ldId = 'dwa-prod-jsonld';
    let script = document.getElementById(ldId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = ldId;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: prod.name,
      sku: prod.sku,
      description: prod.short_description,
      brand: { '@type': 'Brand', name: 'DEVELOP WITH AMAN' },
      offers: {
        '@type': 'Offer',
        priceCurrency: 'INR',
        price: prod.sale_price_inr ?? prod.price_inr,
        availability:
          prod.status === 'published' && prod.stock_qty > 0
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
      },
    });
    return () => {
      document.getElementById(ldId)?.remove();
    };
  }, [data]);

  if (error) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-2xl text-white">Product Unavailable</h1>
        <p className="text-sm text-slate-400">{error}</p>
        <Link
          to="/products"
          className="btn-pill-gradient inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Catalog
        </Link>
      </div>
    );
  }

  if (!data) {
    return <div className="max-w-[1400px] mx-auto px-4 py-16 text-sm text-slate-400">Loading product...</div>;
  }

  const p = data.product;
  const activeVariant = data.variants?.find((v) => v.id === selectedVariantId) || null;
  const basePrice = p.sale_price_inr ?? p.price_inr;
  const effPrice = Math.max(0, basePrice + (activeVariant?.price_delta_inr || 0));
  const purchasable = p.status === 'published' && p.stock_qty > 0;
  const wished = wishlistIds.includes(p.id);

  let specs: Array<{ label: string; value: string }> = [];
  try {
    specs = JSON.parse(p.specifications_json || '[]');
  } catch {
    specs = [];
  }

  const selectedImage =
    typeof viewMode === 'number' ? data.images?.find((im) => im.id === viewMode) : null;

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/customer/reviews', {
        method: 'POST',
        body: JSON.stringify({
          productId: p.id,
          rating: reviewRating,
          comment: reviewComment,
        }),
      });
      notify('Verified review published!', 'success');
      setReviewComment('');
      loadProduct();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to submit review.', 'error');
    }
  };

  return (
    <div className="arch-grid-bg">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-8 py-10 space-y-10">
        <Breadcrumbs items={[{ label: 'Digital Products', to: '/products' }, { label: p.name }]} />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: 3D Vault + Multi-Angle Studio Gallery Switcher */}
          <div className="lg:col-span-6 space-y-4">
            {viewMode === '3d' || !selectedImage ? (
              <ThreeProductVault
                title={`${p.name} — 3D Interactive Package`}
                initialColor={p.preview_color || '#77BEFF'}
                compact
              />
            ) : (
              <div className="rounded-[10px] border border-white/15 bg-black overflow-hidden">
                <div className="aspect-[800/520]">
                  <img
                    src={selectedImage.image_url}
                    alt={selectedImage.alt_text || `${p.name} — ${selectedImage.angle_label}`}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="px-4 py-2.5 border-t border-white/10 text-xs text-[#77BEFF] font-mono">
                  {selectedImage.angle_label}
                </div>
              </div>
            )}

            {/* Angle / View Switcher Pills */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setViewMode('3d')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
                  viewMode === '3d'
                    ? 'bg-[linear-gradient(130deg,#3663D8_0%,#77BEFF_100%)] text-white border-transparent'
                    : 'bg-black text-slate-300 border-white/15 hover:border-[#77BEFF]'
                }`}
              >
                Interactive 3D View
              </button>
              {data.images?.map((img) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setViewMode(img.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
                    viewMode === img.id
                      ? 'bg-[linear-gradient(130deg,#3663D8_0%,#77BEFF_100%)] text-white border-transparent'
                      : 'bg-black text-slate-300 border-white/15 hover:border-[#77BEFF]'
                  }`}
                >
                  {img.angle_label}
                </button>
              ))}
            </div>
          </div>

          {/* Right: Product Info, Variants, Pricing & Cart */}
          <div className="lg:col-span-6 space-y-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#3663D8]/20 text-[#77BEFF] border border-[#77BEFF]/30 uppercase">
                    {p.category_name || p.product_type}
                  </span>
                  <span className="font-mono text-xs text-slate-400">
                    SKU: {p.sku}{activeVariant ? `-${activeVariant.sku_suffix}` : ''}
                  </span>
                  <span className="font-mono text-xs text-slate-400">v{p.version}</span>
                </div>
                <button
                  type="button"
                  onClick={() => toggleWishlist(p.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs border transition ${
                    wished
                      ? 'border-rose-500/50 bg-rose-500/15 text-rose-300'
                      : 'border-white/15 text-slate-300 hover:border-rose-400'
                  }`}
                >
                  <Heart className={`w-3.5 h-3.5 ${wished ? 'fill-current' : ''}`} />
                  {wished ? 'Saved' : 'Wishlist'}
                </button>
              </div>
              <h1 className="font-display text-3xl text-white">{p.name}</h1>
              <p className="text-sm text-[#D4D6D7] mt-3 leading-relaxed">
                {p.description || p.short_description}
              </p>
            </div>

            {/* License Edition / Variant Selector */}
            {data.variants && data.variants.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Select License Edition
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {data.variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantId(v.id)}
                      className={`p-3 rounded-xl border text-left transition ${
                        selectedVariantId === v.id
                          ? 'border-[#77BEFF] bg-[#3663D8]/15 text-white'
                          : 'border-white/10 bg-black text-slate-300 hover:border-white/30'
                      }`}
                    >
                      <div className="text-xs font-bold">{v.name}</div>
                      <div className="text-[11px] font-mono text-[#77BEFF] mt-0.5">
                        {v.price_delta_inr > 0 ? `+₹${v.price_delta_inr}` : 'Included in base price'}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="card-gradient-frame p-6 space-y-4">
              <div className="flex items-baseline justify-between">
                <div>
                  <span className="font-display text-3xl text-white">₹{effPrice}</span>
                  {p.sale_price_inr !== null && p.sale_price_inr < p.price_inr && !activeVariant?.price_delta_inr && (
                    <span className="text-sm text-slate-500 line-through ml-2">₹{p.price_inr}</span>
                  )}
                  <span className="text-xs text-slate-400 ml-2">+ {p.tax_percent}% GST</span>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase ${
                    purchasable
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                  }`}
                >
                  {p.status.replace('_', ' ')}
                </span>
              </div>

              {purchasable ? (
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center border border-white/15 rounded-full bg-black">
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(p.min_qty, q - 1))}
                      className="px-3.5 py-2 text-sm text-slate-300 hover:text-white"
                    >
                      −
                    </button>
                    <span className="px-3 text-sm font-mono text-white">{qty}</span>
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.min(p.max_qty, q + 1))}
                      className="px-3.5 py-2 text-sm text-slate-300 hover:text-white"
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      addToCart({
                        productId: p.id,
                        variantId: activeVariant?.id ?? null,
                        variantName: activeVariant?.name,
                        slug: p.slug,
                        name: activeVariant ? `${p.name} (${activeVariant.name})` : p.name,
                        priceInr: effPrice,
                        taxPercent: p.tax_percent,
                        quantity: qty,
                        minQty: p.min_qty,
                        maxQty: p.max_qty,
                        previewColor: p.preview_color || '#77BEFF',
                      })
                    }
                    className="flex-1 py-3 px-5 btn-pill-gradient font-semibold text-sm flex items-center justify-center gap-2"
                  >
                    <ShoppingCart className="w-4 h-4" />
                    Add to Cart
                  </button>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
                  This product is currently marked <strong>{p.status.replace('_', ' ')}</strong> and cannot be purchased right now.
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 pt-2 text-xs text-slate-400 border-t border-white/10">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#77BEFF]" />
                  License valid {p.access_expiry_days} days
                </div>
                <div className="flex items-center gap-2">
                  <FileCode2 className="w-4 h-4 text-[#77BEFF]" />
                  Up to {p.download_limit} secure downloads
                </div>
              </div>
            </div>

            {specs.length > 0 && (
              <div className="card-gradient-frame p-5">
                <h2 className="font-display text-sm text-white mb-3">Specifications</h2>
                <dl className="divide-y divide-white/10 text-xs">
                  {specs.map((sp, i) => (
                    <div key={i} className="py-2 flex justify-between gap-4">
                      <dt className="text-slate-400">{sp.label}</dt>
                      <dd className="text-slate-100 font-medium text-right">{sp.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {data.bundleItems.length > 0 && (
              <div className="rounded-[10px] border border-amber-500/30 bg-amber-500/5 p-5">
                <h2 className="font-display text-sm text-amber-300 mb-3">Included in This Economic Bundle</h2>
                <ul className="space-y-2">
                  {data.bundleItems.map((bi) => (
                    <li key={bi.id} className="flex items-center justify-between text-xs text-slate-200">
                      <span className="flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        {bi.name} (v{bi.version})
                      </span>
                      <span className="text-slate-400">Value ₹{bi.price_inr}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Verified Reviews Section */}
        <section className="pt-8 border-t border-white/10 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-display text-xl text-white">Verified Customer Reviews</h2>
            {data.reviews.length === 0 ? (
              <div className="card-gradient-frame p-6 text-xs text-slate-400">
                No verified reviews yet for this product. Only customers with a confirmed paid purchase can submit a review.
              </div>
            ) : (
              data.reviews.map((r) => (
                <div key={r.id} className="card-gradient-frame p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex gap-1 text-amber-400">
                      {Array.from({ length: r.rating }).map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 fill-current" />
                      ))}
                    </div>
                    <span className="text-[11px] text-emerald-300">Verified Purchase</span>
                  </div>
                  <p className="text-xs text-slate-200">{r.comment}</p>
                  <div className="text-[11px] text-slate-500">
                    — {r.customer_name} • {r.created_at}
                  </div>
                </div>
              ))
            )}
          </div>

          <form onSubmit={submitReview} className="lg:col-span-5 card-gradient-frame p-6 space-y-3 h-fit">
            <h3 className="font-display text-sm text-white">Leave a Verified Review</h3>
            {!user && (
              <p className="text-xs text-slate-400">
                <Link to="/account" className="text-[#77BEFF] underline">Sign in</Link> with a verified paid purchase to review.
              </p>
            )}
            <select
              value={reviewRating}
              onChange={(e) => setReviewRating(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-black border border-white/15 text-xs text-white"
            >
              <option value={5}>5 Stars — Excellent</option>
              <option value={4}>4 Stars — Very Good</option>
              <option value={3}>3 Stars — Good</option>
              <option value={2}>2 Stars — Fair</option>
              <option value={1}>1 Star — Needs Work</option>
            </select>
            <textarea
              required
              rows={3}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Share your honest experience with this product..."
              className="w-full px-3 py-2 rounded-xl bg-black border border-white/15 text-xs text-white"
            />
            <button
              type="submit"
              disabled={!user}
              className="btn-pill-gradient disabled:opacity-40 px-4 py-2 text-xs font-semibold"
            >
              Submit Verified Review
            </button>
          </form>
        </section>

        {/* Related Products */}
        {data.relatedProducts && data.relatedProducts.length > 0 && (
          <section className="pt-8 border-t border-white/10 space-y-4">
            <h2 className="font-display text-xl text-white">Related Digital Products</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {data.relatedProducts.map((rp) => (
                <Link key={rp.id} to={`/products/${rp.slug}`} className="card-gradient-frame overflow-hidden group">
                  {rp.image_url && (
                    <div className="aspect-[16/10] bg-slate-950 border-b border-white/10">
                      <img src={rp.image_url} alt={rp.name} loading="lazy" className="w-full h-full object-cover" />
                    </div>
                  )}
                  <div className="p-4 flex justify-between items-center gap-2">
                    <span className="font-display text-sm text-white group-hover:text-[#77BEFF] truncate">{rp.name}</span>
                    <span className="font-mono text-sm font-bold text-[#77BEFF] shrink-0">₹{rp.sale_price_inr ?? rp.price_inr}</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
