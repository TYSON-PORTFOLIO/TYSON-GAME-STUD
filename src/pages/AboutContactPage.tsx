import { useState } from 'react';
import { Copy, Globe, Mail, MapPin, Phone, Send, UserCheck, Youtube } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import { Breadcrumbs } from '../components/Breadcrumbs';

export function AboutContactPage({ mode }: { mode: 'about' | 'contact' }) {
  const { bootstrap, notify } = useApp();
  const brand = bootstrap?.brand;
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/api/public/leads', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          whatsapp: form.phone,
          interestType: 'general',
          source: 'contact_page',
        }),
      });
      notify('Message sent! Your enquiry is logged in our CRM.', 'success');
      setForm({ name: '', email: '', phone: '', message: '' });
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to send message.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const copyHandle = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notify(`Copied ${text}`, 'success');
    } catch {
      notify('Copy unavailable.', 'info');
    }
  };

  return (
    <div className="arch-grid-bg">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-8 py-12 space-y-12">
        <Breadcrumbs items={[{ label: mode === 'about' ? 'About Us' : 'Contact Us' }]} />

        <div className="max-w-3xl space-y-3">
          <span className="text-xs font-bold uppercase tracking-[0.16em] text-brand-gradient">
            {mode === 'about' ? 'Our Studio & Mission' : 'Get in Touch'}
          </span>
          <h1 className="font-display text-3xl sm:text-4xl text-white">
            {mode === 'about'
              ? `About ${brand?.brandName || 'DEVELOP WITH AMAN'}`
              : `Contact ${brand?.brandName || 'DEVELOP WITH AMAN'}`}
          </h1>
          <p className="text-sm text-[#D4D6D7] leading-relaxed">
            Based at {brand?.address || 'PATNA MARINDRIVE'}, {brand?.brandName || 'DEVELOP WITH AMAN'} builds economic digital products, developer plugins, automation scripts, and tailored web solutions designed for practical value and complete owner control.
          </p>
        </div>

        {/* Owner / Studio Spotlight Card (ALL-DETAILS-DEMO inspired, factual details only) */}
        <div className="rounded-[10px] border border-white/10 border-l-4 border-l-amber-400 bg-black p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
              <UserCheck className="w-4 h-4" /> Founder &amp; Lead Architect
            </div>
            <h2 className="font-display text-2xl text-white">
              Aman — {brand?.brandName || 'DEVELOP WITH AMAN'}
            </h2>
            <p className="text-xs text-[#D4D6D7] max-w-2xl">
              Direct engineering support from {brand?.address || 'PATNA MARINDRIVE'}. Connect on Telegram (<code className="text-[#77BEFF]">@pluginxpertcode</code>), WhatsApp, or YouTube for product support and custom software scopes.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => copyHandle('@pluginxpertcode')}
              className="px-4 py-2 rounded-full border border-white/15 hover:border-[#77BEFF] text-xs font-semibold text-white inline-flex items-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5 text-[#77BEFF]" /> Copy @pluginxpertcode
            </button>
            <a
              href={brand?.telegramUrl || 'https://t.me/pluginxpertcode'}
              target="_blank"
              rel="noreferrer"
              className="btn-pill-gradient px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" /> Telegram Direct
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 card-gradient-frame p-6 space-y-4 text-sm">
            <h2 className="font-display text-lg text-white">Verified Business Channels</h2>
            <div className="space-y-3 text-xs text-[#D4D6D7]">
              <div className="flex items-center gap-3">
                <MapPin className="w-4 h-4 text-[#77BEFF] shrink-0" />
                <span>{brand?.address || 'PATNA MARINDRIVE'}</span>
              </div>
              <div className="flex items-center gap-3">
                <Phone className="w-4 h-4 text-[#77BEFF] shrink-0" />
                <span>Phone &amp; WhatsApp: {brand?.whatsappNumber || '+9180920433236'}</span>
              </div>
              <div className="flex items-center gap-3">
                <Mail className="w-4 h-4 text-[#77BEFF] shrink-0" />
                <span>{brand?.businessEmail || 'tysonowner26@gmail.com'}</span>
              </div>
              <div className="flex items-center gap-3">
                <Send className="w-4 h-4 text-[#77BEFF] shrink-0" />
                <a
                  href={brand?.telegramUrl || 'https://t.me/pluginxpertcode'}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#77BEFF] hover:underline"
                >
                  Telegram: t.me/pluginxpertcode
                </a>
              </div>
              <div className="flex items-center gap-3">
                <Youtube className="w-4 h-4 text-rose-400 shrink-0" />
                <a
                  href={brand?.youtubeMainUrl || 'https://www.youtube.com/@DEVELOPWITHAMAN'}
                  target="_blank"
                  rel="noreferrer"
                  className="text-rose-300 hover:underline"
                >
                  YouTube: @DEVELOPWITHAMAN
                </a>
              </div>
              <div className="flex items-center gap-3">
                <Globe className="w-4 h-4 text-[#77BEFF] shrink-0" />
                <a
                  href={brand?.websiteUrl || 'https://www.tyson.com'}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#77BEFF] hover:underline"
                >
                  {brand?.websiteUrl || 'https://www.tyson.com'}
                </a>
              </div>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 card-gradient-frame p-6 space-y-4"
          >
            <h2 className="font-display text-lg text-white">Send an Enquiry</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Your Name"
                className="px-3.5 py-2.5 rounded-xl bg-black border border-white/15 text-sm text-white"
              />
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="Email Address"
                className="px-3.5 py-2.5 rounded-xl bg-black border border-white/15 text-sm text-white"
              />
            </div>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="Phone / WhatsApp"
              className="w-full px-3.5 py-2.5 rounded-xl bg-black border border-white/15 text-sm text-white"
            />
            <textarea
              required
              rows={4}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              placeholder="How can DEVELOP WITH AMAN help your project?"
              className="w-full px-3.5 py-2.5 rounded-xl bg-black border border-white/15 text-sm text-white"
            />
            <button
              type="submit"
              disabled={submitting}
              className="btn-pill-gradient px-6 py-2.5 font-semibold text-sm"
            >
              {submitting ? 'Sending...' : 'Submit Message'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
