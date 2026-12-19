import { ArrowRight, Check, X } from 'lucide-react';
import { useEffect } from 'react';
import type { Locale, ServiceItem } from '../types.ts';

interface ServiceDetailModalProps {
  service: ServiceItem | null;
  locale: Locale;
  onClose: () => void;
  onConsultService: (service: ServiceItem) => void;
}

export function ServiceDetailModal({
  service,
  locale,
  onClose,
  onConsultService,
}: ServiceDetailModalProps) {
  useEffect(() => {
    if (!service) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [service, onClose]);

  if (!service) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1116]/75 p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl bg-[#FAF8F4] dark:bg-[#111318] text-[#0E1116] dark:text-[#FAF8F4] border border-black/15 dark:border-white/15 grid grid-cols-1 md:grid-cols-12 overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="md:col-span-5 relative min-h-[250px] md:min-h-[450px] bg-neutral-200 dark:bg-neutral-900">
          <img
            src={service.image}
            alt={service.title[locale]}
            className="w-full h-full object-cover"
          />
          <div className="absolute top-4 left-4 px-3 py-1 bg-[#FAF8F4] text-[#0E1116] border border-black/10 font-mono text-[10px] font-semibold tracking-[0.18em]">
            {service.code} / SERVICE
          </div>
        </div>

        <div className="md:col-span-7 p-6 sm:p-9 flex flex-col justify-between gap-6 relative bg-white dark:bg-[#111318]">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-4 right-4 w-9 h-9 flex items-center justify-center border border-black/12 dark:border-white/15 text-[#4A5260] dark:text-neutral-300 hover:border-[#D4551A] hover:text-[#D4551A] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="space-y-5 pr-10">
            <div>
              <div className="font-mono text-[10px] font-semibold tracking-[0.2em] text-[#D4551A] uppercase mb-1.5">
                {locale === 'vi' ? 'HỒ SƠ DỊCH VỤ CHUYÊN MÔN' : 'SPECIALIZED DOSSIER'}
              </div>
              <h2 className="font-serif text-2xl sm:text-[2rem] font-semibold tracking-[-0.015em] leading-[1.15]">
                {service.title[locale]}
              </h2>
              <p className="mt-2.5 text-[13px] leading-relaxed text-[#4A5260] dark:text-neutral-400">
                {service.shortDesc[locale]}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-5 border-t border-black/10 dark:border-white/10">
              <div>
                <h3 className="font-mono text-[10px] font-semibold tracking-[0.2em] text-[#D4551A] uppercase mb-3">
                  {locale === 'vi' ? 'HẠNG MỤC TRIỂN KHAI' : 'SCOPE OF WORK'}
                </h3>
                <ul className="space-y-2.5">
                  {service.scope[locale].map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-xs text-[#2B313B] dark:text-neutral-300 leading-relaxed">
                      <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#D4551A] shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="font-mono text-[10px] font-semibold tracking-[0.2em] text-[#D4551A] uppercase mb-3">
                  {locale === 'vi' ? 'HỒ SƠ BÀN GIAO' : 'DELIVERABLES'}
                </h3>
                <ul className="space-y-2.5">
                  {service.deliverables[locale].map((item) => (
                    <li key={item} className="flex items-start gap-2 text-xs text-[#2B313B] dark:text-neutral-300 leading-relaxed">
                      <Check className="w-3.5 h-3.5 text-[#D4551A] mt-0.5 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="pt-5 border-t border-black/10 dark:border-white/10">
            <button
              type="button"
              onClick={() => {
                onConsultService(service);
                onClose();
              }}
              className="hinge-btn-primary inline-flex items-center gap-2.5 px-6 py-3.5 font-mono text-[11px] font-semibold tracking-[0.16em] uppercase cursor-pointer"
            >
              <span>
                {locale === 'vi'
                  ? 'YÊU CẦU TƯ VẤN DỊCH VỤ NÀY'
                  : 'REQUEST THIS SERVICE'}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
