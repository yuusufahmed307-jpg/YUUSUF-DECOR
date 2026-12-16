import { useEffect, useState } from 'react';
import { Check, MessageCircle, Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { CATEGORY_LABELS, TRANSLATIONS } from '../i18n.ts';
import type { Language, Product } from '../types.ts';
import { ProductImage } from './ProductImage.tsx';

interface ProductModalProps {
  product: Product | null;
  lang: Language;
  onClose: () => void;
  onAddToCart: (productId: string, quantity: number) => void;
}

export function ProductModal({ product, lang, onClose, onAddToCart }: ProductModalProps) {
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  useEffect(() => {
    setQuantity(1);
    setJustAdded(false);
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [product, onClose]);

  if (!product) return null;

  const t = TRANSLATIONS[lang];
  const title = lang === 'so' ? product.nameSo : product.nameEn;
  const description = lang === 'so' ? product.descriptionSo : product.descriptionEn;
  const categoryName = CATEGORY_LABELS[product.category]?.[lang] ?? product.category;

  const whatsappDirectText = encodeURIComponent(
    lang === 'so'
      ? `Salaan YUUSUF DECOR, waxaan rabaa faahfaahin ku saabsan: ${product.nameSo} (${product.sku}) - $${product.price.toFixed(2)}`
      : `Hello YUUSUF DECOR, I would like to inquire about: ${product.nameEn} (${product.sku}) - $${product.price.toFixed(2)}`,
  );
  const whatsappUrl = `https://wa.me/252613585506?text=${whatsappDirectText}`;

  const handleAdd = () => {
    if (!product.inStock) return;
    onAddToCart(product.id, quantity);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1400);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 sm:p-6 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-modal-title"
    >
      <div
        className="relative w-full max-w-4xl bg-[#111114] border border-[#D4AF37]/25 rounded-xl overflow-hidden shadow-2xl my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t.productModal.close}
          className="absolute top-4 right-4 z-10 w-10 h-10 rounded-lg bg-[#09090B]/85 border border-white/15 text-[#F5F2EB] hover:border-[#D4AF37] hover:text-[#D4AF37] flex items-center justify-center transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-2 items-stretch">
          <div className="bg-[#16161B] aspect-[4/3] lg:aspect-auto lg:min-h-[440px] relative overflow-hidden">
            <ProductImage
              src={product.imageUrl}
              alt={title}
              fallbackLabel={title}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs tracking-wider uppercase text-[#A89F91]">
                <span className="text-[#D4AF37] font-medium">{categoryName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">{product.sku}</span>
                <span aria-hidden="true">·</span>
                <span className={product.inStock ? 'text-emerald-400' : 'text-rose-400'}>
                  {product.inStock ? t.catalog.inStock : t.catalog.outOfStock}
                </span>
              </div>

              <h2
                id="pdp-modal-title"
                className="font-display text-2xl sm:text-3xl font-semibold text-[#F5F2EB] leading-tight"
              >
                {title}
              </h2>

              <div className="flex items-baseline gap-3">
                <span className="font-mono-num text-2xl font-medium text-[#E5C158]">
                  ${product.price.toFixed(2)} USD
                </span>
                {product.compareAtPrice && product.compareAtPrice > product.price && (
                  <span className="font-mono-num text-sm text-[#78716C] line-through">
                    ${product.compareAtPrice.toFixed(2)}
                  </span>
                )}
              </div>

              <p className="text-sm sm:text-[15px] text-[#C8C2B8] leading-relaxed">{description}</p>

              {product.dimensions && (
                <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs sm:text-sm">
                  <span className="text-[#A89F91]">{t.productModal.dimensions}</span>
                  <span className="text-[#F5F2EB] font-medium">{product.dimensions}</span>
                </div>
              )}
            </div>

            <div className="space-y-3 pt-4 border-t border-white/10">
              <div className="flex items-center justify-between">
                <span className="text-sm text-[#A89F91]">{t.productModal.quantity}</span>
                <div className="inline-flex items-center border border-white/15 rounded-lg bg-[#09090B]">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={!product.inStock || quantity <= 1}
                    className="w-10 h-10 flex items-center justify-center text-[#F5F2EB] hover:text-[#D4AF37] disabled:opacity-40 transition-colors"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center font-mono-num text-sm text-[#F5F2EB]">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                    disabled={!product.inStock}
                    className="w-10 h-10 flex items-center justify-center text-[#F5F2EB] hover:text-[#D4AF37] disabled:opacity-40 transition-colors"
                    aria-label="Increase quantity"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleAdd}
                  disabled={!product.inStock}
                  className="h-11 px-5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#09090B] font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  {justAdded ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>{t.catalog.addedFeedback}</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="w-4 h-4" />
                      <span>
                        {product.inStock ? t.productModal.addToCart : t.catalog.outOfStock}
                      </span>
                    </>
                  )}
                </button>

                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-11 px-5 rounded-lg border border-[#D4AF37]/40 hover:border-[#D4AF37] text-[#F5F2EB] hover:text-[#E5C158] font-medium text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 text-[#D4AF37]" />
                  <span>{t.productModal.askWhatsapp}</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
