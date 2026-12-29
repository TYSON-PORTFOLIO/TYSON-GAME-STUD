import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { Breadcrumbs } from '../components/Breadcrumbs';

const ALL_FAQS = [
  {
    q: 'How do digital downloads unlock after Manual UPI payment?',
    a: 'Submit your 12-digit UTR reference at checkout. Once our authorized team verifies settled funds in the Admin Panel, your license key and protected download link unlock immediately inside /account.',
  },
  {
    q: 'Can I request custom plugins or modifications to an existing kit?',
    a: 'Yes! Visit the Customization Portal (/customize), select your product or module, describe your requirements, upload optional reference specs, and review an official quotation before any work begins.',
  },
  {
    q: 'Are unpublished, hidden, or out-of-stock products blocked from purchase?',
    a: 'Yes. Product visibility and selling controls are strictly enforced on both the storefront UI and server-side checkout API.',
  },
  {
    q: 'What license editions are available?',
    a: 'Products support Single Commercial License and Agency Multi-Project License variants. Select your preferred edition on any product detail page.',
  },
  {
    q: 'Can I cancel an order before payment verification?',
    a: 'Yes. Unpaid or pending-verification orders can be cancelled directly from your Order History inside /account, which also restores product inventory automatically.',
  },
  {
    q: 'How do I contact DEVELOP WITH AMAN directly?',
    a: 'Reach us via WhatsApp/Phone at +9180920433236, Email at tysonowner26@gmail.com, Telegram at https://t.me/pluginxpertcode, or visit our Contact page (/contact).',
  },
];

export function FaqPage() {
  const [openIdx, setOpenIdx] = useState<number>(0);

  return (
    <div className="arch-grid-bg min-h-[70vh]">
      <div className="max-w-4xl mx-auto px-4 sm:px-8 py-12 space-y-8">
        <Breadcrumbs items={[{ label: 'FAQ' }]} />

        <div>
          <span className="text-xs font-bold uppercase tracking-[0.16em] text-brand-gradient">
            Help &amp; Clarity
          </span>
          <h1 className="font-display text-3xl sm:text-4xl text-white mt-1">
            Frequently Asked Questions
          </h1>
        </div>

        <div className="space-y-3">
          {ALL_FAQS.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div key={idx} className="rounded-[6px] border border-white/10 bg-black overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                  className={`w-full px-6 py-4 text-left flex items-center justify-between gap-4 transition ${
                    isOpen
                      ? 'bg-[linear-gradient(170deg,#3663D8_0%,#77BEFF_100%)] text-white'
                      : 'bg-black text-white hover:bg-white/[0.03]'
                  }`}
                >
                  <span className="font-display text-sm sm:text-base">{item.q}</span>
                  <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && (
                  <div className="px-6 py-4 text-sm text-[#D4D6D7] leading-relaxed border-t border-white/10">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="card-gradient-frame p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="text-sm text-[#D4D6D7]">
            Still have questions about a digital kit or custom service?
          </div>
          <Link to="/contact" className="btn-pill-gradient px-5 py-2.5 text-xs font-semibold">
            Contact DEVELOP WITH AMAN
          </Link>
        </div>
      </div>
    </div>
  );
}
