import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Menu,
  MessageCircle,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import { AboutView } from './components/AboutView.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { ContactView } from './components/ContactView.tsx';
import { ProductImage } from './components/ProductImage.tsx';
import { ProductModal } from './components/ProductModal.tsx';
import { CATEGORY_LABELS, TRANSLATIONS } from './i18n.ts';
import type { CartItem, CategoryId, Language, Product } from './types.ts';

type PageView = 'home' | 'shop' | 'about' | 'contact' | 'admin';
type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'newest';

const CART_STORAGE_KEY = 'yuusuf_decor_cart_v1';
const LANG_STORAGE_KEY = 'yuusuf_decor_lang_v1';

const CATEGORIES = Object.keys(CATEGORY_LABELS) as CategoryId[];

export default function App() {
  const [lang, setLang] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      return saved === 'so' ? 'so' : 'en';
    } catch {
      return 'en';
    }
  });

  const [view, setView] = useState<PageView>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [selectedCategory, setSelectedCategory] = useState<'all' | CategoryId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Ignore storage failures
    }
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage failures
    }
  }, [cart]);

  const fetchProducts = useCallback(async (silent = false) => {
    if (!silent) {
      setLoadingProducts(true);
      setLoadError('');
    }
    try {
      const res = await fetch('/api/products', { cache: 'no-store' });
      if (!res.ok) {
        throw new Error('Failed to load catalog');
      }
      const data = await res.json();
      const nextProducts = (data.products ?? []) as Product[];
      setProducts(nextProducts);
      setActiveProduct((curr) =>
        curr ? nextProducts.find((p) => p.id === curr.id) ?? null : null,
      );
    } catch (err) {
      if (!silent) {
        setLoadError(err instanceof Error ? err.message : 'Unable to load products.');
      }
    } finally {
      if (!silent) {
        setLoadingProducts(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchProducts(false);
  }, [fetchProducts]);

  useEffect(() => {
    const onFocus = () => {
      fetchProducts(true);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchProducts(true);
      }
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchProducts(true);
      }
    }, 15000);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(intervalId);
    };
  }, [fetchProducts]);

  const t = TRANSLATIONS[lang];

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart],
  );

  const handleAddToCart = (productId: string, quantity = 1) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.productId === productId);
      if (existing) {
        return prev.map((item) =>
          item.productId === productId
            ? { ...item, quantity: Math.min(99, item.quantity + quantity) }
            : item,
        );
      }
      return [...prev, { productId, quantity: Math.min(99, quantity) }];
    });
    setJustAddedId(productId);
    setTimeout(() => {
      setJustAddedId((curr) => (curr === productId ? null : curr));
    }, 1200);
  };

  const handleUpdateQty = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((item) => item.productId !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId ? { ...item, quantity: Math.min(99, quantity) } : item,
      ),
    );
  };

  const handleRemoveItem = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const handleClearCart = () => {
    setCart([]);
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
      if (inStockOnly && !p.inStock) return false;
      if (q) {
        const hay = `${p.nameEn} ${p.nameSo} ${p.descriptionEn} ${p.descriptionSo} ${p.sku} ${CATEGORY_LABELS[p.category]?.en ?? ''} ${CATEGORY_LABELS[p.category]?.so ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'price-asc') {
      sorted.sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price-desc') {
      sorted.sort((a, b) => b.price - a.price);
    } else if (sortBy === 'newest') {
      sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } else {
      sorted.sort((a, b) => Number(b.featured) - Number(a.featured));
    }
    return sorted;
  }, [products, selectedCategory, inStockOnly, searchQuery, sortBy]);

  const navigateTo = (target: PageView) => {
    setView(target);
    setMobileMenuOpen(false);
    if (target === 'home' || target === 'shop' || target === 'admin') {
      fetchProducts(true);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToCollection = () => {
    if (view !== 'home' && view !== 'shop') {
      setView('shop');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = document.getElementById('collection-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const renderCatalogSection = () => (
    <section
      id="collection-section"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 space-y-8"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/10 pb-6">
        <div className="space-y-2">
          <p className="text-xs tracking-[0.2em] uppercase text-[#D4AF37] font-medium">
            {t.catalog.eyebrow}
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F5F2EB]">
            {t.catalog.heading}
          </h2>
        </div>

        <p className="font-mono-num text-xs text-[#A89F91]">
          {filteredProducts.length} {t.catalog.showingCount}
        </p>
      </div>

      <div className="space-y-4">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="relative flex-1 max-w-xl">
            <Search className="w-4 h-4 text-[#A89F91] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.catalog.searchPlaceholder}
              className="w-full h-11 pl-10 pr-4 rounded-lg bg-[#111114] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F5F2EB] placeholder:text-[#6E685F]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 h-11 px-3.5 rounded-lg bg-[#111114] border border-white/15 text-xs sm:text-sm text-[#C8C2B8] cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="w-4 h-4 accent-[#D4AF37]"
              />
              <span>{t.catalog.inStockOnly}</span>
            </label>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort products"
              className="h-11 px-3.5 rounded-lg bg-[#111114] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-xs sm:text-sm text-[#F5F2EB]"
            >
              <option value="featured">{t.catalog.sortFeatured}</option>
              <option value="price-asc">{t.catalog.sortPriceAsc}</option>
              <option value="price-desc">{t.catalog.sortPriceDesc}</option>
              <option value="newest">{t.catalog.sortNewest}</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-2">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`h-10 px-4 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              selectedCategory === 'all'
                ? 'bg-[#D4AF37] text-[#09090B] font-semibold'
                : 'bg-[#111114] border border-white/10 text-[#C8C2B8] hover:text-[#F5F2EB] hover:border-[#D4AF37]/40'
            }`}
          >
            {t.catalog.allCategories}
          </button>

          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`h-10 px-4 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === cat
                  ? 'bg-[#D4AF37] text-[#09090B] font-semibold'
                  : 'bg-[#111114] border border-white/10 text-[#C8C2B8] hover:text-[#F5F2EB] hover:border-[#D4AF37]/40'
              }`}
            >
              {CATEGORY_LABELS[cat][lang]}
            </button>
          ))}
        </div>
      </div>

      {loadingProducts ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div
              key={idx}
              className="rounded-xl bg-[#111114] border border-white/10 overflow-hidden animate-pulse"
            >
              <div className="aspect-[4/3] bg-[#18181D]" />
              <div className="p-5 space-y-3">
                <div className="h-3 w-24 bg-[#1E1E24] rounded" />
                <div className="h-5 w-3/4 bg-[#1E1E24] rounded" />
                <div className="h-4 w-20 bg-[#1E1E24] rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : loadError ? (
        <div className="p-10 rounded-xl bg-[#111114] border border-rose-500/30 text-center space-y-3">
          <p className="text-sm text-rose-200">{loadError}</p>
          <button
            type="button"
            onClick={() => fetchProducts(false)}
            className="h-10 px-5 rounded-lg bg-[#D4AF37] text-[#09090B] text-xs font-semibold"
          >
            Retry
          </button>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="p-12 rounded-xl bg-[#111114] border border-white/10 text-center space-y-4">
          <p className="font-display text-2xl text-[#F5F2EB]">{t.catalog.emptyTitle}</p>
          <p className="text-sm text-[#A89F91] max-w-md mx-auto">{t.catalog.emptyBody}</p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('all');
              setSearchQuery('');
              setInStockOnly(false);
            }}
            className="h-10 px-5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#09090B] text-xs font-semibold transition-colors"
          >
            {t.catalog.resetFilters}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {filteredProducts.map((product) => {
            const title = lang === 'so' ? product.nameSo : product.nameEn;
            const desc = lang === 'so' ? product.descriptionSo : product.descriptionEn;
            const categoryLabel = CATEGORY_LABELS[product.category]?.[lang] ?? product.category;
            const isAdded = justAddedId === product.id;

            return (
              <article
                key={product.id}
                className="group rounded-xl bg-[#111114] border border-white/10 hover:border-[#D4AF37]/45 transition-all duration-200 hover:-translate-y-0.5 flex flex-col overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setActiveProduct(product)}
                  className="aspect-[4/3] w-full bg-[#16161B] overflow-hidden relative text-left"
                >
                  <ProductImage
                    src={product.imageUrl}
                    alt={title}
                    fallbackLabel={title}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </button>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#A89F91]">
                      <div className="flex items-center gap-1.5 uppercase tracking-wider truncate">
                        <span className="text-[#D4AF37]">{categoryLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">{product.sku}</span>
                      </div>
                      {!product.inStock ? (
                        <span className="text-rose-400 shrink-0">{t.catalog.outOfStock}</span>
                      ) : product.featured ? (
                        <span className="text-[#E5C158] shrink-0">{t.catalog.featuredLabel}</span>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveProduct(product)}
                      className="text-left block w-full"
                    >
                      <h3 className="text-base font-semibold text-[#F5F2EB] group-hover:text-[#E5C158] transition-colors line-clamp-1">
                        {title}
                      </h3>
                    </button>

                    <p className="text-xs sm:text-sm text-[#9F988E] line-clamp-2 leading-relaxed">
                      {desc}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono-num text-base font-semibold text-[#E5C158]">
                        ${product.price.toFixed(2)}
                      </span>
                      {product.compareAtPrice && product.compareAtPrice > product.price && (
                        <span className="font-mono-num text-xs text-[#6E685F] line-through">
                          ${product.compareAtPrice.toFixed(2)}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={!product.inStock}
                      onClick={() => handleAddToCart(product.id, 1)}
                      className="h-10 px-4 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#09090B] font-semibold text-xs inline-flex items-center gap-1.5 transition-colors disabled:opacity-35 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                    >
                      {isAdded ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>{t.catalog.addedFeedback}</span>
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>
                            {product.inStock ? t.catalog.addToCart : t.catalog.outOfStock}
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#09090B] text-[#F5F2EB]">
      {/* Slim Utility & Bilingual Language Switcher Bar (<= 36px, non-sticky) */}
      <div className="border-b border-white/10 bg-[#060608]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-9 flex items-center justify-between gap-4 text-xs text-[#A89F91]">
          <span className="truncate">{t.topStripNote}</span>
          <div
            className="inline-flex items-center gap-1 shrink-0"
            role="group"
            aria-label="Language switcher"
          >
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-2 py-0.5 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                lang === 'en'
                  ? 'bg-[#D4AF37] text-[#09090B]'
                  : 'text-[#A89F91] hover:text-[#F5F2EB]'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLang('so')}
              className={`px-2 py-0.5 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                lang === 'so'
                  ? 'bg-[#D4AF37] text-[#09090B]'
                  : 'text-[#A89F91] hover:text-[#F5F2EB]'
              }`}
            >
              Soomaali
            </button>
          </div>
        </div>
      </div>

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#09090B]/95 backdrop-blur-md border-b border-[#D4AF37]/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="font-display text-xl sm:text-2xl font-semibold tracking-[0.12em] text-[#E5C158] hover:text-[#F3D87C] transition-colors whitespace-nowrap shrink-0"
          >
            {t.brandName}
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#C8C2B8]">
            {(
              [
                ['home', t.nav.home],
                ['shop', t.nav.shop],
                ['about', t.nav.about],
                ['contact', t.nav.contact],
                ['admin', t.nav.admin],
              ] as const
            ).map(([page, label]) => (
              <button
                key={page}
                type="button"
                onClick={() => navigateTo(page)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b ${
                  view === page
                    ? 'text-[#E5C158] border-[#D4AF37]'
                    : 'border-transparent hover:text-[#F5F2EB] hover:border-white/30'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 Primary Action (Cart Bag) + Mobile Menu Trigger */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="h-10 px-4 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#09090B] font-semibold text-xs sm:text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="font-mono-num">
                {t.nav.cart} ({cartCount})
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden w-10 h-10 rounded-lg border border-white/15 flex items-center justify-center text-[#F5F2EB]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-white/10 bg-[#0E0E11] px-4 py-4 space-y-2">
            {(
              [
                ['home', t.nav.home],
                ['shop', t.nav.shop],
                ['about', t.nav.about],
                ['contact', t.nav.contact],
                ['admin', t.nav.admin],
              ] as const
            ).map(([page, label]) => (
              <button
                key={page}
                type="button"
                onClick={() => navigateTo(page)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  view === page
                    ? 'bg-[#D4AF37]/15 text-[#E5C158]'
                    : 'text-[#C8C2B8] hover:bg-white/5 hover:text-[#F5F2EB]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </header>

      <main className="flex-1">
        {view === 'home' && (
          <>
            {/* Section 1: Luxury Storefront Hero */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-10">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch rounded-2xl bg-[#111114] border border-[#D4AF37]/20 overflow-hidden">
                <div className="lg:col-span-6 p-7 sm:p-10 lg:p-12 flex flex-col justify-center space-y-6">
                  <div className="flex items-center gap-4">
                    <img
                      src="/assets/aistudio/file_000000009720821086676f6ac1e81fd3_7797571c.png"
                      alt="YUUSUF DECOR crest"
                      className="w-16 h-16 rounded-lg object-contain bg-[#050507] border border-[#D4AF37]/30 p-1 shrink-0"
                    />
                    <p className="text-xs tracking-[0.18em] uppercase text-[#D4AF37] font-medium">
                      {t.hero.kicker}
                    </p>
                  </div>

                  <h1 className="font-display text-[clamp(2.25rem,4vw,3.75rem)] font-semibold text-[#F5F2EB] leading-[1.06] [text-wrap:balance]">
                    {t.hero.title}
                  </h1>

                  <p className="text-sm sm:text-base text-[#C8C2B8] leading-relaxed max-w-xl">
                    {t.hero.subtitle}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={scrollToCollection}
                      className="h-12 px-6 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#09090B] font-semibold text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                    >
                      <span>{t.hero.primaryCta}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    <a
                      href="https://wa.me/252613585506"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-12 px-5 rounded-lg border border-[#D4AF37]/40 hover:border-[#D4AF37] text-[#F5F2EB] hover:text-[#E5C158] font-medium text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="w-4 h-4 text-[#D4AF37]" />
                      <span>{t.hero.secondaryCta}</span>
                    </a>
                  </div>
                </div>

                <div className="lg:col-span-6 relative min-h-[280px] sm:min-h-[360px] lg:min-h-[520px] bg-[#0B0B0D]">
                  <ProductImage
                    src="/src/assets/images/hero_luxury_interior_1797417664647.jpg"
                    alt="YUUSUF DECOR Luxury Black and Gold Living Space"
                    className="w-full h-full lg:h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#09090B]/65 via-transparent to-transparent pointer-events-none" />
                </div>
              </div>

              {/* 4-column studio value strip directly beneath hero split */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
                {t.hero.pillars.map((pillar) => (
                  <div
                    key={pillar.label}
                    className="p-4 sm:p-5 rounded-xl bg-[#111114] border border-white/10"
                  >
                    <p className="text-xs text-[#A89F91]">{pillar.label}</p>
                    <p className="font-display text-xl sm:text-2xl font-semibold text-[#E5C158] mt-1">
                      {pillar.value}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* Section 2: Interactive Collection & Category Filter Grid */}
            {renderCatalogSection()}

            {/* Section 3: Brand Story & Official Gold Crest Showcase */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
              <div className="rounded-2xl bg-[#111114] border border-[#D4AF37]/20 p-7 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-4 flex justify-center">
                  <img
                    src="/assets/aistudio/file_000000009720821086676f6ac1e81fd3_7797571c.png"
                    alt="YUUSUF DECOR Official Crest"
                    className="w-56 sm:w-64 aspect-square object-contain rounded-xl bg-[#050507] border border-[#D4AF37]/25 p-4"
                  />
                </div>
                <div className="lg:col-span-8 space-y-5">
                  <p className="text-xs tracking-[0.2em] uppercase text-[#D4AF37] font-medium">
                    {t.story.eyebrow}
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F5F2EB] leading-tight [text-wrap:balance]">
                    {t.story.heading}
                  </h2>
                  <p className="text-sm sm:text-base text-[#C8C2B8] leading-relaxed max-w-2xl">
                    {t.story.body}
                  </p>
                  <div className="flex flex-wrap gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => navigateTo('about')}
                      className="h-11 px-5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#09090B] font-semibold text-sm transition-colors whitespace-nowrap"
                    >
                      {t.story.ctaAbout}
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('contact')}
                      className="h-11 px-5 rounded-lg border border-white/15 hover:border-[#D4AF37] text-[#F5F2EB] text-sm font-medium transition-colors whitespace-nowrap"
                    >
                      {t.story.ctaContact}
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}

        {view === 'shop' && renderCatalogSection()}

        {view === 'about' && (
          <AboutView lang={lang} onBrowseCatalog={() => navigateTo('shop')} />
        )}

        {view === 'contact' && <ContactView lang={lang} />}

        {view === 'admin' && (
          <AdminDashboard
            lang={lang}
            products={products}
            onProductsChanged={() => fetchProducts(true)}
          />
        )}
      </main>

      <footer className="border-t border-white/10 bg-[#060608] mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <p className="font-display text-xl font-semibold tracking-[0.12em] text-[#E5C158]">
              {t.brandName}
            </p>
            <p className="text-xs text-[#A89F91]">{t.tagline}</p>
            <p className="text-xs text-[#78716C] pt-1">
              © {new Date().getFullYear()} {t.footer.rights}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-[#C8C2B8]">
            <button type="button" onClick={() => navigateTo('shop')} className="hover:text-[#E5C158]">
              {t.nav.shop}
            </button>
            <button type="button" onClick={() => navigateTo('about')} className="hover:text-[#E5C158]">
              {t.nav.about}
            </button>
            <button type="button" onClick={() => navigateTo('contact')} className="hover:text-[#E5C158]">
              {t.nav.contact}
            </button>
            <button type="button" onClick={() => navigateTo('admin')} className="hover:text-[#E5C158]">
              {t.nav.admin}
            </button>
            <a
              href="https://wa.me/252613585506"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#E5C158] hover:underline inline-flex items-center gap-1.5"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>{t.footer.whatsappLink}</span>
            </a>
          </div>
        </div>
      </footer>

      <ProductModal
        product={activeProduct}
        lang={lang}
        onClose={() => setActiveProduct(null)}
        onAddToCart={handleAddToCart}
      />

      <CartDrawer
        open={cartOpen}
        lang={lang}
        items={cart}
        products={products}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onClearCart={handleClearCart}
      />
    </div>
  );
}
