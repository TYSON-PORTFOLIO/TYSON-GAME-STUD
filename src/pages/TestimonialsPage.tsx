import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Star } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { Breadcrumbs } from '../components/Breadcrumbs';

interface VerifiedReview {
  id: number;
  product_id: number;
  product_name: string;
  product_slug: string;
  customer_name: string;
  rating: number;
  comment: string;
  is_verified_purchase: number;
  created_at: string;
}

export function TestimonialsPage() {
  const [reviews, setReviews] = useState<VerifiedReview[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<{ reviews: VerifiedReview[] }>('/api/public/reviews')
      .then((res) => setReviews(res.reviews))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="arch-grid-bg min-h-[70vh]">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-8 py-12 space-y-8">
        <Breadcrumbs items={[{ label: 'Verified Customer Reviews' }]} />

        <div>
          <span className="text-xs font-bold uppercase tracking-[0.16em] text-brand-gradient">
            Authentic Feedback Only
          </span>
          <h1 className="font-display text-3xl sm:text-4xl text-white mt-1">
            Verified Customer Testimonials
          </h1>
          <p className="text-sm text-[#D4D6D7] mt-2 max-w-2xl">
            Every review displayed here is tied directly to a verified paid order in our database. We never publish fabricated testimonials or unverified ratings.
          </p>
        </div>

        {loading ? (
          <div className="text-sm text-slate-400">Loading verified reviews...</div>
        ) : reviews.length === 0 ? (
          <div className="card-gradient-frame p-8 space-y-3">
            <div className="flex items-center gap-2 text-white font-display text-lg">
              <ShieldCheck className="w-5 h-5 text-[#77BEFF]" />
              No Verified Reviews Submitted Yet
            </div>
            <p className="text-sm text-[#D4D6D7] max-w-xl">
              To preserve customer trust, reviews can only be submitted on product pages by customers with a verified paid purchase.
            </p>
            <Link to="/products" className="btn-pill-gradient inline-flex px-5 py-2 text-xs font-semibold">
              Explore Digital Products
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {reviews.map((r) => (
              <div key={r.id} className="card-gradient-frame p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex gap-1 text-amber-400">
                    {Array.from({ length: r.rating }).map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-current" />
                    ))}
                  </div>
                  <span className="text-[11px] font-semibold text-emerald-300 inline-flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" /> Verified Purchase
                  </span>
                </div>
                <p className="text-sm text-slate-200 leading-relaxed">“{r.comment}”</p>
                <div className="pt-3 border-t border-white/10 text-xs flex justify-between">
                  <span className="font-bold text-white">{r.customer_name}</span>
                  <Link to={`/products/${r.product_slug}`} className="text-[#77BEFF] hover:underline">
                    {r.product_name}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
