import { ArrowDownRight, ArrowUpRight, Download, Plus, Printer, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Locale, MaterialItem } from '../types.ts';
import { exportCsv } from '../utils/cadExport.ts';
import { formatMoney } from '../utils/i18n.ts';

interface MaterialsHubProps {
  materials: MaterialItem[];
  locale: Locale;
  onRefreshPrices: () => Promise<void>;
  onTrackEvent: (type: string, label: string) => void;
}

interface QuoteLine {
  materialId: string;
  areaSqm: number;
}

const CATEGORIES: Array<{ id: 'all' | MaterialItem['category']; vi: string; en: string; ja: string }> = [
  { id: 'all', vi: 'Tất cả', en: 'All', ja: 'すべて' },
  { id: 'stone', vi: 'Đá tự nhiên', en: 'Stone', ja: '石材' },
  { id: 'timber', vi: 'Gỗ kỹ thuật', en: 'Timber', ja: '木材' },
  { id: 'glazing', vi: 'Kính mặt dựng', en: 'Glazing', ja: 'ガラス' },
  { id: 'metal', vi: 'Kim loại PVD', en: 'Metal', ja: '金属' },
  { id: 'concrete', vi: 'Vi xi măng', en: 'Concrete', ja: 'コンクリート' },
  { id: 'acoustic', vi: 'Tiêu âm', en: 'Acoustic', ja: '吸音材' },
];

export function MaterialsHub({
  materials,
  locale,
  onRefreshPrices,
  onTrackEvent,
}: MaterialsHubProps) {
  const [category, setCategory] = useState<'all' | MaterialItem['category']>('all');
  const [query, setQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [focusedMatId, setFocusedMatId] = useState<string>(materials[0]?.id ?? '');
  const [quoteLines, setQuoteLines] = useState<QuoteLine[]>([
    { materialId: 'mat-travertine', areaSqm: 120 },
    { materialId: 'mat-walnut', areaSqm: 85 },
    { materialId: 'mat-lowe', areaSqm: 48 },
  ]);
  const [wastagePct, setWastagePct] = useState(8);
  const [aiAdvice, setAiAdvice] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return materials.filter((m) => {
      if (category !== 'all' && m.category !== category) return false;
      if (!q) return true;
      return (
        m.name[locale].toLowerCase().includes(q) ||
        m.supplier.toLowerCase().includes(q) ||
        m.code.toLowerCase().includes(q)
      );
    });
  }, [materials, category, query, locale]);

  const focusedMat = materials.find((m) => m.id === focusedMatId) ?? materials[0];

  const quoteSummary = useMemo(() => {
    const items = quoteLines
      .map((line) => {
        const mat = materials.find((m) => m.id === line.materialId);
        if (!mat) return null;
        const effectiveArea = line.areaSqm * (1 + wastagePct / 100);
        const subtotal = effectiveArea * mat.priceVnd;
        return { ...line, mat, effectiveArea, subtotal };
      })
      .filter(Boolean) as { materialId: string; areaSqm: number; mat: MaterialItem; effectiveArea: number; subtotal: number }[];
    const materialTotal = items.reduce((s, x) => s + x.subtotal, 0);
    const laborEstimate = materialTotal * 0.22;
    const vat = (materialTotal + laborEstimate) * 0.08;
    return { items, materialTotal, laborEstimate, vat, grandTotal: materialTotal + laborEstimate + vat };
  }, [quoteLines, materials, wastagePct]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshPrices();
    } finally {
      setRefreshing(false);
    }
  };

  const addToQuote = (id: string) => {
    setQuoteLines((prev) => {
      if (prev.some((l) => l.materialId === id)) return prev;
      return [...prev, { materialId: id, areaSqm: 40 }];
    });
  };

  const handleExportBom = () => {
    exportCsv(
      `CUBIC_Material_Quotation_${new Date().toISOString().slice(0, 10)}.csv`,
      ['Code', 'Material', 'Supplier', 'Unit', 'Base Area (m2)', 'With Wastage (m2)', 'Unit Price (VND)', 'Subtotal (VND)'],
      quoteSummary.items.map((x) => [
        x.mat.code,
        x.mat.name[locale],
        x.mat.supplier,
        x.mat.unit,
        x.areaSqm,
        Number(x.effectiveArea.toFixed(1)),
        x.mat.priceVnd,
        Math.round(x.subtotal),
      ]),
    );
    onTrackEvent('quote_generated', `BOM CSV (${quoteSummary.items.length} items)`);
  };

  const handleAskAiAdvice = async () => {
    setAiLoading(true);
    setAiError('');
    try {
      const res = await fetch('/api/ai/material-advice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          selectedMaterials: quoteSummary.items.map((i) => `${i.mat.name.en} (${i.mat.supplier})`),
          areaSqm: quoteSummary.items.reduce((s, i) => s + i.areaSqm, 0),
          locale,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI service unavailable.');
      setAiAdvice(data.advice);
      onTrackEvent('ai_concept', 'Material Advisory');
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : 'Unable to fetch material advice.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-black/10 dark:border-white/10">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#141517] dark:text-[#F2F2EF]">
            {locale === 'vi'
              ? 'Thư viện Vật liệu & Báo giá Thời gian thực'
              : locale === 'ja'
              ? '建材ライブラリ・リアルタイム見積'
              : 'Smart Material Library & Live Pricing'}
          </h1>
          <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400 max-w-2xl">
            {locale === 'vi'
              ? 'Cập nhật đơn giá từ nhà cung cấp uy tín (Vicostone, An Cường, EuroWindow, Häfele, Secoin, Đồng Tâm) và lập dự toán khối lượng tức thì.'
              : 'Live supplier index from Vicostone, An Cuong, EuroWindow, Hafele, Secoin, and Dong Tam with instant BOM costing.'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#141517] dark:bg-[#F2F2EF] text-white dark:text-[#141517] hover:opacity-90 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>{locale === 'vi' ? 'Cập nhật giá thị trường' : 'Refresh Live Index'}</span>
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-black/5 dark:bg-white/6">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === c.id
                  ? 'bg-white dark:bg-[#141619] text-[#141517] dark:text-[#F2F2EF] shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-[#141517] dark:hover:text-[#F2F2EF]'
              }`}
            >
              {c[locale]}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={locale === 'vi' ? 'Tìm mã hoặc nhà cung cấp...' : 'Filter material or supplier...'}
          className="px-3.5 py-2 text-xs bg-white dark:bg-[#141619] border border-black/15 dark:border-white/15 sm:w-64"
        />
      </div>

      {/* Main Split: Catalog Table + Trend Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 border border-black/10 dark:border-white/10 bg-white dark:bg-[#141619] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-black/10 dark:border-white/10 text-[11px] text-neutral-500 dark:text-neutral-400 font-medium">
                <th className="py-3 px-4">{locale === 'vi' ? 'Vật liệu' : 'Material'}</th>
                <th className="py-3 px-4">{locale === 'vi' ? 'Nhà cung cấp' : 'Supplier'}</th>
                <th className="py-3 px-4 text-right">{locale === 'vi' ? 'Đơn giá / m²' : 'Unit Price'}</th>
                <th className="py-3 px-4 text-right">{locale === 'vi' ? 'Biến động' : 'Trend'}</th>
                <th className="py-3 px-4 text-right">{locale === 'vi' ? 'Giao hàng' : 'Lead'}</th>
                <th className="py-3 px-4 text-right" />
              </tr>
            </thead>
            <tbody className="divide-y divide-black/6 dark:divide-white/6 text-sm">
              {filtered.map((mat) => {
                const isSelected = focusedMat?.id === mat.id;
                const isDown = mat.deltaPct < 0;
                return (
                  <tr
                    key={mat.id}
                    onClick={() => setFocusedMatId(mat.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#F6F5F2] dark:bg-white/6' : 'hover:bg-[#F6F5F2]/60 dark:hover:bg-white/4'
                    }`}
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <span
                          className="w-7 h-7 border border-black/15 shrink-0"
                          style={{ backgroundColor: mat.swatchHex }}
                        />
                        <div>
                          <div className="font-medium text-[#141517] dark:text-[#F2F2EF]">
                            {mat.name[locale]}
                          </div>
                          <div className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
                            {mat.code} · {mat.origin}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-neutral-600 dark:text-neutral-300">
                      <div>{mat.supplier}</div>
                      <div className="text-[11px] text-neutral-400">{mat.sustainability}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-[#141517] dark:text-[#F2F2EF] whitespace-nowrap">
                      {formatMoney(mat.priceVnd, locale)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-0.5 ${
                          isDown ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {isDown ? <ArrowDownRight className="w-3.5 h-3.5" /> : <ArrowUpRight className="w-3.5 h-3.5" />}
                        {Math.abs(mat.deltaPct).toFixed(1)}%
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                      {mat.leadTimeDays}d
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          addToQuote(mat.id);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium border border-black/15 dark:border-white/20 hover:bg-[#141517] hover:text-white dark:hover:bg-[#F2F2EF] dark:hover:text-[#141517] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>{locale === 'vi' ? 'Báo giá' : 'Add'}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Focused Material 6-Month Trend */}
        {focusedMat && (
          <div className="lg:col-span-4 border border-black/10 dark:border-white/10 bg-white dark:bg-[#141619] p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div
                className="w-12 h-12 border border-black/15 shrink-0"
                style={{ backgroundColor: focusedMat.swatchHex }}
              />
              <div className="min-w-0">
                <div className="font-mono text-[11px] text-[#9A6E3A] dark:text-[#C89B63]">{focusedMat.code}</div>
                <div className="text-base font-semibold text-[#141517] dark:text-[#F2F2EF]">
                  {focusedMat.name[locale]}
                </div>
                <div className="text-xs text-neutral-500 dark:text-neutral-400">
                  {focusedMat.supplier} · {focusedMat.origin}
                </div>
              </div>
            </div>

            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={focusedMat.history}>
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="#888" />
                  <YAxis
                    hide
                    domain={['dataMin - 150000', 'dataMax + 150000']}
                  />
                  <Tooltip
                    formatter={(val) => [formatMoney(Number(val ?? 0), locale), 'Price / m²']}
                    contentStyle={{
                      backgroundColor: '#141517',
                      border: '1px solid rgba(255,255,255,0.12)',
                      color: '#fff',
                      fontSize: 12,
                    }}
                  />
                  <Line type="monotone" dataKey="price" stroke="#9A6E3A" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-black/8 dark:border-white/8 text-xs">
              <div>
                <div className="text-neutral-500">{locale === 'vi' ? 'Cập nhật gần nhất' : 'Last Updated'}</div>
                <div className="font-mono mt-0.5">{new Date(focusedMat.updatedAt).toLocaleTimeString()}</div>
              </div>
              <div>
                <div className="text-neutral-500">{locale === 'vi' ? 'Độ nhám PBR' : 'PBR Roughness'}</div>
                <div className="font-mono mt-0.5">{focusedMat.roughness.toFixed(2)}</div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Interactive Quotation & BOM Calculator */}
      <div className="border border-black/10 dark:border-white/10 bg-white dark:bg-[#141619] p-5 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-black/10 dark:border-white/10">
          <div>
            <h2 className="font-serif text-2xl font-medium text-[#141517] dark:text-[#F2F2EF]">
              {locale === 'vi' ? 'Dự toán vật liệu & Báo giá nhanh' : locale === 'ja' ? '建材見積シミュレーター' : 'Interactive Quotation & BOM Builder'}
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              {locale === 'vi' ? 'Đã bao gồm hao hụt thi công, nhân công hoàn thiện tham chiếu và thuế VAT 8%.' : 'Includes wastage allowance, reference installation labor (22%), and 8% VAT.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleAskAiAdvice}
              disabled={aiLoading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#9A6E3A] text-[#9A6E3A] dark:text-[#C89B63] hover:bg-[#9A6E3A]/10 whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{aiLoading ? (locale === 'vi' ? 'Đang phân tích...' : 'Analyzing...') : (locale === 'vi' ? 'AI tối ưu vật liệu' : 'AI Spec Review')}</span>
            </button>
            <button
              type="button"
              onClick={handleExportBom}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#141517] dark:bg-[#F2F2EF] text-white dark:text-[#141517] whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV BOM</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-black/15 dark:border-white/20 whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>PDF</span>
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          {quoteSummary.items.map((item) => (
            <div
              key={item.materialId}
              className="grid grid-cols-12 gap-3 items-center py-2.5 border-b border-black/6 dark:border-white/6 text-sm"
            >
              <div className="col-span-12 sm:col-span-5 flex items-center gap-2.5 min-w-0">
                <span className="w-5 h-5 border border-black/15 shrink-0" style={{ backgroundColor: item.mat.swatchHex }} />
                <span className="truncate font-medium">{item.mat.name[locale]}</span>
              </div>
              <div className="col-span-5 sm:col-span-3 flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={50000}
                  value={item.areaSqm}
                  onChange={(e) => {
                    const next = Math.max(1, Number(e.target.value) || 1);
                    setQuoteLines((prev) =>
                      prev.map((l) => (l.materialId === item.materialId ? { ...l, areaSqm: next } : l)),
                    );
                  }}
                  className="w-20 px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#F6F5F2] dark:bg-[#0C0D0F] border border-black/15 dark:border-white/15"
                />
                <span className="text-xs text-neutral-500">m²</span>
              </div>
              <div className="col-span-5 sm:col-span-3 text-right font-mono text-xs tabular-nums">
                {formatMoney(item.subtotal, locale)}
              </div>
              <div className="col-span-2 sm:col-span-1 text-right">
                <button
                  type="button"
                  onClick={() => setQuoteLines((prev) => prev.filter((l) => l.materialId !== item.materialId))}
                  className="p-1.5 text-neutral-400 hover:text-red-600 cursor-pointer"
                  aria-label="Remove item"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pt-2">
          <label className="flex items-center gap-3 text-xs text-neutral-600 dark:text-neutral-400">
            <span>{locale === 'vi' ? 'Hệ số hao hụt thi công' : 'Wastage Allowance'}</span>
            <input
              type="range"
              min={0}
              max={20}
              value={wastagePct}
              onChange={(e) => setWastagePct(Number(e.target.value))}
              className="w-28 accent-[#9A6E3A]"
            />
            <span className="font-mono tabular-nums font-semibold text-[#141517] dark:text-[#F2F2EF]">{wastagePct}%</span>
          </label>

          <div className="w-full md:w-80 space-y-1.5 text-sm">
            <div className="flex justify-between text-xs text-neutral-500">
              <span>{locale === 'vi' ? 'Chi phí vật liệu' : 'Materials Subtotal'}</span>
              <span className="font-mono tabular-nums">{formatMoney(quoteSummary.materialTotal, locale)}</span>
            </div>
            <div className="flex justify-between text-xs text-neutral-500">
              <span>{locale === 'vi' ? 'Nhân công lắp đặt (22%)' : 'Installation Labor (22%)'}</span>
              <span className="font-mono tabular-nums">{formatMoney(quoteSummary.laborEstimate, locale)}</span>
            </div>
            <div className="flex justify-between text-xs text-neutral-500">
              <span>VAT (8%)</span>
              <span className="font-mono tabular-nums">{formatMoney(quoteSummary.vat, locale)}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-black/15 dark:border-white/15 font-semibold">
              <span>{locale === 'vi' ? 'Tổng dự toán tham chiếu' : 'Estimated Total'}</span>
              <span className="font-mono tabular-nums text-[#9A6E3A] dark:text-[#C89B63]">
                {formatMoney(quoteSummary.grandTotal, locale)}
              </span>
            </div>
          </div>
        </div>

        {aiError && (
          <div className="p-3.5 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900">
            {aiError}
          </div>
        )}
        {aiAdvice && (
          <div className="p-4 bg-[#F6F5F2] dark:bg-[#0C0D0F] border border-black/10 dark:border-white/10 text-sm whitespace-pre-wrap leading-relaxed text-neutral-700 dark:text-neutral-200">
            <div className="text-xs font-medium text-[#9A6E3A] dark:text-[#C89B63] mb-1.5">
              {locale === 'vi' ? 'Nhận định kỹ thuật từ AI Advisor' : 'AI Material Specification Advisory'}
            </div>
            {aiAdvice}
          </div>
        )}
      </div>
    </div>
  );
}
