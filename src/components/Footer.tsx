import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Mail, Phone, Send, Youtube, Globe } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BrandLogo } from './BrandLogo';
import { apiRequest } from '../lib/api';

export function Footer() {
  const { bootstrap, notify } = useApp();
  const brand = bootstrap?.brand;
  const [subEmail, setSubEmail] = useState('');
  const [subConsent, setSubConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/public/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email: subEmail, consent: subConsent }),
      });
      notify(res.message, 'success');
      setSubEmail('');
      setSubConsent(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Subscription failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="border-t border-white/15 bg-black mt-20 pb-20 sm:pb-8">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-8 py-14 grid grid-cols-1 md:grid-cols-4 gap-10">
        <div className="space-y-4">
          <div className="flex items-center gap-2.5">
            <BrandLogo logoUrl={brand?.logoUrl} brandName={brand?.brandName} size="sm" />
            <span className="font-display text-white">
              {brand?.brandName || 'DEVELOP WITH AMAN'}
            </span>
          </div>
          <p className="text-sm text-[#D4D6D7] leading-relaxed">
            {brand?.tagline ||
              'Economic Digital Products, Code Plugins & Engineering Solutions.'}
          </p>
          <div className="text-xs text-[#D4D6D7] space-y-2 pt-1">
            <p className="flex items-center gap-2.5">
              <MapPin className="w-4 h-4 text-[#77BEFF] shrink-0" />
              {brand?.address || 'PATNA MARINDRIVE'}
            </p>
            <p className="flex items-center gap-2.5">
              <Phone className="w-4 h-4 text-[#77BEFF] shrink-0" />
              {brand?.contactNumber || '+9180920433236'}
            </p>
            <p className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-[#77BEFF] shrink-0" />
              {brand?.businessEmail || 'tysonowner26@gmail.com'}
            </p>
          </div>
        </div>

        <div>
          <h3 className="font-display text-xs uppercase tracking-wider text-white mb-4">
            Quick Links
          </h3>
          <ul className="space-y-2.5 text-sm text-[#D4D6D7]">
            <li><Link to="/products" className="hover:text-[#77BEFF] transition">Digital Products</Link></li>
            <li><Link to="/categories" className="hover:text-[#77BEFF] transition">Categories</Link></li>
            <li><Link to="/services" className="hover:text-[#77BEFF] transition">Services &amp; Packages</Link></li>
            <li><Link to="/gallery" className="hover:text-[#77BEFF] transition">Visual Gallery</Link></li>
            <li><Link to="/testimonials" className="hover:text-[#77BEFF] transition">Verified Reviews</Link></li>
            <li><Link to="/faq" className="hover:text-[#77BEFF] transition">FAQ</Link></li>
            <li><Link to="/customize" className="hover:text-[#77BEFF] transition">Customization Portal</Link></li>
            <li><Link to="/account" className="hover:text-[#77BEFF] transition">Customer Account &amp; Vault</Link></li>
            <li><Link to="/admin" className="hover:text-[#77BEFF] transition">Owner CRM &amp; Admin Panel</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="font-display text-xs uppercase tracking-wider text-white mb-4">
            Official Channels
          </h3>
          <ul className="space-y-2.5 text-sm text-[#D4D6D7]">
            <li>
              <a
                href={brand?.youtubeMainUrl || 'https://www.youtube.com/@DEVELOPWITHAMAN'}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 hover:text-[#77BEFF] transition"
              >
                <Youtube className="w-4 h-4" /> YouTube (@DEVELOPWITHAMAN)
              </a>
            </li>
            <li>
              <a
                href={brand?.youtubeSecondaryUrl || 'https://youtube.com/@makewithaman-w7r?si=wwC6kDo0jn5BLT2_'}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 hover:text-[#77BEFF] transition"
              >
                <Youtube className="w-4 h-4" /> YouTube (@makewithaman-w7r)
              </a>
            </li>
            <li>
              <a
                href={brand?.telegramUrl || 'https://t.me/pluginxpertcode'}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 hover:text-[#77BEFF] transition"
              >
                <Send className="w-4 h-4" /> Telegram (@pluginxpertcode)
              </a>
            </li>
            <li>
              <a
                href={brand?.websiteUrl || 'https://www.tyson.com'}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 hover:text-[#77BEFF] transition"
              >
                <Globe className="w-4 h-4" /> Website
              </a>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="font-display text-xs uppercase tracking-wider text-white mb-4">
            Policies &amp; Call Center
          </h3>
          <div className="mb-4">
            <div className="text-[11px] uppercase tracking-wider text-slate-500">WhatsApp / Call</div>
            <div className="font-display text-lg text-[#77BEFF] mt-0.5">
              {brand?.contactNumber || '+9180920433236'}
            </div>
          </div>
          <ul className="space-y-2 text-xs text-[#D4D6D7]">
            <li><Link to="/privacy" className="hover:text-[#77BEFF]">Privacy Policy</Link></li>
            <li><Link to="/terms" className="hover:text-[#77BEFF]">Terms &amp; Licensing</Link></li>
            <li><Link to="/refund-policy" className="hover:text-[#77BEFF]">Refund Policy</Link></li>
            <li><Link to="/shipping-policy" className="hover:text-[#77BEFF]">Digital Delivery Policy</Link></li>
            <li><Link to="/contact" className="hover:text-[#77BEFF]">Contact &amp; Support</Link></li>
          </ul>

          <form onSubmit={handleSubscribe} className="mt-5 pt-4 border-t border-white/10 space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-white">
              Release Updates Newsletter
            </div>
            <div className="flex gap-1.5">
              <input
                type="email"
                required
                value={subEmail}
                onChange={(e) => setSubEmail(e.target.value)}
                placeholder="you@example.com"
                className="flex-1 min-w-0 px-3 py-1.5 rounded-full bg-white/5 border border-white/15 text-xs text-white placeholder:text-slate-500"
              />
              <button
                type="submit"
                disabled={submitting}
                className="btn-pill-gradient px-3.5 py-1.5 text-xs font-semibold shrink-0"
              >
                Join
              </button>
            </div>
            <label className="flex items-start gap-2 text-[10px] text-slate-400 cursor-pointer">
              <input
                type="checkbox"
                checked={subConsent}
                onChange={(e) => setSubConsent(e.target.checked)}
                className="mt-0.5"
              />
              <span>I consent to receive product release updates from DEVELOP WITH AMAN.</span>
            </label>
          </form>
        </div>
      </div>

      <div className="border-t border-white/15 py-5 px-4 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} {brand?.businessName || 'DEVELOP WITH AMAN'}. All rights reserved.
      </div>
    </footer>
  );
}
