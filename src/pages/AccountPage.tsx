import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Download,
  FileText,
  Heart,
  KeyRound,
  LifeBuoy,
  PackageCheck,
  Shield,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import { Breadcrumbs } from '../components/Breadcrumbs';

interface CustomerOrder {
  id: number;
  order_number: string;
  invoice_number: string;
  total_inr: number;
  payment_method: string;
  payment_status: string;
  order_status: string;
  utr_number: string;
  shipping_stage?: string;
  courier_name?: string;
  tracking_number?: string;
  tracking_url?: string;
  estimated_delivery?: string;
  created_at: string;
  items: Array<{
    id: number;
    title: string;
    quantity: number;
    total_inr: number;
    license_key: string;
    download_count: number;
    download_limit: number;
    downloadUnlocked: boolean;
  }>;
}

interface CustomerProject {
  id: number;
  project_code: string;
  title: string;
  stage: string;
  progress_percent: number;
  deadline: string;
  assigned_staff_name?: string;
  deliverable_url?: string;
  milestones: Array<{
    id: number;
    title: string;
    status: string;
    client_approved: number;
    due_date: string;
  }>;
}

interface WishlistItem {
  product_id: number;
  name: string;
  slug: string;
  price_inr: number;
  sale_price_inr: number | null;
  tax_percent: number;
  status: string;
  preview_color: string;
  min_qty: number;
  max_qty: number;
}

interface Ticket {
  id: number;
  ticket_number: string;
  subject: string;
  category: string;
  priority: string;
  status: string;
  messages: Array<{ id: number; sender_role: string; sender_name: string; message: string; created_at: string }>;
}

export function AccountPage() {
  const { user, authLoading, refreshAuth, addToCart, toggleWishlist, notify } = useApp();
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [mfaNeeded, setMfaNeeded] = useState(false);

  const [forgotEmail, setForgotEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [resetNewPass, setResetNewPass] = useState('');

  const [regForm, setRegForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
  });

  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [projects, setProjects] = useState<CustomerProject[]>([]);
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [whatsappOptIn, setWhatsappOptIn] = useState(true);
  const [ticketForm, setTicketForm] = useState({
    subject: '',
    category: 'technical',
    priority: 'medium',
    message: '',
  });

  // Change Password
  const [cpCurrent, setCpCurrent] = useState('');
  const [cpNew, setCpNew] = useState('');
  const [showChangePass, setShowChangePass] = useState(false);

  // MFA Setup State
  const [mfaSetup, setMfaSetup] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [mfaConfirmCode, setMfaConfirmCode] = useState('');

  // Invoice Modal State
  const [invoiceData, setInvoiceData] = useState<Record<string, unknown> | null>(null);

  const loadAccountData = () => {
    if (!user) return;
    apiRequest<{ orders: CustomerOrder[] }>('/api/customer/orders')
      .then((res) => setOrders(res.orders))
      .catch(() => {});
    apiRequest<{ projects: CustomerProject[] }>('/api/customer/projects')
      .then((res) => setProjects(res.projects))
      .catch(() => {});
    apiRequest<{ wishlist: WishlistItem[] }>('/api/customer/wishlist')
      .then((res) => setWishlist(res.wishlist))
      .catch(() => {});
    apiRequest<{ tickets: Ticket[] }>('/api/customer/tickets')
      .then((res) => setTickets(res.tickets))
      .catch(() => {});
    apiRequest<{ whatsappOptIn: boolean }>('/api/customer/preferences')
      .then((res) => setWhatsappOptIn(res.whatsappOptIn))
      .catch(() => {});
  };

  useEffect(() => {
    loadAccountData();
  }, [user]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ mfaRequired?: boolean }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: loginEmail,
          password: loginPassword,
          totpCode: mfaNeeded ? totpCode : undefined,
        }),
      });
      if (res.mfaRequired) {
        setMfaNeeded(true);
        notify('Enter your 6-digit MFA authenticator code.', 'info');
        return;
      }
      setMfaNeeded(false);
      await refreshAuth();
      notify('Signed in successfully.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Login failed.', 'error');
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(regForm),
      });
      await refreshAuth();
      notify('Account created! Welcome to DEVELOP WITH AMAN.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Registration failed.', 'error');
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: forgotEmail }),
      });
      notify(res.message, 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to request reset.', 'error');
    }
  };

  const handleResetConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token: resetToken, newPassword: resetNewPass }),
      });
      notify(res.message, 'success');
      setMode('login');
      setResetToken('');
      setResetNewPass('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Reset failed.', 'error');
    }
  };

  const handleCancelOrder = async (orderNumber: string) => {
    try {
      await apiRequest(`/api/customer/orders/${orderNumber}/cancel`, { method: 'POST' });
      notify(`Order ${orderNumber} cancelled and stock restored.`, 'info');
      loadAccountData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Cannot cancel order.', 'error');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword: cpCurrent, newPassword: cpNew }),
      });
      notify('Password updated cleanly.', 'success');
      setCpCurrent('');
      setCpNew('');
      setShowChangePass(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Password change failed.', 'error');
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/customer/tickets', {
        method: 'POST',
        body: JSON.stringify(ticketForm),
      });
      notify('Support ticket opened.', 'success');
      setTicketForm({ subject: '', category: 'technical', priority: 'medium', message: '' });
      loadAccountData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to open ticket.', 'error');
    }
  };

  const startMfaSetup = async () => {
    try {
      const res = await apiRequest<{ secret: string; otpauthUrl: string }>('/api/auth/mfa/setup', {
        method: 'POST',
      });
      setMfaSetup(res);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'MFA setup failed.', 'error');
    }
  };

  const enableMfa = async () => {
    try {
      await apiRequest('/api/auth/mfa/enable', {
        method: 'POST',
        body: JSON.stringify({ code: mfaConfirmCode }),
      });
      setMfaSetup(null);
      setMfaConfirmCode('');
      await refreshAuth();
      notify('Two-Factor Authentication (TOTP MFA) enabled!', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Invalid TOTP code.', 'error');
    }
  };

  const viewInvoice = async (orderNumber: string) => {
    try {
      const data = await apiRequest<Record<string, unknown>>(
        `/api/customer/orders/${orderNumber}/invoice`
      );
      setInvoiceData(data);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load invoice.', 'error');
    }
  };

  if (authLoading) {
    return <div className="max-w-4xl mx-auto px-4 py-16 text-sm text-slate-400">Checking session...</div>;
  }

  if (!user) {
    return (
      <div className="arch-grid-bg min-h-[75vh] py-14 px-4">
        <div className="max-w-md mx-auto card-gradient-frame p-6 sm:p-8 space-y-6">
          <div className="flex rounded-full bg-black p-1 border border-white/15">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`flex-1 py-2 rounded-full text-xs font-bold transition ${
                mode === 'login' ? 'btn-pill-gradient' : 'text-slate-400'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`flex-1 py-2 rounded-full text-xs font-bold transition ${
                mode === 'register' ? 'btn-pill-gradient' : 'text-slate-400'
              }`}
            >
              Register
            </button>
            <button
              type="button"
              onClick={() => setMode('forgot')}
              className={`flex-1 py-2 rounded-full text-xs font-bold transition ${
                mode === 'forgot' ? 'btn-pill-gradient' : 'text-slate-400'
              }`}
            >
              Reset
            </button>
          </div>

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <h1 className="font-display text-2xl text-white">Sign In</h1>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="Email Address"
                className="w-full px-3.5 py-2.5 rounded-xl bg-black border border-white/15 text-sm text-white"
              />
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Password"
                className="w-full px-3.5 py-2.5 rounded-xl bg-black border border-white/15 text-sm text-white"
              />
              {mfaNeeded && (
                <input
                  type="text"
                  required
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  placeholder="6-Digit MFA Code"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black border border-[#77BEFF] text-sm font-mono text-white"
                />
              )}
              <button type="submit" className="w-full py-3 btn-pill-gradient font-semibold text-sm">
                Sign In
              </button>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-4">
              <h1 className="font-display text-2xl text-white">Register Customer Account</h1>
              <input
                type="text"
                required
                value={regForm.name}
                onChange={(e) => setRegForm({ ...regForm, name: e.target.value })}
                placeholder="Full Name"
                className="w-full px-3.5 py-2.5 rounded-xl bg-black border border-white/15 text-sm text-white"
              />
              <input
                type="email"
                required
                value={regForm.email}
                onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                placeholder="Email Address"
                className="w-full px-3.5 py-2.5 rounded-xl bg-black border border-white/15 text-sm text-white"
              />
              <input
                type="text"
                value={regForm.phone}
                onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                placeholder="WhatsApp / Phone Number"
                className="w-full px-3.5 py-2.5 rounded-xl bg-black border border-white/15 text-sm text-white"
              />
              <input
                type="password"
                required
                minLength={8}
                value={regForm.password}
                onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                placeholder="Password (min 8 characters)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-black border border-white/15 text-sm text-white"
              />
              <button type="submit" className="w-full py-3 btn-pill-gradient font-semibold text-sm">
                Create Account
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <div className="space-y-5">
              <form onSubmit={handleForgotSubmit} className="space-y-3">
                <h1 className="font-display text-xl text-white">Request Password Reset</h1>
                <input
                  type="email"
                  required
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="Account Email"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black border border-white/15 text-sm text-white"
                />
                <button type="submit" className="w-full py-2.5 btn-pill-gradient font-semibold text-xs">
                  Request Reset Token
                </button>
              </form>

              <form onSubmit={handleResetConfirm} className="space-y-3 pt-4 border-t border-white/10">
                <div className="text-xs font-semibold text-slate-300">Already have a reset token?</div>
                <input
                  type="text"
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  placeholder="Paste Reset Token"
                  className="w-full px-3.5 py-2 rounded-xl bg-black border border-white/15 text-xs font-mono text-white"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={resetNewPass}
                  onChange={(e) => setResetNewPass(e.target.value)}
                  placeholder="New Password (8+ chars)"
                  className="w-full px-3.5 py-2 rounded-xl bg-black border border-white/15 text-xs text-white"
                />
                <button type="submit" className="w-full py-2.5 rounded-full border border-white/15 text-xs font-semibold text-white">
                  Confirm Password Reset
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    );
  }

  const canAccessAdmin =
    user.permissions.includes('*') || user.permissions.includes('dashboard:view');

  return (
    <div className="arch-grid-bg">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-8 py-10 space-y-10">
        <Breadcrumbs items={[{ label: 'Customer Account' }]} />

        {/* Account Header */}
        <div className="card-gradient-frame p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#77BEFF]">
              {user.roleName}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl text-white mt-0.5">{user.name}</h1>
            <p className="text-xs text-slate-400 mt-1">
              {user.email} {user.phone ? `• ${user.phone}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {canAccessAdmin && (
              <Link
                to="/admin"
                className="btn-pill-gradient inline-flex items-center gap-2 px-4 py-2 font-semibold text-xs"
              >
                <ShieldCheck className="w-4 h-4" />
                Open CRM &amp; Admin Panel
              </Link>
            )}
            <button
              type="button"
              onClick={async () => {
                const next = !whatsappOptIn;
                await apiRequest('/api/customer/preferences', {
                  method: 'PATCH',
                  body: JSON.stringify({ whatsappOptIn: next }),
                });
                setWhatsappOptIn(next);
                notify(`WhatsApp notifications ${next ? 'enabled' : 'opted out'}.`, 'info');
              }}
              className={`px-3.5 py-2 rounded-full border text-xs font-semibold ${
                whatsappOptIn
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-white/15 text-slate-400'
              }`}
            >
              WhatsApp Alerts: {whatsappOptIn ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => setShowChangePass((v) => !v)}
              className="px-3.5 py-2 rounded-full border border-white/15 text-xs font-semibold text-slate-200 hover:border-[#77BEFF]"
            >
              Change Password
            </button>
            {!user.mfaEnabled ? (
              <button
                type="button"
                onClick={startMfaSetup}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-white/15 text-xs font-semibold text-slate-200 hover:border-[#77BEFF]"
              >
                <Shield className="w-3.5 h-3.5 text-[#77BEFF]" /> Enable 2FA / MFA
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" /> MFA Active
              </span>
            )}
          </div>
        </div>

        {/* Change Password Box */}
        {showChangePass && (
          <form onSubmit={handleChangePassword} className="card-gradient-frame p-5 grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
            <input
              type="password"
              required
              value={cpCurrent}
              onChange={(e) => setCpCurrent(e.target.value)}
              placeholder="Current Password"
              className="px-3.5 py-2 rounded-xl bg-black border border-white/15 text-xs text-white"
            />
            <input
              type="password"
              required
              minLength={8}
              value={cpNew}
              onChange={(e) => setCpNew(e.target.value)}
              placeholder="New Password (8+ chars)"
              className="px-3.5 py-2 rounded-xl bg-black border border-white/15 text-xs text-white"
            />
            <button type="submit" className="btn-pill-gradient py-2 text-xs font-semibold">
              Update Password
            </button>
          </form>
        )}

        {/* MFA Setup Box */}
        {mfaSetup && (
          <div className="card-gradient-frame p-6 space-y-3">
            <h2 className="font-display text-sm text-white">Configure TOTP Authenticator</h2>
            <p className="text-xs text-slate-300">
              Add this Base32 Secret key to your authenticator app:{' '}
              <code className="px-2 py-1 rounded bg-black border border-white/15 text-[#77BEFF] font-mono">
                {mfaSetup.secret}
              </code>
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={mfaConfirmCode}
                onChange={(e) => setMfaConfirmCode(e.target.value)}
                placeholder="Enter 6-digit verification code"
                className="px-3.5 py-2 rounded-xl bg-black border border-white/15 text-sm font-mono text-white"
              />
              <button type="button" onClick={enableMfa} className="btn-pill-gradient px-4 py-2 font-semibold text-xs">
                Verify &amp; Enable MFA
              </button>
            </div>
          </div>
        )}

        {/* Wishlist */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Heart className="w-5 h-5 text-rose-400" />
            <h2 className="font-display text-xl text-white">Saved Wishlist ({wishlist.length})</h2>
          </div>
          {wishlist.length === 0 ? (
            <div className="card-gradient-frame p-6 text-xs text-slate-400">
              No products saved to your wishlist yet. Click the heart icon on any product to save it here.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {wishlist.map((w) => {
                const effPrice = w.sale_price_inr ?? w.price_inr;
                return (
                  <div key={w.product_id} className="card-gradient-frame p-4 flex items-center justify-between gap-3">
                    <div>
                      <Link to={`/products/${w.slug}`} className="font-display text-sm text-white hover:text-[#77BEFF]">
                        {w.name}
                      </Link>
                      <div className="text-xs text-slate-400 mt-0.5">₹{effPrice}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          addToCart({
                            productId: w.product_id,
                            slug: w.slug,
                            name: w.name,
                            priceInr: effPrice,
                            taxPercent: w.tax_percent,
                            quantity: w.min_qty || 1,
                            minQty: w.min_qty || 1,
                            maxQty: w.max_qty || 10,
                            previewColor: w.preview_color || '#77BEFF',
                          })
                        }
                        className="btn-pill-gradient px-3 py-1.5 text-[11px] font-semibold"
                      >
                        Add
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await toggleWishlist(w.product_id);
                          loadAccountData();
                        }}
                        className="p-1.5 rounded-full text-slate-400 hover:text-rose-400"
                        aria-label="Remove from wishlist"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Orders & Protected Digital Downloads */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <PackageCheck className="w-5 h-5 text-[#77BEFF]" />
            <h2 className="font-display text-xl text-white">Orders, Licenses &amp; Digital Downloads</h2>
          </div>

          {orders.length === 0 ? (
            <div className="card-gradient-frame p-8 text-sm text-slate-400">
              You have not placed any orders yet.{' '}
              <Link to="/products" className="text-[#77BEFF] underline">
                Explore Digital Products
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((o) => {
                const canCancel =
                  o.payment_status !== 'paid' &&
                  o.order_status !== 'delivered' &&
                  o.order_status !== 'cancelled';
                return (
                  <div key={o.id} className="card-gradient-frame p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                      <div>
                        <div className="font-mono text-sm font-bold text-white">{o.order_number}</div>
                        <div className="text-xs text-slate-400">
                          Invoice: {o.invoice_number} • {o.created_at} • Method: {o.payment_method.replace('_', ' ')}
                          {o.utr_number ? ` • UTR: ${o.utr_number}` : ''}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold uppercase ${
                            o.payment_status === 'paid'
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                              : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                          }`}
                        >
                          {o.payment_status.replace('_', ' ')} / {o.order_status}
                        </span>
                        <button
                          type="button"
                          onClick={() => viewInvoice(o.order_number)}
                          className="px-3 py-1 rounded-full border border-white/15 hover:border-[#77BEFF] text-xs text-slate-200 inline-flex items-center gap-1"
                        >
                          <FileText className="w-3.5 h-3.5" /> Invoice
                        </button>
                        {canCancel && (
                          <button
                            type="button"
                            onClick={() => handleCancelOrder(o.order_number)}
                            className="px-3 py-1 rounded-full border border-rose-500/40 text-rose-300 text-xs inline-flex items-center gap-1"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Cancel
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      {o.items.map((it) => (
                        <div
                          key={it.id}
                          className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/10 text-xs"
                        >
                          <div>
                            <div className="font-semibold text-white">
                              {it.title} × {it.quantity}
                            </div>
                            <div className="text-slate-400 flex items-center gap-1.5 mt-0.5">
                              <KeyRound className="w-3 h-3 text-[#77BEFF]" />
                              License: <span className="font-mono text-[#77BEFF]">{it.license_key}</span>
                            </div>
                          </div>

                          {it.downloadUnlocked ? (
                            <a
                              href={`/api/customer/downloads/${it.id}`}
                              className="btn-pill-gradient inline-flex items-center gap-1.5 px-4 py-2 font-semibold"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Download ({it.download_count}/{it.download_limit})
                            </a>
                          ) : (
                            <span className="text-amber-300 text-[11px]">
                              {o.payment_status === 'paid'
                                ? 'No digital file attached'
                                : 'Unlocks after payment verification'}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* 9-Stage Shipping & Return Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10 text-xs">
                      <div className="text-slate-400">
                        Fulfillment Stage:{' '}
                        <span className="text-[#77BEFF] font-semibold uppercase">
                          {(o.shipping_stage || 'order_placed').replace(/_/g, ' ')}
                        </span>
                        {o.courier_name ? ` • Courier: ${o.courier_name}` : ''}
                        {o.tracking_number ? ` • Tracking: ${o.tracking_number}` : ''}
                        {o.estimated_delivery ? ` • ETA: ${o.estimated_delivery}` : ''}
                      </div>
                      <div className="flex gap-2">
                        {o.tracking_url && (
                          <a href={o.tracking_url} target="_blank" rel="noreferrer" className="text-[#77BEFF] underline">
                            Track Shipment
                          </a>
                        )}
                        {o.payment_status === 'paid' && (
                          <button
                            type="button"
                            onClick={async () => {
                              const reason = window.prompt('Enter return / defect reason:');
                              if (!reason) return;
                              try {
                                await apiRequest(`/api/customer/orders/${o.order_number}/return`, {
                                  method: 'POST',
                                  body: JSON.stringify({ reason }),
                                });
                                notify('Return request submitted for admin review.', 'success');
                              } catch (err) {
                                notify(err instanceof Error ? err.message : 'Return failed.', 'error');
                              }
                            }}
                            className="text-amber-300 hover:underline"
                          >
                            Request Return
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 11-Stage Digital Service Projects Tracker */}
        {projects.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-display text-xl text-white">Your Digital Service Projects</h2>
            <div className="space-y-4">
              {projects.map((pr) => (
                <div key={pr.id} className="card-gradient-frame p-5 space-y-3 text-xs">
                  <div className="flex flex-wrap justify-between items-center gap-2">
                    <div>
                      <span className="font-mono text-[#77BEFF] mr-2">{pr.project_code}</span>
                      <strong className="text-white text-sm">{pr.title}</strong>
                      <div className="text-slate-400 mt-0.5">
                        Stage: <span className="text-emerald-300 uppercase font-semibold">{pr.stage.replace(/_/g, ' ')}</span>
                        {pr.assigned_staff_name ? ` • Developer: ${pr.assigned_staff_name}` : ''}
                        {pr.deadline ? ` • Deadline: ${pr.deadline}` : ''}
                      </div>
                    </div>
                    <div className="font-mono text-sm font-bold text-[#77BEFF]">{pr.progress_percent}%</div>
                  </div>
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#3663D8] to-[#00e6a0]"
                      style={{ width: `${pr.progress_percent}%` }}
                    />
                  </div>
                  {pr.milestones?.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      {pr.milestones.map((m) => (
                        <div key={m.id} className="flex justify-between items-center p-2.5 rounded-xl bg-white/[0.03] border border-white/10">
                          <span>{m.title} ({m.status.replace(/_/g, ' ')})</span>
                          {!m.client_approved && m.status === 'client_review' ? (
                            <button
                              type="button"
                              onClick={async () => {
                                await apiRequest(`/api/customer/projects/${pr.id}/milestones/${m.id}/approve`, {
                                  method: 'POST',
                                });
                                notify('Milestone approved!', 'success');
                                loadAccountData();
                              }}
                              className="btn-pill-gradient px-3 py-1 text-[11px] font-semibold"
                            >
                              Approve Milestone
                            </button>
                          ) : m.client_approved ? (
                            <span className="text-emerald-300 font-semibold">Approved</span>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Support Tickets */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={handleCreateTicket}
            className="lg:col-span-5 card-gradient-frame p-6 space-y-4 h-fit"
          >
            <div className="flex items-center gap-2 font-display text-white">
              <LifeBuoy className="w-4 h-4 text-[#77BEFF]" /> Open Support Ticket
            </div>
            <input
              type="text"
              required
              value={ticketForm.subject}
              onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })}
              placeholder="Subject"
              className="w-full px-3.5 py-2.5 rounded-xl bg-black border border-white/15 text-sm text-white"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={ticketForm.category}
                onChange={(e) => setTicketForm({ ...ticketForm, category: e.target.value })}
                className="px-3 py-2 rounded-xl bg-black border border-white/15 text-xs text-white"
              >
                <option value="technical">Technical</option>
                <option value="billing">Billing / UPI</option>
                <option value="license">License</option>
                <option value="general">General</option>
              </select>
              <select
                value={ticketForm.priority}
                onChange={(e) => setTicketForm({ ...ticketForm, priority: e.target.value })}
                className="px-3 py-2 rounded-xl bg-black border border-white/15 text-xs text-white"
              >
                <option value="low">Low Priority</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <textarea
              required
              rows={3}
              value={ticketForm.message}
              onChange={(e) => setTicketForm({ ...ticketForm, message: e.target.value })}
              placeholder="Describe your issue..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-black border border-white/15 text-sm text-white"
            />
            <button type="submit" className="w-full py-2.5 btn-pill-gradient font-semibold text-xs">
              Submit Ticket
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            <h2 className="font-display text-xl text-white">Your Support Tickets</h2>
            {tickets.length === 0 ? (
              <div className="card-gradient-frame p-6 text-xs text-slate-400">
                No support tickets opened yet.
              </div>
            ) : (
              tickets.map((t) => (
                <div key={t.id} className="card-gradient-frame p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="font-semibold text-white text-sm">
                      <span className="font-mono text-xs text-[#77BEFF] mr-2">{t.ticket_number}</span>
                      {t.subject}
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-white/10 text-slate-300">
                      {t.status.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="space-y-1.5 pt-2">
                    {t.messages.map((m) => (
                      <div
                        key={m.id}
                        className={`p-2.5 rounded-xl text-xs ${
                          m.sender_role === 'staff'
                            ? 'bg-[#3663D8]/15 border border-[#77BEFF]/30 text-sky-100'
                            : 'bg-white/[0.03] border border-white/10 text-slate-300'
                        }`}
                      >
                        <span className="font-bold">{m.sender_name}: </span>
                        {m.message}
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Invoice Modal */}
        {invoiceData && (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
            <div className="max-w-lg w-full card-gradient-frame p-6 space-y-4">
              <div className="flex justify-between items-center border-b border-white/10 pb-3">
                <h3 className="font-display text-lg text-white">
                  Invoice {(invoiceData.order as { invoice_number: string }).invoice_number}
                </h3>
                <button
                  type="button"
                  onClick={() => setInvoiceData(null)}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Close
                </button>
              </div>
              <div className="text-xs space-y-1 text-slate-300">
                <div><strong>Seller:</strong> DEVELOP WITH AMAN (PATNA MARINDRIVE)</div>
                <div>
                  <strong>Customer:</strong> {(invoiceData.order as { customer_name: string }).customer_name} (
                  {(invoiceData.order as { customer_email: string }).customer_email})
                </div>
                <div>
                  <strong>Payment Status:</strong>{' '}
                  {(invoiceData.order as { payment_status: string }).payment_status.toUpperCase()}
                </div>
              </div>
              <div className="border-t border-white/10 pt-3 space-y-1.5 text-xs">
                {(invoiceData.items as Array<{ id: number; title: string; quantity: number; total_inr: number }>).map(
                  (i) => (
                    <div key={i.id} className="flex justify-between text-slate-200">
                      <span>{i.title} × {i.quantity}</span>
                      <span>₹{i.total_inr}</span>
                    </div>
                  )
                )}
                <div className="flex justify-between font-bold text-white pt-2 border-t border-white/10">
                  <span>Total (incl. GST)</span>
                  <span>₹{(invoiceData.order as { total_inr: number }).total_inr}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="w-full py-2.5 btn-pill-gradient font-semibold text-xs"
              >
                Print / Save PDF
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
