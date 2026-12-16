import { ArrowRight } from 'lucide-react';
import { TRANSLATIONS } from '../i18n.ts';
import type { Language } from '../types.ts';

interface AboutViewProps {
  lang: Language;
  onBrowseCatalog: () => void;
}

export function AboutView({ lang, onBrowseCatalog }: AboutViewProps) {
  const t = TRANSLATIONS[lang];

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        <div className="lg:col-span-7 space-y-6">
          <p className="text-xs tracking-[0.2em] uppercase text-[#D4AF37] font-medium">
            {t.about.eyebrow}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#F5F2EB] leading-[1.1] [text-wrap:balance]">
            {t.about.title}
          </h1>
          <p className="text-base sm:text-lg text-[#C8C2B8] leading-relaxed max-w-2xl">
            {t.about.lead}
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={onBrowseCatalog}
              className="h-11 px-6 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#09090B] font-semibold text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <span>{t.about.browseButton}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-xl bg-[#070709] border border-[#D4AF37]/25 p-8 flex items-center justify-center">
            <img
              src="/assets/aistudio/file_000000009720821086676f6ac1e81fd3_7797571c.png"
              alt="YUUSUF DECOR Official Gold Brand Emblem"
              className="w-full max-w-[300px] aspect-square object-contain"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 pt-6 border-t border-white/10">
        {t.about.sections.map((sec, idx) => (
          <div
            key={sec.title}
            className="p-6 sm:p-7 rounded-xl bg-[#111114] border border-white/10 space-y-3"
          >
            <p className="font-mono-num text-xs text-[#D4AF37]">0{idx + 1}.</p>
            <h2 className="font-display text-2xl font-semibold text-[#F5F2EB]">{sec.title}</h2>
            <p className="text-sm text-[#B8B2A7] leading-relaxed">{sec.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
