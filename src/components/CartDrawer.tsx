import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { TRANSLATIONS } from '../i18n.ts';
import type { CartItem, Language, Order, Product } from '../types.ts';
import { ProductImage } from './ProductImage.tsx';

interface CartDrawerProps {
  open: boolean;
  lang: Language;
  items: CartItem[];
  products: Product[];
  onClose: () => void;
  onUpdateQty: (productId: string, quantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
}

type DrawerStep = 'bag' | 'checkout' | 'confirmed';

export function CartDrawer({
  open,
  lang,
  items,
  products,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
}: CartDrawerProps) {
  const t = TRANSLATIONS[lang];
  const [step, setStep] = useState<DrawerStep>('bag');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [city, setCity] = useState('Mogadishu');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  useEffect(() => {
    if (open && step === 'confirmed' && items.length > 0) {
      setStep('bag');
      setConfirmedOrder(null);
    }
  }, [open, items.length, step]);

  if (!open) return null;

  const resolvedItems = items
    .map((ci) => {
      const product = products.find((p) => p.id === ci.productId);
      if (!product) return null;
      return { cartItem: ci, product };
    })
    .filter((entry): entry is { cartItem: CartItem; product: Product } => entry !== null);

  const subtotal = resolvedItems.reduce(
    (sum, { cartItem, product }) => sum + product.price * cartItem.quantity,
    0,
  );

  const handleCheckoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!customerName.trim() || !customerPhone.trim() || !city.trim() || !address.trim()) {
      setErrorMsg(
        lang === 'so'
          ? 'Fadlan buuxi magaca, taleefanka, magaalada, iyo cinwaanka.'
          : 'Please complete your name, phone, city, and address.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          city: city.trim(),
          address: address.trim(),
          notes: notes.trim(),
          language: lang,
          items: resolvedItems.map(({ cartItem, product }) => ({
            productId: product.id,
            quantity: cartItem.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Order failed');
      }
      setConfirmedOrder(data.order as Order);
      onClearCart();
      setStep('confirmed');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit order.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopySummary = async () => {
    if (!confirmedOrder) return;
    const isSo = lang === 'so';
    const lines = [
      `YUUSUF DECOR (${confirmedOrder.orderCode})`,
      ...confirmedOrder.items.map(
        (i) => `${i.quantity}x ${isSo ? i.nameSo : i.nameEn} - $${(i.price * i.quantity).toFixed(2)}`,
      ),
      `${isSo ? 'Wadarta' : 'Total'}: $${confirmedOrder.subtotal.toFixed(2)} USD`,
      `${confirmedOrder.customerName} · ${confirmedOrder.customerPhone}`,
      `${confirmedOrder.city}, ${confirmedOrder.address}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be restricted in some preview iframes
    }
  };

  const handleResetAndClose = () => {
    setStep('bag');
    setConfirmedOrder(null);
    setErrorMsg('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm"
      onClick={handleResetAndClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.cart.title}
    >
      <div
        className="w-full max-w-md bg-[#0E0E11] border-l border-[#D4AF37]/20 h-full flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setStep('bag');
                }}
                className="w-9 h-9 rounded-lg border border-white/10 flex items-center justify-center text-[#A89F91] hover:text-[#F5F2EB] hover:border-[#D4AF37]/40 transition-colors"
                aria-label={t.cart.backToCart}
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <h2 className="font-display text-2xl font-semibold text-[#F5F2EB]">
              {step === 'bag'
                ? t.cart.title
                : step === 'checkout'
                  ? t.cart.checkoutTitle
                  : t.cart.orderConfirmedTitle}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleResetAndClose}
            aria-label={t.productModal.close}
            className="w-10 h-10 rounded-lg border border-white/10 text-[#A89F91] hover:text-[#F5F2EB] hover:border-[#D4AF37]/40 flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {step === 'confirmed' && confirmedOrder ? (
            <div className="space-y-6">
              <div className="p-5 rounded-xl bg-[#141418] border border-[#D4AF37]/30 space-y-3">
                <div className="flex items-center gap-2 text-[#E5C158] text-xs uppercase tracking-wider font-medium">
                  <Check className="w-4 h-4" />
                  <span>{t.cart.orderCodeLabel}</span>
                </div>
                <p className="font-mono-num text-2xl font-semibold text-[#F5F2EB]">
                  {confirmedOrder.orderCode}
                </p>
                <p className="text-sm text-[#C8C2B8] leading-relaxed">
                  {t.cart.orderConfirmedSubtitle}
                </p>
              </div>

              <div className="space-y-3 border-t border-white/10 pt-4">
                {confirmedOrder.items.map((item) => (
                  <div
                    key={`${item.productId}-${item.sku}`}
                    className="flex items-center justify-between text-sm gap-3"
                  >
                    <span className="text-[#E6E1D8] truncate">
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
                    ${confirmedOrder.subtotal.toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <a
                  href={confirmedOrder.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-12 px-5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#09090B] font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{t.cart.openWhatsapp}</span>
                </a>

                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="w-full h-11 px-4 rounded-lg border border-white/15 hover:border-[#D4AF37]/50 text-[#F5F2EB] text-sm font-medium flex items-center justify-center gap-2 transition-colors"
                >
                  {copied ? <Check className="w-4 h-4 text-[#D4AF37]" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? t.cart.copiedMessage : t.cart.copyMessage}</span>
                </button>

                <button
                  type="button"
                  onClick={handleResetAndClose}
                  className="w-full h-10 text-xs text-[#A89F91] hover:text-[#F5F2EB] transition-colors"
                >
                  {t.cart.done}
                </button>
              </div>
            </div>
          ) : step === 'checkout' ? (
            <form id="whatsapp-checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-lg bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs">
                  {errorMsg}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#C8C2B8] mb-1.5">
                  {t.cart.customerName} *
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={t.cart.namePlaceholder}
                  className="w-full h-11 px-3.5 rounded-lg bg-[#16161B] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F5F2EB] placeholder:text-[#6E685F]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#C8C2B8] mb-1.5">
                  {t.cart.customerPhone} *
                </label>
                <input
                  type="tel"
                  required
                  maxLength={40}
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder={t.cart.phonePlaceholder}
                  className="w-full h-11 px-3.5 rounded-lg bg-[#16161B] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F5F2EB] placeholder:text-[#6E685F]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#C8C2B8] mb-1.5">
                  {t.cart.city} *
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder={t.cart.cityPlaceholder}
                  className="w-full h-11 px-3.5 rounded-lg bg-[#16161B] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F5F2EB] placeholder:text-[#6E685F]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#C8C2B8] mb-1.5">
                  {t.cart.address} *
                </label>
                <input
                  type="text"
                  required
                  maxLength={250}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={t.cart.addressPlaceholder}
                  className="w-full h-11 px-3.5 rounded-lg bg-[#16161B] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F5F2EB] placeholder:text-[#6E685F]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#C8C2B8] mb-1.5">
                  {t.cart.notes}
                </label>
                <textarea
                  rows={3}
                  maxLength={400}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t.cart.notesPlaceholder}
                  className="w-full p-3.5 rounded-lg bg-[#16161B] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F5F2EB] placeholder:text-[#6E685F] resize-none"
                />
              </div>
            </form>
          ) : resolvedItems.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16 space-y-4">
              <div className="w-14 h-14 rounded-full bg-[#16161B] border border-[#D4AF37]/25 flex items-center justify-center text-[#D4AF37]">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <div className="space-y-1 max-w-xs">
                <p className="font-display text-xl text-[#F5F2EB]">{t.cart.emptyTitle}</p>
                <p className="text-sm text-[#A89F91]">{t.cart.emptyBody}</p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {resolvedItems.map(({ cartItem, product }) => {
                const title = lang === 'so' ? product.nameSo : product.nameEn;
                return (
                  <div
                    key={product.id}
                    className="flex gap-4 pb-4 border-b border-white/10"
                  >
                    <div className="w-20 h-20 rounded-lg overflow-hidden bg-[#16161B] shrink-0">
                      <ProductImage
                        src={product.imageUrl}
                        alt={title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-medium text-[#F5F2EB] line-clamp-2">{title}</h3>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(product.id)}
                          aria-label={t.cart.remove}
                          className="text-[#78716C] hover:text-rose-400 p-1 transition-colors shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between pt-2">
                        <div className="inline-flex items-center border border-white/15 rounded-md bg-[#16161B]">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(product.id, cartItem.quantity - 1)}
                            className="w-8 h-8 flex items-center justify-center text-[#C8C2B8] hover:text-[#D4AF37]"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-8 text-center font-mono-num text-xs text-[#F5F2EB]">
                            {cartItem.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(product.id, cartItem.quantity + 1)}
                            className="w-8 h-8 flex items-center justify-center text-[#C8C2B8] hover:text-[#D4AF37]"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <span className="font-mono-num text-sm font-medium text-[#E5C158]">
                          ${(product.price * cartItem.quantity).toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {step !== 'confirmed' && resolvedItems.length > 0 && (
          <div className="p-6 border-t border-white/10 bg-[#111114] space-y-4">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-sm text-[#A89F91]">{t.cart.subtotal}</span>
                <span className="font-mono-num text-xl font-semibold text-[#E5C158]">
                  ${subtotal.toFixed(2)}
                </span>
              </div>
              <p className="text-xs text-[#78716C]">{t.cart.deliveryNote}</p>
            </div>

            {step === 'bag' ? (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setStep('checkout')}
                  className="w-full h-12 px-5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#09090B] font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{t.cart.proceedCheckout}</span>
                </button>
                <button
                  type="button"
                  onClick={onClearCart}
                  className="w-full h-9 text-xs text-[#A89F91] hover:text-[#F5F2EB] transition-colors"
                >
                  {t.cart.clearCart}
                </button>
              </div>
            ) : (
              <button
                type="submit"
                form="whatsapp-checkout-form"
                disabled={submitting}
                className="w-full h-12 px-5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#09090B] font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{submitting ? t.cart.submitting : t.cart.submitOrder}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
