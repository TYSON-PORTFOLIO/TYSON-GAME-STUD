import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Clock, ShieldCheck, Send } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useApp } from '../context/AppContext';
import { Breadcrumbs } from '../components/Breadcrumbs';
import type { ServiceRecord } from './HomePage';

const OWNERSHIP_DELIVERABLES = [
  { group: 'Code & Data', items: ['Complete Source Code Archive', 'Database Schema & Migrations', 'API Endpoints & Validation'] },
  { group: 'Access & Control', items: ['Owner Admin & CRM Login', 'RBAC Staff Permissions', '2FA / TOTP MFA Controls'] },
  { group: 'Documentation & Recovery', items: ['Installation & Setup Guide', 'Security & Audit Documentation', 'Encrypted Backup & Restore'] },
];

export function ServicesPage() {
  const { notify, user } = useApp();
  const [searchParams] = useSearchParams();
  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [selectedService, setSelectedService] = useState(searchParams.get('enquire') || '');
  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      setForm((f) => ({
        ...f,
        name: f.name || user.name || '',
        email: f.email || user.email || '',
        phone: f.phone || user.phone || '',
      }));
    }
  }, [user]);

  useEffect(() => {
    apiRequest<{ services: ServiceRecord[] }>('/api/public/services')
      .then((res) => setServices(res.services))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/api/public/leads', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          phone: form.phone,
          whatsapp: form.phone,
          interestType: 'service',
          interestRef: selectedService || 'General Service Enquiry',
          message: form.message,
          source: 'services_page',
        }),
      });
      notify('Service enquiry submitted to our CRM! We will reach out shortly.', 'success');
      setForm((f) => ({ ...f, message: '' }));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to submit enquiry.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const selectedObj = services.find((s) => s.name === selectedService) || services[1] || services[0];

  return (
    <div className="arch-grid-bg">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-8 py-12 space-y-12">
        <Breadcrumbs items={[{ label: 'Services & Packages' }]} />

        <div>
          <span className="text-xs font-bold uppercase tracking-[0.16em] text-brand-gradient">
            Tailored Engineering
          </span>
          <h1 className="font-display text-3xl sm:text-4xl text-white mt-1">
            Services &amp; Economic Development Packages
          </h1>
          <p className="text-sm text-[#D4D6D7] mt-2 max-w-2xl">
            Choose a transparent engineering package below, review the milestone schedule &amp; ownership guarantee, and send your enquiry directly into our CRM pipeline.
          </p>
        </div>

        {/* 3-Tier Service Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {services.map((s, idx) => {
            let deliverables: string[] = [];
            try {
              deliverables = JSON.parse(s.deliverables_json || '[]');
            } catch {
              deliverables = [];
            }
            const isSelected = selectedService === s.name;
            const isPopular = idx === 1;
            return (
              <div
                key={s.id}
                className={`card-gradient-frame p-7 flex flex-col justify-between relative ${
                  isSelected
                    ? 'border-[#77BEFF] bg-[#3663D8]/10'
                    : isPopular
                    ? 'border-[#77BEFF]/40'
                    : ''
                }`}
              >
                {isPopular && (
                  <span className="absolute -top-3 right-5 px-3 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-bold uppercase tracking-wider">
                    Recommended
                  </span>
                )}
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#77BEFF] font-mono mb-2">
                    <Clock className="w-3.5 h-3.5" /> {s.duration_label}
                  </div>
                  <h2 className="font-display text-xl text-white">{s.name}</h2>
                  <p className="text-xs text-[#D4D6D7] mt-2">{s.short_description}</p>
                  <ul className="mt-4 space-y-2">
                    {deliverables.map((d, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-slate-200">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#77BEFF] shrink-0 mt-0.5" />
                        {d}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-5 mt-5 border-t border-white/10 flex items-center justify-between">
                  <span className="font-display text-2xl text-white">₹{s.price_inr}</span>
                  <button
                    type="button"
                    onClick={() => setSelectedService(s.name)}
                    className="btn-pill-gradient px-4 py-2 text-xs font-semibold"
                  >
                    {isSelected ? 'Selected' : 'Select Package'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* ALL-DETAILS-DEMO Inspired: Milestone Payment Schedule + Full Ownership & Access Delivery */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 card-gradient-frame p-6 space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#77BEFF]">
              <ShieldCheck className="w-4 h-4" /> Transparent Milestone Schedule
            </div>
            <h2 className="font-display text-xl text-white">
              {selectedObj ? selectedObj.name : 'Standard Project Schedule'}
            </h2>
            {selectedObj && (
              <div className="text-xs text-[#D4D6D7] space-y-2">
                <div className="flex justify-between p-3 rounded-xl bg-white/[0.03] border border-white/10">
                  <span>Stage 1 — Kickoff &amp; Blueprint (40%)</span>
                  <strong className="font-mono text-white">₹{Math.round(selectedObj.price_inr * 0.4)}</strong>
                </div>
                <div className="flex justify-between p-3 rounded-xl bg-white/[0.03] border border-white/10">
                  <span>Stage 2 — Core Build &amp; Preview (30%)</span>
                  <strong className="font-mono text-white">₹{Math.round(selectedObj.price_inr * 0.3)}</strong>
                </div>
                <div className="flex justify-between p-3 rounded-xl bg-white/[0.03] border border-white/10">
                  <span>Stage 3 — Final Handover &amp; Docs (30%)</span>
                  <strong className="font-mono text-white">₹{Math.round(selectedObj.price_inr * 0.3)}</strong>
                </div>
              </div>
            )}
            <p className="text-[11px] text-slate-400">
              All custom scopes are approved in writing before billing begins.
            </p>
          </div>

          <div className="lg:col-span-7 card-gradient-frame p-6 space-y-4">
            <div className="text-xs font-bold uppercase tracking-wider text-brand-gradient">
              Full Ownership &amp; Access Delivery
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {OWNERSHIP_DELIVERABLES.map((grp) => (
                <div key={grp.group} className="space-y-2">
                  <div className="text-xs font-bold text-white">{grp.group}</div>
                  {grp.items.map((item) => (
                    <div
                      key={item}
                      className="p-2.5 rounded-xl bg-white/[0.03] border border-white/10 text-xs space-y-1"
                    >
                      <div className="text-slate-200">{item}</div>
                      <span className="inline-block px-2 py-0.5 rounded text-[9px] font-bold uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        Included
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Service Enquiry Form -> CRM Lead */}
        <form
          onSubmit={handleSubmit}
          className="max-w-2xl card-gradient-frame p-6 sm:p-8 space-y-4"
        >
          <h2 className="font-display text-xl text-white">Book / Request Service Quote</h2>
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="WhatsApp / Phone Number"
              className="px-3.5 py-2.5 rounded-xl bg-black border border-white/15 text-sm text-white"
            />
            <input
              type="text"
              value={selectedService}
              onChange={(e) => setSelectedService(e.target.value)}
              placeholder="Selected Package (optional)"
              className="px-3.5 py-2.5 rounded-xl bg-black border border-white/15 text-sm text-white"
            />
          </div>
          <textarea
            required
            rows={4}
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            placeholder="Describe your project goals, timeline, and required features..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-black border border-white/15 text-sm text-white"
          />
          <button
            type="submit"
            disabled={submitting}
            className="btn-pill-gradient inline-flex items-center gap-2 px-6 py-2.5 font-semibold text-sm"
          >
            <Send className="w-4 h-4" />
            {submitting ? 'Submitting...' : 'Send Enquiry'}
          </button>
        </form>
      </div>
    </div>
  );
}
