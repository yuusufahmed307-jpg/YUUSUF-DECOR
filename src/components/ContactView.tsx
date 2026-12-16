import { useState } from 'react';
import { Clock, DollarSign, MessageCircle, Truck } from 'lucide-react';
import { CATEGORY_LABELS, TRANSLATIONS } from '../i18n.ts';
import type { CategoryId, Language } from '../types.ts';

interface ContactViewProps {
  lang: Language;
}

export function ContactView({ lang }: ContactViewProps) {
  const t = TRANSLATIONS[lang];
  const [name, setName] = useState('');
  const [topic, setTopic] = useState<string>('led-lights');
  const [message, setMessage] = useState('');

  const selectedTopicLabel =
    CATEGORY_LABELS[topic as CategoryId]?.[lang] ?? topic;

  const composedText = encodeURIComponent(
    lang === 'so'
      ? `Salaan YUUSUF DECOR,\nMagacaygu waa: ${name || 'Macmiil'}\nQaybta: ${selectedTopicLabel}\nFariinta: ${message || 'Waxaan rabaa macluumaad dheeraad ah.'}`
      : `Hello YUUSUF DECOR,\nName: ${name || 'Customer'}\nTopic: ${selectedTopicLabel}\nMessage: ${message || 'I would like to inquire about your luxury decor collection.'}`,
  );

  const whatsappHref = `https://wa.me/252613585506?text=${composedText}`;

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-12">
      <div className="max-w-2xl space-y-4">
        <p className="text-xs tracking-[0.2em] uppercase text-[#D4AF37] font-medium">
          {t.contact.eyebrow}
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#F5F2EB] leading-tight [text-wrap:balance]">
          {t.contact.title}
        </h1>
        <p className="text-base text-[#C8C2B8] leading-relaxed">{t.contact.lead}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div className="p-6 rounded-xl bg-[#111114] border border-[#D4AF37]/30 space-y-4">
            <div className="flex items-center gap-3 text-[#D4AF37]">
              <MessageCircle className="w-5 h-5" />
              <h2 className="font-display text-2xl font-semibold text-[#F5F2EB]">
                {t.contact.whatsappCardTitle}
              </h2>
            </div>
            <p className="font-mono-num text-xl text-[#E5C158] font-medium">
              {t.contact.whatsappNumber}
            </p>
            <div className="flex items-center gap-2 text-xs text-[#A89F91]">
              <Clock className="w-4 h-4 text-[#D4AF37]" />
              <span>{t.contact.whatsappHours}</span>
            </div>
            <a
              href="https://wa.me/252613585506"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full h-11 px-5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#09090B] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{t.contact.chatNow}</span>
            </a>
          </div>

          <div className="p-6 rounded-xl bg-[#111114] border border-white/10 space-y-2">
            <div className="flex items-center gap-2.5 text-[#F5F2EB] font-medium text-sm">
              <Truck className="w-4 h-4 text-[#D4AF37]" />
              <span>{t.contact.deliveryTitle}</span>
            </div>
            <p className="text-sm text-[#A89F91] leading-relaxed">{t.contact.deliveryBody}</p>
          </div>

          <div className="p-6 rounded-xl bg-[#111114] border border-white/10 space-y-2">
            <div className="flex items-center gap-2.5 text-[#F5F2EB] font-medium text-sm">
              <DollarSign className="w-4 h-4 text-[#D4AF37]" />
              <span>{t.contact.currencyTitle}</span>
            </div>
            <p className="text-sm text-[#A89F91] leading-relaxed">{t.contact.currencyBody}</p>
          </div>
        </div>

        <div className="lg:col-span-7 p-6 sm:p-8 rounded-xl bg-[#111114] border border-white/10 space-y-6">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F5F2EB]">
            {t.contact.formTitle}
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#C8C2B8] mb-1.5">
                {t.contact.formName}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.cart.namePlaceholder}
                className="w-full h-11 px-3.5 rounded-lg bg-[#09090B] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F5F2EB] placeholder:text-[#6E685F]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C8C2B8] mb-1.5">
                {t.contact.formTopic}
              </label>
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg bg-[#09090B] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F5F2EB]"
              >
                {(Object.keys(CATEGORY_LABELS) as CategoryId[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat][lang]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C8C2B8] mb-1.5">
                {t.contact.formMessage}
              </label>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={
                  lang === 'so'
                    ? 'Qor su’aashaada ama alaabta aad raadineyso...'
                    : 'Tell us about your room, desired lighting, or custom order...'
                }
                className="w-full p-3.5 rounded-lg bg-[#09090B] border border-white/15 focus:border-[#D4AF37] focus:outline-none text-sm text-[#F5F2EB] placeholder:text-[#6E685F] resize-none"
              />
            </div>

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="h-12 px-6 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#09090B] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{t.contact.formSubmit}</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
