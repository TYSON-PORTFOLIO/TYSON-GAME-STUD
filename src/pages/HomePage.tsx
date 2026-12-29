import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Code2,
  Cpu,
  Download,
  Layers,
  Lock,
  Send,
  ShieldCheck,
  Sparkles,
  Wrench,
  Youtube,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import { ThreeProductVault } from '../components/ThreeProductVault';
import { PackagesAndPaymentSuite } from '../components/PackagesAndPaymentSuite';

export interface ProductRecord {
  id: number;
  sku: string;
  name: string;
  slug: string;
  short_description: string;
  description: string;
  category_name: string | null;
  category_slug: string | null;
  product_type: 'digital' | 'bundle' | 'physical';
  price_inr: number;
  sale_price_inr: number | null;
  discount_percent: number;
  tax_percent: number;
  status: string;
  is_featured: number;
  min_qty: number;
  max_qty: number;
  stock_qty: number;
  preview_color: string;
  version: string;
}

export interface ServiceRecord {
  id: number;
  name: string;
  slug: string;
  short_description: string;
  deliverables_json: string;
  price_inr: number;
  duration_label: string;
}

const CAPABILITY_MARQUEE = [
  'DIGITAL PRODUCTS',
  'PLUGIN ARCHITECTURE',
  'ECONOMIC SAAS KITS',
  'AUTOMATION BRIDGES',
  '3D INTERACTIVE WEB',
  'CRM & ADMIN OS',
];

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Economic Digital Catalog',
    desc: 'Production-ready plugins, SaaS starters, and automation tools priced fairly without heavy recurring lock-in.',
    icon: Code2,
  },
  {
    num: '02',
    title: 'Real 3D Architecture View',
    desc: 'Inspect modular digital product layers in real-time WebGL before you buy or customize.',
    icon: Layers,
  },
  {
    num: '03',
    title: 'Verified UPI & Invoice Checkout',
    desc: 'Submit your UTR or invoice request cleanly. Access unlocks after authorized payment verification.',
    icon: ShieldCheck,
  },
  {
    num: '04',
    title: 'Protected License & Downloads',
    desc: 'Every purchase issues a unique license key and private download vault inside your Customer Account.',
    icon: Download,
  },
  {
    num: '05',
    title: 'Custom Build & Quote Portal',
    desc: 'Need custom plugins or UI adjustments? Submit specs, approve official quotes, and track revisions.',
    icon: Wrench,
  },
  {
    num: '06',
    title: 'Owner CRM & Admin Control',
    desc: 'Manage products, selling controls, leads, refunds, RBAC roles, and encrypted backups without editing code.',
    icon: Cpu,
  },
];

const FAQS = [
  {
    q: 'How do digital downloads unlock after Manual UPI payment?',
    a: 'After submitting your UTR reference at checkout, our team verifies the settled funds in the Admin Panel. Once approved, your license key and protected download link unlock immediately inside your Customer Account (/account).',
  },
  {
    q: 'Can I request custom modifications to a digital product or website?',
    a: 'Yes! Visit the Customization Portal (/customize) to select a product or section, describe your changes, upload reference specs, and review an official quotation before any work begins.',
  },
  {
    q: 'Are unpublished or out-of-stock products blocked from checkout?',
    a: 'Yes. Every product status (Published, Unpublished, Hidden, Out of Stock, Coming Soon, Discontinued) is enforced on both the storefront UI and server-side checkout API.',
  },
  {
    q: 'How can the owner manage brand settings, UPI ID, and backups?',
    a: 'Authorized owners can sign in to /admin to update Brand settings, upload a custom Logo and UPI QR code, manage CRM leads, process verified refunds, export CSV/JSON records, and run integrity-checked SQLite backups.',
  },
];

export function HomePage() {
  const { bootstrap, addToCart, recentlyViewed } = useApp();
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [newArrivals, setNewArrivals] = useState<ProductRecord[]>([]);
  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [openFaq, setOpenFaq] = useState<number>(0);

  useEffect(() => {
    Promise.all([
      apiRequest<{ products: ProductRecord[] }>('/api/public/products?featured=1'),
      apiRequest<{ products: ProductRecord[] }>('/api/public/products?sort=newest'),
      apiRequest<{ services: ServiceRecord[] }>('/api/public/services'),
    ])
      .then(([pRes, nRes, sRes]) => {
        setProducts(pRes.products.slice(0, 4));
        setNewArrivals(nRes.products.slice(0, 4));
        setServices(sRes.services.slice(0, 3));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const brand = bootstrap?.brand;
  const promo = brand?.promoBanner;

  return (
    <div className="arch-grid-bg">
      {/* 1. HERO SECTION (Asymmetric Split + Top Radial Cobalt Glow + 3D Interactive Vault + Giant Watermark) */}
      <section className="relative overflow-hidden border-b border-white/10">
        <div
          className="absolute -top-40 -left-40 w-[620px] h-[620px] rounded-full pointer-events-none opacity-35 blur-3xl"
          style={{
            background: 'radial-gradient(circle, #3663D8 0%, rgba(119, 190, 255, 0.25) 45%, transparent 72%)',
          }}
        />
        <div className="max-w-[1400px] mx-auto px-4 sm:px-8 pt-12 pb-10 lg:pt-20 lg:pb-14 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center relative">
          {/* Left: Real Interactive 3D Experience */}
          <div className="lg:col-span-6 order-2 lg:order-1">
            <ThreeProductVault
              title="DEVELOP WITH AMAN — 3D Product Architecture"
              initialColor={brand?.colors?.primary || '#77BEFF'}
            />
          </div>

          {/* Right: Editorial Display Headline & Signature Circular CTA */}
          <div className="lg:col-span-6 order-1 lg:order-2 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/10 border border-sky-400/25 text-xs font-semibold tracking-wider text-sky-300">
              <Sparkles className="w-3.5 h-3.5 text-sky-400" />
              {brand?.hero?.badge || 'ECONOMIC DIGITAL COMMERCE • PATNA MARINDRIVE'}
            </div>

            <h1 className="font-display text-3xl sm:text-5xl xl:text-[54px] font-extrabold text-white leading-[1.1]">
              {brand?.hero?.headline || 'High-Value Digital Products Built for Speed & Scale'}
            </h1>

            <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
              {brand?.hero?.subheadline ||
                'Production-ready code plugins, automation kits, UI systems, and custom engineering services from DEVELOP WITH AMAN — priced economically for builders and growing businesses.'}
            </p>

            <div className="flex flex-wrap items-center gap-5 pt-2">
              <Link
                to="/products"
                className="btn-pill-gradient px-7 py-3.5 text-sm font-semibold inline-flex items-center gap-2"
              >
                {brand?.hero?.primaryCta || 'Explore Digital Products'}
                <ArrowRight className="w-4 h-4" />
              </Link>

              <Link
                to="/customize"
                className="px-6 py-3.5 rounded-full border border-slate-700 bg-slate-900/60 hover:border-sky-400 text-sm font-semibold text-white inline-flex items-center gap-2 transition"
              >
                <Wrench className="w-4 h-4 text-sky-400" />
                {brand?.hero?.secondaryCta || 'Request Custom Build'}
              </Link>

              <Link
                to="/services"
                className="btn-circle-ring w-16 h-16 text-[10px] font-semibold uppercase tracking-wider hidden sm:inline-flex flex-col gap-0.5"
                title="View Packages & UPI Payment"
              >
                <span>Plans</span>
                <ArrowDown className="w-3.5 h-3.5 text-[#77BEFF]" />
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-3 text-xs text-slate-400 border-t border-white/10">
              <span className="flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-sky-400" /> RBAC &amp; Audit Protected
              </span>
              <span className="flex items-center gap-1.5">
                <Download className="w-3.5 h-3.5 text-emerald-400" /> Licensed Download Vault
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" /> Verified UPI &amp; Invoice Billing
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. SLEEK CAPABILITY RIBBON */}
      <div className="border-b border-white/10 bg-slate-950/80 overflow-hidden py-3.5">
        <div className="animate-marquee items-center gap-10">
          {[...CAPABILITY_MARQUEE, ...CAPABILITY_MARQUEE].map((item, idx) => (
            <div key={idx} className="flex items-center gap-8 shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
              <span className="font-display text-xs sm:text-sm font-semibold text-slate-400 tracking-[0.22em]">
                {item}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* 3. FEATURED ECONOMIC DIGITAL PRODUCTS */}
      <section className="max-w-[1400px] mx-auto px-4 sm:px-8 py-16 lg:py-24">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div>
            <span className="text-sm font-bold uppercase tracking-[0.16em] text-brand-gradient">
              Digital Catalog
            </span>
            <h2 className="font-display text-2xl sm:text-4xl text-white mt-2">
              Featured Economic Digital Products
            </h2>
          </div>
          <Link
            to="/products"
            className="btn-pill-gradient px-6 py-2.5 text-xs font-semibold inline-flex items-center gap-2"
          >
            View All Products <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-64 rounded-[10px] bg-white/[0.02] border border-white/10 animate-pulse" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="card-gradient-frame p-8 text-center text-sm text-[#D4D6D7]">
            No featured products are currently published. Store owner can publish products in the Admin Control Panel.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {products.map((p) => {
              const effectivePrice = p.sale_price_inr ?? p.price_inr;
              const purchasable = p.status === 'published' && p.stock_qty > 0;
              const imgUrl = (p as unknown as { image_url?: string }).image_url;
              return (
                <div
                  key={p.id}
                  className="card-gradient-frame overflow-hidden flex flex-col justify-between group"
                >
                  <div>
                    {imgUrl && (
                      <Link
                        to={`/products/${p.slug}`}
                        className="block aspect-[16/10] bg-slate-950 border-b border-white/10 overflow-hidden"
                      >
                        <img
                          src={imgUrl}
                          alt={`${p.name} studio preview`}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        />
                      </Link>
                    )}
                    <div className="p-5">
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span
                          className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border"
                          style={{
                            borderColor: `${p.preview_color || '#77BEFF'}55`,
                            backgroundColor: `${p.preview_color || '#77BEFF'}18`,
                            color: p.preview_color || '#77BEFF',
                          }}
                        >
                          {p.product_type}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">v{p.version}</span>
                      </div>
                      <Link
                        to={`/products/${p.slug}`}
                        className="font-display text-base font-bold text-white group-hover:text-[#77BEFF] transition block"
                      >
                        {p.name}
                      </Link>
                      <p className="text-xs text-slate-400 mt-2 leading-relaxed line-clamp-3">
                        {p.short_description}
                      </p>
                    </div>
                  </div>

                  <div className="px-5 pb-5 pt-4 border-t border-white/10 space-y-3">
                    <div className="flex items-baseline justify-between">
                      <div>
                        <span className="font-display text-xl text-white">₹{effectivePrice}</span>
                        {p.sale_price_inr !== null && p.sale_price_inr < p.price_inr && (
                          <span className="text-xs text-slate-500 line-through ml-2">
                            ₹{p.price_inr}
                          </span>
                        )}
                      </div>
                      {p.discount_percent > 0 && (
                        <span className="text-[11px] font-semibold text-emerald-400">
                          Save {p.discount_percent}%
                        </span>
                      )}
                    </div>

                    <div className="flex gap-2">
                      <Link
                        to={`/products/${p.slug}`}
                        className="flex-1 text-center py-2 rounded-full border border-white/15 hover:border-[#77BEFF] text-xs font-semibold text-white transition"
                      >
                        Inspect 3D
                      </Link>
                      <button
                        type="button"
                        disabled={!purchasable}
                        onClick={() =>
                          addToCart({
                            productId: p.id,
                            slug: p.slug,
                            name: p.name,
                            priceInr: effectivePrice,
                            taxPercent: p.tax_percent,
                            quantity: p.min_qty || 1,
                            minQty: p.min_qty || 1,
                            maxQty: p.max_qty || 10,
                            previewColor: p.preview_color || '#77BEFF',
                          })
                        }
                        className="flex-1 py-2 btn-pill-gradient disabled:opacity-40 text-xs font-semibold"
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
      </section>

      {/* Promotional Banner + New Arrivals & Recently Viewed */}
      {promo?.enabled && (
        <section className="max-w-[1400px] mx-auto px-4 sm:px-8 pb-10">
          <div className="rounded-2xl border border-sky-500/30 bg-[linear-gradient(135deg,rgba(37,99,235,0.2)_0%,rgba(15,23,42,0.92)_60%,rgba(16,185,129,0.12)_100%)] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/30 text-[10px] font-bold uppercase tracking-wider text-sky-300">
                {promo.badge}
              </span>
              <h2 className="font-display text-2xl text-white">{promo.title}</h2>
              <p className="text-sm text-slate-300 max-w-2xl">{promo.subtitle}</p>
            </div>
            <Link to={promo.ctaLink || '/products'} className="btn-pill-gradient px-6 py-3 text-xs font-semibold shrink-0 text-center">
              {promo.ctaLabel || 'Shop Now'}
            </Link>
          </div>
        </section>
      )}

      {newArrivals.length > 0 && (
        <section className="max-w-[1400px] mx-auto px-4 sm:px-8 pb-14 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl sm:text-2xl text-white">New Arrivals</h2>
            <Link to="/products?sort=newest" className="text-xs font-semibold text-sky-400 hover:text-sky-300">
              See Latest →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {newArrivals.map((np) => (
              <Link key={`na-${np.id}`} to={`/products/${np.slug}`} className="card-gradient-frame p-4 flex items-center justify-between gap-3 group">
                <div className="min-w-0">
                  <div className="text-[10px] font-mono text-emerald-400 uppercase">New • v{np.version}</div>
                  <div className="font-display text-sm text-white group-hover:text-[#77BEFF] truncate">{np.name}</div>
                </div>
                <span className="font-mono text-sm font-bold text-white shrink-0">₹{np.sale_price_inr ?? np.price_inr}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {recentlyViewed.length > 0 && (
        <section className="max-w-[1400px] mx-auto px-4 sm:px-8 pb-14 space-y-4">
          <h2 className="font-display text-lg text-slate-200">Recently Viewed</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {recentlyViewed.map((rv) => (
              <Link key={`rv-${rv.id}`} to={`/products/${rv.slug}`} className="card-gradient-frame p-3.5 flex items-center justify-between gap-2 text-xs">
                <span className="text-white font-semibold truncate">{rv.name}</span>
                <span className="font-mono text-[#77BEFF] shrink-0">₹{rv.priceInr}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 4. PROCESS / ARCHITECTURE GRID (Sticky Left Editorial + Staggered 2-Column Step Cards) */}
      <section className="border-y border-white/10 bg-[#050505] py-16 lg:py-24">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-5">
            <span className="text-sm font-bold uppercase tracking-[0.16em] text-brand-gradient">
              How Our Business OS Works
            </span>
            <h2 className="font-display text-3xl sm:text-4xl text-white leading-tight">
              Built for Economic Value, Security &amp; Owner Control
            </h2>
            <p className="text-base text-[#D4D6D7] leading-relaxed">
              Every digital product, custom service, and administrative workflow in{' '}
              <strong className="text-white">{brand?.brandName || 'DEVELOP WITH AMAN'}</strong> runs on real verified backend logic—from 3D product inspection to Manual UPI confirmation and protected file delivery.
            </p>
            <div className="pt-2">
              <Link
                to="/about"
                className="btn-circle-ring w-28 h-28 text-[11px] font-bold uppercase tracking-wider flex-col gap-1"
              >
                <span>About Us</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#77BEFF]" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
            {WORKFLOW_STEPS.map((st) => {
              const Icon = st.icon;
              return (
                <div key={st.num} className="card-gradient-frame p-7 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#3663D8]/25 to-[#77BEFF]/15 border border-[#77BEFF]/30 flex items-center justify-center">
                      <Icon className="w-5 h-5 text-[#77BEFF]" />
                    </div>
                    <span className="font-display text-2xl text-outline-display">{st.num}</span>
                  </div>
                  <h3 className="font-display text-lg text-white">{st.title}</h3>
                  <p className="text-sm text-[#D4D6D7] leading-relaxed">{st.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. SERVICES & CUSTOM ENGINEERING */}
      <section className="max-w-[1400px] mx-auto px-4 sm:px-8 py-16 lg:py-24">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div>
            <span className="text-sm font-bold uppercase tracking-[0.16em] text-brand-gradient">
              Engineering Services
            </span>
            <h2 className="font-display text-2xl sm:text-4xl text-white mt-2">
              Custom Plugins, Websites &amp; Automation
            </h2>
          </div>
          <Link
            to="/services"
            className="text-sm font-semibold text-[#77BEFF] hover:text-white inline-flex items-center gap-1.5 transition"
          >
            Explore All Packages <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {services.map((s) => {
            let deliverables: string[] = [];
            try {
              deliverables = JSON.parse(s.deliverables_json || '[]');
            } catch {
              deliverables = [];
            }
            return (
              <div key={s.id} className="card-gradient-frame p-7 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-xs text-[#77BEFF] font-mono mb-3">
                    <span>{s.duration_label}</span>
                    <Layers className="w-4 h-4 text-slate-500" />
                  </div>
                  <h3 className="font-display text-xl text-white">{s.name}</h3>
                  <p className="text-sm text-[#D4D6D7] mt-2.5 leading-relaxed">
                    {s.short_description}
                  </p>
                  <ul className="mt-5 space-y-2.5">
                    {deliverables.slice(0, 4).map((d, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-xs text-[#D4D6D7]">
                        <CheckCircle2 className="w-4 h-4 text-[#77BEFF] shrink-0 mt-0.5" />
                        {d}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="pt-6 mt-6 border-t border-white/10 flex items-center justify-between">
                  <span className="font-display text-xl text-white">₹{s.price_inr}</span>
                  <Link
                    to={`/services?enquire=${encodeURIComponent(s.name)}`}
                    className="btn-pill-gradient px-5 py-2 text-xs font-semibold"
                  >
                    Book / Enquire
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5B. ALL-DETAILS-DEMO PACKAGES, INTERACTIVE UPI/QR CHECKOUT, OWNERSHIP & CONTACT SUITE */}
      <section className="max-w-[1400px] mx-auto px-4 sm:px-8 pb-16">
        <PackagesAndPaymentSuite />
      </section>

      {/* 6. FAQ ACCORDION (Gradient Active Header) & VERIFIED CHANNELS */}
      <section className="border-t border-white/10 bg-[#050505] py-16 lg:py-24">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-8 space-y-12">
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-sm font-bold uppercase tracking-[0.16em] text-brand-gradient">
              Clear Answers
            </span>
            <h2 className="font-display text-3xl sm:text-4xl text-white mt-2">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={idx}
                  className="rounded-[6px] border border-white/10 bg-black overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className={`w-full px-6 py-5 text-left flex items-center justify-between gap-4 transition ${
                      isOpen
                        ? 'bg-[linear-gradient(170deg,#3663D8_0%,#77BEFF_100%)] text-white'
                        : 'bg-black text-white hover:bg-white/[0.03]'
                    }`}
                  >
                    <span className="font-display text-sm sm:text-base">{item.q}</span>
                    <span className="w-8 h-8 rounded-full border border-white/30 flex items-center justify-center shrink-0">
                      <ChevronDown
                        className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                      />
                    </span>
                  </button>
                  {isOpen && (
                    <div className="px-6 py-5 text-sm text-[#D4D6D7] leading-relaxed border-t border-white/10">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Direct Community Strip */}
          <div className="card-gradient-frame p-7 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div>
              <h3 className="font-display text-xl text-white">
                Connect with {brand?.brandName || 'DEVELOP WITH AMAN'}
              </h3>
              <p className="text-sm text-[#D4D6D7] mt-1">
                {brand?.address || 'PATNA MARINDRIVE'} • WhatsApp:{' '}
                <span className="font-mono text-white">{brand?.whatsappNumber || '+9180920433236'}</span> •{' '}
                {brand?.businessEmail || 'tysonowner26@gmail.com'}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <a
                href={brand?.youtubeMainUrl || 'https://www.youtube.com/@DEVELOPWITHAMAN'}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2.5 rounded-full border border-white/15 hover:border-[#77BEFF] text-xs font-semibold text-white inline-flex items-center gap-2 transition"
              >
                <Youtube className="w-4 h-4 text-[#77BEFF]" /> @DEVELOPWITHAMAN
              </a>
              <a
                href={brand?.telegramUrl || 'https://t.me/pluginxpertcode'}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2.5 rounded-full border border-white/15 hover:border-[#77BEFF] text-xs font-semibold text-white inline-flex items-center gap-2 transition"
              >
                <Send className="w-4 h-4 text-[#77BEFF]" /> @pluginxpertcode
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
