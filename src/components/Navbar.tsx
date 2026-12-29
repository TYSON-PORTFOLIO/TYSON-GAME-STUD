import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  Menu,
  X,
  Search,
  ShoppingCart,
  User,
  ShieldCheck,
  LogOut,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BrandLogo } from './BrandLogo';
import { apiRequest } from '../lib/api';

export function Navbar() {
  const { bootstrap, user, cart, logout } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<{
    products: Array<{ id: number; name: string; slug: string; price_inr: number; sale_price_inr: number | null }>;
    services: Array<{ id: number; name: string; slug: string; price_inr: number }>;
    categories: Array<{ id: number; name: string; slug: string }>;
  } | null>(null);

  useEffect(() => {
    if (!searchOpen) return;
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults(null);
      return;
    }
    const timer = setTimeout(() => {
      apiRequest<typeof searchResults>(`/api/public/search?q=${encodeURIComponent(q)}`)
        .then((res) => setSearchResults(res))
        .catch(() => {});
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery, searchOpen]);

  const brand = bootstrap?.brand;
  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const canAccessAdmin =
    user && (user.permissions.includes('*') || user.permissions.includes('dashboard:view'));

  const navLinks = [
    { to: '/', label: 'Home' },
    { to: '/products', label: 'Digital Products' },
    { to: '/services', label: 'Services' },
    { to: '/customize', label: 'Customize' },
    { to: '/about', label: 'About' },
    { to: '/contact', label: 'Contact' },
  ];

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium transition px-3 py-1.5 rounded-lg relative ${
      isActive
        ? 'text-[#77BEFF] after:content-[""] after:absolute after:left-3 after:right-3 after:bottom-0.5 after:h-[2px] after:bg-gradient-to-r after:from-[#3663D8] after:to-[#77BEFF]'
        : 'text-[#D4D6D7] hover:text-white'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-black/90 backdrop-blur-xl">
      {brand?.announcementBar && (
        <div className="bg-[linear-gradient(90deg,#3663D8_0%,#0f172a_50%,#3663D8_100%)] border-b border-white/10 px-3 py-1.5 text-center text-[11px] font-medium text-white">
          {brand.announcementBar}
        </div>
      )}
      <div className="max-w-[1400px] mx-auto px-3 sm:px-8 h-16 flex items-center justify-between gap-2">
        <Link to="/" className="flex items-center gap-2 min-w-0 shrink">
          <BrandLogo logoUrl={brand?.logoUrl} brandName={brand?.brandName} size="sm" />
          <div className="leading-tight min-w-0">
            <div className="font-display text-[11px] sm:text-base tracking-tight text-white truncate">
              {brand?.brandName || 'DEVELOP WITH AMAN'}
            </div>
            <div className="hidden sm:block text-[10px] font-semibold uppercase tracking-widest text-[#77BEFF]">
              {brand?.businessCategory || 'ECONOMIC'} • {brand?.brandDescription || 'DIGITAL PRODUCT'}
            </div>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-1" aria-label="Primary Navigation">
          {navLinks.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.to === '/'} className={linkClass}>
              {l.label}
            </NavLink>
          ))}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="Global search"
            className="p-2 rounded-full border border-white/15 bg-black text-slate-200 hover:border-[#77BEFF] transition"
          >
            <Search className="w-4 h-4" />
          </button>

          <Link
            to="/cart"
            className="relative p-2 rounded-full border border-white/15 bg-black text-slate-200 hover:border-[#77BEFF] transition"
            aria-label={`Shopping cart with ${cartCount} items`}
          >
            <ShoppingCart className="w-4 h-4" />
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-gradient-to-r from-[#3663D8] to-[#77BEFF] text-white text-[10px] font-bold flex items-center justify-center">
                {cartCount}
              </span>
            )}
          </Link>

          {canAccessAdmin && (
            <Link
              to="/admin"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#77BEFF]/50 bg-[#3663D8]/20 text-[#77BEFF] text-xs font-semibold hover:bg-[#3663D8]/35 transition"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              CRM & Admin
            </Link>
          )}

          {user ? (
            <div className="flex items-center gap-1.5">
              <Link
                to="/account"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black border border-white/15 text-xs font-medium text-white hover:border-[#77BEFF]"
              >
                <User className="w-3.5 h-3.5 text-[#77BEFF]" />
                <span className="hidden sm:inline max-w-[100px] truncate">{user.name}</span>
              </Link>
              <button
                type="button"
                onClick={logout}
                title="Sign out"
                className="p-2 rounded-full bg-black border border-white/15 text-slate-400 hover:text-rose-300"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <Link
              to="/account"
              className="btn-pill-gradient px-4 py-1.5 text-xs font-semibold"
            >
              Sign In
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden p-2 rounded-full border border-white/15 text-slate-200"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Offcanvas Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-white/10 bg-[#181818] px-4 py-4 flex flex-col gap-1.5">
          {navLinks.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.to === '/'}
              className={linkClass}
              onClick={() => setMobileOpen(false)}
            >
              {l.label}
            </NavLink>
          ))}
          {canAccessAdmin && (
            <Link
              to="/admin"
              onClick={() => setMobileOpen(false)}
              className="mt-2 px-4 py-2.5 rounded-full border border-[#77BEFF]/50 bg-[#3663D8]/20 text-[#77BEFF] text-sm font-semibold flex items-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" />
              Open CRM & Admin Control Panel
            </Link>
          )}
        </div>
      )}

      {/* Global Autocomplete Search Bar */}
      {searchOpen && (
        <div className="border-t border-white/10 bg-[#050b14] px-4 py-3">
          <div className="max-w-2xl mx-auto space-y-2">
            <div className="flex items-center gap-2">
              <Search className="w-4 h-4 text-[#77BEFF]" />
              <input
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products, SKUs, services, or categories..."
                className="flex-1 bg-black border border-white/15 rounded-full px-4 py-2 text-xs text-white focus:outline-none focus:border-[#77BEFF]"
              />
              <button
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  setSearchQuery('');
                }}
                className="text-xs text-slate-400 hover:text-white px-2"
              >
                Close
              </button>
            </div>
            {searchResults && (
              <div className="rounded-xl border border-white/10 bg-black p-3 space-y-2 text-xs max-h-64 overflow-y-auto">
                {searchResults.products.length === 0 &&
                searchResults.services.length === 0 &&
                searchResults.categories.length === 0 ? (
                  <div className="text-slate-400">No matches found for “{searchQuery}”.</div>
                ) : (
                  <>
                    {searchResults.products.map((p) => (
                      <Link
                        key={`p-${p.id}`}
                        to={`/products/${p.slug}`}
                        onClick={() => setSearchOpen(false)}
                        className="flex justify-between p-2 rounded-lg hover:bg-white/5 text-white"
                      >
                        <span>{p.name}</span>
                        <span className="font-mono text-[#77BEFF]">₹{p.sale_price_inr ?? p.price_inr}</span>
                      </Link>
                    ))}
                    {searchResults.services.map((s) => (
                      <Link
                        key={`s-${s.id}`}
                        to={`/services?enquire=${encodeURIComponent(s.name)}`}
                        onClick={() => setSearchOpen(false)}
                        className="flex justify-between p-2 rounded-lg hover:bg-white/5 text-emerald-300"
                      >
                        <span>Service: {s.name}</span>
                        <span className="font-mono">₹{s.price_inr}</span>
                      </Link>
                    ))}
                    {searchResults.categories.map((c) => (
                      <Link
                        key={`c-${c.id}`}
                        to={`/products?category=${encodeURIComponent(c.slug)}`}
                        onClick={() => setSearchOpen(false)}
                        className="block p-2 rounded-lg hover:bg-white/5 text-slate-300"
                      >
                        Category: {c.name}
                      </Link>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
