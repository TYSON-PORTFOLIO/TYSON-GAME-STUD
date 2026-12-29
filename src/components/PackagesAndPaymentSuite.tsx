import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  Lock,
  MessageCircle,
  QrCode,
  Send,
  ShieldCheck,
  Sparkles,
  Youtube,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';

interface TierPackage {
  id: 'basic' | 'complete' | 'enterprise';
  name: string;
  price: number;
  tag?: string;
  subtitle: string;
  features: string[];
}

const PACKAGES: TierPackage[] = [
  {
    id: 'basic',
    name: 'Basic Setup Package',
    price: 5000,
    subtitle: 'Essential launch kit with core setup and documentation.',
    features: [
      'Core application & database setup',
      'Standard UI & brand configuration',
      'Basic admin & product controls',
      'Deployment & setup guide',
    ],
  },
  {
    id: 'complete',
    name: 'Complete Package',
    price: 10000,
    tag: 'Most Popular',
    subtitle: 'Full production ecosystem with CRM, 3D showcase, and UPI checkout.',
    features: [
      'Complete frontend + backend + SQLite DB',
      'CRM dashboard, leads & order management',
      'Manual UPI QR + UTR verification workflow',
      'Custom 3D showcase & responsive UI',
      'Priority Telegram & WhatsApp support',
    ],
  },
  {
    id: 'enterprise',
    name: 'Enterprise Package',
    price: 25000,
    subtitle: 'Tailored multi-module architecture with custom plugins and SLA.',
    features: [
      'Everything in Complete Package',
      'Custom plugin & API integrations',
      'Dedicated RBAC roles & TOTP MFA hardening',
      'Automated backup verification & audit logs',
      'Dedicated onboarding & milestone sprints',
    ],
  },
];

const OWNERSHIP_10_ITEMS = [
  { group: 'Infrastructure', title: 'Hosting & Environment Config', desc: 'Complete Node/Vite production config & env setup' },
  { group: 'Infrastructure', title: 'Domain & SSL Guidance', desc: 'HTTPS, canonical SEO & sitemap integration' },
  { group: 'Code & Data', title: '100% Full Source Code', desc: 'Unencrypted React, TypeScript & Express codebase' },
  { group: 'Code & Data', title: 'Centralized Database Schema', desc: 'Full SQLite schema, migrations & seed logic' },
  { group: 'Code & Data', title: 'Protected Digital Asset Vault', desc: 'Private file storage & license key engine' },
  { group: 'Access & Control', title: 'Owner Admin & CRM Access', desc: 'Full control over products, prices & UPI settings' },
  { group: 'Access & Control', title: 'Role-Based Staff Permissions', desc: 'Granular RBAC roles & 2FA/TOTP security' },
  { group: 'Access & Control', title: 'Payment & Refund Control', desc: 'Manual UPI verification & audit-logged refunds' },
  { group: 'Documentation', title: 'API & Security Documentation', desc: 'Complete REST reference, security & audit reports' },
  { group: 'Documentation', title: 'Backup & Restore Guide', desc: 'Verified snapshot & AES-256-GCM recovery workflow' },
];

const WHY_CHOOSE_6 = [
  { title: '100% Source Ownership', desc: 'Full unencrypted codebase & database control with zero lock-in.' },
  { title: 'Transparent Milestone Billing', desc: 'Clear 40% / 30% / 30% payment schedule tied to real progress.' },
  { title: 'Security-First Engineering', desc: 'scrypt hashing, TOTP MFA, CSRF guards, CSP & audit trails.' },
  { title: 'Direct Founder Communication', desc: 'Work directly with Aman via Telegram, WhatsApp, or Email.' },
  { title: 'Economic Architecture', desc: 'Optimized to run fast on affordable infrastructure without bloat.' },
  { title: 'Complete Admin Control', desc: 'Update products, UPI QR, prices & leads without editing code.' },
];

export function PackagesAndPaymentSuite() {
  const { bootstrap, notify, user } = useApp();
  const [selectedId, setSelectedId] = useState<'basic' | 'complete' | 'enterprise'>('complete');
  const [secondsLeft, setSecondsLeft] = useState(7 * 3600 + 50 * 60);
  const [utrInput, setUtrInput] = useState('');
  const [clientName, setClientName] = useState(user?.name || '');
  const [clientEmail, setClientEmail] = useState(user?.email || '');
  const [bookingBusy, setBookingBusy] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 7 * 3600 + 50 * 60));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const brand = bootstrap?.brand;
  const payment = bootstrap?.payment;
  const upiId = payment?.upiId || '8092043236@ybl';
  const upiQrUrl = payment?.upiQrUrl || '/assets/owner-upi-qr.png';

  const selectedPkg = PACKAGES.find((p) => p.id === selectedId) || PACKAGES[1];
  const advance40 = Math.round(selectedPkg.price * 0.4);
  const mid30 = Math.round(selectedPkg.price * 0.3);
  const final30 = selectedPkg.price - advance40 - mid30;

  const hrs = String(Math.floor(secondsLeft / 3600)).padStart(2, '0');
  const mins = String(Math.floor((secondsLeft % 3600) / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const selectPackage = (pkg: TierPackage) => {
    setSelectedId(pkg.id);
    notify(`Selected ${pkg.name} (₹${pkg.price.toLocaleString('en-IN')})`, 'success');
  };

  const copyText = async (val: string, label: string) => {
    try {
      await navigator.clipboard.writeText(val);
      notify(`Copied ${label}: ${val}`, 'success');
    } catch {
      notify(`Copy unavailable — value: ${val}`, 'info');
    }
  };

  const buildUpiUrl = (appHint?: string) => {
    const pa = encodeURIComponent(upiId);
    const pn = encodeURIComponent(payment?.upiDisplayName || 'DEVELOP WITH AMAN');
    const am = encodeURIComponent(String(advance40));
    const tn = encodeURIComponent(`${selectedPkg.name} 40% Advance`);
    if (appHint === 'gpay') return `tez://upi/pay?pa=${pa}&pn=${pn}&am=${am}&cu=INR&tn=${tn}`;
    if (appHint === 'phonepe') return `phonepe://pay?pa=${pa}&pn=${pn}&am=${am}&cu=INR&tn=${tn}`;
    if (appHint === 'paytm') return `paytmmp://pay?pa=${pa}&pn=${pn}&am=${am}&cu=INR&tn=${tn}`;
    return `upi://pay?pa=${pa}&pn=${pn}&am=${am}&cu=INR&tn=${tn}`;
  };

  const handleConfirmPackageEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setBookingBusy(true);
    try {
      await apiRequest('/api/public/leads', {
        method: 'POST',
        body: JSON.stringify({
          name: clientName || user?.name || 'Package Client',
          email: clientEmail || user?.email || 'tysonowner26@gmail.com',
          phone: brand?.whatsappNumber || '+9180920433236',
          interestType: 'service',
          interestRef: `${selectedPkg.name} (Advance ₹${advance40})`,
          message: `Package booking request for ${selectedPkg.name} (Total ₹${selectedPkg.price}, 40% Advance ₹${advance40}).${utrInput ? ` Submitted UTR: ${utrInput}` : ''}`,
          source: 'package_checkout_panel',
        }),
      });
      notify('Package booking & UTR reference logged in CRM! Confirm on Telegram for fast kickoff.', 'success');
      setUtrInput('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to submit booking.', 'error');
    } finally {
      setBookingBusy(false);
    }
  };

  const cleanWa = (brand?.whatsappNumber || '+9180920433236').replace(/[^0-9]/g, '');

  return (
    <div className="space-y-16">
      {/* 1. PACKAGES & INTERACTIVE PAYMENT SUITE */}
      <section id="payment-package" className="space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <span className="text-xs font-bold uppercase tracking-[0.18em] text-brand-gradient">
            Transparent Pricing &amp; Instant Advance
          </span>
          <h2 className="font-display text-3xl sm:text-4xl text-white">
            Packages &amp; Secure UPI Payment
          </h2>
          <p className="text-sm text-[#D4D6D7]">
            Select your package tier to dynamically calculate the 40% kickoff advance, copy UPI ID, or scan the QR code.
          </p>
        </div>

        {/* 3-Tier Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {PACKAGES.map((pkg) => {
            const active = selectedId === pkg.id;
            return (
              <div
                key={pkg.id}
                className={`card-gradient-frame p-7 flex flex-col justify-between relative transition-transform ${
                  active
                    ? 'border-sky-400/70 shadow-[0_0_32px_rgba(56,189,248,0.18)] md:scale-[1.015]'
                    : 'hover:-translate-y-1'
                }`}
              >
                {pkg.tag && (
                  <span className="absolute -top-3 right-5 px-3 py-0.5 rounded-full bg-gradient-to-r from-sky-400 to-indigo-400 text-slate-950 text-[10px] font-bold uppercase tracking-wider shadow">
                    {pkg.tag}
                  </span>
                )}
                <div>
                  <h3 className="font-display text-xl text-white">{pkg.name}</h3>
                  <p className="text-xs text-slate-400 mt-1.5">{pkg.subtitle}</p>
                  <div className="font-display text-3xl text-white mt-4">
                    ₹{pkg.price.toLocaleString('en-IN')}
                  </div>
                  <ul className="mt-5 space-y-2.5">
                    {pkg.features.map((f, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-slate-200">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => selectPackage(pkg)}
                  className={`mt-6 w-full py-3 rounded-full text-xs font-semibold transition ${
                    active
                      ? 'btn-pill-gradient'
                      : 'border border-white/15 text-slate-200 hover:border-sky-400 hover:text-white'
                  }`}
                >
                  {active ? `Selected: ${pkg.name}` : `Select ${pkg.name.split(' ')[0]}`}
                </button>
              </div>
            );
          })}
        </div>

        {/* Interactive Checkout & UPI Panel */}
        <div className="rounded-[24px] border border-white/15 bg-[#050b14]/90 backdrop-blur-xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Countdown + Order Summary + 40/30/30 Schedule */}
          <div className="lg:col-span-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-black/60 border border-amber-400/30">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
                <Clock className="w-4 h-4" /> Offer Expires In
              </div>
              <div className="font-mono text-xl font-bold text-white tracking-widest">
                {hrs}:{mins}:{secs}
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-black/60 border border-white/10 space-y-3 text-sm">
              <div className="text-xs font-bold uppercase tracking-wider text-[#77BEFF]">
                Order Summary
              </div>
              <div className="flex justify-between text-[#D4D6D7]">
                <span>Selected Package</span>
                <strong className="text-white">{selectedPkg.name}</strong>
              </div>
              <div className="flex justify-between text-[#D4D6D7]">
                <span>Total Price</span>
                <strong className="font-mono text-white">₹{selectedPkg.price.toLocaleString('en-IN')}</strong>
              </div>
              <div className="flex justify-between pt-2 border-t border-white/10 text-base">
                <span className="text-[#00e6a0] font-semibold">Advance Payable (40%)</span>
                <strong className="font-mono text-[#00e6a0]">₹{advance40.toLocaleString('en-IN')}</strong>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="font-bold uppercase tracking-wider text-slate-400">
                3-Stage Payment Schedule (40% / 30% / 30%)
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                  <div className="font-bold text-[#00e6a0]">40% Kickoff</div>
                  <div className="font-mono text-white mt-0.5">₹{advance40.toLocaleString('en-IN')}</div>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10">
                  <div className="font-bold text-white">30% Mid-Build</div>
                  <div className="font-mono text-slate-300 mt-0.5">₹{mid30.toLocaleString('en-IN')}</div>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10">
                  <div className="font-bold text-white">30% Handover</div>
                  <div className="font-mono text-slate-300 mt-0.5">₹{final30.toLocaleString('en-IN')}</div>
                </div>
              </div>
            </div>

            {/* Direct Booking / UTR Log Form */}
            <form onSubmit={handleConfirmPackageEnquiry} className="space-y-2.5 pt-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Your Name"
                  className="px-3.5 py-2.5 rounded-xl bg-black border border-white/15 text-xs text-white"
                />
                <input
                  type="email"
                  required
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="Email Address"
                  className="px-3.5 py-2.5 rounded-xl bg-black border border-white/15 text-xs text-white"
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={utrInput}
                  onChange={(e) => setUtrInput(e.target.value)}
                  placeholder="Optional: UTR after paying 40% advance"
                  className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-black border border-white/15 text-xs font-mono text-white"
                />
                <button
                  type="submit"
                  disabled={bookingBusy}
                  className="btn-pill-gradient px-5 py-2.5 text-xs font-semibold shrink-0"
                >
                  {bookingBusy ? 'Saving...' : 'Submit Booking'}
                </button>
              </div>
            </form>
          </div>

          {/* Right: UPI ID Copy + Let System Pick + 4 UPI Apps + Scan & Pay QR + Telegram Confirm */}
          <div className="lg:col-span-6 space-y-5">
            <div className="p-4 rounded-2xl bg-black/70 border border-white/15 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] uppercase tracking-wider text-slate-400">
                    Click to Copy Official UPI ID
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(upiId, 'UPI ID')}
                    className="font-mono text-base sm:text-lg font-bold text-[#00e6a0] hover:underline mt-0.5 text-left break-all"
                  >
                    {upiId}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => copyText(upiId, 'UPI ID')}
                    className="px-3.5 py-2 rounded-full border border-white/20 hover:border-[#00e6a0] text-xs font-semibold text-white inline-flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy UPI ID
                  </button>
                  <a
                    href={buildUpiUrl()}
                    className="px-3.5 py-2 rounded-full bg-[linear-gradient(130deg,#00b478_0%,#00e6a0_100%)] text-[#03170f] text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Let System Pick
                  </a>
                </div>
              </div>

              {/* 4-Column UPI Apps */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                {[
                  { id: 'gpay', label: 'G Pay', badge: 'G', bg: 'bg-sky-500' },
                  { id: 'phonepe', label: 'PhonePe', badge: 'पे', bg: 'bg-purple-600' },
                  { id: 'paytm', label: 'Paytm', badge: 'P', bg: 'bg-cyan-500' },
                  { id: 'bhim', label: 'BHIM', badge: 'B', bg: 'bg-orange-500' },
                ].map((app) => (
                  <a
                    key={app.id}
                    href={buildUpiUrl(app.id)}
                    className="p-2.5 rounded-xl bg-white/[0.04] border border-white/15 hover:border-[#00e6a0] flex items-center gap-2 text-xs font-semibold text-white transition"
                  >
                    <span className={`w-6 h-6 rounded-md ${app.bg} text-white font-bold flex items-center justify-center text-[11px]`}>
                      {app.badge}
                    </span>
                    <span>{app.label}</span>
                  </a>
                ))}
              </div>
            </div>

            {/* Scan & Pay QR Display */}
            <div className="p-5 rounded-2xl bg-black/70 border border-white/15 flex flex-col sm:flex-row items-center gap-5">
              <div className="bg-white p-2.5 rounded-2xl shrink-0">
                <img
                  src={upiQrUrl}
                  alt="DEVELOP WITH AMAN Official UPI QR Code"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (!img.src.endsWith('/assets/owner-upi-qr.png')) {
                      img.src = '/assets/owner-upi-qr.png';
                    }
                  }}
                  className="w-40 h-40 object-contain"
                />
              </div>
              <div className="space-y-3 text-center sm:text-left">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#77BEFF]">
                  <QrCode className="w-4 h-4" /> Scan &amp; Pay (₹{advance40.toLocaleString('en-IN')} Advance)
                </div>
                <p className="text-xs text-[#D4D6D7] leading-relaxed">
                  Scan using PhonePe, Google Pay, Paytm, or BHIM. After payment, submit your UTR or share screenshot on Telegram for instant verification.
                </p>
                <div className="flex flex-wrap justify-center sm:justify-start gap-2.5">
                  <a
                    href={brand?.telegramUrl || 'https://t.me/pluginxpertcode'}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2 rounded-full bg-[linear-gradient(130deg,#00b478_0%,#00e6a0_100%)] text-[#03170f] text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" /> Confirm on Telegram
                  </a>
                  <a
                    href={`https://wa.me/${cleanWa}?text=${encodeURIComponent(`Hi Aman, I selected ${selectedPkg.name} (Advance ₹${advance40}).`)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2 rounded-full border border-white/20 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-[#00e6a0]" /> WhatsApp
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. FULL OWNERSHIP & ACCESS DELIVERY (10-Item Checklist + Guarantee Banner) */}
      <section id="delivery-section" className="space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.16em] text-brand-gradient">
              Zero Lock-In Guarantee
            </span>
            <h2 className="font-display text-3xl text-white mt-1">
              Full Ownership &amp; Access Delivery
            </h2>
          </div>
          <a
            href={brand?.telegramUrl || 'https://t.me/pluginxpertcode'}
            target="_blank"
            rel="noreferrer"
            className="btn-pill-gradient px-5 py-2.5 text-xs font-semibold inline-flex items-center gap-2"
          >
            <ShieldCheck className="w-4 h-4" /> Confirm With Aman
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {OWNERSHIP_10_ITEMS.map((item, idx) => (
            <div key={idx} className="rounded-[12px] border border-white/10 bg-[#050b14]/80 p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#77BEFF]">
                  {item.group}
                </div>
                <div className="font-display text-sm text-white mt-1">{item.title}</div>
                <p className="text-xs text-[#D4D6D7] mt-1">{item.desc}</p>
              </div>
              <span className="w-fit px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-emerald-500/15 text-[#00e6a0] border border-emerald-500/30">
                INCLUDED
              </span>
            </div>
          ))}
        </div>

        <div className="rounded-[16px] border border-[#00e6a0]/35 bg-[#00e6a0]/5 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Lock className="w-5 h-5 text-[#00e6a0] shrink-0" />
            <div className="text-xs sm:text-sm text-slate-200">
              <strong className="text-white">Ownership Guarantee:</strong> You receive complete source code, database schema, admin credentials, and documentation upon completion.
            </div>
          </div>
          <a
            href={brand?.telegramUrl || 'https://t.me/pluginxpertcode'}
            target="_blank"
            rel="noreferrer"
            className="text-xs font-bold text-[#00e6a0] hover:underline"
          >
            @pluginxpertcode →
          </a>
        </div>
      </section>

      {/* 3. WHY CHOOSE DEVELOP WITH AMAN (6-Item, 2-Column Grid) + 3-CHANNEL CONTACT CARDS */}
      <section id="info-section" className="space-y-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-[0.16em] text-brand-gradient">
            Built For Builders
          </span>
          <h2 className="font-display text-3xl text-white mt-1">
            Why Choose {brand?.brandName || 'DEVELOP WITH AMAN'}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {WHY_CHOOSE_6.map((w, idx) => (
            <div key={idx} className="card-gradient-frame p-5 flex items-start gap-3.5">
              <CheckCircle2 className="w-5 h-5 text-[#00e6a0] shrink-0 mt-0.5" />
              <div>
                <h3 className="font-display text-base text-white">{w.title}</h3>
                <p className="text-xs text-[#D4D6D7] mt-1">{w.desc}</p>
              </div>
            </div>
          ))}
        </div>

        {/* 3 Channel Support Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="card-gradient-frame p-6 space-y-3">
            <div className="flex items-center gap-2 font-display text-white">
              <Send className="w-4 h-4 text-[#77BEFF]" /> Telegram Direct
            </div>
            <p className="text-xs text-[#D4D6D7]">Priority handle: <span className="font-mono text-white">@pluginxpertcode</span></p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => copyText('@pluginxpertcode', 'Telegram')}
                className="px-3.5 py-2 rounded-full border border-white/20 text-xs font-semibold text-white inline-flex items-center gap-1"
              >
                <Copy className="w-3.5 h-3.5" /> Copy Username
              </button>
              <a
                href={brand?.telegramUrl || 'https://t.me/pluginxpertcode'}
                target="_blank"
                rel="noreferrer"
                className="btn-pill-gradient px-4 py-2 text-xs font-semibold"
              >
                Open
              </a>
            </div>
          </div>

          <div className="card-gradient-frame p-6 space-y-3">
            <div className="flex items-center gap-2 font-display text-white">
              <MessageCircle className="w-4 h-4 text-[#00e6a0]" /> WhatsApp Support
            </div>
            <p className="text-xs text-[#D4D6D7]">Direct line: <span className="font-mono text-white">{brand?.whatsappNumber || '+9180920433236'}</span></p>
            <a
              href={`https://wa.me/${cleanWa}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex px-5 py-2 rounded-full bg-[linear-gradient(130deg,#00b478_0%,#00e6a0_100%)] text-[#03170f] text-xs font-bold"
            >
              Chat Now
            </a>
          </div>

          <div className="card-gradient-frame p-6 space-y-3">
            <div className="flex items-center gap-2 font-display text-white">
              <Youtube className="w-4 h-4 text-rose-400" /> YouTube Channel
            </div>
            <p className="text-xs text-[#D4D6D7]">Tutorials &amp; releases: <span className="text-white">@DEVELOPWITHAMAN</span></p>
            <a
              href={brand?.youtubeMainUrl || 'https://www.youtube.com/@DEVELOPWITHAMAN'}
              target="_blank"
              rel="noreferrer"
              className="inline-flex px-5 py-2 rounded-full border border-white/20 hover:border-rose-400 text-xs font-semibold text-white"
            >
              Subscribe
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
