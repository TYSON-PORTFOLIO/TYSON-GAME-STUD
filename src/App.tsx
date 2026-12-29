import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { FloatingActionSuite } from './components/FloatingActionSuite';

const AiAssistantWidget = lazy(() =>
  import('./components/AiAssistantWidget').then((m) => ({ default: m.AiAssistantWidget }))
);
const HomePage = lazy(() => import('./pages/HomePage').then((m) => ({ default: m.HomePage })));
const ProductsPage = lazy(() =>
  import('./pages/ProductsPage').then((m) => ({ default: m.ProductsPage }))
);
const ProductDetailPage = lazy(() =>
  import('./pages/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage }))
);
const ServicesPage = lazy(() =>
  import('./pages/ServicesPage').then((m) => ({ default: m.ServicesPage }))
);
const CustomizePage = lazy(() =>
  import('./pages/CustomizePage').then((m) => ({ default: m.CustomizePage }))
);
const CartCheckoutPage = lazy(() =>
  import('./pages/CartCheckoutPage').then((m) => ({ default: m.CartCheckoutPage }))
);
const AccountPage = lazy(() =>
  import('./pages/AccountPage').then((m) => ({ default: m.AccountPage }))
);
const AboutContactPage = lazy(() =>
  import('./pages/AboutContactPage').then((m) => ({ default: m.AboutContactPage }))
);
const PolicyPage = lazy(() => import('./pages/PolicyPage').then((m) => ({ default: m.PolicyPage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));
const CategoriesPage = lazy(() =>
  import('./pages/CategoriesPage').then((m) => ({ default: m.CategoriesPage }))
);
const GalleryPage = lazy(() =>
  import('./pages/GalleryPage').then((m) => ({ default: m.GalleryPage }))
);
const FaqPage = lazy(() => import('./pages/FaqPage').then((m) => ({ default: m.FaqPage })));
const TestimonialsPage = lazy(() =>
  import('./pages/TestimonialsPage').then((m) => ({ default: m.TestimonialsPage }))
);

function AppShell() {
  const { bootstrap } = useApp();
  const modules = bootstrap?.modules || {};
  const brand = bootstrap?.brand;

  useEffect(() => {
    if (!brand) return;
    const ldId = 'dwa-org-jsonld';
    let script = document.getElementById(ldId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = ldId;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: brand.brandName,
      url: brand.websiteUrl,
      email: brand.businessEmail,
      telephone: brand.contactNumber,
      address: {
        '@type': 'PostalAddress',
        streetAddress: brand.address,
      },
      sameAs: [brand.youtubeMainUrl, brand.youtubeSecondaryUrl, brand.telegramUrl].filter(Boolean),
    });
  }, [brand]);

  const routeFallback = (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-8 py-16 space-y-4">
      <div className="h-8 w-56 rounded-xl bg-white/5 animate-pulse" />
      <div className="h-64 rounded-2xl bg-white/[0.03] border border-white/10 animate-pulse" />
    </div>
  );

  return (
    <BrowserRouter>
      <div className="min-h-screen flex flex-col bg-[#030712] text-slate-100">
        <Navbar />
        <main className="flex-1">
          <Suspense fallback={routeFallback}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/products" element={<ProductsPage />} />
              <Route path="/categories" element={<CategoriesPage />} />
              <Route path="/products/:slug" element={<ProductDetailPage />} />
              <Route path="/services" element={<ServicesPage />} />
              <Route path="/gallery" element={<GalleryPage />} />
              <Route path="/testimonials" element={<TestimonialsPage />} />
              <Route path="/faq" element={<FaqPage />} />
              <Route path="/customize" element={<CustomizePage />} />
              <Route path="/cart" element={<CartCheckoutPage />} />
              <Route path="/account" element={<AccountPage />} />
              <Route path="/about" element={<AboutContactPage mode="about" />} />
              <Route path="/contact" element={<AboutContactPage mode="contact" />} />
              <Route path="/privacy" element={<PolicyPage type="privacy" />} />
              <Route path="/terms" element={<PolicyPage type="terms" />} />
              <Route path="/refund-policy" element={<PolicyPage type="refund" />} />
              <Route path="/shipping-policy" element={<PolicyPage type="shipping" />} />
              <Route path="/admin" element={<AdminPage />} />
            </Routes>
          </Suspense>
        </main>
        <Footer />
        <FloatingActionSuite />
        {modules.aiAssistant !== false && (
          <Suspense fallback={null}>
            <AiAssistantWidget />
          </Suspense>
        )}
      </div>
    </BrowserRouter>
  );
}

export function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}

export default App;
