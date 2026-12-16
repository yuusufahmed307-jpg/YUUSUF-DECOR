import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ChangeEvent, DragEvent, FormEvent } from 'react';
import {
  Check,
  Edit3,
  Eye,
  KeyRound,
  Lock,
  LogOut,
  MessageCircle,
  Package,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CATEGORY_LABELS, ORDER_STATUS_LABELS, TRANSLATIONS } from '../i18n.ts';
import type { AdminStatus, CategoryId, Language, Order, OrderStatus, Product } from '../types.ts';
import { ProductImage } from './ProductImage.tsx';

interface AdminDashboardProps {
  lang: Language;
  products: Product[];
  onProductsChanged: () => Promise<void>;
}

interface ProductFormState {
  id: string | null;
  sku: string;
  category: CategoryId;
  nameEn: string;
  nameSo: string;
  descriptionEn: string;
  descriptionSo: string;
  price: string;
  compareAtPrice: string;
  imageUrl: string;
  dimensions: string;
  inStock: boolean;
  featured: boolean;
}

const EMPTY_FORM: ProductFormState = {
  id: null,
  sku: '',
  category: 'led-lights',
  nameEn: '',
  nameSo: '',
  descriptionEn: '',
  descriptionSo: '',
  price: '',
  compareAtPrice: '',
  imageUrl: '',
  dimensions: '',
  inStock: true,
  featured: false,
};

const CATEGORIES = Object.keys(CATEGORY_LABELS) as CategoryId[];
const ORDER_STATUSES = Object.keys(ORDER_STATUS_LABELS) as OrderStatus[];

export function AdminDashboard({ lang, products, onProductsChanged }: AdminDashboardProps) {
  const t = TRANSLATIONS[lang];
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [status, setStatus] = useState<AdminStatus | null>(null);
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<'products' | 'orders'>('products');
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [orderFilter, setOrderFilter] = useState<'all' | OrderStatus>('all');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const [adminSearch, setAdminSearch] = useState('');
  const [adminCategory, setAdminCategory] = useState<'all' | CategoryId>('all');
  const [inlinePrices, setInlinePrices] = useState<Record<string, string>>({});
  const [savedProductId, setSavedProductId] = useState<string | null>(null);
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const [quickError, setQuickError] = useState('');

  const [editorOpen, setEditorOpen] = useState(false);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  const fetchStatus = useCallback(async (token: string | null) => {
    try {
      const res = await fetch('/api/admin/status', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const data = (await res.json()) as AdminStatus;
        setStatus(data);
        if (token && !data.authenticated) {
          setAdminToken(null);
        }
      }
    } catch {
      // Ignore transient network errors
    }
  }, []);

  useEffect(() => {
    fetchStatus(adminToken);
  }, [adminToken, fetchStatus]);

  const fetchOrders = useCallback(async () => {
    if (!adminToken) return;
    setOrdersLoading(true);
    try {
      const res = await fetch('/api/orders', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.status === 401) {
        setAdminToken(null);
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setOrders((data.orders ?? []) as Order[]);
      }
    } finally {
      setOrdersLoading(false);
    }
  }, [adminToken]);

  useEffect(() => {
    if (adminToken) {
      fetchOrders();
    }
  }, [adminToken, fetchOrders]);

  const filteredProducts = useMemo(() => {
    const q = adminSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (adminCategory !== 'all' && p.category !== adminCategory) return false;
      if (q) {
        const hay = `${p.nameEn} ${p.nameSo} ${p.sku}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, adminCategory, adminSearch]);

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'all') return orders;
    return orders.filter((o) => o.status === orderFilter);
  }, [orders, orderFilter]);

  const markSaved = (productId: string) => {
    setSavedProductId(productId);
    setTimeout(() => {
      setSavedProductId((curr) => (curr === productId ? null : curr));
    }, 1500);
  };

  const handleSetup = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (passcode.length < 6) {
      setAuthError(
        lang === 'so'
          ? 'Furaha sirta ah waa inuu ahaadaa ugu yaraan 6 xaraf.'
          : 'Passcode must be at least 6 characters.',
      );
      return;
    }
    if (passcode !== confirmPasscode) {
      setAuthError(
        lang === 'so' ? 'Labada fure isma waafaqsana.' : 'Passcodes do not match.',
      );
      return;
    }

    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Setup failed');
      }
      setAdminToken(data.token as string);
      setPasscode('');
      setConfirmPasscode('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Setup failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Invalid passcode');
      }
      setAdminToken(data.token as string);
      setPasscode('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setPwError('');
    setPwSuccess('');

    if (newPassword.length < 6) {
      setPwError(
        lang === 'so'
          ? 'Furaha cusub waa inuu ahaadaa ugu yaraan 6 xaraf.'
          : 'New password must be at least 6 characters.',
      );
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwError(lang === 'so' ? 'Labada fure isma waafaqsana.' : 'New passwords do not match.');
      return;
    }

    setPwSaving(true);
    try {
      const res = await fetch('/api/admin/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          currentPasscode: currentPassword,
          newPasscode: newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update password');
      }
      if (data.token) {
        setAdminToken(data.token as string);
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPwSuccess(t.admin.passwordUpdated);
    } catch (err) {
      setPwError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setPwSaving(false);
    }
  };

  const handleQuickPatch = async (
    productId: string,
    payload: { price?: number; inStock?: boolean; category?: CategoryId },
  ) => {
    if (!adminToken) return;
    setQuickError('');
    setBusyProductId(productId);
    try {
      const res = await fetch(`/api/products/${productId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.status === 401) {
        setAdminToken(null);
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || 'Update failed');
      }
      await onProductsChanged();
      markSaved(productId);
    } catch (err) {
      setQuickError(err instanceof Error ? err.message : 'Unable to update product.');
    } finally {
      setBusyProductId(null);
    }
  };

  const openCreateEditor = () => {
    setForm(EMPTY_FORM);
    setFormError('');
    setEditorOpen(true);
  };

  const openEditEditor = (product: Product) => {
    setForm({
      id: product.id,
      sku: product.sku,
      category: product.category,
      nameEn: product.nameEn,
      nameSo: product.nameSo,
      descriptionEn: product.descriptionEn,
      descriptionSo: product.descriptionSo,
      price: String(product.price),
      compareAtPrice: product.compareAtPrice !== null ? String(product.compareAtPrice) : '',
      imageUrl: product.imageUrl,
      dimensions: product.dimensions,
      inStock: product.inStock,
      featured: product.featured,
    });
    setFormError('');
    setEditorOpen(true);
  };

  const uploadImageFile = async (file: File) => {
    if (!adminToken) return;
    setFormError('');
    if (!file.type.startsWith('image/')) {
      setFormError('Please select a JPEG, PNG, or WebP image file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFormError(
        lang === 'so'
          ? 'Sawirku waa inuu ka yaraadaa 5MB.'
          : 'Image must be smaller than 5MB.',
      );
      return;
    }

    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ dataUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Upload failed');
      }
      setForm((prev) => ({ ...prev, imageUrl: data.imageUrl as string }));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await uploadImageFile(file);
    }
  };

  const handleDropPhoto = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await uploadImageFile(file);
    }
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setFormError('');

    const parsedPrice = Number(form.price);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setFormError(
        lang === 'so' ? 'Geli qiime USD sax ah.' : 'Please enter a valid USD price above 0.',
      );
      return;
    }

    setSaving(true);
    try {
      const endpoint = form.id ? `/api/products/${form.id}` : '/api/products';
      const method = form.id ? 'PUT' : 'POST';
      const res = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          sku: form.sku.trim(),
          category: form.category,
          nameEn: form.nameEn.trim(),
          nameSo: form.nameSo.trim(),
          descriptionEn: form.descriptionEn.trim(),
          descriptionSo: form.descriptionSo.trim(),
          price: parsedPrice,
          compareAtPrice: form.compareAtPrice.trim() ? Number(form.compareAtPrice) : null,
          imageUrl: form.imageUrl.trim(),
          dimensions: form.dimensions.trim(),
          inStock: form.inStock,
          featured: form.featured,
        }),
      });
      const data = await res.json();
      if (res.status === 401) {
        setAdminToken(null);
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || 'Save failed');
      }
      await onProductsChanged();
      setEditorOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (!adminToken) return;
    try {
      const res = await fetch(`/api/products/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.status === 401) {
        setAdminToken(null);
        return;
      }
      if (res.ok) {
        setConfirmDeleteId(null);
        await onProductsChanged();
      }
    } catch {
      // Ignore transient errors
    }
  };

  const handleOrderStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    if (!adminToken) return;
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        const data = await res.json();
        const updatedOrder = data.order as Order;
        setOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrder : o)));
        setSelectedOrder((prev) => (prev?.id === orderId ? updatedOrder : prev));
      }
    } catch {
      // Ignore transient errors
    }
  };

  if (!adminToken) {
    const needsSetup = status && !status.configured;
    return (
      <section className="max-w-md mx-auto px-4 py-16 sm:py-24">
        <div className="p-7 sm:p-8 rounded-xl bg-[#111114] border border-[#D4AF37]/30 space-y-6">
          <div className="space-y-2">
            <div className="w-11 h-11 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/35 flex items-center justify-center text-[#D4AF37]">
              <Lock className="w-5 h-5" />
            </div>
            <p className="text-xs tracking-[0.2em] uppercase text-[#D4AF37] pt-2">
              {t.admin.eyebrow}
            </p>
            <h1 className="font-display text-3xl font-semibold text-[#F5F2EB]">
              {needsSetup ? t.admin.setupTitle : t.admin.loginTitle}
            </h1>
            <p className="text-sm text-[#A89F91] leading-relaxed">
              {needsSetup ? t.admin.setupBody : t.admin.loginBody}
            </p>
          </div>

          {authError && (
            <div className="p-3 rounded-lg bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs">
              {authError}
            </div>
          )}

          <form onSubmit={needsSetup ? handleSetup : handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#C8C2B8] mb-1.5">
                {t.admin.passcodeLabel}
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder={t.admin.passcodePlaceholder}
                className="w-full h-11 px-3.5 rounded-lg bg-[#09090B] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F5F2EB]"
              />
            </div>

            {needsSetup && (
              <div>
                <label className="block text-xs font-medium text-[#C8C2B8] mb-1.5">
                  {t.admin.confirmPasscodeLabel}
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPasscode}
                  onChange={(e) => setConfirmPasscode(e.target.value)}
                  placeholder={t.admin.passcodePlaceholder}
                  className="w-full h-11 px-3.5 rounded-lg bg-[#09090B] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F5F2EB]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full h-11 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#09090B] font-semibold text-sm transition-colors disabled:opacity-50"
            >
              {needsSetup ? t.admin.setupButton : t.admin.loginButton}
            </button>
          </form>
        </div>
      </section>
    );
  }

  const inStockCount = products.filter((p) => p.inStock).length;
  const orderVolume = orders.reduce((sum, o) => sum + o.subtotal, 0);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-6">
        <div className="space-y-2">
          <p className="text-xs tracking-[0.2em] uppercase text-[#D4AF37] font-medium">
            {t.admin.eyebrow}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#F5F2EB]">
            {t.admin.title}
          </h1>
          <p className="text-sm text-[#A89F91]">{t.admin.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openCreateEditor}
            className="h-10 px-4 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#09090B] font-semibold text-xs sm:text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{t.admin.addProduct}</span>
          </button>

          {!status?.envManaged && (
            <button
              type="button"
              onClick={() => {
                setPwError('');
                setPwSuccess('');
                setPwModalOpen(true);
              }}
              className="h-10 px-3.5 rounded-lg border border-white/15 hover:border-[#D4AF37]/50 text-[#C8C2B8] hover:text-[#F5F2EB] text-xs sm:text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <KeyRound className="w-4 h-4 text-[#D4AF37]" />
              <span>{t.admin.changePassword}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setAdminToken(null)}
            className="h-10 px-3.5 rounded-lg border border-white/15 hover:border-[#D4AF37]/50 text-[#C8C2B8] hover:text-[#F5F2EB] text-xs sm:text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            <span>{t.admin.logout}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-[#111114] border border-white/10">
          <p className="text-xs text-[#A89F91]">{t.admin.statsProducts}</p>
          <p className="font-mono-num text-2xl font-semibold text-[#F5F2EB] mt-1">
            {products.length}
          </p>
        </div>
        <div className="p-5 rounded-xl bg-[#111114] border border-white/10">
          <p className="text-xs text-[#A89F91]">{t.admin.statsInStock}</p>
          <p className="font-mono-num text-2xl font-semibold text-[#E5C158] mt-1">
            {inStockCount}
          </p>
        </div>
        <div className="p-5 rounded-xl bg-[#111114] border border-white/10">
          <p className="text-xs text-[#A89F91]">{t.admin.statsOrders}</p>
          <p className="font-mono-num text-2xl font-semibold text-[#F5F2EB] mt-1">
            {orders.length}
          </p>
        </div>
        <div className="p-5 rounded-xl bg-[#111114] border border-white/10">
          <p className="text-xs text-[#A89F91]">{t.admin.statsRevenue}</p>
          <p className="font-mono-num text-2xl font-semibold text-[#E5C158] mt-1">
            ${orderVolume.toFixed(2)}
          </p>
        </div>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="inline-flex p-1 rounded-lg bg-[#111114] border border-white/10 self-start">
          <button
            type="button"
            onClick={() => setActiveTab('products')}
            className={`px-4 py-2 rounded-md text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
              activeTab === 'products'
                ? 'bg-[#D4AF37] text-[#09090B]'
                : 'text-[#C8C2B8] hover:text-[#F5F2EB]'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>
              {t.admin.tabProducts} ({products.length})
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('orders');
              fetchOrders();
            }}
            className={`px-4 py-2 rounded-md text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
              activeTab === 'orders'
                ? 'bg-[#D4AF37] text-[#09090B]'
                : 'text-[#C8C2B8] hover:text-[#F5F2EB]'
            }`}
          >
            <ShoppingCart className="w-4 h-4" />
            <span>
              {t.admin.tabOrders} ({orders.length})
            </span>
          </button>
        </div>

        {activeTab === 'products' ? (
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#A89F91] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={adminSearch}
                onChange={(e) => setAdminSearch(e.target.value)}
                placeholder={t.admin.searchProducts}
                className="h-10 w-full sm:w-64 pl-9 pr-3 rounded-lg bg-[#111114] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-xs text-[#F5F2EB] placeholder:text-[#6E685F]"
              />
            </div>

            <select
              value={adminCategory}
              onChange={(e) => setAdminCategory(e.target.value as 'all' | CategoryId)}
              aria-label={t.admin.category}
              className="h-10 px-3 rounded-lg bg-[#111114] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-xs text-[#F5F2EB]"
            >
              <option value="all">{t.catalog.allCategories}</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat][lang]}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setOrderFilter('all')}
              className={`h-9 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                orderFilter === 'all'
                  ? 'bg-[#D4AF37] text-[#09090B]'
                  : 'bg-[#111114] border border-white/10 text-[#C8C2B8] hover:text-[#F5F2EB]'
              }`}
            >
              {t.admin.allStatuses}
            </button>
            {ORDER_STATUSES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setOrderFilter(st)}
                className={`h-9 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  orderFilter === st
                    ? 'bg-[#D4AF37] text-[#09090B]'
                    : 'bg-[#111114] border border-white/10 text-[#C8C2B8] hover:text-[#F5F2EB]'
                }`}
              >
                {ORDER_STATUS_LABELS[st][lang]}
              </button>
            ))}
          </div>
        )}
      </div>

      {quickError && (
        <div className="p-3 rounded-lg bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs flex items-center justify-between">
          <span>{quickError}</span>
          <button type="button" onClick={() => setQuickError('')} className="text-rose-200">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {activeTab === 'products' ? (
        <div className="rounded-xl bg-[#111114] border border-white/10 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-[#A89F91]">
                  <th className="py-3.5 px-4 font-medium">Product</th>
                  <th className="py-3.5 px-4 font-medium">{t.admin.category}</th>
                  <th className="py-3.5 px-4 font-medium">{t.admin.priceUsd}</th>
                  <th className="py-3.5 px-4 font-medium">{t.productModal.availability}</th>
                  <th className="py-3.5 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-sm">
                {filteredProducts.map((product) => {
                  const title = lang === 'so' ? product.nameSo : product.nameEn;
                  const draftPrice = inlinePrices[product.id] ?? product.price.toFixed(2);
                  const priceChanged =
                    inlinePrices[product.id] !== undefined &&
                    Number(inlinePrices[product.id]) !== product.price;
                  const isBusy = busyProductId === product.id;
                  const isSaved = savedProductId === product.id;

                  return (
                    <tr key={product.id} className="hover:bg-white/[0.02]">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3.5 min-w-[210px]">
                          <div className="w-14 h-12 rounded-md overflow-hidden bg-[#18181D] shrink-0">
                            <ProductImage
                              src={product.imageUrl}
                              alt={title}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-[#F5F2EB] truncate max-w-[230px]">
                              {title}
                            </p>
                            <div className="flex items-center gap-2">
                              <span className="font-mono-num text-xs text-[#78716C]">
                                {product.sku}
                              </span>
                              {isSaved && (
                                <span className="text-[11px] text-[#E5C158] inline-flex items-center gap-1">
                                  <Check className="w-3 h-3" />
                                  {t.admin.savedBadge}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <select
                          aria-label={`${t.admin.category} ${title}`}
                          value={product.category}
                          disabled={isBusy}
                          onChange={(e) =>
                            handleQuickPatch(product.id, {
                              category: e.target.value as CategoryId,
                            })
                          }
                          className="h-9 px-2.5 rounded-md bg-[#09090B] border border-white/15 focus:border-[#D4AF37] text-xs text-[#F5F2EB]"
                        >
                          {CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {CATEGORY_LABELS[cat][lang]}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <div className="relative">
                            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-[#A89F91] font-mono-num">
                              $
                            </span>
                            <input
                              type="number"
                              step="0.01"
                              min="0.01"
                              aria-label={`${t.admin.priceUsd} ${title}`}
                              value={draftPrice}
                              onChange={(e) =>
                                setInlinePrices((prev) => ({
                                  ...prev,
                                  [product.id]: e.target.value,
                                }))
                              }
                              className="h-9 w-24 pl-6 pr-2 rounded-md bg-[#09090B] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-xs font-mono-num text-[#E5C158]"
                            />
                          </div>
                          {priceChanged && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                const parsed = Number(draftPrice);
                                if (!Number.isFinite(parsed) || parsed <= 0) {
                                  setQuickError('Price must be greater than $0.00');
                                  return;
                                }
                                handleQuickPatch(product.id, { price: parsed }).then(() => {
                                  setInlinePrices((prev) => {
                                    const copy = { ...prev };
                                    delete copy[product.id];
                                    return copy;
                                  });
                                });
                              }}
                              className="h-9 px-2.5 rounded-md bg-[#D4AF37] hover:bg-[#E5C158] text-[#09090B] text-xs font-semibold transition-colors"
                            >
                              {t.admin.savePrice}
                            </button>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleQuickPatch(product.id, { inStock: !product.inStock })
                          }
                          className={`h-9 px-3 rounded-md border text-xs font-medium transition-colors whitespace-nowrap ${
                            product.inStock
                              ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300 hover:border-emerald-400'
                              : 'bg-rose-950/50 border-rose-500/40 text-rose-300 hover:border-rose-400'
                          }`}
                        >
                          {product.inStock ? t.catalog.inStock : t.catalog.outOfStock}
                        </button>
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditEditor(product)}
                            className="h-9 px-3 rounded-md border border-white/15 hover:border-[#D4AF37] text-xs text-[#F5F2EB] inline-flex items-center gap-1.5 transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-[#D4AF37]" />
                            <span>{t.admin.editProduct}</span>
                          </button>

                          {confirmDeleteId === product.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleDeleteProduct(product.id)}
                                className="h-9 px-3 rounded-md bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium transition-colors"
                              >
                                {t.admin.confirmDelete}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="h-9 px-2.5 rounded-md border border-white/15 text-xs text-[#A89F91] hover:text-[#F5F2EB]"
                              >
                                {t.admin.cancel}
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(product.id)}
                              className="h-9 px-3 rounded-md border border-white/15 hover:border-rose-500/60 text-xs text-[#A89F91] hover:text-rose-400 inline-flex items-center gap-1.5 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>{t.admin.deleteProduct}</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-xl bg-[#111114] border border-white/10 overflow-hidden">
          {ordersLoading ? (
            <div className="p-10 text-center text-sm text-[#A89F91]">Loading orders...</div>
          ) : filteredOrders.length === 0 ? (
            <div className="p-12 text-center text-sm text-[#A89F91]">{t.admin.ordersEmpty}</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-[#A89F91]">
                    <th className="py-3.5 px-4 font-medium">{t.admin.orderColCode}</th>
                    <th className="py-3.5 px-4 font-medium">{t.admin.orderColCustomer}</th>
                    <th className="py-3.5 px-4 font-medium">{t.admin.orderColItems}</th>
                    <th className="py-3.5 px-4 font-medium">{t.admin.orderColTotal}</th>
                    <th className="py-3.5 px-4 font-medium">{t.admin.orderColStatus}</th>
                    <th className="py-3.5 px-4 font-medium text-right">{t.admin.orderColAction}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-sm">
                  {filteredOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-white/[0.02]">
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="font-mono-num text-[#E5C158] font-medium">
                          {order.orderCode}
                        </p>
                        <p className="text-[11px] text-[#78716C] font-mono-num">
                          {new Date(order.createdAt).toLocaleDateString()}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 min-w-[200px]">
                        <p className="text-[#F5F2EB] font-medium">{order.customerName}</p>
                        <p className="text-xs text-[#A89F91]">
                          {order.customerPhone} · {order.city}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#C8C2B8] min-w-[200px]">
                        {order.items
                          .map((i) => `${i.quantity}x ${lang === 'so' ? i.nameSo : i.nameEn}`)
                          .join(', ')}
                      </td>
                      <td className="py-3.5 px-4 font-mono-num text-[#F5F2EB] whitespace-nowrap">
                        ${order.subtotal.toFixed(2)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <select
                          value={order.status}
                          onChange={(e) =>
                            handleOrderStatusChange(order.id, e.target.value as OrderStatus)
                          }
                          className="h-9 px-2.5 rounded-md bg-[#09090B] border border-white/15 focus:border-[#D4AF37] text-xs text-[#F5F2EB]"
                        >
                          {ORDER_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {ORDER_STATUS_LABELS[st][lang]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedOrder(order)}
                            className="h-9 px-3 rounded-md border border-white/15 hover:border-[#D4AF37] text-xs text-[#F5F2EB] inline-flex items-center gap-1.5"
                          >
                            <Eye className="w-3.5 h-3.5 text-[#D4AF37]" />
                            <span>{t.admin.orderDetails}</span>
                          </button>

                          <a
                            href={order.whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="h-9 px-3 rounded-md border border-[#D4AF37]/40 hover:border-[#D4AF37] text-xs text-[#E5C158] inline-flex items-center gap-1.5"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>WhatsApp</span>
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto"
          onClick={() => setSelectedOrder(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-lg bg-[#111114] border border-[#D4AF37]/30 rounded-xl p-6 sm:p-7 space-y-5 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <p className="font-mono-num text-xs text-[#D4AF37]">{selectedOrder.orderCode}</p>
                <h2 className="font-display text-2xl font-semibold text-[#F5F2EB]">
                  {selectedOrder.customerName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="w-9 h-9 rounded-lg border border-white/15 flex items-center justify-center text-[#A89F91] hover:text-[#F5F2EB]"
                aria-label={t.productModal.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-[#A89F91]">{t.cart.customerPhone}</span>
                <span className="font-mono-num text-[#F5F2EB]">{selectedOrder.customerPhone}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#A89F91]">{t.admin.customerAddress}</span>
                <span className="text-right text-[#F5F2EB]">
                  {selectedOrder.city} — {selectedOrder.address}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#A89F91]">{t.admin.orderedAt}</span>
                <span className="font-mono-num text-xs text-[#C8C2B8]">
                  {new Date(selectedOrder.createdAt).toLocaleString()}
                </span>
              </div>
              {selectedOrder.notes && (
                <div className="pt-2 border-t border-white/10">
                  <p className="text-xs text-[#A89F91] mb-1">{t.admin.orderNotes}</p>
                  <p className="text-sm text-[#E6E1D8] bg-[#09090B] p-3 rounded-lg border border-white/10">
                    {selectedOrder.notes}
                  </p>
                </div>
              )}
            </div>

            <div className="border-t border-white/10 pt-4 space-y-2.5">
              {selectedOrder.items.map((item) => (
                <div
                  key={`${item.productId}-${item.sku}`}
                  className="flex items-center justify-between text-sm gap-3"
                >
                  <span className="text-[#C8C2B8]">
                    {item.quantity}x {lang === 'so' ? item.nameSo : item.nameEn}
                  </span>
                  <span className="font-mono-num text-[#E5C158] shrink-0">
                    ${(item.price * item.quantity).toFixed(2)}
                  </span>
                </div>
              ))}
              <div className="pt-3 border-t border-white/10 flex items-center justify-between">
                <span className="text-sm font-medium text-[#A89F91]">{t.cart.subtotal}</span>
                <span className="font-mono-num text-lg font-semibold text-[#E5C158]">
                  ${selectedOrder.subtotal.toFixed(2)} USD
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <select
                value={selectedOrder.status}
                onChange={(e) =>
                  handleOrderStatusChange(selectedOrder.id, e.target.value as OrderStatus)
                }
                className="h-11 px-3 rounded-lg bg-[#09090B] border border-white/15 focus:border-[#D4AF37] text-sm text-[#F5F2EB] flex-1"
              >
                {ORDER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {ORDER_STATUS_LABELS[st][lang]}
                  </option>
                ))}
              </select>

              <a
                href={selectedOrder.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="h-11 px-5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#09090B] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {pwModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => setPwModalOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-md bg-[#111114] border border-[#D4AF37]/30 rounded-xl p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-2xl font-semibold text-[#F5F2EB]">
                {t.admin.changePassword}
              </h2>
              <button
                type="button"
                onClick={() => setPwModalOpen(false)}
                className="w-9 h-9 rounded-lg border border-white/15 flex items-center justify-center text-[#A89F91] hover:text-[#F5F2EB]"
                aria-label={t.admin.cancel}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {pwError && (
              <div className="p-3 rounded-lg bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs">
                {pwError}
              </div>
            )}
            {pwSuccess && (
              <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 text-xs">
                {pwSuccess}
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#C8C2B8] mb-1.5">
                  {t.admin.currentPassword}
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg bg-[#09090B] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F5F2EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#C8C2B8] mb-1.5">
                  {t.admin.newPassword}
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={t.admin.passcodePlaceholder}
                  className="w-full h-11 px-3 rounded-lg bg-[#09090B] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F5F2EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#C8C2B8] mb-1.5">
                  {t.admin.confirmNewPassword}
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder={t.admin.passcodePlaceholder}
                  className="w-full h-11 px-3 rounded-lg bg-[#09090B] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F5F2EB]"
                />
              </div>

              <button
                type="submit"
                disabled={pwSaving}
                className="w-full h-11 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#09090B] font-semibold text-sm transition-colors disabled:opacity-50"
              >
                {t.admin.updatePassword}
              </button>
            </form>
          </div>
        </div>
      )}

      {editorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto"
          onClick={() => setEditorOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-2xl bg-[#111114] border border-[#D4AF37]/30 rounded-xl p-6 sm:p-8 space-y-6 my-auto max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <h2 className="font-display text-2xl font-semibold text-[#F5F2EB]">
                {form.id ? t.admin.editProduct : t.admin.addProduct}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="w-9 h-9 rounded-lg border border-white/15 flex items-center justify-center text-[#A89F91] hover:text-[#F5F2EB]"
                aria-label={t.admin.cancel}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-lg bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs">
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDropPhoto}
                className={`p-4 rounded-xl bg-[#09090B] border transition-colors flex flex-col sm:flex-row items-center gap-4 ${
                  dragActive ? 'border-[#D4AF37] bg-[#D4AF37]/5' : 'border-white/10'
                }`}
              >
                <div className="w-28 h-24 rounded-lg overflow-hidden bg-[#18181D] shrink-0">
                  <ProductImage
                    src={form.imageUrl}
                    alt={form.nameEn || 'Preview'}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 w-full space-y-2.5">
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/40 hover:bg-[#D4AF37]/25 text-[#E5C158] text-xs font-medium cursor-pointer transition-colors">
                      <Upload className="w-4 h-4" />
                      <span>{uploading ? t.admin.uploading : t.admin.uploadPhoto}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleFileUpload}
                        className="sr-only"
                      />
                    </label>
                    <span className="text-[11px] text-[#78716C]">{t.admin.dropPhotoHint}</span>
                  </div>
                  <input
                    type="text"
                    required
                    value={form.imageUrl}
                    onChange={(e) => setForm((p) => ({ ...p, imageUrl: e.target.value }))}
                    placeholder={t.admin.orImageUrl}
                    className="w-full h-10 px-3 rounded-lg bg-[#111114] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-xs text-[#F5F2EB] placeholder:text-[#6E685F]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#C8C2B8] mb-1.5">
                    {t.admin.category}
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, category: e.target.value as CategoryId }))
                    }
                    className="w-full h-11 px-3 rounded-lg bg-[#09090B] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F5F2EB]"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_LABELS[cat][lang]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#C8C2B8] mb-1.5">
                    {t.admin.sku}
                  </label>
                  <input
                    type="text"
                    value={form.sku}
                    onChange={(e) => setForm((p) => ({ ...p, sku: e.target.value }))}
                    placeholder="YD-LED-04"
                    className="w-full h-11 px-3 rounded-lg bg-[#09090B] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F5F2EB]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#C8C2B8] mb-1.5">
                    {t.admin.priceUsd} *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={form.price}
                    onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))}
                    placeholder="49.00"
                    className="w-full h-11 px-3 rounded-lg bg-[#09090B] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-sm font-mono-num text-[#F5F2EB]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#C8C2B8] mb-1.5">
                    {t.admin.comparePriceUsd}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={form.compareAtPrice}
                    onChange={(e) => setForm((p) => ({ ...p, compareAtPrice: e.target.value }))}
                    placeholder="65.00"
                    className="w-full h-11 px-3 rounded-lg bg-[#09090B] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-sm font-mono-num text-[#F5F2EB]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#C8C2B8] mb-1.5">
                  {t.admin.dimensions}
                </label>
                <input
                  type="text"
                  value={form.dimensions}
                  onChange={(e) => setForm((p) => ({ ...p, dimensions: e.target.value }))}
                  placeholder="45 × 45 cm · Set of 2"
                  className="w-full h-11 px-3 rounded-lg bg-[#09090B] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F5F2EB]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#C8C2B8] mb-1.5">
                    {t.admin.nameEn} *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.nameEn}
                    onChange={(e) => setForm((p) => ({ ...p, nameEn: e.target.value }))}
                    className="w-full h-11 px-3 rounded-lg bg-[#09090B] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F5F2EB]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#C8C2B8] mb-1.5">
                    {t.admin.nameSo} *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.nameSo}
                    onChange={(e) => setForm((p) => ({ ...p, nameSo: e.target.value }))}
                    className="w-full h-11 px-3 rounded-lg bg-[#09090B] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F5F2EB]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#C8C2B8] mb-1.5">
                    {t.admin.descEn}
                  </label>
                  <textarea
                    rows={3}
                    value={form.descriptionEn}
                    onChange={(e) => setForm((p) => ({ ...p, descriptionEn: e.target.value }))}
                    className="w-full p-3 rounded-lg bg-[#09090B] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F5F2EB] resize-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#C8C2B8] mb-1.5">
                    {t.admin.descSo}
                  </label>
                  <textarea
                    rows={3}
                    value={form.descriptionSo}
                    onChange={(e) => setForm((p) => ({ ...p, descriptionSo: e.target.value }))}
                    className="w-full p-3 rounded-lg bg-[#09090B] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F5F2EB] resize-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-1">
                <label className="inline-flex items-center gap-2.5 text-sm text-[#F5F2EB] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.inStock}
                    onChange={(e) => setForm((p) => ({ ...p, inStock: e.target.checked }))}
                    className="w-4 h-4 accent-[#D4AF37]"
                  />
                  <span>{t.admin.inStock}</span>
                </label>

                <label className="inline-flex items-center gap-2.5 text-sm text-[#F5F2EB] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) => setForm((p) => ({ ...p, featured: e.target.checked }))}
                    className="w-4 h-4 accent-[#D4AF37]"
                  />
                  <span>{t.admin.featured}</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="h-11 px-5 rounded-lg border border-white/15 text-sm text-[#C8C2B8] hover:text-[#F5F2EB]"
                >
                  {t.admin.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="h-11 px-6 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#09090B] font-semibold text-sm inline-flex items-center gap-2 transition-colors disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  <span>{saving ? t.admin.saving : t.admin.saveProduct}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
