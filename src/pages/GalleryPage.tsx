import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Image as ImageIcon } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { Breadcrumbs } from '../components/Breadcrumbs';
import type { ProductRecord } from './HomePage';

export function GalleryPage() {
  const [products, setProducts] = useState<ProductRecord[]>([]);

  useEffect(() => {
    apiRequest<{ products: ProductRecord[] }>('/api/public/products')
      .then((res) => setProducts(res.products))
      .catch(() => {});
  }, []);

  const studioShowcase = [
    {
      title: 'PluginXpert Modular Core Kit — Studio Front',
      src: '/assets/products/pluginxpert-front.svg',
      caption: 'Modular hook dispatcher, TypeScript adapters & licensing core.',
    },
    {
      title: 'Economic SaaS Launchpad — Dashboard Architecture',
      src: '/assets/products/saas-launchpad.svg',
      caption: 'Low-overhead React + SQLite architecture with RBAC & invoicing.',
    },
    {
      title: 'Telegram Lead & Webhook Bridge — Pipeline',
      src: '/assets/products/telegram-bridge.svg',
      caption: 'HMAC-verified webhook routing from website forms to Telegram.',
    },
    {
      title: 'Economic Builder All-in-One Bundle',
      src: '/assets/products/economic-bundle.svg',
      caption: 'Unified multi-kit package built for rapid commercial launches.',
    },
  ];

  return (
    <div className="arch-grid-bg min-h-[70vh]">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-8 py-12 space-y-10">
        <Breadcrumbs items={[{ label: 'Visual Gallery' }]} />

        <div>
          <span className="text-xs font-bold uppercase tracking-[0.16em] text-brand-gradient">
            Product &amp; Architecture Visuals
          </span>
          <h1 className="font-display text-3xl sm:text-4xl text-white mt-1">
            Studio Visual Gallery
          </h1>
          <p className="text-sm text-[#D4D6D7] mt-2 max-w-2xl">
            Clean studio previews of our digital product packages and live catalog items. Inspect full interactive 3D geometry on any product page.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {studioShowcase.map((item, idx) => (
            <div key={idx} className="card-gradient-frame overflow-hidden">
              <div className="aspect-[800/520] bg-black overflow-hidden">
                <img
                  src={item.src}
                  alt={item.title}
                  loading="lazy"
                  className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-300"
                />
              </div>
              <div className="p-5 border-t border-white/10">
                <h2 className="font-display text-base text-white">{item.title}</h2>
                <p className="text-xs text-[#D4D6D7] mt-1">{item.caption}</p>
              </div>
            </div>
          ))}
        </div>

        {products.some((p) => (p as unknown as { image_url?: string }).image_url) && (
          <div className="space-y-4">
            <h2 className="font-display text-xl text-white flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-[#77BEFF]" /> Live Catalog Visuals
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {products.map((p) => {
                const imgUrl = (p as unknown as { image_url?: string }).image_url;
                if (!imgUrl) return null;
                return (
                  <Link
                    key={p.id}
                    to={`/products/${p.slug}`}
                    className="card-gradient-frame overflow-hidden group"
                  >
                    <div className="aspect-[800/520] bg-black">
                      <img
                        src={imgUrl}
                        alt={`${p.name} preview`}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-4 border-t border-white/10">
                      <div className="font-display text-sm text-white group-hover:text-[#77BEFF] transition">
                        {p.name}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">₹{p.sale_price_inr ?? p.price_inr}</div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
