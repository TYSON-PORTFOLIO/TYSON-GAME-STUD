import { Link } from 'react-router-dom';
import { ArrowRight, Tag } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Breadcrumbs } from '../components/Breadcrumbs';

export function CategoriesPage() {
  const { bootstrap } = useApp();
  const categories = bootstrap?.categories || [];

  return (
    <div className="arch-grid-bg min-h-[70vh]">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-8 py-12 space-y-8">
        <Breadcrumbs items={[{ label: 'Product Categories' }]} />

        <div>
          <span className="text-xs font-bold uppercase tracking-[0.16em] text-brand-gradient">
            Structured Catalog
          </span>
          <h1 className="font-display text-3xl sm:text-4xl text-white mt-1">
            Product Categories
          </h1>
          <p className="text-sm text-[#D4D6D7] mt-2 max-w-2xl">
            Browse economic digital product lines managed live from the DEVELOP WITH AMAN catalog.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {categories.map((c) => (
            <Link
              key={c.id}
              to={`/products?category=${encodeURIComponent(c.slug)}`}
              className="card-gradient-frame p-6 flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="w-10 h-10 rounded-xl bg-[#3663D8]/20 border border-[#77BEFF]/30 flex items-center justify-center">
                    <Tag className="w-5 h-5 text-[#77BEFF]" />
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-mono bg-white/5 border border-white/10 text-[#77BEFF]">
                    {c.product_count ?? 0} items
                  </span>
                </div>
                <h2 className="font-display text-lg text-white group-hover:text-[#77BEFF] transition">
                  {c.name}
                </h2>
                <p className="text-xs text-[#D4D6D7] mt-2 leading-relaxed">{c.description}</p>
              </div>
              <div className="pt-5 mt-5 border-t border-white/10 text-xs font-semibold text-[#77BEFF] inline-flex items-center gap-1.5">
                Explore Category <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
