import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiRequest, setCsrfToken } from '../lib/api';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  phone: string;
  whatsapp: string;
  roleSlug: string;
  roleName: string;
  permissions: string[];
  mfaEnabled: boolean;
}

export interface BrandSettings {
  brandName: string;
  businessName: string;
  tagline: string;
  brandDescription: string;
  businessCategory: string;
  address: string;
  contactNumber: string;
  whatsappNumber: string;
  email: string;
  businessEmail: string;
  websiteUrl: string;
  youtubeMainUrl: string;
  youtubeSecondaryUrl: string;
  telegramUrl: string;
  logoUrl: string;
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    surface: string;
  };
  hero: {
    badge: string;
    headline: string;
    subheadline: string;
    primaryCta: string;
    secondaryCta: string;
  };
  announcementBar?: string;
  promoBanner?: {
    enabled: boolean;
    badge: string;
    title: string;
    subtitle: string;
    ctaLabel: string;
    ctaLink: string;
  };
}

export interface RecentlyViewedItem {
  id: number;
  slug: string;
  name: string;
  priceInr: number;
  imageUrl?: string;
}

export interface PaymentPublicSettings {
  manualUpiEnabled: boolean;
  upiId: string;
  upiDisplayName: string;
  upiQrUrl: string;
  upiInstructions: string;
  invoiceAdvanceEnabled: boolean;
  codEnabled?: boolean;
  gatewayEnabled: boolean;
  gatewayProvider: string;
}

export interface BootstrapData {
  brand: BrandSettings;
  payment: PaymentPublicSettings;
  modules: Record<string, boolean>;
  policies: Record<string, string>;
  seo: { metaTitle: string; metaDescription: string; canonicalBase: string };
  categories: Array<{ id: number; name: string; slug: string; description: string; product_count?: number }>;
}

export interface CartItem {
  productId: number;
  variantId?: number | null;
  variantName?: string;
  slug: string;
  name: string;
  priceInr: number;
  taxPercent: number;
  quantity: number;
  minQty: number;
  maxQty: number;
  previewColor: string;
}

interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface AppContextValue {
  bootstrap: BootstrapData | null;
  user: AuthUser | null;
  authLoading: boolean;
  cart: CartItem[];
  wishlistIds: number[];
  recentlyViewed: RecentlyViewedItem[];
  toasts: ToastMessage[];
  refreshBootstrap: () => Promise<void>;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
  addToCart: (item: CartItem) => void;
  updateCartQty: (productId: number, qty: number, variantId?: number | null) => void;
  removeFromCart: (productId: number, variantId?: number | null) => void;
  clearCart: () => void;
  toggleWishlist: (productId: number) => Promise<void>;
  recordRecentlyViewed: (item: RecentlyViewedItem) => void;
  notify: (text: string, type?: 'success' | 'error' | 'info') => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const CART_STORAGE_KEY = 'dwa_cart_v1';
const RECENT_STORAGE_KEY = 'dwa_recent_v1';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [bootstrap, setBootstrap] = useState<BootstrapData | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<RecentlyViewedItem[]>(() => {
    try {
      const saved = localStorage.getItem(RECENT_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  const notify = useCallback((text: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const refreshBootstrap = useCallback(async () => {
    try {
      const data = await apiRequest<BootstrapData>('/api/public/bootstrap');
      setBootstrap(data);
      if (data.seo?.metaTitle) {
        document.title = data.seo.metaTitle;
      }
    } catch {
      // ignore initial error
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await apiRequest<{
        authenticated: boolean;
        user: AuthUser | null;
        csrfToken: string | null;
      }>('/api/auth/me');
      setCsrfToken(res.csrfToken);
      setUser(res.user);
      if (res.user) {
        apiRequest<{ wishlist: Array<{ product_id: number }> }>('/api/customer/wishlist')
          .then((w) => setWishlistIds(w.wishlist.map((i) => i.product_id)))
          .catch(() => {});
      } else {
        setWishlistIds([]);
      }
    } catch {
      setCsrfToken(null);
      setUser(null);
      setWishlistIds([]);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshBootstrap();
    refreshAuth();
  }, [refreshBootstrap, refreshAuth]);

  const logout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setCsrfToken(null);
    setUser(null);
    notify('Signed out safely.', 'info');
  };

  const addToCart = (item: CartItem) => {
    setCart((prev) => {
      const existing = prev.find(
        (c) => c.productId === item.productId && (c.variantId ?? null) === (item.variantId ?? null)
      );
      if (existing) {
        const nextQty = Math.min(item.maxQty, existing.quantity + item.quantity);
        return prev.map((c) =>
          c.productId === item.productId && (c.variantId ?? null) === (item.variantId ?? null)
            ? { ...c, quantity: nextQty }
            : c
        );
      }
      return [...prev, item];
    });
    notify(`Added "${item.name}" to cart.`, 'success');
  };

  const updateCartQty = (productId: number, qty: number, variantId?: number | null) => {
    setCart((prev) =>
      prev.map((c) => {
        if (c.productId !== productId || (c.variantId ?? null) !== (variantId ?? null)) return c;
        const clamped = Math.max(c.minQty, Math.min(c.maxQty, qty));
        return { ...c, quantity: clamped };
      })
    );
  };

  const removeFromCart = (productId: number, variantId?: number | null) => {
    setCart((prev) =>
      prev.filter(
        (c) => !(c.productId === productId && (c.variantId ?? null) === (variantId ?? null))
      )
    );
  };

  const clearCart = () => setCart([]);

  const toggleWishlist = async (productId: number) => {
    if (!user) {
      notify('Please sign in to save items to your Wishlist.', 'info');
      return;
    }
    const exists = wishlistIds.includes(productId);
    try {
      if (exists) {
        await apiRequest(`/api/customer/wishlist/${productId}`, { method: 'DELETE' });
        setWishlistIds((prev) => prev.filter((id) => id !== productId));
        notify('Removed from Wishlist.', 'info');
      } else {
        await apiRequest('/api/customer/wishlist', {
          method: 'POST',
          body: JSON.stringify({ productId }),
        });
        setWishlistIds((prev) => [...prev, productId]);
        notify('Saved to Wishlist!', 'success');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Wishlist update failed.', 'error');
    }
  };

  const recordRecentlyViewed = useCallback((item: RecentlyViewedItem) => {
    setRecentlyViewed((prev) => {
      const next = [item, ...prev.filter((x) => x.id !== item.id)].slice(0, 4);
      try {
        localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  return (
    <AppContext.Provider
      value={{
        bootstrap,
        user,
        authLoading,
        cart,
        wishlistIds,
        recentlyViewed,
        toasts,
        refreshBootstrap,
        refreshAuth,
        logout,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        toggleWishlist,
        recordRecentlyViewed,
        notify,
      }}
    >
      {children}
      {/* Live Toast Notifications */}
      <div className="fixed top-20 right-4 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto px-4 py-3 rounded-xl text-sm font-medium shadow-xl border backdrop-blur-md transition-all ${
              t.type === 'success'
                ? 'bg-emerald-950/90 border-emerald-500/40 text-emerald-100'
                : t.type === 'error'
                ? 'bg-rose-950/90 border-rose-500/40 text-rose-100'
                : 'bg-slate-900/90 border-sky-500/40 text-slate-100'
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
