import { Download, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';
import type { Locale } from '../types.ts';

export function PWAInstallButton({ locale }: { locale: Locale }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium border border-black/15 dark:border-white/20 text-[#141517] dark:text-[#F2F2EF] hover:bg-black/5 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" />
        <span>{locale === 'vi' ? 'Cài ứng dụng' : locale === 'ja' ? 'アプリ追加' : 'Install App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium border border-black/15 dark:border-white/20 text-[#141517] dark:text-[#F2F2EF] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{locale === 'vi' ? 'Thêm vào MH chính' : 'Install iOS'}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setShowIOSGuide(false)}>
            <div className="w-full max-w-sm bg-white dark:bg-[#141619] border border-black/15 dark:border-white/15 p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-serif text-xl font-medium">
                  {locale === 'vi' ? 'Cài trên iPhone / iPad' : 'Install on iPhone / iPad'}
                </h3>
                <button type="button" onClick={() => setShowIOSGuide(false)} className="p-1 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                {locale === 'vi'
                  ? '1. Chạm biểu tượng Chia sẻ trên thanh Safari.\n2. Chọn "Thêm vào Màn hình chính".'
                  : '1. Tap the Share button in Safari.\n2. Select "Add to Home Screen".'}
              </p>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
