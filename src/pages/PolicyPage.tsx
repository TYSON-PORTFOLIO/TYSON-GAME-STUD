import { useApp } from '../context/AppContext';

export function PolicyPage({
  type,
}: {
  type: 'privacy' | 'terms' | 'refund' | 'shipping';
}) {
  const { bootstrap } = useApp();
  const brand = bootstrap?.brand;
  const policies = bootstrap?.policies;

  const map = {
    privacy: {
      title: 'Privacy Policy',
      body:
        policies?.privacySummary ||
        'We collect only essential account, order, and support details needed to provide digital products and services.',
    },
    terms: {
      title: 'Terms & Conditions',
      body:
        policies?.termsSummary ||
        'All digital products are licensed per purchase terms. Unauthorized redistribution is prohibited.',
    },
    refund: {
      title: 'Refund Policy',
      body:
        policies?.refundSummary ||
        'Refunds apply to verified duplicate payments or unresolved technical defects reported within 7 days.',
    },
    shipping: {
      title: 'Digital Delivery & Shipping Policy',
      body:
        policies?.shippingSummary ||
        'Digital products are delivered electronically via your Customer Account once payment is verified.',
    },
  }[type];

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14 space-y-6">
      <div className="text-xs font-semibold uppercase tracking-wider text-sky-400">
        {brand?.businessName || 'DEVELOP WITH AMAN'} • Official Policy
      </div>
      <h1 className="font-display text-3xl font-bold text-white">{map.title}</h1>
      <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6 space-y-4 text-sm text-slate-300 leading-relaxed">
        <p>{map.body}</p>
        <p className="text-xs text-slate-400 pt-4 border-t border-slate-800">
          For data access, correction, deletion requests, or policy enquiries, contact{' '}
          <span className="text-slate-200">{brand?.businessEmail || 'tysonowner26@gmail.com'}</span> or call{' '}
          <span className="text-slate-200">{brand?.contactNumber || '+9180920433236'}</span> ({brand?.address || 'PATNA MARINDRIVE'}).
        </p>
      </div>
    </div>
  );
}
