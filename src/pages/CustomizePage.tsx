import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, FileUp, RefreshCw, Wrench, XCircle } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useApp } from '../context/AppContext';
import { Breadcrumbs } from '../components/Breadcrumbs';

interface CustomRequest {
  id: number;
  request_number: string;
  project_name: string;
  target_section: string;
  description: string;
  reference_file_name: string;
  quote_amount_inr: number | null;
  quote_notes: string;
  status: string;
  revision_count: number;
  created_at: string;
}

export function CustomizePage() {
  const { user, notify } = useApp();
  const [requests, setRequests] = useState<CustomRequest[]>([]);
  const [projectName, setProjectName] = useState('PluginXpert Modular Core Kit');
  const [targetSection, setTargetSection] = useState('API & Auth Module');
  const [description, setDescription] = useState('');
  const [refFile, setRefFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadRequests = () => {
    if (!user) return;
    apiRequest<{ requests: CustomRequest[] }>('/api/customer/customizations')
      .then((res) => setRequests(res.requests))
      .catch(() => {});
  };

  useEffect(() => {
    loadRequests();
  }, [user]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      notify('Please sign in first to submit a customization request.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('projectName', projectName);
      fd.append('targetSection', targetSection);
      fd.append('description', description);
      if (refFile) fd.append('referenceFile', refFile);

      await apiRequest('/api/customer/customizations', {
        method: 'POST',
        body: fd,
      });
      notify('Customization request submitted! Quote will appear here once reviewed.', 'success');
      setDescription('');
      setRefFile(null);
      loadRequests();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to submit request.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecision = async (id: number, decision: 'approved' | 'rejected' | 'revision_requested') => {
    try {
      await apiRequest(`/api/customer/customizations/${id}/decision`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      notify(`Updated customization status to ${decision.replace('_', ' ')}.`, 'success');
      loadRequests();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update status.', 'error');
    }
  };

  return (
    <div className="arch-grid-bg">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-8 py-12 space-y-10">
        <Breadcrumbs items={[{ label: 'Customization Portal' }]} />
        <div>
          <span className="text-xs font-bold uppercase tracking-[0.16em] text-brand-gradient">
            Client Portal &amp; Customization Marketplace
          </span>
          <h1 className="font-display text-3xl sm:text-4xl text-white mt-1">
            Request Product or Website Customizations
          </h1>
          <p className="text-sm text-slate-400 mt-2 max-w-2xl">
            Select a product or page section, describe your exact changes, upload reference specs, review transparent quotations, and approve before any work or billing starts.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={handleCreate}
            className="lg:col-span-5 card-gradient-frame p-6 space-y-4 h-fit"
          >
          <div className="flex items-center gap-2 text-white font-bold">
            <Wrench className="w-4 h-4 text-sky-400" />
            New Customization Brief
          </div>

          {!user && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
              <Link to="/account" className="underline font-semibold">
                Sign in or create a Customer Account
              </Link>{' '}
              to submit requests and track quotes.
            </div>
          )}

          <div>
            <label className="block text-xs text-slate-400 mb-1">Project / Product</label>
            <input
              type="text"
              required
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Target Page or Module</label>
            <input
              type="text"
              required
              value={targetSection}
              onChange={(e) => setTargetSection(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Detailed Change Description</label>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain desired UI, API, plugin behavior, or branding adjustments..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Optional Reference File (PNG, JPG, PDF, TXT — max 5 MB)
            </label>
            <label className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-dashed border-slate-700 text-xs text-slate-300 cursor-pointer hover:border-sky-500">
              <FileUp className="w-4 h-4 text-sky-400" />
              <span>{refFile ? refFile.name : 'Choose reference file...'}</span>
              <input
                type="file"
                accept=".png,.jpg,.jpeg,.webp,.pdf,.txt"
                onChange={(e) => setRefFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting || !user}
            className="w-full py-3 btn-pill-gradient disabled:opacity-40 font-semibold text-sm"
          >
            {submitting ? 'Submitting...' : 'Submit Customization Request'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-display text-xl text-white">Your Customization Requests</h2>
          {!user ? (
            <div className="card-gradient-frame p-8 text-sm text-slate-400">
              Sign in to view your submitted customization briefs, quotations, and approval controls.
            </div>
          ) : requests.length === 0 ? (
            <div className="card-gradient-frame p-8 text-sm text-slate-400">
              No customization requests submitted yet.
            </div>
          ) : (
            requests.map((r) => (
              <div key={r.id} className="card-gradient-frame p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs text-sky-400">{r.request_number}</span>
                    <h3 className="font-bold text-white text-base">
                      {r.project_name} — <span className="text-slate-300 font-normal">{r.target_section}</span>
                    </h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold uppercase bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                    {r.status.replace('_', ' ')}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{r.description}</p>
                {r.reference_file_name && (
                  <div className="text-[11px] text-slate-400">Attachment: {r.reference_file_name}</div>
                )}

                {r.quote_amount_inr !== null && (
                  <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs text-slate-400">Official Quotation</div>
                      <div className="text-lg font-bold text-emerald-400">₹{r.quote_amount_inr}</div>
                      {r.quote_notes && <div className="text-xs text-slate-300 mt-0.5">{r.quote_notes}</div>}
                    </div>

                    {r.status === 'quoted' && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleDecision(r.id, 'approved')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Approve Quote
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDecision(r.id, 'rejected')}
                          className="px-3 py-1.5 rounded-lg bg-rose-500/20 border border-rose-500/40 text-rose-200 text-xs font-semibold flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {r.status === 'completed' && (
                  <button
                    type="button"
                    onClick={() => handleDecision(r.id, 'revision_requested')}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Request Revision (Revisions: {r.revision_count})
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
    </div>
  );
}
