import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  DatabaseBackup,
  Download,
  FileUp,
  Lock,
  Package,
  RefreshCw,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Users,
  Wrench,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';
import { AdminHelpDrawer } from '../components/AdminHelpDrawer';

type AdminTab =
  | 'overview'
  | 'products'
  | 'services'
  | 'orders'
  | 'projects'
  | 'crm'
  | 'support'
  | 'settings'
  | 'security';

export function AdminPage() {
  const { user, authLoading, notify, refreshBootstrap } = useApp();
  const [tab, setTab] = useState<AdminTab>('overview');

  // Overview & Reports state
  const [overview, setOverview] = useState<Record<string, any> | null>(null);
  const [reports, setReports] = useState<Record<string, any> | null>(null);

  // Products & Categories state
  const [products, setProducts] = useState<Array<Record<string, any>>>([]);
  const [categories, setCategories] = useState<Array<Record<string, any>>>([]);
  const [newProd, setNewProd] = useState({
    sku: '',
    name: '',
    slug: '',
    short_description: '',
    price_inr: '499',
    sale_price_inr: '',
    tax_percent: '18',
    product_type: 'digital',
    status: 'published',
    category_id: '',
    preview_color: '#77BEFF',
    image_url: '/assets/products/pluginxpert-front.svg',
  });
  const [editingProd, setEditingProd] = useState<Record<string, any> | null>(null);
  const [variantProdId, setVariantProdId] = useState<number | null>(null);
  const [newVariant, setNewVariant] = useState({ name: '', sku_suffix: 'PRO', price_delta_inr: '500' });
  const [newGalleryImg, setNewGalleryImg] = useState({ image_url: '', angle_label: 'Architecture View' });
  const [newCat, setNewCat] = useState({ name: '', slug: '' });

  // Services state
  const [services, setServices] = useState<Array<Record<string, any>>>([]);
  const [newService, setNewService] = useState({
    name: '',
    slug: '',
    short_description: '',
    price_inr: '1999',
    duration_label: '5-7 Days',
    deliverablesText: 'Source code delivery, Setup guide, 7-day support',
  });

  // Orders & Expenses state
  const [orders, setOrders] = useState<Array<Record<string, any>>>([]);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderPayFilter, setOrderPayFilter] = useState('all');
  const [expenses, setExpenses] = useState<Array<Record<string, any>>>([]);
  const [newExpense, setNewExpense] = useState({
    title: '',
    category: 'hosting',
    amount_inr: '',
    expense_date: new Date().toISOString().slice(0, 10),
  });

  // CRM Leads, Customers & Follow-Ups
  const [leads, setLeads] = useState<Array<Record<string, any>>>([]);
  const [customers, setCustomers] = useState<Array<Record<string, any>>>([]);
  const [selectedCustomerDetail, setSelectedCustomerDetail] = useState<Record<string, any> | null>(null);
  const [customerNoteInput, setCustomerNoteInput] = useState('');
  const [followUps, setFollowUps] = useState<Array<Record<string, any>>>([]);
  const [newFollowUp, setNewFollowUp] = useState({
    title: '',
    lead_id: '',
    due_at: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
    priority: 'medium',
    notes: '',
  });

  // Customizations, Tickets, Coupons, Reviews & Newsletter
  const [customizations, setCustomizations] = useState<Array<Record<string, any>>>([]);
  const [tickets, setTickets] = useState<Array<Record<string, any>>>([]);
  const [coupons, setCoupons] = useState<Array<Record<string, any>>>([]);
  const [reviewsList, setReviewsList] = useState<Array<Record<string, any>>>([]);
  const [newsletterList, setNewsletterList] = useState<Array<Record<string, any>>>([]);
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    discount_type: 'percent',
    discount_value: '10',
    min_order_inr: '0',
    max_uses: '100',
  });
  const [ticketReplies, setTicketReplies] = useState<Record<number, string>>({});
  const [quoteInputs, setQuoteInputs] = useState<Record<number, { amount: string; notes: string }>>({});

  // Settings & Media
  const [settingsHistory, setSettingsHistory] = useState<Array<Record<string, any>>>([]);
  const [brandDraft, setBrandDraft] = useState<Record<string, any> | null>(null);
  const [paymentDraft, setPaymentDraft] = useState<Record<string, any> | null>(null);
  const [policiesDraft, setPoliciesDraft] = useState<Record<string, any> | null>(null);
  const [modulesDraft, setModulesDraft] = useState<Record<string, boolean> | null>(null);
  const [seoDraft, setSeoDraft] = useState<Record<string, string> | null>(null);

  // Staff, Roles, Security, Backups
  const [staffList, setStaffList] = useState<Array<Record<string, any>>>([]);
  const [rolesList, setRolesList] = useState<Array<Record<string, any>>>([]);
  const [allPerms, setAllPerms] = useState<string[]>([]);
  const [auditLogs, setAuditLogs] = useState<Array<Record<string, any>>>([]);
  const [securityEvents, setSecurityEvents] = useState<Array<Record<string, any>>>([]);
  const [backups, setBackups] = useState<Array<Record<string, any>>>([]);
  const [newStaff, setNewStaff] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    roleId: '',
  });
  const [newRole, setNewRole] = useState({
    name: '',
    slug: '',
    description: '',
    permissions: ['dashboard:view'] as string[],
  });

  // V5.0 Projects, Inventory/Suppliers, Returns & Notifications
  const [projects, setProjects] = useState<Array<Record<string, any>>>([]);
  const [newProject, setNewProject] = useState({
    title: '',
    customer_id: '',
    deadline: '',
    requirements_summary: '',
  });
  const [milestoneInputs, setMilestoneInputs] = useState<Record<number, string>>({});
  const [suppliers, setSuppliers] = useState<Array<Record<string, any>>>([]);
  const [newSupplier, setNewSupplier] = useState({ name: '', contact_person: '', phone: '', email: '' });
  const [invLogs, setInvLogs] = useState<Array<Record<string, any>>>([]);
  const [invAdjust, setInvAdjust] = useState({ product_id: '', change_qty: '10', reason: 'stock_replenishment' });
  const [returnsList, setReturnsList] = useState<Array<Record<string, any>>>([]);
  const [shippingInputs, setShippingInputs] = useState<Record<number, { stage: string; courier: string; tracking: string; eta: string }>>({});
  const [notificationsLog, setNotificationsLog] = useState<Array<Record<string, any>>>([]);

  const canAccess =
    user && (user.permissions.includes('*') || user.permissions.includes('dashboard:view'));

  const loadTab = async (targetTab: AdminTab) => {
    if (!canAccess) return;
    try {
      if (targetTab === 'overview') {
        const [res, repRes] = await Promise.all([
          apiRequest<Record<string, any>>('/api/admin/overview'),
          apiRequest<Record<string, any>>('/api/admin/reports').catch(() => null),
        ]);
        setOverview(res);
        setReports(repRes);
      } else if (targetTab === 'products') {
        const [pRes, cRes, sRes, ilRes] = await Promise.all([
          apiRequest<{ products: any[] }>('/api/admin/products'),
          apiRequest<{ categories: any[] }>('/api/admin/categories'),
          apiRequest<{ suppliers: any[] }>('/api/admin/suppliers').catch(() => ({ suppliers: [] })),
          apiRequest<{ logs: any[] }>('/api/admin/inventory/logs').catch(() => ({ logs: [] })),
        ]);
        setProducts(pRes.products);
        setCategories(cRes.categories);
        setSuppliers(sRes.suppliers);
        setInvLogs(ilRes.logs);
      } else if (targetTab === 'services') {
        const sRes = await apiRequest<{ services: any[] }>('/api/admin/services');
        setServices(sRes.services);
      } else if (targetTab === 'orders') {
        const [oRes, eRes, retRes] = await Promise.all([
          apiRequest<{ orders: any[] }>('/api/admin/orders'),
          apiRequest<{ expenses: any[] }>('/api/admin/expenses').catch(() => ({ expenses: [] })),
          apiRequest<{ returns: any[] }>('/api/admin/returns').catch(() => ({ returns: [] })),
        ]);
        setOrders(oRes.orders);
        setExpenses(eRes.expenses);
        setReturnsList(retRes.returns);
      } else if (targetTab === 'projects') {
        const [prRes, cRes] = await Promise.all([
          apiRequest<{ projects: any[] }>('/api/admin/projects'),
          apiRequest<{ customers: any[] }>('/api/admin/customers').catch(() => ({ customers: [] })),
        ]);
        setProjects(prRes.projects);
        setCustomers(cRes.customers);
      } else if (targetTab === 'crm') {
        const [lRes, cRes, fRes] = await Promise.all([
          apiRequest<{ leads: any[] }>('/api/admin/leads'),
          apiRequest<{ customers: any[] }>('/api/admin/customers'),
          apiRequest<{ followUps: any[] }>('/api/admin/follow-ups').catch(() => ({ followUps: [] })),
        ]);
        setLeads(lRes.leads);
        setCustomers(cRes.customers);
        setFollowUps(fRes.followUps);
      } else if (targetTab === 'support') {
        const [cuRes, tRes, coRes, rvRes, nlRes, ntRes] = await Promise.all([
          apiRequest<{ requests: any[] }>('/api/admin/customizations').catch(() => ({ requests: [] })),
          apiRequest<{ tickets: any[] }>('/api/admin/tickets').catch(() => ({ tickets: [] })),
          apiRequest<{ coupons: any[] }>('/api/admin/coupons').catch(() => ({ coupons: [] })),
          apiRequest<{ reviews: any[] }>('/api/admin/reviews').catch(() => ({ reviews: [] })),
          apiRequest<{ subscribers: any[] }>('/api/admin/newsletter').catch(() => ({ subscribers: [] })),
          apiRequest<{ notifications: any[] }>('/api/admin/notifications').catch(() => ({ notifications: [] })),
        ]);
        setCustomizations(cuRes.requests);
        setTickets(tRes.tickets);
        setCoupons(coRes.coupons);
        setReviewsList(rvRes.reviews);
        setNewsletterList(nlRes.subscribers);
        setNotificationsLog(ntRes.notifications);
      } else if (targetTab === 'settings') {
        const res = await apiRequest<{ settings: Record<string, any>; history: any[] }>(
          '/api/admin/settings'
        );
        setSettingsHistory(res.history);
        setBrandDraft(res.settings.brand || {});
        setPaymentDraft(res.settings.payment || {});
        setPoliciesDraft(res.settings.policies || {});
        setModulesDraft(res.settings.modules || {});
        setSeoDraft(res.settings.seo || {});
      } else if (targetTab === 'security') {
        const [stRes, rRes, aRes, sRes, bRes] = await Promise.all([
          apiRequest<{ staff: any[]; roles: any[] }>('/api/admin/staff').catch(() => ({
            staff: [],
            roles: [],
          })),
          apiRequest<{ roles: any[]; allPermissions: string[] }>('/api/admin/roles').catch(() => ({
            roles: [],
            allPermissions: [],
          })),
          apiRequest<{ logs: any[] }>('/api/admin/audit-logs').catch(() => ({ logs: [] })),
          apiRequest<{ events: any[] }>('/api/admin/security-events').catch(() => ({ events: [] })),
          apiRequest<{ backups: any[] }>('/api/admin/backups').catch(() => ({ backups: [] })),
        ]);
        setStaffList(stRes.staff);
        setRolesList(rRes.roles.length ? rRes.roles : stRes.roles);
        setAllPerms(rRes.allPermissions);
        setAuditLogs(aRes.logs);
        setSecurityEvents(sRes.events);
        setBackups(bRes.backups);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load module.', 'error');
    }
  };

  useEffect(() => {
    if (canAccess) loadTab(tab);
  }, [tab, canAccess]);

  if (authLoading) {
    return <div className="max-w-7xl mx-auto px-4 py-16 text-sm text-slate-400">Verifying authorization...</div>;
  }

  if (!canAccess) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-4">
        <Lock className="w-12 h-12 text-rose-400 mx-auto" />
        <h1 className="font-display text-2xl font-bold text-white">Restricted Owner & Staff Area</h1>
        <p className="text-sm text-slate-400">
          Please sign in with an authorized Business Owner, Administrator, or Staff account to access the CRM Dashboard and Admin Control Panel.
        </p>
        <Link
          to="/account"
          className="inline-flex px-5 py-2.5 rounded-xl bg-sky-500 text-slate-950 font-bold text-sm"
        >
          Sign In
        </Link>
      </div>
    );
  }

  // Action Handlers
  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/products', {
        method: 'POST',
        body: JSON.stringify({
          ...newProd,
          price_inr: Number(newProd.price_inr),
          sale_price_inr: newProd.sale_price_inr ? Number(newProd.sale_price_inr) : null,
          tax_percent: Number(newProd.tax_percent),
          category_id: newProd.category_id ? Number(newProd.category_id) : null,
        }),
      });
      notify('Product created!', 'success');
      setNewProd({ ...newProd, sku: '', name: '', slug: '', short_description: '' });
      loadTab('products');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create product.', 'error');
    }
  };

  const handleSellingControl = async (id: number, patch: Record<string, unknown>) => {
    try {
      await apiRequest(`/api/admin/products/${id}/selling-control`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      notify('Product selling control updated live.', 'success');
      loadTab('products');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const handleDigitalFileUpload = async (productId: number, file: File) => {
    try {
      const fd = new FormData();
      fd.append('file', file);
      await apiRequest(`/api/admin/products/${productId}/digital-file`, {
        method: 'POST',
        body: fd,
      });
      notify('Private digital product file attached!', 'success');
      loadTab('products');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload failed.', 'error');
    }
  };

  const handleDeleteProduct = async (id: number) => {
    try {
      await apiRequest(`/api/admin/products/${id}`, { method: 'DELETE' });
      notify('Product deleted.', 'success');
      loadTab('products');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Deletion blocked.', 'error');
    }
  };

  const handleVerifyPayment = async (orderId: number, decision: 'approve' | 'reject') => {
    try {
      await apiRequest(`/api/admin/orders/${orderId}/verify-payment`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          note: decision === 'approve' ? 'Funds verified by admin' : 'Payment verification rejected',
        }),
      });
      notify(`Payment ${decision}d.`, 'success');
      loadTab('orders');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Verification failed.', 'error');
    }
  };

  const handleRefundOrder = async (orderId: number) => {
    const reason = window.prompt('Enter confirmed refund reason (required):');
    if (!reason) return;
    try {
      await apiRequest(`/api/admin/orders/${orderId}/refund`, {
        method: 'POST',
        body: JSON.stringify({ reason, confirmed: true }),
      });
      notify('Refund recorded.', 'success');
      loadTab('orders');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Refund failed.', 'error');
    }
  };

  const handleUploadPublicAsset = async (file: File, target: 'logo' | 'upiQr') => {
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('title', target === 'logo' ? 'Brand Logo' : 'UPI QR Code');
      const res = await apiRequest<{ asset: { public_url: string } }>('/api/admin/media/upload', {
        method: 'POST',
        body: fd,
      });
      if (target === 'logo' && brandDraft) {
        setBrandDraft({ ...brandDraft, logoUrl: res.asset.public_url });
      }
      if (target === 'upiQr' && paymentDraft) {
        setPaymentDraft({ ...paymentDraft, upiQrUrl: res.asset.public_url });
      }
      notify('Image uploaded! Click Save & Publish to apply.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Image upload failed.', 'error');
    }
  };

  const saveSetting = async (key: string, value: Record<string, unknown>) => {
    try {
      await apiRequest(`/api/admin/settings/${key}`, {
        method: 'PUT',
        body: JSON.stringify({ value }),
      });
      notify(`${key.toUpperCase()} settings saved & published live!`, 'success');
      await refreshBootstrap();
      loadTab('settings');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save settings.', 'error');
    }
  };

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview & BI', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'products', label: 'Products & Inventory', icon: <ShoppingBag className="w-4 h-4" /> },
    { id: 'services', label: 'Services', icon: <Wrench className="w-4 h-4" /> },
    { id: 'orders', label: 'Orders, Shipping & UPI', icon: <Package className="w-4 h-4" /> },
    { id: 'projects', label: 'Projects (11-Stage)', icon: <Activity className="w-4 h-4" /> },
    { id: 'crm', label: 'CRM & Leads', icon: <Users className="w-4 h-4" /> },
    { id: 'support', label: 'Quotes, Tickets & Logs', icon: <Activity className="w-4 h-4" /> },
    { id: 'settings', label: 'Brand, UPI & Website', icon: <Settings className="w-4 h-4" /> },
    { id: 'security', label: 'Staff, Security & Backups', icon: <ShieldCheck className="w-4 h-4" /> },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
            DEVELOP WITH AMAN • Business Control OS
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-0.5">
            CRM Dashboard & Admin Control Panel
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Signed in as <strong className="text-slate-200">{user.name}</strong> ({user.roleName})
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadTab(tab)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs font-semibold text-slate-200 hover:border-sky-500/40"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh Live Data
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 border transition ${
              tab === t.id
                ? 'bg-sky-500 text-slate-950 border-sky-400 shadow-md shadow-sky-500/20'
                : 'bg-slate-900/70 text-slate-300 border-slate-800 hover:border-slate-700'
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {/* Mandatory 16-Point Contextual Help for Current Module */}
      <AdminHelpDrawer moduleKey={tab} />

      {/* TAB 1: OVERVIEW & BI */}
      {tab === 'overview' && overview && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-5">
              <div className="text-xs text-emerald-300 font-semibold">Confirmed Paid Revenue</div>
              <div className="text-2xl font-bold text-white mt-1">
                ₹{overview.financials.confirmedRevenueInr}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                Includes GST ₹{overview.financials.confirmedTaxInr}
              </div>
            </div>
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5">
              <div className="text-xs text-amber-300 font-semibold">
                Pending UPI Verification (Not Confirmed)
              </div>
              <div className="text-2xl font-bold text-white mt-1">
                ₹{overview.financials.pendingVerificationInr}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {overview.counts.pendingUpiCount} orders awaiting bank check
              </div>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
              <div className="text-xs text-slate-400 font-semibold">
                Expenses / Estimated Profit
              </div>
              <div className="text-2xl font-bold text-white mt-1">
                ₹{overview.financials.estimatedProfitInr}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                Estimate only (Net ₹{overview.financials.confirmedNetRevenueInr} − Expenses ₹
                {overview.financials.totalExpensesInr})
              </div>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
              <div className="text-xs text-slate-400 font-semibold">Operations Pulse</div>
              <div className="text-2xl font-bold text-white mt-1">
                {overview.counts.totalOrders} Orders
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {overview.counts.customerCount} Customers • {overview.counts.openTickets} Open Tickets •{' '}
                {overview.counts.live_products} Live Products
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
              <h2 className="font-bold text-sm text-white mb-3">CRM Lead Pipeline Breakdown</h2>
              {overview.leadStages.length === 0 ? (
                <p className="text-xs text-slate-400">No leads captured yet.</p>
              ) : (
                <div className="space-y-2">
                  {overview.leadStages.map((ls: any) => (
                    <div key={ls.stage} className="flex justify-between text-xs p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                      <span className="uppercase font-semibold text-sky-300">{ls.stage}</span>
                      <span className="font-mono text-white">{ls.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
              <h2 className="font-bold text-sm text-white mb-3">Recent Administrative Audit Log</h2>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {overview.recentAudit.map((a: any) => (
                  <div key={a.id} className="text-xs p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex justify-between gap-2">
                    <div>
                      <span className="font-mono text-sky-300">{a.action}</span>{' '}
                      <span className="text-slate-400">({a.entity_type} #{a.entity_id})</span>
                      <div className="text-[11px] text-slate-500">by {a.actor_email}</div>
                    </div>
                    <span className="text-[10px] text-slate-500 shrink-0">{a.created_at}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Alerts + Sales Trend & Period Reports */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/50 p-5 space-y-3 text-xs">
              <h2 className="font-bold text-sm text-white">Low-Stock &amp; Follow-Up Alerts</h2>
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200">
                Overdue CRM Follow-Ups: <strong>{overview.counts.overdueFollowUps ?? 0}</strong>
              </div>
              {overview.lowStockProducts?.length === 0 ? (
                <p className="text-slate-400">All products have healthy inventory levels.</p>
              ) : (
                overview.lowStockProducts?.map((lp: any) => (
                  <div key={lp.id} className="flex justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <span className="text-slate-200">{lp.name} ({lp.sku})</span>
                    <span className="font-mono text-amber-300">Qty: {lp.stock_qty} • {lp.status}</span>
                  </div>
                ))
              )}
            </div>

            {reports && (
              <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-slate-900/50 p-5 space-y-4 text-xs">
                <div className="flex justify-between items-center">
                  <h2 className="font-bold text-sm text-white">Sales &amp; Conversion Reports</h2>
                  <span className="text-emerald-300 font-semibold">
                    Lead Conversion: {reports.leadConversion?.conversionRatePercent ?? 0}%
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <div className="text-slate-400">Daily</div>
                    <div className="font-bold text-white">₹{reports.periods?.daily_revenue ?? 0}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <div className="text-slate-400">Weekly</div>
                    <div className="font-bold text-white">₹{reports.periods?.weekly_revenue ?? 0}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <div className="text-slate-400">Monthly</div>
                    <div className="font-bold text-white">₹{reports.periods?.monthly_revenue ?? 0}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <div className="text-slate-400">Yearly</div>
                    <div className="font-bold text-white">₹{reports.periods?.yearly_revenue ?? 0}</div>
                  </div>
                </div>
                {reports.dailyTrend?.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-slate-400">14-Day Paid Revenue Trend</div>
                    <div className="flex items-end gap-1.5 h-20 pt-2">
                      {reports.dailyTrend.map((d: any) => {
                        const maxRev = Math.max(1, ...reports.dailyTrend.map((x: any) => Number(x.paid_revenue || 0)));
                        const pct = Math.max(8, Math.round((Number(d.paid_revenue || 0) / maxRev) * 100));
                        return (
                          <div key={d.day} title={`${d.day}: ₹${d.paid_revenue}`} className="flex-1 flex flex-col items-center gap-1">
                            <div
                              className="w-full rounded-t bg-gradient-to-t from-[#3663D8] to-[#77BEFF]"
                              style={{ height: `${pct}%` }}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                {reports.bestSellers?.length > 0 && (
                  <div className="pt-2 border-t border-slate-800 space-y-1.5">
                    <div className="text-slate-400 font-semibold">Best-Selling Products</div>
                    {reports.bestSellers.slice(0, 4).map((bs: any) => (
                      <div key={bs.product_id} className="flex justify-between p-2 rounded-lg bg-slate-950 border border-slate-800">
                        <span className="text-slate-200">{bs.title}</span>
                        <span className="font-mono text-emerald-300">{bs.units_sold} sold • ₹{bs.paid_sales_inr}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: PRODUCTS & SELLING CONTROLS */}
      {tab === 'products' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleCreateProduct}
              className="lg:col-span-8 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3"
            >
              <h2 className="font-bold text-sm text-white">Add New Digital Product / Bundle</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  required
                  placeholder="SKU (e.g. DWA-PLG-009)"
                  value={newProd.sku}
                  onChange={(e) => setNewProd({ ...newProd, sku: e.target.value })}
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                />
                <input
                  required
                  placeholder="Product Name"
                  value={newProd.name}
                  onChange={(e) =>
                    setNewProd({
                      ...newProd,
                      name: e.target.value,
                      slug: e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, '-')
                        .replace(/^-|-$/g, ''),
                    })
                  }
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                />
                <input
                  required
                  placeholder="URL Slug"
                  value={newProd.slug}
                  onChange={(e) => setNewProd({ ...newProd, slug: e.target.value })}
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono"
                />
              </div>

              <input
                required
                placeholder="Short Description"
                value={newProd.short_description}
                onChange={(e) => setNewProd({ ...newProd, short_description: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              />

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <input
                  required
                  type="number"
                  placeholder="Price ₹"
                  value={newProd.price_inr}
                  onChange={(e) => setNewProd({ ...newProd, price_inr: e.target.value })}
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                />
                <input
                  type="number"
                  placeholder="Sale ₹ (opt)"
                  value={newProd.sale_price_inr}
                  onChange={(e) => setNewProd({ ...newProd, sale_price_inr: e.target.value })}
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                />
                <select
                  value={newProd.product_type}
                  onChange={(e) => setNewProd({ ...newProd, product_type: e.target.value })}
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                >
                  <option value="digital">Digital Product</option>
                  <option value="bundle">Bundle</option>
                  <option value="physical">Physical</option>
                </select>
                <select
                  value={newProd.category_id}
                  onChange={(e) => setNewProd({ ...newProd, category_id: e.target.value })}
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                >
                  <option value="">Category...</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={newProd.status}
                  onChange={(e) => setNewProd({ ...newProd, status: e.target.value })}
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                  <option value="coming_soon">Coming Soon</option>
                </select>
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-sky-500 text-slate-950 font-bold text-xs"
              >
                Create Product
              </button>
            </form>

            {/* Quick Category Manager */}
            <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
              <h2 className="font-bold text-sm text-white">Category Visibility</h2>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {categories.map((c) => (
                  <div key={c.id} className="flex items-center justify-between text-xs p-2 rounded-xl bg-slate-950 border border-slate-800">
                    <span className="text-slate-200">{c.name}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiRequest(`/api/admin/categories/${c.id}/visibility`, {
                          method: 'PATCH',
                          body: JSON.stringify({ is_visible: !c.is_visible }),
                        });
                        loadTab('products');
                      }}
                      className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                        c.is_visible ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {c.is_visible ? 'Visible' : 'Hidden'}
                    </button>
                  </div>
                ))}
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiRequest('/api/admin/categories', {
                    method: 'POST',
                    body: JSON.stringify(newCat),
                  });
                  setNewCat({ name: '', slug: '' });
                  loadTab('products');
                }}
                className="flex gap-2 pt-2 border-t border-slate-800"
              >
                <input
                  required
                  placeholder="New Category"
                  value={newCat.name}
                  onChange={(e) =>
                    setNewCat({
                      name: e.target.value,
                      slug: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
                    })
                  }
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                />
                <button type="submit" className="px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-white font-semibold">
                  Add
                </button>
              </form>
            </div>
          </div>

          {/* Product Selling Controls Table */}
          <div className="space-y-3">
            <h2 className="font-bold text-base text-white">
              Product Selling Controls & Digital File Vault ({products.length})
            </h2>
            {products.map((p) => (
              <div
                key={p.id}
                className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-sky-400">{p.sku}</span>
                    <span className="font-bold text-white text-sm">{p.name}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-800 text-slate-200">
                      {p.status}
                    </span>
                    {p.is_hidden ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300">
                        HIDDEN
                      </span>
                    ) : null}
                    {p.is_featured ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300">
                        FEATURED
                      </span>
                    ) : null}
                  </div>
                  <div className="text-xs text-slate-400">
                    Price: ₹{p.sale_price_inr ?? p.price_inr} • Stock: {p.stock_qty} • Digital File:{' '}
                    <span className="text-emerald-300">
                      {p.digital_file_name || 'None attached'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      handleSellingControl(p.id, {
                        status: p.status === 'published' ? 'unpublished' : 'published',
                        is_active: true,
                      })
                    }
                    className={`px-2.5 py-1.5 rounded-lg font-semibold ${
                      p.status === 'published'
                        ? 'bg-amber-500/20 text-amber-200 border border-amber-500/30'
                        : 'bg-emerald-500 text-slate-950'
                    }`}
                  >
                    {p.status === 'published' ? 'Unpublish' : 'Publish'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSellingControl(p.id, { is_hidden: !p.is_hidden })}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-200"
                  >
                    {p.is_hidden ? 'Unhide' : 'Hide'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSellingControl(p.id, { is_featured: !p.is_featured })}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-200"
                  >
                    {p.is_featured ? 'Unfeature' : 'Feature'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSellingControl(p.id, { status: 'out_of_stock' })}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-200"
                  >
                    Out of Stock
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSellingControl(p.id, { status: 'coming_soon' })}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-200"
                  >
                    Coming Soon
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSellingControl(p.id, { status: 'discontinued' })}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-200"
                  >
                    Discontinue
                  </button>
                  <label className="px-2.5 py-1.5 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-300 cursor-pointer inline-flex items-center gap-1">
                    <FileUp className="w-3.5 h-3.5" /> Attach File
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleDigitalFileUpload(p.id, f);
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setEditingProd({ ...p })}
                    className="px-2.5 py-1.5 rounded-lg bg-indigo-500/20 border border-indigo-500/40 text-indigo-200"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setVariantProdId(variantProdId === p.id ? null : p.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-sky-300"
                  >
                    Variants / Images
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteProduct(p.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}

            {/* Inline Variant & Gallery Image Adder */}
            {variantProdId && (
              <div className="rounded-2xl border border-sky-500/40 bg-slate-900/90 p-5 space-y-4 text-xs">
                <div className="flex justify-between items-center">
                  <h3 className="font-bold text-white">Add License Variant or Gallery Angle (Product #{variantProdId})</h3>
                  <button type="button" onClick={() => setVariantProdId(null)} className="text-slate-400 hover:text-white">Close</button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await apiRequest(`/api/admin/products/${variantProdId}/variants`, {
                        method: 'POST',
                        body: JSON.stringify({
                          name: newVariant.name,
                          sku_suffix: newVariant.sku_suffix,
                          price_delta_inr: Number(newVariant.price_delta_inr),
                        }),
                      });
                      notify('Product variant added!', 'success');
                      setNewVariant({ name: '', sku_suffix: 'PRO', price_delta_inr: '500' });
                    }}
                    className="space-y-2 p-3 rounded-xl bg-slate-950 border border-slate-800"
                  >
                    <div className="font-semibold text-sky-300">Add Edition / Variant</div>
                    <input required placeholder="Variant Name (e.g. Enterprise Unlimited)" value={newVariant.name} onChange={(e) => setNewVariant({ ...newVariant, name: e.target.value })} className="w-full px-3 py-1.5 rounded-lg bg-black border border-slate-800 text-white" />
                    <div className="flex gap-2">
                      <input required placeholder="SKU Suffix" value={newVariant.sku_suffix} onChange={(e) => setNewVariant({ ...newVariant, sku_suffix: e.target.value })} className="w-28 px-3 py-1.5 rounded-lg bg-black border border-slate-800 text-white" />
                      <input required type="number" placeholder="+Price ₹" value={newVariant.price_delta_inr} onChange={(e) => setNewVariant({ ...newVariant, price_delta_inr: e.target.value })} className="flex-1 px-3 py-1.5 rounded-lg bg-black border border-slate-800 text-white" />
                      <button type="submit" className="px-3 py-1.5 rounded-lg bg-sky-500 text-slate-950 font-bold">Add</button>
                    </div>
                  </form>

                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await apiRequest(`/api/admin/products/${variantProdId}/images`, {
                        method: 'POST',
                        body: JSON.stringify(newGalleryImg),
                      });
                      notify('Gallery image added!', 'success');
                      setNewGalleryImg({ image_url: '', angle_label: 'Detail View' });
                    }}
                    className="space-y-2 p-3 rounded-xl bg-slate-950 border border-slate-800"
                  >
                    <div className="font-semibold text-emerald-300">Add Gallery Image URL</div>
                    <input required placeholder="/assets/products/... or /uploads/..." value={newGalleryImg.image_url} onChange={(e) => setNewGalleryImg({ ...newGalleryImg, image_url: e.target.value })} className="w-full px-3 py-1.5 rounded-lg bg-black border border-slate-800 text-white" />
                    <div className="flex gap-2">
                      <input required placeholder="Angle Label" value={newGalleryImg.angle_label} onChange={(e) => setNewGalleryImg({ ...newGalleryImg, angle_label: e.target.value })} className="flex-1 px-3 py-1.5 rounded-lg bg-black border border-slate-800 text-white" />
                      <button type="submit" className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold">Add</button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* Edit Product Modal */}
            {editingProd && (
              <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await apiRequest(`/api/admin/products/${editingProd.id}`, {
                        method: 'PUT',
                        body: JSON.stringify({
                          sku: editingProd.sku,
                          name: editingProd.name,
                          slug: editingProd.slug,
                          short_description: editingProd.short_description,
                          description: editingProd.description || '',
                          specifications_json: editingProd.specifications_json || '[]',
                          category_id: editingProd.category_id ? Number(editingProd.category_id) : null,
                          product_type: editingProd.product_type,
                          price_inr: Number(editingProd.price_inr),
                          sale_price_inr: editingProd.sale_price_inr !== null && editingProd.sale_price_inr !== '' ? Number(editingProd.sale_price_inr) : null,
                          tax_percent: Number(editingProd.tax_percent),
                          status: editingProd.status,
                          is_active: Boolean(editingProd.is_active),
                          is_featured: Boolean(editingProd.is_featured),
                          is_hidden: Boolean(editingProd.is_hidden),
                          min_qty: Number(editingProd.min_qty || 1),
                          max_qty: Number(editingProd.max_qty || 10),
                          stock_qty: Number(editingProd.stock_qty || 999),
                          license_prefix: editingProd.license_prefix || 'DWA',
                          download_limit: Number(editingProd.download_limit || 5),
                          access_expiry_days: Number(editingProd.access_expiry_days || 365),
                          preview_color: editingProd.preview_color || '#77BEFF',
                          version: editingProd.version || '1.0.0',
                          image_url: editingProd.image_url || '',
                        }),
                      });
                      notify('Product updated live!', 'success');
                      setEditingProd(null);
                      loadTab('products');
                    } catch (err) {
                      notify(err instanceof Error ? err.message : 'Update failed.', 'error');
                    }
                  }}
                  className="max-w-xl w-full rounded-2xl border border-slate-700 bg-slate-950 p-6 space-y-3 text-xs max-h-[90vh] overflow-y-auto"
                >
                  <div className="flex justify-between items-center border-b border-slate-800 pb-2">
                    <h3 className="font-bold text-sm text-white">Edit Product: {editingProd.name}</h3>
                    <button type="button" onClick={() => setEditingProd(null)} className="text-slate-400 hover:text-white">Cancel</button>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <input required value={editingProd.name} onChange={(e) => setEditingProd({ ...editingProd, name: e.target.value })} placeholder="Name" className="px-3 py-2 rounded-xl bg-black border border-slate-800 text-white" />
                    <input required value={editingProd.sku} onChange={(e) => setEditingProd({ ...editingProd, sku: e.target.value })} placeholder="SKU" className="px-3 py-2 rounded-xl bg-black border border-slate-800 text-white font-mono" />
                    <input required type="number" value={editingProd.price_inr} onChange={(e) => setEditingProd({ ...editingProd, price_inr: e.target.value })} placeholder="Price ₹" className="px-3 py-2 rounded-xl bg-black border border-slate-800 text-white" />
                    <input type="number" value={editingProd.sale_price_inr ?? ''} onChange={(e) => setEditingProd({ ...editingProd, sale_price_inr: e.target.value })} placeholder="Sale Price ₹" className="px-3 py-2 rounded-xl bg-black border border-slate-800 text-white" />
                    <input type="number" value={editingProd.stock_qty} onChange={(e) => setEditingProd({ ...editingProd, stock_qty: e.target.value })} placeholder="Stock Qty" className="px-3 py-2 rounded-xl bg-black border border-slate-800 text-white" />
                    <input value={editingProd.version || '1.0.0'} onChange={(e) => setEditingProd({ ...editingProd, version: e.target.value })} placeholder="Version" className="px-3 py-2 rounded-xl bg-black border border-slate-800 text-white" />
                  </div>
                  <input value={editingProd.short_description} onChange={(e) => setEditingProd({ ...editingProd, short_description: e.target.value })} placeholder="Short Description" className="w-full px-3 py-2 rounded-xl bg-black border border-slate-800 text-white" />
                  <textarea rows={3} value={editingProd.description || ''} onChange={(e) => setEditingProd({ ...editingProd, description: e.target.value })} placeholder="Full Description" className="w-full px-3 py-2 rounded-xl bg-black border border-slate-800 text-white" />
                  <input value={editingProd.image_url || ''} onChange={(e) => setEditingProd({ ...editingProd, image_url: e.target.value })} placeholder="Image URL" className="w-full px-3 py-2 rounded-xl bg-black border border-slate-800 text-white" />
                  <button type="submit" className="w-full py-2.5 rounded-xl bg-sky-500 text-slate-950 font-bold">Save Product Changes</button>
                </form>
              </div>
            )}

            {/* Inventory Stock Adjustment & Suppliers */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-4 text-xs">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
                <h3 className="font-bold text-sm text-white">Inventory Stock Adjustment Log</h3>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await apiRequest('/api/admin/inventory/adjust', {
                      method: 'POST',
                      body: JSON.stringify({
                        product_id: Number(invAdjust.product_id),
                        change_qty: Number(invAdjust.change_qty),
                        reason: invAdjust.reason,
                      }),
                    });
                    notify('Inventory updated and logged!', 'success');
                    loadTab('products');
                  }}
                  className="grid grid-cols-3 gap-2"
                >
                  <select required value={invAdjust.product_id} onChange={(e) => setInvAdjust({ ...invAdjust, product_id: e.target.value })} className="px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white">
                    <option value="">Product...</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>{p.name} ({p.stock_qty})</option>
                    ))}
                  </select>
                  <input required type="number" value={invAdjust.change_qty} onChange={(e) => setInvAdjust({ ...invAdjust, change_qty: e.target.value })} placeholder="+/- Qty" className="px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white" />
                  <button type="submit" className="px-3 py-2 rounded-xl bg-sky-500 text-slate-950 font-bold">Adjust</button>
                </form>
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {invLogs.map((il) => (
                    <div key={il.id} className="flex justify-between p-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-300">
                      <span>{il.product_name} ({il.reason})</span>
                      <span className="font-mono text-sky-300">{il.change_qty > 0 ? `+${il.change_qty}` : il.change_qty} → {il.new_qty}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
                <h3 className="font-bold text-sm text-white">Suppliers Directory ({suppliers.length})</h3>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await apiRequest('/api/admin/suppliers', { method: 'POST', body: JSON.stringify(newSupplier) });
                    setNewSupplier({ name: '', contact_person: '', phone: '', email: '' });
                    loadTab('products');
                  }}
                  className="grid grid-cols-3 gap-2"
                >
                  <input required placeholder="Supplier Name" value={newSupplier.name} onChange={(e) => setNewSupplier({ ...newSupplier, name: e.target.value })} className="px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white" />
                  <input placeholder="Phone / Email" value={newSupplier.phone} onChange={(e) => setNewSupplier({ ...newSupplier, phone: e.target.value })} className="px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white" />
                  <button type="submit" className="px-3 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold">Add Supplier</button>
                </form>
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {suppliers.map((sp) => (
                    <div key={sp.id} className="flex justify-between p-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-300">
                      <span>{sp.name}</span>
                      <span className="text-slate-500">{sp.phone || sp.email}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SERVICES */}
      {tab === 'services' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiRequest('/api/admin/services', {
                  method: 'POST',
                  body: JSON.stringify({
                    name: newService.name,
                    slug: newService.slug,
                    short_description: newService.short_description,
                    price_inr: Number(newService.price_inr),
                    duration_label: newService.duration_label,
                    deliverables_json: JSON.stringify(
                      newService.deliverablesText
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean)
                    ),
                    is_published: true,
                  }),
                });
                notify('Service package added!', 'success');
                setNewService({ ...newService, name: '', slug: '', short_description: '' });
                loadTab('services');
              } catch (err) {
                notify(err instanceof Error ? err.message : 'Failed.', 'error');
              }
            }}
            className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3"
          >
            <h2 className="font-bold text-sm text-white">Add Service Package</h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                required
                placeholder="Service Title"
                value={newService.name}
                onChange={(e) =>
                  setNewService({
                    ...newService,
                    name: e.target.value,
                    slug: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
                  })
                }
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              />
              <input
                required
                placeholder="Slug"
                value={newService.slug}
                onChange={(e) => setNewService({ ...newService, slug: e.target.value })}
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono"
              />
              <input
                required
                type="number"
                placeholder="Price ₹"
                value={newService.price_inr}
                onChange={(e) => setNewService({ ...newService, price_inr: e.target.value })}
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              />
              <input
                required
                placeholder="Duration (e.g. 5-7 Days)"
                value={newService.duration_label}
                onChange={(e) => setNewService({ ...newService, duration_label: e.target.value })}
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              />
            </div>
            <input
              placeholder="Short Description"
              value={newService.short_description}
              onChange={(e) => setNewService({ ...newService, short_description: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
            />
            <input
              placeholder="Comma-separated deliverables"
              value={newService.deliverablesText}
              onChange={(e) => setNewService({ ...newService, deliverablesText: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
            />
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs">
              Publish Service
            </button>
          </form>

          <div className="space-y-3">
            {services.map((s) => (
              <div key={s.id} className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="font-bold text-white text-sm">{s.name}</div>
                  <div className="text-xs text-slate-400">
                    ₹{s.price_inr} • {s.duration_label}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await apiRequest(`/api/admin/services/${s.id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({ is_published: !s.is_published }),
                    });
                    loadTab('services');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                    s.is_published ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {s.is_published ? 'Published' : 'Unpublished'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: ORDERS, MANUAL UPI VERIFICATION & EXPENSES */}
      {tab === 'orders' && (
        <div className="space-y-8">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-bold text-base text-white">Orders &amp; Manual UPI Verification Queue</h2>
              <div className="flex flex-wrap gap-2 text-xs">
                <input
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search order #, UTR, email..."
                  className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-white"
                />
                <select
                  value={orderPayFilter}
                  onChange={(e) => setOrderPayFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-white"
                >
                  <option value="all">All Payments</option>
                  <option value="pending_verification">Pending UPI Verification</option>
                  <option value="paid">Paid</option>
                  <option value="unpaid">Unpaid</option>
                  <option value="refunded">Refunded</option>
                </select>
              </div>
            </div>
            {orders.filter((o) => {
              if (orderPayFilter !== 'all' && o.payment_status !== orderPayFilter) return false;
              if (orderSearch.trim()) {
                const q = orderSearch.toLowerCase();
                return `${o.order_number} ${o.customer_email} ${o.customer_name} ${o.utr_number || ''}`.toLowerCase().includes(q);
              }
              return true;
            }).length === 0 ? (
              <div className="p-6 rounded-2xl border border-slate-800 bg-slate-900/40 text-xs text-slate-400">
                No matching orders found.
              </div>
            ) : (
              orders
                .filter((o) => {
                  if (orderPayFilter !== 'all' && o.payment_status !== orderPayFilter) return false;
                  if (orderSearch.trim()) {
                    const q = orderSearch.toLowerCase();
                    return `${o.order_number} ${o.customer_email} ${o.customer_name} ${o.utr_number || ''}`.toLowerCase().includes(q);
                  }
                  return true;
                })
                .map((o) => (
                <div key={o.id} className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-mono text-sm font-bold text-white">{o.order_number}</div>
                      <div className="text-xs text-slate-400">
                        {o.customer_name} ({o.customer_email}) • Total: <strong className="text-white">₹{o.total_inr}</strong> • Method:{' '}
                        {o.payment_method}
                        {o.utr_number ? ` • UTR: ${o.utr_number}` : ''}
                        {o.shipping_address ? ` • Ship: ${o.shipping_address}` : ''}
                      </div>
                      {o.items?.length > 0 && (
                        <div className="text-[11px] text-slate-500 mt-1">
                          Items: {o.items.map((it: any) => `${it.title} ×${it.quantity}`).join(', ')}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={o.order_status}
                        onChange={async (e) => {
                          await apiRequest(`/api/admin/orders/${o.id}/status`, {
                            method: 'PATCH',
                            body: JSON.stringify({ order_status: e.target.value }),
                          });
                          notify('Order status updated.', 'success');
                          loadTab('orders');
                        }}
                        className="px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-[11px] text-slate-200"
                      >
                        <option value="received">Received</option>
                        <option value="processing">Processing</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold uppercase ${
                          o.payment_status === 'paid'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : o.payment_status === 'pending_verification'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {o.payment_status}
                      </span>

                      {o.payment_proof_path && (
                        <a
                          href={`/api/admin/orders/${o.id}/proof`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-slate-800 text-xs text-sky-300"
                        >
                          View Proof
                        </a>
                      )}

                      {o.payment_status !== 'paid' && o.payment_status !== 'refunded' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleVerifyPayment(o.id, 'approve')}
                            className="px-3 py-1 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs inline-flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Approve Funds
                          </button>
                          <button
                            type="button"
                            onClick={() => handleVerifyPayment(o.id, 'reject')}
                            className="px-3 py-1 rounded-lg bg-rose-500/20 border border-rose-500/40 text-rose-200 font-semibold text-xs inline-flex items-center gap-1"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Reject
                          </button>
                        </>
                      )}

                      {o.payment_status === 'paid' && (
                        <button
                          type="button"
                          onClick={() => handleRefundOrder(o.id)}
                          className="px-3 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-semibold"
                        >
                          Process Refund
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 9-Stage Shipping & Courier Controls */}
                  <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center gap-2 text-xs">
                    <select
                      value={shippingInputs[o.id]?.stage ?? (o.shipping_stage || 'order_placed')}
                      onChange={(e) =>
                        setShippingInputs({
                          ...shippingInputs,
                          [o.id]: {
                            stage: e.target.value,
                            courier: shippingInputs[o.id]?.courier ?? (o.courier_name || ''),
                            tracking: shippingInputs[o.id]?.tracking ?? (o.tracking_number || ''),
                            eta: shippingInputs[o.id]?.eta ?? (o.estimated_delivery || ''),
                          },
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-sky-300"
                    >
                      {['order_placed', 'payment_confirmed', 'processing', 'packing', 'ready_for_shipment', 'shipped', 'in_transit', 'out_for_delivery', 'delivered'].map((st) => (
                        <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
                      ))}
                    </select>
                    <input
                      placeholder="Courier"
                      value={shippingInputs[o.id]?.courier ?? (o.courier_name || '')}
                      onChange={(e) =>
                        setShippingInputs({
                          ...shippingInputs,
                          [o.id]: {
                            stage: shippingInputs[o.id]?.stage ?? (o.shipping_stage || 'order_placed'),
                            courier: e.target.value,
                            tracking: shippingInputs[o.id]?.tracking ?? (o.tracking_number || ''),
                            eta: shippingInputs[o.id]?.eta ?? (o.estimated_delivery || ''),
                          },
                        })
                      }
                      className="w-28 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
                    />
                    <input
                      placeholder="Tracking #"
                      value={shippingInputs[o.id]?.tracking ?? (o.tracking_number || '')}
                      onChange={(e) =>
                        setShippingInputs({
                          ...shippingInputs,
                          [o.id]: {
                            stage: shippingInputs[o.id]?.stage ?? (o.shipping_stage || 'order_placed'),
                            courier: shippingInputs[o.id]?.courier ?? (o.courier_name || ''),
                            tracking: e.target.value,
                            eta: shippingInputs[o.id]?.eta ?? (o.estimated_delivery || ''),
                          },
                        })
                      }
                      className="w-32 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const s = shippingInputs[o.id] || {
                          stage: o.shipping_stage || 'order_placed',
                          courier: o.courier_name || '',
                          tracking: o.tracking_number || '',
                          eta: o.estimated_delivery || '',
                        };
                        await apiRequest(`/api/admin/orders/${o.id}/shipping`, {
                          method: 'PATCH',
                          body: JSON.stringify({
                            shipping_stage: s.stage,
                            courier_name: s.courier,
                            tracking_number: s.tracking,
                            estimated_delivery: s.eta,
                          }),
                        });
                        notify('9-stage shipping updated & notification logged!', 'success');
                        loadTab('orders');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold"
                    >
                      Save Shipping
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Return Requests */}
          {returnsList.length > 0 && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3 text-xs">
              <h2 className="font-bold text-sm text-white">Return Requests ({returnsList.length})</h2>
              {returnsList.map((rt) => (
                <div key={rt.id} className="flex flex-wrap justify-between items-center gap-2 p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <div>
                    <strong className="text-white">{rt.order_number}</strong> — {rt.customer_name} ({rt.customer_email})
                    <div className="text-slate-400">Reason: {rt.reason} • Status: {rt.status}</div>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={async () => { await apiRequest(`/api/admin/returns/${rt.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'approved' }) }); loadTab('orders'); }} className="px-2.5 py-1 rounded bg-emerald-500 text-slate-950 font-bold">Approve</button>
                    <button type="button" onClick={async () => { await apiRequest(`/api/admin/returns/${rt.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'rejected' }) }); loadTab('orders'); }} className="px-2.5 py-1 rounded bg-rose-500/20 text-rose-300">Reject</button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Expense Ledger */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
            <h2 className="font-bold text-sm text-white">Business Expense Ledger</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiRequest('/api/admin/expenses', {
                  method: 'POST',
                  body: JSON.stringify({ ...newExpense, amount_inr: Number(newExpense.amount_inr) }),
                });
                setNewExpense({ ...newExpense, title: '', amount_inr: '' });
                loadTab('orders');
              }}
              className="grid grid-cols-1 sm:grid-cols-5 gap-3"
            >
              <input
                required
                placeholder="Expense Title"
                value={newExpense.title}
                onChange={(e) => setNewExpense({ ...newExpense, title: e.target.value })}
                className="sm:col-span-2 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              />
              <input
                required
                placeholder="Category"
                value={newExpense.category}
                onChange={(e) => setNewExpense({ ...newExpense, category: e.target.value })}
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              />
              <input
                required
                type="number"
                placeholder="Amount ₹"
                value={newExpense.amount_inr}
                onChange={(e) => setNewExpense({ ...newExpense, amount_inr: e.target.value })}
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              />
              <button type="submit" className="px-4 py-2 rounded-xl bg-sky-500 text-slate-950 font-bold text-xs">
                Log Expense
              </button>
            </form>
            <div className="space-y-1.5 text-xs">
              {expenses.map((ex) => (
                <div key={ex.id} className="flex justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="text-slate-200">
                    {ex.title} <span className="text-slate-500">({ex.category} • {ex.expense_date})</span>
                  </span>
                  <span className="font-mono text-rose-300">−₹{ex.amount_inr}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4B: 11-STAGE DIGITAL SERVICE PROJECTS */}
      {tab === 'projects' && (
        <div className="space-y-6 text-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await apiRequest<{ projectCode: string }>('/api/admin/projects', {
                method: 'POST',
                body: JSON.stringify({
                  title: newProject.title,
                  customer_id: newProject.customer_id ? Number(newProject.customer_id) : null,
                  deadline: newProject.deadline,
                  requirements_summary: newProject.requirements_summary,
                }),
              });
              notify(`Project ${res.projectCode} created!`, 'success');
              setNewProject({ title: '', customer_id: '', deadline: '', requirements_summary: '' });
              loadTab('projects');
            }}
            className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3"
          >
            <h2 className="font-bold text-sm text-white">Create Digital Service Project</h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input required placeholder="Project Title" value={newProject.title} onChange={(e) => setNewProject({ ...newProject, title: e.target.value })} className="sm:col-span-2 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white" />
              <select value={newProject.customer_id} onChange={(e) => setNewProject({ ...newProject, customer_id: e.target.value })} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white">
                <option value="">Link Customer...</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} ({c.email})</option>
                ))}
              </select>
              <input type="date" value={newProject.deadline} onChange={(e) => setNewProject({ ...newProject, deadline: e.target.value })} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white" />
            </div>
            <button type="submit" className="px-4 py-2 rounded-xl bg-sky-500 text-slate-950 font-bold">Launch Project</button>
          </form>

          <div className="space-y-4">
            {projects.map((pr) => (
              <div key={pr.id} className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 space-y-3">
                <div className="flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <span className="font-mono text-sky-400 mr-2">{pr.project_code}</span>
                    <strong className="text-white text-sm">{pr.title}</strong>
                    <div className="text-slate-400">
                      {pr.customer_name ? `Client: ${pr.customer_name}` : 'Internal'} • Progress: {pr.progress_percent}%
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={pr.stage}
                      onChange={async (e) => {
                        const stages = ['payment_confirmed', 'onboarding', 'requirements_collected', 'work_assigned', 'development_started', 'work_in_progress', 'testing', 'client_review', 'revision', 'completed', 'delivered'];
                        const idx = stages.indexOf(e.target.value);
                        const pct = Math.round(((idx + 1) / stages.length) * 100);
                        await apiRequest(`/api/admin/projects/${pr.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ stage: e.target.value, progress_percent: pct }),
                        });
                        notify('Project stage updated!', 'success');
                        loadTab('projects');
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-emerald-300 uppercase"
                    >
                      {['payment_confirmed', 'onboarding', 'requirements_collected', 'work_assigned', 'development_started', 'work_in_progress', 'testing', 'client_review', 'revision', 'completed', 'delivered'].map((st) => (
                        <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex gap-2">
                  <input placeholder="Add client-reviewable milestone..." value={milestoneInputs[pr.id] || ''} onChange={(e) => setMilestoneInputs({ ...milestoneInputs, [pr.id]: e.target.value })} className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white" />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!milestoneInputs[pr.id]) return;
                      await apiRequest(`/api/admin/projects/${pr.id}/milestones`, {
                        method: 'POST',
                        body: JSON.stringify({ title: milestoneInputs[pr.id] }),
                      });
                      setMilestoneInputs({ ...milestoneInputs, [pr.id]: '' });
                      loadTab('projects');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold"
                  >
                    Add Milestone
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: CRM & LEADS */}
      {tab === 'crm' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-3">
            <h2 className="font-bold text-base text-white">Leads Pipeline ({leads.length})</h2>
            {leads.length === 0 ? (
              <div className="p-6 rounded-2xl border border-slate-800 bg-slate-900/40 text-xs text-slate-400">
                No enquiries captured yet.
              </div>
            ) : (
              leads.map((l) => (
                <div key={l.id} className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 space-y-2 text-xs">
                  <div className="flex flex-wrap justify-between gap-2">
                    <div>
                      <div className="font-bold text-white text-sm">{l.name}</div>
                      <div className="text-slate-400">
                        {l.email} {l.whatsapp ? `• WA: ${l.whatsapp}` : ''} • Source: {l.source}
                      </div>
                    </div>
                    <select
                      value={l.stage}
                      onChange={async (e) => {
                        await apiRequest(`/api/admin/leads/${l.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ stage: e.target.value }),
                        });
                        notify('Lead stage updated.', 'success');
                        loadTab('crm');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-sky-300 font-semibold uppercase"
                    >
                      <option value="new">New</option>
                      <option value="contacted">Contacted</option>
                      <option value="qualified">Qualified</option>
                      <option value="proposal_sent">Proposal Sent</option>
                      <option value="won">Won</option>
                      <option value="lost">Lost</option>
                    </select>
                  </div>
                  <p className="text-slate-300 bg-slate-950/70 p-2.5 rounded-xl border border-slate-800/80">
                    {l.interest_ref ? <strong>[{l.interest_ref}] </strong> : null}
                    {l.message}
                  </p>
                </div>
              ))
            )}
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-3">
              <h2 className="font-bold text-base text-white">Registered Customers ({customers.length})</h2>
              {customers.map((c) => (
                <div key={c.id} className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 text-xs flex justify-between items-center">
                  <div>
                    <div className="font-bold text-white">{c.name}</div>
                    <div className="text-slate-400">{c.email}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="font-bold text-emerald-400">₹{c.lifetime_spend_inr}</div>
                      <div className="text-slate-500">{c.order_count} orders</div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        const detail = await apiRequest<Record<string, any>>(`/api/admin/customers/${c.id}`);
                        setSelectedCustomerDetail(detail);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 font-semibold"
                    >
                      Notes
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {selectedCustomerDetail && (
              <div className="rounded-2xl border border-sky-500/40 bg-slate-900/80 p-4 space-y-3 text-xs">
                <div className="flex justify-between items-center">
                  <strong className="text-white">
                    Customer CRM Notes: {selectedCustomerDetail.customer?.name}
                  </strong>
                  <button type="button" onClick={() => setSelectedCustomerDetail(null)} className="text-slate-400 hover:text-white">Close</button>
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await apiRequest(`/api/admin/customers/${selectedCustomerDetail.customer.id}/notes`, {
                      method: 'POST',
                      body: JSON.stringify({ note: customerNoteInput, interaction_type: 'note' }),
                    });
                    setCustomerNoteInput('');
                    const detail = await apiRequest<Record<string, any>>(`/api/admin/customers/${selectedCustomerDetail.customer.id}`);
                    setSelectedCustomerDetail(detail);
                    notify('Customer note saved!', 'success');
                  }}
                  className="flex gap-2"
                >
                  <input required value={customerNoteInput} onChange={(e) => setCustomerNoteInput(e.target.value)} placeholder="Add internal CRM note..." className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white" />
                  <button type="submit" className="px-3 py-1.5 rounded-lg bg-sky-500 text-slate-950 font-bold">Add</button>
                </form>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {selectedCustomerDetail.notes?.map((n: any) => (
                    <div key={n.id} className="p-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-300">
                      <span className="text-sky-300 font-semibold">{n.author_name || 'Staff'}:</span> {n.note}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* CRM Follow-Up Task Scheduler */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 space-y-3 text-xs">
              <h2 className="font-bold text-sm text-white">Follow-Up Scheduler &amp; Reminders</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiRequest('/api/admin/follow-ups', {
                    method: 'POST',
                    body: JSON.stringify({
                      ...newFollowUp,
                      lead_id: newFollowUp.lead_id ? Number(newFollowUp.lead_id) : null,
                    }),
                  });
                  notify('Follow-up scheduled!', 'success');
                  setNewFollowUp({ ...newFollowUp, title: '', notes: '' });
                  loadTab('crm');
                }}
                className="space-y-2"
              >
                <input
                  required
                  placeholder="Follow-up task title"
                  value={newFollowUp.title}
                  onChange={(e) => setNewFollowUp({ ...newFollowUp, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    required
                    type="datetime-local"
                    value={newFollowUp.due_at}
                    onChange={(e) => setNewFollowUp({ ...newFollowUp, due_at: e.target.value })}
                    className="px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  />
                  <select
                    value={newFollowUp.priority}
                    onChange={(e) => setNewFollowUp({ ...newFollowUp, priority: e.target.value })}
                    className="px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
                <button type="submit" className="w-full py-2 rounded-xl bg-sky-500 text-slate-950 font-bold">
                  Schedule Follow-Up
                </button>
              </form>

              <div className="space-y-2 max-h-60 overflow-y-auto">
                {followUps.map((f) => (
                  <div key={f.id} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex justify-between items-center gap-2">
                    <div>
                      <div className="font-semibold text-white">
                        {f.title}{' '}
                        {f.is_overdue ? (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 ml-1">
                            OVERDUE
                          </span>
                        ) : null}
                      </div>
                      <div className="text-slate-400">Due: {f.due_at} • {f.status}</div>
                    </div>
                    {f.status === 'pending' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/api/admin/follow-ups/${f.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ status: 'completed' }),
                          });
                          loadTab('crm');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-bold text-[11px]"
                      >
                        Done
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: CUSTOMIZATIONS, TICKETS & COUPONS */}
      {tab === 'support' && (
        <div className="space-y-8">
          {/* Customizations */}
          <div className="space-y-3">
            <h2 className="font-bold text-base text-white">Client Customization Requests & Quotes</h2>
            {customizations.map((r) => (
              <div key={r.id} className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 space-y-3 text-xs">
                <div className="flex justify-between">
                  <div>
                    <span className="font-mono text-sky-400 mr-2">{r.request_number}</span>
                    <strong className="text-white">{r.project_name}</strong> ({r.target_section}) —{' '}
                    <span className="text-slate-400">{r.customer_email}</span>
                  </div>
                  <span className="uppercase font-bold text-indigo-300">{r.status}</span>
                </div>
                <p className="text-slate-300">{r.description}</p>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="number"
                    placeholder="Quote ₹"
                    value={quoteInputs[r.id]?.amount ?? (r.quote_amount_inr || '')}
                    onChange={(e) =>
                      setQuoteInputs({
                        ...quoteInputs,
                        [r.id]: { amount: e.target.value, notes: quoteInputs[r.id]?.notes || '' },
                      })
                    }
                    className="w-28 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
                  />
                  <input
                    placeholder="Quote Scope Notes"
                    value={quoteInputs[r.id]?.notes ?? (r.quote_notes || '')}
                    onChange={(e) =>
                      setQuoteInputs({
                        ...quoteInputs,
                        [r.id]: { amount: quoteInputs[r.id]?.amount || '', notes: e.target.value },
                      })
                    }
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      await apiRequest(`/api/admin/customizations/${r.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({
                          status: 'quoted',
                          quote_amount_inr: Number(quoteInputs[r.id]?.amount || 0),
                          quote_notes: quoteInputs[r.id]?.notes || 'Quotation sent',
                        }),
                      });
                      notify('Quotation sent to client portal.', 'success');
                      loadTab('support');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-sky-500 text-slate-950 font-bold"
                  >
                    Send Quote
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiRequest(`/api/admin/customizations/${r.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ status: 'completed' }),
                      });
                      loadTab('support');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 font-semibold"
                  >
                    Mark Completed
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Support Tickets */}
          <div className="space-y-3">
            <h2 className="font-bold text-base text-white">Support Tickets ({tickets.length})</h2>
            {tickets.map((t) => (
              <div key={t.id} className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 space-y-2 text-xs">
                <div className="flex justify-between">
                  <div>
                    <span className="font-mono text-sky-400 mr-2">{t.ticket_number}</span>
                    <strong className="text-white">{t.subject}</strong> — {t.customer_email}
                  </div>
                  <span className="uppercase font-bold text-amber-300">{t.status}</span>
                </div>
                <div className="space-y-1">
                  {t.messages?.map((m: any) => (
                    <div key={m.id} className="p-2 rounded-lg bg-slate-950 text-slate-300">
                      <strong>{m.sender_name}:</strong> {m.message}
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    placeholder="Write staff reply..."
                    value={ticketReplies[t.id] || ''}
                    onChange={(e) => setTicketReplies({ ...ticketReplies, [t.id]: e.target.value })}
                    className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      await apiRequest(`/api/admin/tickets/${t.id}/reply`, {
                        method: 'POST',
                        body: JSON.stringify({
                          message: ticketReplies[t.id],
                          status: 'resolved',
                        }),
                      });
                      setTicketReplies({ ...ticketReplies, [t.id]: '' });
                      loadTab('support');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold"
                  >
                    Reply & Resolve
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Coupons */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
            <h2 className="font-bold text-sm text-white">Promo Coupons</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiRequest('/api/admin/coupons', {
                  method: 'POST',
                  body: JSON.stringify(newCoupon),
                });
                setNewCoupon({ ...newCoupon, code: '' });
                loadTab('support');
              }}
              className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs"
            >
              <input
                required
                placeholder="CODE"
                value={newCoupon.code}
                onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })}
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white uppercase"
              />
              <select
                value={newCoupon.discount_type}
                onChange={(e) => setNewCoupon({ ...newCoupon, discount_type: e.target.value })}
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
              >
                <option value="percent">Percent (%)</option>
                <option value="flat">Flat (₹)</option>
              </select>
              <input
                required
                type="number"
                placeholder="Value"
                value={newCoupon.discount_value}
                onChange={(e) => setNewCoupon({ ...newCoupon, discount_value: e.target.value })}
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
              />
              <input
                type="number"
                placeholder="Min Order ₹"
                value={newCoupon.min_order_inr}
                onChange={(e) => setNewCoupon({ ...newCoupon, min_order_inr: e.target.value })}
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
              />
              <button type="submit" className="px-3 py-2 rounded-xl bg-sky-500 text-slate-950 font-bold">
                Create Coupon
              </button>
            </form>
            <div className="flex flex-wrap gap-2">
              {coupons.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={async () => {
                    await apiRequest(`/api/admin/coupons/${c.id}/toggle`, { method: 'PATCH' });
                    loadTab('support');
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-mono border ${
                    c.is_active
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-slate-950 border-slate-800 text-slate-500'
                  }`}
                >
                  {c.code} ({c.discount_value}
                  {c.discount_type === 'percent' ? '%' : '₹'}) • {c.used_count}/{c.max_uses}
                </button>
              ))}
            </div>
          </div>

          {/* Verified Reviews & Newsletter Subscribers */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-2">
              <h2 className="font-bold text-sm text-white">Verified Reviews ({reviewsList.length})</h2>
              {reviewsList.length === 0 ? (
                <p className="text-slate-400">No verified customer reviews submitted yet.</p>
              ) : (
                reviewsList.map((r) => (
                  <div key={r.id} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex justify-between gap-2">
                    <div>
                      <strong className="text-white">{r.customer_name}</strong> ({r.rating}★ on {r.product_name})
                      <div className="text-slate-400">{r.comment}</div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiRequest(`/api/admin/reviews/${r.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ is_approved: !r.is_approved }),
                        });
                        loadTab('support');
                      }}
                      className="px-2 py-1 rounded bg-slate-800 text-slate-200 h-fit"
                    >
                      {r.is_approved ? 'Hide' : 'Approve'}
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-2">
              <h2 className="font-bold text-sm text-white">Newsletter Subscribers ({newsletterList.length})</h2>
              {newsletterList.length === 0 ? (
                <p className="text-slate-400">No newsletter subscribers yet.</p>
              ) : (
                newsletterList.map((nl) => (
                  <div key={nl.id} className="p-2 rounded-xl bg-slate-950 border border-slate-800 flex justify-between">
                    <span className="text-slate-200">{nl.email}</span>
                    <span className="text-emerald-300">Consented • {nl.consent_at}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* WhatsApp / Notification Automation Logs */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-2 text-xs">
            <h2 className="font-bold text-sm text-white">WhatsApp &amp; Notification Automation Log ({notificationsLog.length})</h2>
            <p className="text-slate-400">
              Consent-aware templates logged for orders, payments, and shipping updates (official WhatsApp Business API credentials required for live dispatch).
            </p>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {notificationsLog.map((n) => (
                <div key={n.id} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex justify-between gap-2">
                  <div>
                    <span className="font-mono text-sky-300">{n.template_name}</span> → <span className="text-white">{n.recipient}</span>
                    <div className="text-slate-400">{n.message_preview}</div>
                  </div>
                  <span className="uppercase text-[10px] font-bold text-amber-300 shrink-0">{n.status}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: BRAND, UPI & WEBSITE SETTINGS */}
      {tab === 'settings' && brandDraft && paymentDraft && policiesDraft && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Brand Settings */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3 text-xs">
              <h2 className="font-bold text-sm text-white">Brand, Contact & Hero Settings</h2>
              <input
                value={brandDraft.brandName || ''}
                onChange={(e) => setBrandDraft({ ...brandDraft, brandName: e.target.value })}
                placeholder="Brand Name"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
              />
              <input
                value={brandDraft.address || ''}
                onChange={(e) => setBrandDraft({ ...brandDraft, address: e.target.value })}
                placeholder="Business Address"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={brandDraft.whatsappNumber || ''}
                  onChange={(e) => setBrandDraft({ ...brandDraft, whatsappNumber: e.target.value })}
                  placeholder="WhatsApp"
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                />
                <input
                  value={brandDraft.businessEmail || ''}
                  onChange={(e) => setBrandDraft({ ...brandDraft, businessEmail: e.target.value })}
                  placeholder="Business Email"
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                />
              </div>
              <input
                value={brandDraft.hero?.headline || ''}
                onChange={(e) =>
                  setBrandDraft({
                    ...brandDraft,
                    hero: { ...(brandDraft.hero || {}), headline: e.target.value },
                  })
                }
                placeholder="Home Hero Headline"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
              />
              <input
                value={brandDraft.announcementBar || ''}
                onChange={(e) =>
                  setBrandDraft({ ...brandDraft, announcementBar: e.target.value })
                }
                placeholder="Top Announcement Bar Text (leave blank to hide)"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
              />
              <input
                value={brandDraft.promoBanner?.title || ''}
                onChange={(e) =>
                  setBrandDraft({
                    ...brandDraft,
                    promoBanner: {
                      enabled: true,
                      badge: brandDraft.promoBanner?.badge || 'OFFER',
                      subtitle: brandDraft.promoBanner?.subtitle || '',
                      ctaLabel: brandDraft.promoBanner?.ctaLabel || 'Shop Now',
                      ctaLink: brandDraft.promoBanner?.ctaLink || '/products',
                      title: e.target.value,
                    },
                  })
                }
                placeholder="Homepage Promo Banner Headline"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
              />
              <div className="flex items-center gap-3">
                <label className="px-3 py-2 rounded-xl bg-slate-800 text-slate-200 cursor-pointer inline-flex items-center gap-1.5">
                  <FileUp className="w-3.5 h-3.5" /> Upload Custom Logo
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadPublicAsset(f, 'logo');
                    }}
                  />
                </label>
                {brandDraft.logoUrl && (
                  <span className="text-emerald-300 truncate">{brandDraft.logoUrl}</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => saveSetting('brand', brandDraft)}
                className="px-4 py-2 rounded-xl bg-sky-500 text-slate-950 font-bold"
              >
                Save & Publish Brand Settings
              </button>
            </div>

            {/* Manual UPI & Payment Settings */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3 text-xs">
              <h2 className="font-bold text-sm text-white">Manual UPI & Payment Configuration</h2>
              <label className="flex items-center gap-2 text-slate-200">
                <input
                  type="checkbox"
                  checked={Boolean(paymentDraft.manualUpiEnabled)}
                  onChange={(e) =>
                    setPaymentDraft({ ...paymentDraft, manualUpiEnabled: e.target.checked })
                  }
                />
                Enable Manual UPI Checkout (UTR Verification Required)
              </label>
              <label className="flex items-center gap-2 text-slate-200">
                <input
                  type="checkbox"
                  checked={Boolean(paymentDraft.codEnabled)}
                  onChange={(e) =>
                    setPaymentDraft({ ...paymentDraft, codEnabled: e.target.checked })
                  }
                />
                Enable Cash on Delivery (COD) Option
              </label>
              <input
                value={paymentDraft.upiId || ''}
                onChange={(e) => setPaymentDraft({ ...paymentDraft, upiId: e.target.value })}
                placeholder="Owner UPI ID (e.g. yourname@okicici)"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white font-mono"
              />
              <input
                value={paymentDraft.upiDisplayName || ''}
                onChange={(e) =>
                  setPaymentDraft({ ...paymentDraft, upiDisplayName: e.target.value })
                }
                placeholder="UPI Payee Display Name"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
              />
              <textarea
                rows={2}
                value={paymentDraft.upiInstructions || ''}
                onChange={(e) =>
                  setPaymentDraft({ ...paymentDraft, upiInstructions: e.target.value })
                }
                placeholder="UPI Payment Instructions"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
              />
              <div className="flex items-center gap-3">
                <label className="px-3 py-2 rounded-xl bg-slate-800 text-slate-200 cursor-pointer inline-flex items-center gap-1.5">
                  <FileUp className="w-3.5 h-3.5" /> Upload UPI QR Code
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadPublicAsset(f, 'upiQr');
                    }}
                  />
                </label>
                {paymentDraft.upiQrUrl && (
                  <span className="text-emerald-300 truncate">{paymentDraft.upiQrUrl}</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => saveSetting('payment', paymentDraft)}
                className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold"
              >
                Save & Publish Payment Settings
              </button>
            </div>
          </div>

          {/* Policy Editor */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3 text-xs">
            <h2 className="font-bold text-sm text-white">Legal & Delivery Policy Editor</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <textarea
                rows={2}
                value={policiesDraft.privacySummary || ''}
                onChange={(e) =>
                  setPoliciesDraft({ ...policiesDraft, privacySummary: e.target.value })
                }
                placeholder="Privacy Policy"
                className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-white"
              />
              <textarea
                rows={2}
                value={policiesDraft.refundSummary || ''}
                onChange={(e) =>
                  setPoliciesDraft({ ...policiesDraft, refundSummary: e.target.value })
                }
                placeholder="Refund Policy"
                className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-white"
              />
            </div>
            <button
              type="button"
              onClick={() => saveSetting('policies', policiesDraft)}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold"
            >
              Save Policies
            </button>
          </div>

          {/* Modules & SEO Editor */}
          {modulesDraft && seoDraft && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
                <h2 className="font-bold text-sm text-white">Business Module Controls</h2>
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(modulesDraft).map(([k, val]) => (
                    <label key={k} className="flex items-center gap-2 p-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 cursor-pointer capitalize">
                      <input
                        type="checkbox"
                        checked={Boolean(val)}
                        onChange={(e) => setModulesDraft({ ...modulesDraft, [k]: e.target.checked })}
                      />
                      {k.replace(/([A-Z])/g, ' $1')}
                    </label>
                  ))}
                </div>
                <button type="button" onClick={() => saveSetting('modules', modulesDraft)} className="px-4 py-2 rounded-xl bg-sky-500 text-slate-950 font-bold">
                  Save Module Controls
                </button>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
                <h2 className="font-bold text-sm text-white">SEO &amp; Canonical Metadata</h2>
                <input value={seoDraft.metaTitle || ''} onChange={(e) => setSeoDraft({ ...seoDraft, metaTitle: e.target.value })} placeholder="Meta Title" className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white" />
                <textarea rows={2} value={seoDraft.metaDescription || ''} onChange={(e) => setSeoDraft({ ...seoDraft, metaDescription: e.target.value })} placeholder="Meta Description" className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white" />
                <input value={seoDraft.canonicalBase || ''} onChange={(e) => setSeoDraft({ ...seoDraft, canonicalBase: e.target.value })} placeholder="Canonical URL Base" className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white" />
                <button type="button" onClick={() => saveSetting('seo', seoDraft)} className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold">
                  Save SEO Settings
                </button>
              </div>
            </div>
          )}

          {/* Settings History */}
          {settingsHistory.length > 0 && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5 text-xs space-y-2">
              <h3 className="font-bold text-white">Settings Change History</h3>
              {settingsHistory.slice(0, 6).map((h) => (
                <div key={h.id} className="flex justify-between p-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-300">
                  <span>
                    Updated <strong>{h.setting_key}</strong> by {h.actor_email}
                  </span>
                  <span className="text-slate-500">{h.created_at}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 8: STAFF, RBAC ROLES, SECURITY, EXPORTS & BACKUPS */}
      {tab === 'security' && (
        <div className="space-y-8 text-xs">
          {/* Data Portability Exports & Verified Backups */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
              <h2 className="font-bold text-sm text-white flex items-center gap-2">
                <Download className="w-4 h-4 text-sky-400" /> Data Ownership & Portability Exports
              </h2>
              <p className="text-slate-400">
                Download portable CSV or JSON archives of your business records anytime.
              </p>
              <div className="flex flex-wrap gap-2">
                {['orders', 'customers', 'products', 'leads', 'services'].map((ent) => (
                  <React.Fragment key={ent}>
                    <a
                      href={`/api/admin/export/${ent}?format=csv`}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold capitalize"
                    >
                      {ent} CSV
                    </a>
                    <a
                      href={`/api/admin/export/${ent}?format=json`}
                      className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-sky-300 font-semibold capitalize"
                    >
                      {ent} JSON
                    </a>
                  </React.Fragment>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-sm text-white flex items-center gap-2">
                  <DatabaseBackup className="w-4 h-4 text-emerald-400" /> Encrypted SQLite Backups
                </h2>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await apiRequest<{ integrityCheck: string; backupFile: string }>(
                      '/api/admin/backups/create',
                      { method: 'POST' }
                    );
                    notify(
                      `Backup ${res.backupFile} created & verified (PRAGMA integrity_check: ${res.integrityCheck})`,
                      'success'
                    );
                    loadTab('security');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold"
                >
                  Create & Verify Backup
                </button>
              </div>
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {backups.map((b) => (
                  <div key={b.name} className="flex justify-between p-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 font-mono">
                    <span>{b.name}</span>
                    <span>{(b.sizeBytes / 1024).toFixed(1)} KB</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Staff & Roles */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
              <h2 className="font-bold text-sm text-white">Staff & Role Assignments</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await apiRequest('/api/admin/staff', {
                      method: 'POST',
                      body: JSON.stringify(newStaff),
                    });
                    notify('Staff account created.', 'success');
                    setNewStaff({ name: '', email: '', phone: '', password: '', roleId: '' });
                    loadTab('security');
                  } catch (err) {
                    notify(err instanceof Error ? err.message : 'Failed.', 'error');
                  }
                }}
                className="grid grid-cols-2 gap-2"
              >
                <input
                  required
                  placeholder="Staff Name"
                  value={newStaff.name}
                  onChange={(e) => setNewStaff({ ...newStaff, name: e.target.value })}
                  className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
                />
                <input
                  required
                  type="email"
                  placeholder="Email"
                  value={newStaff.email}
                  onChange={(e) => setNewStaff({ ...newStaff, email: e.target.value })}
                  className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
                />
                <input
                  required
                  type="password"
                  placeholder="Temp Password (8+ chars)"
                  value={newStaff.password}
                  onChange={(e) => setNewStaff({ ...newStaff, password: e.target.value })}
                  className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
                />
                <select
                  required
                  value={newStaff.roleId}
                  onChange={(e) => setNewStaff({ ...newStaff, roleId: e.target.value })}
                  className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
                >
                  <option value="">Assign Role...</option>
                  {rolesList.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
                <button type="submit" className="col-span-2 py-2 rounded-lg bg-sky-500 text-slate-950 font-bold">
                  Create Staff Account
                </button>
              </form>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {staffList.map((st) => (
                  <div key={st.id} className="flex justify-between items-center p-2 rounded-lg bg-slate-950 border border-slate-800">
                    <div>
                      <span className="font-bold text-white">{st.name}</span>{' '}
                      <span className="text-slate-400">({st.email})</span>
                      <div className="text-[11px] text-sky-300">
                        Role: {st.role_name} • MFA: {st.mfa_enabled ? 'ON' : 'OFF'}
                      </div>
                    </div>
                    <span className="uppercase text-[10px] font-bold text-emerald-300">{st.status}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
              <h2 className="font-bold text-sm text-white">Create Custom RBAC Role</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await apiRequest('/api/admin/roles', {
                      method: 'POST',
                      body: JSON.stringify(newRole),
                    });
                    notify('Custom role created.', 'success');
                    setNewRole({ name: '', slug: '', description: '', permissions: ['dashboard:view'] });
                    loadTab('security');
                  } catch (err) {
                    notify(err instanceof Error ? err.message : 'Failed.', 'error');
                  }
                }}
                className="space-y-2"
              >
                <div className="grid grid-cols-2 gap-2">
                  <input
                    required
                    placeholder="Role Name"
                    value={newRole.name}
                    onChange={(e) =>
                      setNewRole({
                        ...newRole,
                        name: e.target.value,
                        slug: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
                      })
                    }
                    className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
                  />
                  <input
                    required
                    placeholder="role_slug"
                    value={newRole.slug}
                    onChange={(e) => setNewRole({ ...newRole, slug: e.target.value })}
                    className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 rounded-lg bg-slate-950 border border-slate-800">
                  {allPerms.map((perm) => {
                    const checked = newRole.permissions.includes(perm);
                    return (
                      <label key={perm} className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 text-[11px] text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setNewRole({
                              ...newRole,
                              permissions: checked
                                ? newRole.permissions.filter((p) => p !== perm)
                                : [...newRole.permissions, perm],
                            })
                          }
                        />
                        {perm}
                      </label>
                    );
                  })}
                </div>
                <button type="submit" className="w-full py-2 rounded-lg bg-indigo-500 text-white font-bold">
                  Save Custom Role
                </button>
              </form>
            </div>
          </div>

          {/* Audit & Security Event Logs */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 space-y-2">
              <h2 className="font-bold text-sm text-white">Immutable Audit Logs</h2>
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {auditLogs.map((l) => (
                  <div key={l.id} className="p-2 rounded-lg bg-slate-950 border border-slate-800 flex justify-between gap-2">
                    <div>
                      <span className="font-mono text-sky-300">{l.action}</span>{' '}
                      <span className="text-slate-400">[{l.status}]</span>
                      <div className="text-[11px] text-slate-500">
                        {l.actor_email} • {l.entity_type} #{l.entity_id}
                      </div>
                    </div>
                    <span className="text-[10px] text-slate-500 shrink-0">{l.created_at}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 space-y-2">
              <h2 className="font-bold text-sm text-white">Security & Intrusion Monitoring</h2>
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {securityEvents.length === 0 ? (
                  <div className="text-slate-400">No security alerts recorded yet.</div>
                ) : (
                  securityEvents.map((ev) => (
                    <div key={ev.id} className="p-2 rounded-lg bg-slate-950 border border-slate-800 flex justify-between gap-2">
                      <div>
                        <span className="font-mono text-amber-300">{ev.event_type}</span>{' '}
                        <span className="text-[10px] uppercase text-rose-400">({ev.severity})</span>
                        <div className="text-[11px] text-slate-400">{ev.details}</div>
                      </div>
                      <span className="text-[10px] text-slate-500 shrink-0">{ev.created_at}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
