import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  FileUp,
  Lock,
  QrCode,
  ShoppingCart,
  Trash2,
  Truck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import { Breadcrumbs } from '../components/Breadcrumbs';

export function CartCheckoutPage() {
  const { bootstrap, user, cart, updateCartQty, removeFromCart, clearCart, notify } = useApp();
  const navigate = useNavigate();

  const payment = bootstrap?.payment;
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountInr: number } | null>(null);
  const [customerName, setCustomerName] = useState(user?.name || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [deliveryMethod, setDeliveryMethod] = useState<'digital_instant' | 'standard_delivery' | 'express_delivery'>('digital_instant');
  const [shippingAddress, setShippingAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'manual_upi' | 'invoice_advance' | 'cod'>(
    payment?.manualUpiEnabled && payment?.upiId ? 'manual_upi' : 'invoice_advance'
  );
  const [utrNumber, setUtrNumber] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [notes, setNotes] = useState('');
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.name || '');
      setCustomerPhone((prev) => prev || user.phone || '');
    }
  }, [user]);

  useEffect(() => {
    if (payment?.manualUpiEnabled && payment?.upiId) {
      setPaymentMethod('manual_upi');
    }
  }, [payment?.manualUpiEnabled, payment?.upiId]);

  const subtotal = cart.reduce((sum, i) => sum + i.priceInr * i.quantity, 0);
  const discount = appliedCoupon ? Math.min(subtotal, appliedCoupon.discountInr) : 0;
  const estimatedTax = Number(
    cart
      .reduce((sum, i) => {
        const line = i.priceInr * i.quantity;
        const share = subtotal > 0 ? line / subtotal : 0;
        const netLine = Math.max(0, line - discount * share);
        return sum + (netLine * i.taxPercent) / 100;
      }, 0)
      .toFixed(2)
  );
  const total = Number((Math.max(0, subtotal - discount) + estimatedTax).toFixed(2));

  const applyCoupon = async () => {
    try {
      const res = await apiRequest<{ code: string; discountInr: number }>(
        '/api/public/coupons/validate',
        {
          method: 'POST',
          body: JSON.stringify({ code: couponInput, subtotal }),
        }
      );
      setAppliedCoupon({ code: res.code, discountInr: res.discountInr });
      notify(`Coupon ${res.code} applied (-₹${res.discountInr}).`, 'success');
    } catch (err) {
      setAppliedCoupon(null);
      notify(err instanceof Error ? err.message : 'Coupon invalid.', 'error');
    }
  };

  const copyUpiId = async () => {
    if (!payment?.upiId) return;
    try {
      await navigator.clipboard.writeText(payment.upiId);
      notify(`Copied UPI ID: ${payment.upiId}`, 'success');
    } catch {
      notify('Copy failed—please copy the UPI ID manually.', 'info');
    }
  };

  const buildUpiDeepLink = () => {
    if (!payment?.upiId) return '#';
    const pa = encodeURIComponent(payment.upiId);
    const pn = encodeURIComponent(payment.upiDisplayName || 'DEVELOP WITH AMAN');
    const am = encodeURIComponent(String(total));
    const tn = encodeURIComponent('DEVELOP WITH AMAN Order');
    return `upi://pay?pa=${pa}&pn=${pn}&am=${am}&cu=INR&tn=${tn}`;
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      notify('Please sign in or register first so your licensed downloads attach securely to your account.', 'error');
      navigate('/account');
      return;
    }
    setPlacing(true);
    try {
      const fd = new FormData();
      fd.append(
        'items',
        JSON.stringify(
          cart.map((c) => ({
            productId: c.productId,
            variantId: c.variantId ?? null,
            quantity: c.quantity,
          }))
        )
      );
      fd.append('customerName', customerName || user.name);
      fd.append('customerPhone', customerPhone || user.phone);
      fd.append('deliveryMethod', deliveryMethod);
      fd.append('shippingAddress', shippingAddress);
      fd.append('couponCode', appliedCoupon?.code || '');
      fd.append('paymentMethod', paymentMethod);
      fd.append('utrNumber', utrNumber);
      fd.append('notes', notes);
      if (proofFile) fd.append('paymentProof', proofFile);

      const res = await apiRequest<{ order: { orderNumber: string; paymentStatus: string } }>(
        '/api/orders/checkout',
        { method: 'POST', body: fd }
      );
      clearCart();
      notify(
        `Order ${res.order.orderNumber} placed (${res.order.paymentStatus.replace('_', ' ')}).`,
        'success'
      );
      navigate('/account');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Checkout failed.', 'error');
    } finally {
      setPlacing(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <ShoppingCart className="w-12 h-12 text-slate-600 mx-auto" />
        <h1 className="font-display text-2xl text-white">Your Cart is Empty</h1>
        <p className="text-sm text-slate-400">
          Browse our economic digital products, code plugins, and bundles to get started.
        </p>
        <Link
          to="/products"
          className="btn-pill-gradient inline-flex px-6 py-2.5 font-semibold text-sm"
        >
          Browse Digital Products
        </Link>
      </div>
    );
  }

  const upiConfigured = Boolean(payment?.manualUpiEnabled && payment?.upiId);

  return (
    <div className="arch-grid-bg">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-8 py-10 space-y-8">
        <Breadcrumbs items={[{ label: 'Cart & Checkout' }]} />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Cart Items */}
          <div className="lg:col-span-7 space-y-4">
            <h1 className="font-display text-3xl text-white">Cart &amp; Secure Checkout</h1>
            {cart.map((item) => (
              <div
                key={`${item.productId}-${item.variantId ?? 'base'}`}
                className="card-gradient-frame p-4 flex flex-wrap items-center justify-between gap-4"
              >
                <div>
                  <Link to={`/products/${item.slug}`} className="font-display text-base text-white hover:text-[#77BEFF]">
                    {item.name}
                  </Link>
                  <div className="text-xs text-slate-400 mt-0.5">
                    ₹{item.priceInr} each • +{item.taxPercent}% GST
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center border border-white/15 rounded-full bg-black">
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.productId, item.quantity - 1, item.variantId)}
                      className="px-3 py-1.5 text-sm text-slate-300"
                    >
                      −
                    </button>
                    <span className="px-2.5 text-xs font-mono text-white">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.productId, item.quantity + 1, item.variantId)}
                      className="px-3 py-1.5 text-sm text-slate-300"
                    >
                      +
                    </button>
                  </div>
                  <div className="w-20 text-right font-display text-white text-sm">
                    ₹{item.priceInr * item.quantity}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFromCart(item.productId, item.variantId)}
                    className="p-2 rounded-full text-slate-400 hover:text-rose-400"
                    aria-label={`Remove ${item.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}

            {/* Coupon Box */}
            <div className="card-gradient-frame p-4 flex gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="Promo / Coupon code (e.g. AMAN10)"
                className="flex-1 px-3.5 py-2 rounded-full bg-black border border-white/15 text-sm text-white uppercase"
              />
              <button
                type="button"
                onClick={applyCoupon}
                className="px-5 py-2 rounded-full border border-white/15 hover:border-[#77BEFF] text-xs font-semibold text-white"
              >
                Apply Coupon
              </button>
            </div>
          </div>

          {/* Checkout Form */}
          <form
            onSubmit={handleCheckout}
            className="lg:col-span-5 card-gradient-frame p-6 space-y-5 h-fit"
          >
            <h2 className="font-display text-xl text-white">Order Summary</h2>

            <div className="space-y-2 text-sm border-b border-white/10 pb-4">
              <div className="flex justify-between text-[#D4D6D7]">
                <span>Subtotal</span>
                <span>₹{subtotal}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>Discount ({appliedCoupon?.code})</span>
                  <span>−₹{discount}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-400">
                <span>Estimated GST / Tax</span>
                <span>₹{estimatedTax}</span>
              </div>
              <div className="flex justify-between text-lg font-display text-white pt-2 border-t border-white/10">
                <span>Total Payable</span>
                <span>₹{total}</span>
              </div>
            </div>

            {!user && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2">
                <Lock className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  Please{' '}
                  <Link to="/account" className="underline font-bold">
                    Sign In or Register
                  </Link>{' '}
                  to complete checkout so your license keys &amp; protected downloads remain bound to your account.
                </div>
              </div>
            )}

            <div className="space-y-3">
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Full Name for Invoice"
                className="w-full px-3.5 py-2.5 rounded-xl bg-black border border-white/15 text-sm text-white"
              />
              <input
                type="text"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="WhatsApp / Contact Number"
                className="w-full px-3.5 py-2.5 rounded-xl bg-black border border-white/15 text-sm text-white"
              />
              <div className="grid grid-cols-1 gap-2">
                <select
                  value={deliveryMethod}
                  onChange={(e) =>
                    setDeliveryMethod(
                      e.target.value as 'digital_instant' | 'standard_delivery' | 'express_delivery'
                    )
                  }
                  aria-label="Delivery method"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black border border-white/15 text-xs text-white"
                >
                  <option value="digital_instant">Delivery: Instant Digital Vault (Account Download)</option>
                  <option value="standard_delivery">Delivery: Standard Physical / USB Kit</option>
                  <option value="express_delivery">Delivery: Express Courier</option>
                </select>
                {deliveryMethod !== 'digital_instant' && (
                  <textarea
                    required
                    rows={2}
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="Full Shipping Address (with PIN code)"
                    className="w-full px-3.5 py-2 rounded-xl bg-black border border-white/15 text-xs text-white"
                  />
                )}
              </div>
            </div>

            {/* Conditional Payment Options */}
            <div className="space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Payment Method
              </div>

              {upiConfigured && (
                <label className="flex items-start gap-3 p-3.5 rounded-xl border border-white/15 bg-black cursor-pointer">
                  <input
                    type="radio"
                    name="payMethod"
                    checked={paymentMethod === 'manual_upi'}
                    onChange={() => setPaymentMethod('manual_upi')}
                    className="mt-1"
                  />
                  <div className="text-xs space-y-1">
                    <div className="font-bold text-white flex items-center gap-1.5">
                      <QrCode className="w-3.5 h-3.5 text-[#77BEFF]" />
                      Manual UPI (GPay / PhonePe / Paytm / BHIM)
                    </div>
                    <p className="text-slate-400">
                      Pay to owner UPI ID <span className="font-mono text-[#77BEFF]">{payment?.upiId}</span> and submit UTR for verification.
                    </p>
                  </div>
                </label>
              )}

              {!upiConfigured && payment?.manualUpiEnabled && (
                <div className="p-3 rounded-xl bg-black border border-white/10 text-xs text-slate-400 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  Manual UPI is enabled, awaiting owner UPI ID configuration in Admin Settings.
                </div>
              )}

              {payment?.invoiceAdvanceEnabled && (
                <label className="flex items-start gap-3 p-3.5 rounded-xl border border-white/15 bg-black cursor-pointer">
                  <input
                    type="radio"
                    name="payMethod"
                    checked={paymentMethod === 'invoice_advance'}
                    onChange={() => setPaymentMethod('invoice_advance')}
                    className="mt-1"
                  />
                  <div className="text-xs space-y-1">
                    <div className="font-bold text-white flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      Invoice / Pay via Owner Confirmation
                    </div>
                    <p className="text-slate-400">
                      Generate an official order &amp; invoice first, then coordinate payment via WhatsApp/UPI with our team.
                    </p>
                  </div>
                </label>
              )}

              {payment?.codEnabled && (
                <label className="flex items-start gap-3 p-3.5 rounded-xl border border-white/15 bg-black cursor-pointer">
                  <input
                    type="radio"
                    name="payMethod"
                    checked={paymentMethod === 'cod'}
                    onChange={() => setPaymentMethod('cod')}
                    className="mt-1"
                  />
                  <div className="text-xs space-y-1">
                    <div className="font-bold text-white flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5 text-amber-400" />
                      Cash on Delivery (COD)
                    </div>
                    <p className="text-slate-400">
                      Pay in cash upon delivery (available for eligible physical/hybrid orders).
                    </p>
                  </div>
                </label>
              )}
            </div>

            {/* ALL-DETAILS-DEMO Inspired UPI Module (Copy UPI ID + App Deep-Links + QR + UTR) */}
            {paymentMethod === 'manual_upi' && upiConfigured && (
              <div className="p-4 rounded-xl bg-[#3663D8]/10 border border-[#77BEFF]/30 space-y-3">
                {(payment?.upiQrUrl || upiConfigured) && (
                  <img
                    src={payment?.upiQrUrl || '/assets/owner-upi-qr.png'}
                    alt="Owner UPI QR Code"
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (!img.src.endsWith('/assets/owner-upi-qr.png')) {
                        img.src = '/assets/owner-upi-qr.png';
                      }
                    }}
                    className="w-40 h-40 object-contain mx-auto rounded-xl bg-white p-2"
                  />
                )}
                <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-black border border-white/15 text-xs">
                  <div className="truncate">
                    <div className="text-[10px] text-slate-400 uppercase">Verified UPI ID</div>
                    <div className="font-mono text-[#77BEFF] font-semibold truncate">{payment?.upiId}</div>
                  </div>
                  <button
                    type="button"
                    onClick={copyUpiId}
                    className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
                  >
                    <Copy className="w-3 h-3" /> Copy
                  </button>
                </div>

                {/* UPI App Quick-Launch Grid */}
                <div className="grid grid-cols-4 gap-1.5 text-[11px] font-semibold">
                  {['GPay', 'PhonePe', 'Paytm', 'BHIM'].map((app) => (
                    <a
                      key={app}
                      href={buildUpiDeepLink()}
                      className="py-2 rounded-lg bg-black border border-white/15 hover:border-[#77BEFF] text-center text-slate-200 transition"
                    >
                      {app}
                    </a>
                  ))}
                </div>

                <p className="text-[11px] text-slate-300">{payment?.upiInstructions}</p>

                <input
                  type="text"
                  required
                  value={utrNumber}
                  onChange={(e) => setUtrNumber(e.target.value)}
                  placeholder="Enter 12-digit UTR / Transaction Ref *"
                  className="w-full px-3 py-2 rounded-xl bg-black border border-white/20 text-xs font-mono text-white"
                />

                <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-black border border-dashed border-white/20 text-xs text-slate-300 cursor-pointer">
                  <FileUp className="w-4 h-4 text-[#77BEFF]" />
                  <span>{proofFile ? proofFile.name : 'Optional: Attach payment screenshot'}</span>
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,.pdf"
                    onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
                <p className="text-[11px] text-amber-300">
                  Note: Orders remain in <strong>Pending Verification</strong> until funds are confirmed by an authorized administrator.
                </p>
              </div>
            )}

            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Order notes (optional)"
              className="w-full px-3.5 py-2 rounded-xl bg-black border border-white/15 text-xs text-white"
            />

            <button
              type="submit"
              disabled={placing || !user}
              className="w-full py-3 btn-pill-gradient disabled:opacity-40 font-semibold text-sm"
            >
              {placing ? 'Processing Order...' : `Confirm Order (₹${total})`}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
