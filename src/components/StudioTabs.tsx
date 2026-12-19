import {
  ArrowRight,
  ArrowUpRight,
  Box,
  Check,
  ChevronDown,
  LayoutGrid,
  List,
  MapPin,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { INITIAL_PROCESS_STEPS, INITIAL_SERVICES } from '../data/seed.ts';
import { FAQ_ITEMS, INVESTMENT_TIERS } from '../data/studioContent.ts';
import type {
  Locale,
  ProjectCategory,
  ProjectItem,
  ServiceItem,
  ViewId,
} from '../types.ts';
import { UI_COPY } from '../utils/i18n.ts';

/* =========================================================
   FULL-VIEWPORT PROJECTS MONOGRAPH ARCHIVE (GRID / LEDGER)
   ========================================================= */
interface ProjectsArchiveViewProps {
  projects: ProjectItem[];
  locale: Locale;
  onSelectProject: (p: ProjectItem) => void;
  onOpen3D: (p: ProjectItem) => void;
  onLocateOnMap: (p: ProjectItem) => void;
}

export function ProjectsArchiveView({
  projects,
  locale,
  onSelectProject,
  onOpen3D,
  onLocateOnMap,
}: ProjectsArchiveViewProps) {
  const copy = UI_COPY[locale];
  const [category, setCategory] = useState<'all' | ProjectCategory>('all');
  const [mode, setMode] = useState<'grid' | 'ledger'>('grid');
  const [sortBy, setSortBy] = useState<'featured' | 'area' | 'year'>('featured');

  const categories: ('all' | ProjectCategory)[] = [
    'all',
    'residential',
    'townhouse',
    'apartment',
    'interior',
    'commercial',
    'construction',
  ];

  const filtered = useMemo(() => {
    const base = category === 'all' ? projects : projects.filter((p) => p.category === category);
    if (sortBy === 'area') return [...base].sort((a, b) => b.areaSqm - a.areaSqm);
    if (sortBy === 'year') return [...base].sort((a, b) => b.year - a.year);
    return base;
  }, [projects, category, sortBy]);

  const totalArea = useMemo(() => filtered.reduce((sum, p) => sum + p.areaSqm, 0), [filtered]);

  return (
    <div className="view-stage min-h-[calc(100vh-64px)] w-full bg-[#FAF8F4] dark:bg-[#0B0D11]">
      {/* Full-Bleed Architectural Header Band */}
      <div className="architect-grid-warm border-b border-black/10 dark:border-white/10">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-10 sm:py-12 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="font-mono text-[10px] font-semibold tracking-[0.2em] text-[#D4551A] uppercase">
              02 / {locale === 'vi' ? 'LƯU TRỮ DỰ ÁN TOÀN MÀN HÌNH' : 'MONOGRAPH ARCHIVE'}
            </div>
            <h1 className="font-serif text-[clamp(2rem,3.4vw,3.15rem)] font-semibold leading-[1.08] tracking-[-0.02em] text-[#0E1116] dark:text-[#F4F1EB]">
              {locale === 'vi'
                ? 'Tuyển tập công trình & hồ sơ kỹ thuật.'
                : locale === 'ja'
                ? '建築実績・技術アーカイブ。'
                : 'Selected works & technical archive.'}
            </h1>
            <p className="text-[13.5px] text-[#4A5260] dark:text-neutral-400 leading-relaxed max-w-xl">
              {copy.sections.projectsSub}
            </p>
          </div>

          {/* Live Archive Stats */}
          <div className="grid grid-cols-3 border border-black/12 dark:border-white/12 bg-white dark:bg-[#13161D] shrink-0">
            <div className="px-4 sm:px-5 py-3.5 border-r border-black/10 dark:border-white/10">
              <div className="font-serif text-2xl font-semibold leading-none">{String(filtered.length).padStart(2, '0')}</div>
              <div className="font-mono text-[9.5px] text-[#5B6472] dark:text-neutral-400 mt-1 uppercase">
                {locale === 'vi' ? 'Công trình' : 'Projects'}
              </div>
            </div>
            <div className="px-4 sm:px-5 py-3.5 border-r border-black/10 dark:border-white/10">
              <div className="font-serif text-2xl font-semibold leading-none">{totalArea.toLocaleString()}</div>
              <div className="font-mono text-[9.5px] text-[#5B6472] dark:text-neutral-400 mt-1 uppercase">
                m² {locale === 'vi' ? 'Tổng sàn' : 'Total GFA'}
              </div>
            </div>
            <div className="px-4 sm:px-5 py-3.5">
              <div className="font-serif text-2xl font-semibold leading-none text-[#D4551A]">3D/AR</div>
              <div className="font-mono text-[9.5px] text-[#5B6472] dark:text-neutral-400 mt-1 uppercase">
                {locale === 'vi' ? 'Trực quan' : 'Interactive'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-black/10 dark:border-white/10 pb-3">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {categories.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`pb-1.5 font-mono text-[10.5px] tracking-[0.12em] uppercase border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'border-[#D4551A] text-[#0E1116] dark:text-white font-semibold'
                      : 'border-transparent text-[#4A5260] dark:text-neutral-400 hover:text-[#0E1116] dark:hover:text-white'
                  }`}
                >
                  {copy.categories[cat]}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'featured' | 'area' | 'year')}
              aria-label="Sort projects"
              className="px-3 py-1.5 font-mono text-[10.5px] bg-white dark:bg-[#14171E] border border-black/12 dark:border-white/15 text-[#0E1116] dark:text-[#F4F1EB] focus:outline-none focus:border-[#D4551A] cursor-pointer"
            >
              <option value="featured">{locale === 'vi' ? 'Tuyển chọn' : 'Curated'}</option>
              <option value="year">{locale === 'vi' ? 'Năm mới nhất' : 'Newest Year'}</option>
              <option value="area">{locale === 'vi' ? 'Diện tích lớn nhất' : 'Largest Area'}</option>
            </select>

            <div className="inline-flex border border-black/12 dark:border-white/15 bg-white dark:bg-[#14171E] p-0.5">
              <button
                type="button"
                onClick={() => setMode('grid')}
                aria-label="Grid view"
                className={`p-1.5 transition-colors cursor-pointer ${
                  mode === 'grid' ? 'bg-[#0E1116] text-white dark:bg-[#D4551A]' : 'text-[#5B6472] hover:text-[#0E1116] dark:hover:text-white'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setMode('ledger')}
                aria-label="Ledger table view"
                className={`p-1.5 transition-colors cursor-pointer ${
                  mode === 'ledger' ? 'bg-[#0E1116] text-white dark:bg-[#D4551A]' : 'text-[#5B6472] hover:text-[#0E1116] dark:hover:text-white'
                }`}
              >
                <List className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* GRID VIEW */}
        {mode === 'grid' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pb-14">
            {filtered.map((prj, idx) => (
              <article
                key={prj.id}
                onClick={() => onSelectProject(prj)}
                className="hinge-card bg-white dark:bg-[#14171E] border border-black/10 dark:border-white/10 flex flex-col overflow-hidden cursor-pointer group"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-neutral-200 dark:bg-neutral-900">
                  <img
                    src={prj.image}
                    alt={prj.title[locale]}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 bg-[#FAF8F4]/95 text-[#0E1116] font-mono text-[9.5px] font-semibold tracking-[0.12em] uppercase">
                    {copy.categories[prj.category]}
                  </span>
                  <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onLocateOnMap(prj);
                      }}
                      title={locale === 'vi' ? 'Xem trên bản đồ' : 'Map'}
                      className="p-1.5 bg-[#0E1116]/88 text-white hover:bg-[#D4551A] transition-colors cursor-pointer"
                    >
                      <MapPin className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpen3D(prj);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#0E1116]/90 text-white font-mono text-[9.5px] tracking-wider hover:bg-[#D4551A] transition-colors cursor-pointer"
                    >
                      <Box className="w-3 h-3" />
                      <span>3D/AR</span>
                    </button>
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-[16px] font-semibold leading-snug text-[#0E1116] dark:text-[#F4F1EB] group-hover:text-[#D4551A] transition-colors line-clamp-1">
                        {prj.title[locale]}
                      </h2>
                      <p className="text-xs text-[#4A5260] dark:text-neutral-400 mt-0.5">
                        {prj.location[locale]} · {prj.architectLead}
                      </p>
                    </div>
                    <span className="font-serif text-xl font-medium text-[#B8935A] leading-none shrink-0">
                      {prj.codeNum || String(idx + 1).padStart(2, '0')}
                    </span>
                  </div>

                  <p className="text-xs text-[#4A5260] dark:text-neutral-400 line-clamp-2 leading-relaxed">
                    {prj.summary[locale]}
                  </p>

                  <div className="pt-3 border-t border-black/8 dark:border-white/8 flex items-center justify-between font-mono text-[10px] text-[#5B6472] dark:text-neutral-400">
                    <span>{prj.areaSqm} m² · {prj.floors}F · {prj.year}</span>
                    <span className="text-[#D4551A] font-semibold">{copy.common.viewDetails} →</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* ARCHITECTURAL LEDGER TABLE VIEW */}
        {mode === 'ledger' && (
          <div className="pb-14 overflow-x-auto">
            <table className="w-full border-collapse bg-white dark:bg-[#14171E] border border-black/12 dark:border-white/12 text-left">
              <thead>
                <tr className="border-b border-black/12 dark:border-white/12 bg-[#F0ECE4]/70 dark:bg-[#191D25] font-mono text-[10px] tracking-[0.14em] uppercase text-[#4A5260] dark:text-neutral-400">
                  <th className="py-3.5 px-4">#</th>
                  <th className="py-3.5 px-4">{locale === 'vi' ? 'Tên công trình' : 'Project'}</th>
                  <th className="py-3.5 px-4">{locale === 'vi' ? 'Vị trí' : 'Location'}</th>
                  <th className="py-3.5 px-4">{locale === 'vi' ? 'Loại hình' : 'Category'}</th>
                  <th className="py-3.5 px-4">{locale === 'vi' ? 'Diện tích' : 'Area'}</th>
                  <th className="py-3.5 px-4">{locale === 'vi' ? 'Năm' : 'Year'}</th>
                  <th className="py-3.5 px-4">{locale === 'vi' ? 'KTS Chủ trì' : 'Lead'}</th>
                  <th className="py-3.5 px-4 text-right">{locale === 'vi' ? 'Tác vụ' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/8 dark:divide-white/8 text-[13px]">
                {filtered.map((prj, idx) => (
                  <tr
                    key={prj.id}
                    onClick={() => onSelectProject(prj)}
                    className="hover:bg-[#FAF8F4] dark:hover:bg-white/5 transition-colors cursor-pointer group"
                  >
                    <td className="py-3.5 px-4 font-serif text-base text-[#B8935A]">
                      {prj.codeNum || String(idx + 1).padStart(2, '0')}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={prj.image}
                          alt={prj.title[locale]}
                          className="w-12 h-9 object-cover border border-black/10 shrink-0"
                        />
                        <div>
                          <div className="font-semibold text-[#0E1116] dark:text-[#F4F1EB] group-hover:text-[#D4551A] transition-colors">
                            {prj.title[locale]}
                          </div>
                          <div className="font-mono text-[10px] text-[#5B6472] dark:text-neutral-400">
                            {prj.cadCode}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#4A5260] dark:text-neutral-300">
                      {prj.location[locale]}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[10px] uppercase text-[#4A5260] dark:text-neutral-300">
                      {copy.categories[prj.category]}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs">{prj.areaSqm} m²</td>
                    <td className="py-3.5 px-4 font-mono text-xs">{prj.year}</td>
                    <td className="py-3.5 px-4 text-xs text-[#4A5260] dark:text-neutral-300">
                      {prj.architectLead}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpen3D(prj);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 border border-black/15 dark:border-white/20 font-mono text-[10px] hover:border-[#D4551A] hover:text-[#D4551A] transition-colors cursor-pointer"
                      >
                        <Box className="w-3 h-3" /> 3D
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/* =========================================================
   FULL-VIEWPORT SERVICES, FEE TIERS, PROCESS & FAQ DOSSIER
   ========================================================= */
interface ServicesDossierViewProps {
  locale: Locale;
  onSelectService: (s: ServiceItem) => void;
  onConsultService: (s: ServiceItem) => void;
  onOpenBooking: () => void;
}

export function ServicesDossierView({
  locale,
  onSelectService,
  onConsultService,
  onOpenBooking,
}: ServicesDossierViewProps) {
  const copy = UI_COPY[locale];
  const [activeServiceId, setActiveServiceId] = useState(INITIAL_SERVICES[0].id);
  const [openFaqId, setOpenFaqId] = useState(FAQ_ITEMS[0].id);
  const activeService = INITIAL_SERVICES.find((s) => s.id === activeServiceId) ?? INITIAL_SERVICES[0];

  return (
    <div className="view-stage min-h-[calc(100vh-64px)] w-full bg-[#FAF8F4] dark:bg-[#0B0D11]">
      {/* Header Band */}
      <div className="architect-grid-light border-b border-black/10 dark:border-white/10">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-10 sm:py-12 space-y-2.5">
          <div className="font-mono text-[10px] font-semibold tracking-[0.2em] text-[#D4551A] uppercase">
            03 / {locale === 'vi' ? 'DỊCH VỤ, BÁO GIÁ & QUY TRÌNH' : 'SERVICES, FEES & PROCESS'}
          </div>
          <h1 className="font-serif text-[clamp(2rem,3.4vw,3.15rem)] font-semibold leading-[1.08] tracking-[-0.02em] text-[#0E1116] dark:text-[#F4F1EB] max-w-3xl">
            {copy.sections.servicesTitle}
          </h1>
          <p className="text-[13.5px] text-[#4A5260] dark:text-neutral-400 max-w-2xl leading-relaxed">
            {locale === 'vi'
              ? 'Từ khảo sát hiện trạng, dựng mô hình 3D/AR, bóc tách dự toán BOQ minh bạch đến thi công hoàn thiện và bảo hành 5 năm.'
              : 'From site survey and browser 3D/AR validation through itemized BOQ engineering, turnkey construction, and 5-year structural warranty.'}
          </p>
        </div>
      </div>

      {/* 1. Split Exhibition */}
      <section className="bg-white dark:bg-[#0E1116] border-b border-black/10 dark:border-white/10 py-12 sm:py-16">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-6 divide-y divide-black/10 dark:divide-white/10 border-y border-black/10 dark:border-white/10">
            {INITIAL_SERVICES.map((svc) => {
              const isActive = svc.id === activeService.id;
              return (
                <button
                  key={svc.id}
                  type="button"
                  data-active={isActive}
                  onMouseEnter={() => setActiveServiceId(svc.id)}
                  onClick={() => setActiveServiceId(svc.id)}
                  className="hinge-service-row w-full text-left py-4 px-4 sm:px-5 flex items-center justify-between gap-4 cursor-pointer group"
                >
                  <div className="flex items-baseline gap-4 min-w-0">
                    <span className={`font-mono text-xs font-semibold shrink-0 ${isActive ? 'text-[#D4551A]' : 'text-[#5B6472]'}`}>
                      {svc.code}
                    </span>
                    <div className="min-w-0">
                      <h2 className={`text-[15.5px] font-semibold ${isActive ? 'text-[#0E1116] dark:text-white' : 'text-[#2B313B] dark:text-neutral-300'}`}>
                        {svc.title[locale]}
                      </h2>
                      <p className="text-xs text-[#4A5260] dark:text-neutral-400 line-clamp-1 mt-0.5">
                        {svc.shortDesc[locale]}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#D4551A]' : 'text-black/25 dark:text-white/25'}`} />
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-6 bg-[#FAF8F4] dark:bg-[#14171E] border border-black/12 dark:border-white/12 overflow-hidden">
            <div className="relative aspect-[16/9] bg-neutral-200 dark:bg-neutral-900">
              <img src={activeService.image} alt={activeService.title[locale]} className="w-full h-full object-cover" />
              <span className="absolute top-3 left-3 px-2.5 py-1 bg-[#FAF8F4] text-[#0E1116] font-mono text-[10px] font-semibold tracking-[0.14em]">
                {activeService.code} / 06
              </span>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <h3 className="font-serif text-2xl font-semibold text-[#0E1116] dark:text-[#F4F1EB]">
                  {activeService.title[locale]}
                </h3>
                <p className="mt-1.5 text-[13px] text-[#4A5260] dark:text-neutral-300 leading-relaxed">
                  {activeService.shortDesc[locale]}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-black/10 dark:border-white/10">
                <ul className="space-y-1.5">
                  {activeService.scope[locale].slice(0, 4).map((s) => (
                    <li key={s} className="flex items-start gap-2 text-xs text-[#2B313B] dark:text-neutral-300">
                      <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#D4551A] shrink-0" />
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
                <ul className="space-y-1.5">
                  {activeService.deliverables[locale].slice(0, 3).map((d) => (
                    <li key={d} className="flex items-start gap-2 text-xs text-[#2B313B] dark:text-neutral-300">
                      <Check className="w-3.5 h-3.5 text-[#D4551A] mt-0.5 shrink-0" />
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="pt-3 border-t border-black/10 dark:border-white/10 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => onConsultService(activeService)}
                  className="hinge-btn-primary inline-flex items-center gap-2 px-5 py-2.5 font-mono text-[10.5px] font-semibold tracking-[0.14em] uppercase cursor-pointer"
                >
                  <span>{locale === 'vi' ? 'TƯ VẤN DỊCH VỤ NÀY' : 'REQUEST SERVICE'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onSelectService(activeService)}
                  className="px-4 py-2.5 border border-black/15 dark:border-white/20 font-mono text-[10.5px] font-semibold tracking-[0.12em] uppercase hover:border-[#D4551A] hover:text-[#D4551A] cursor-pointer"
                >
                  {copy.common.viewDetails}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Transparent Investment Tiers */}
      <section className="bg-[#F0ECE4] dark:bg-[#101318] border-b border-black/10 dark:border-white/10 py-14 sm:py-18">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <div className="font-mono text-[10px] font-semibold tracking-[0.2em] text-[#D4551A] uppercase">
                {locale === 'vi' ? 'MỨC ĐẦU TƯ THAM KHẢO' : 'TRANSPARENT FEE MATRIX'}
              </div>
              <h2 className="font-serif text-[clamp(1.75rem,2.7vw,2.5rem)] font-semibold leading-[1.12] text-[#0E1116] dark:text-[#F4F1EB]">
                {locale === 'vi' ? 'Đơn giá minh bạch theo từng giai đoạn.' : 'Clear investment tiers by scope.'}
              </h2>
            </div>
            <span className="font-mono text-[10px] text-[#4A5260] dark:text-neutral-400">
              {locale === 'vi' ? '* Đơn giá điều chỉnh theo quy mô & vật liệu thực tế' : '* Final quote varies by site & material spec'}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {INVESTMENT_TIERS.map((tier) => (
              <div
                key={tier.id}
                className={`p-6 sm:p-7 flex flex-col justify-between gap-6 border ${
                  tier.recommended
                    ? 'bg-[#0E1116] text-[#F4F1EB] border-[#0E1116] dark:border-[#D4551A]'
                    : 'bg-white dark:bg-[#14171E] text-[#0E1116] dark:text-[#F4F1EB] border-black/12 dark:border-white/12'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-semibold tracking-[0.18em] text-[#D4551A]">
                      TIER {tier.code}
                    </span>
                    {tier.recommended && (
                      <span className="px-2 py-0.5 bg-[#D4551A] text-white font-mono text-[9.5px] tracking-wider uppercase">
                        {locale === 'vi' ? 'PHỔ BIẾN NHẤT' : 'RECOMMENDED'}
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="font-serif text-2xl font-semibold">{tier.title[locale]}</h3>
                    <p className={`mt-1.5 text-xs leading-relaxed ${tier.recommended ? 'text-neutral-300' : 'text-[#4A5260] dark:text-neutral-400'}`}>
                      {tier.subtitle[locale]}
                    </p>
                  </div>

                  <div className={`py-4 border-y ${tier.recommended ? 'border-white/12' : 'border-black/10 dark:border-white/10'}`}>
                    <div className="font-mono text-2xl font-semibold">{tier.priceRange[locale]}</div>
                    <div className={`mt-1 font-mono text-[10px] flex justify-between ${tier.recommended ? 'text-neutral-400' : 'text-[#5B6472] dark:text-neutral-400'}`}>
                      <span>{tier.unit[locale]}</span>
                      <span>{locale === 'vi' ? 'Thời gian:' : 'Timeline:'} {tier.duration[locale]}</span>
                    </div>
                  </div>

                  <ul className="space-y-2.5">
                    {tier.includes[locale].map((inc) => (
                      <li key={inc} className="flex items-start gap-2.5 text-xs leading-relaxed">
                        <Check className="w-3.5 h-3.5 text-[#D4551A] shrink-0 mt-0.5" />
                        <span className={tier.recommended ? 'text-neutral-200' : 'text-[#2B313B] dark:text-neutral-300'}>
                          {inc}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={onOpenBooking}
                  className={`w-full py-3 font-mono text-[10.5px] font-semibold tracking-[0.14em] uppercase cursor-pointer inline-flex items-center justify-center gap-2 ${
                    tier.recommended ? 'hinge-btn-ember' : 'hinge-btn-primary'
                  }`}
                >
                  <span>{locale === 'vi' ? 'ĐẶT LỊCH KHẢO SÁT' : 'BOOK CONSULTATION'}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Process Timeline */}
      <section className="architect-grid-light border-b border-black/10 dark:border-white/10 py-14 sm:py-18">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 space-y-8">
          <div className="space-y-2">
            <div className="font-mono text-[10px] font-semibold tracking-[0.2em] text-[#D4551A] uppercase">
              {copy.sections.processKicker}
            </div>
            <h2 className="font-serif text-[clamp(1.75rem,2.7vw,2.5rem)] font-semibold text-[#0E1116] dark:text-[#F4F1EB]">
              {copy.sections.processTitle}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {INITIAL_PROCESS_STEPS.map((step) => (
              <div
                key={step.code}
                className="hinge-card bg-white dark:bg-[#14171E] border border-black/10 dark:border-white/10 p-6 flex flex-col justify-between gap-5 group"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-serif text-3xl font-semibold text-[#0E1116] dark:text-[#F4F1EB] group-hover:text-[#D4551A] transition-colors">
                      {step.code}
                    </span>
                    <span className="w-8 h-px bg-[#B8935A]" />
                  </div>
                  <h3 className="text-[15.5px] font-semibold text-[#0E1116] dark:text-[#F4F1EB]">
                    {step.title[locale]}
                  </h3>
                  <p className="text-xs leading-relaxed text-[#4A5260] dark:text-neutral-400">
                    {step.desc[locale]}
                  </p>
                </div>
                <div className="pt-3 border-t border-black/8 dark:border-white/8 flex items-center gap-2 font-mono text-[10.5px] text-[#2B313B] dark:text-neutral-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#D4551A] shrink-0" />
                  <span>{step.milestone[locale]}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Practical FAQ Accordion */}
      <section className="bg-white dark:bg-[#0E1116] py-14 sm:py-18">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-4 space-y-2.5">
            <div className="font-mono text-[10px] font-semibold tracking-[0.2em] text-[#D4551A] uppercase">
              FAQ / {locale === 'vi' ? 'GIẢI ĐÁP' : 'QUESTIONS'}
            </div>
            <h2 className="font-serif text-3xl font-semibold leading-tight text-[#0E1116] dark:text-[#F4F1EB]">
              {locale === 'vi' ? 'Những câu hỏi thường gặp.' : 'Frequently asked questions.'}
            </h2>
            <p className="text-xs leading-relaxed text-[#4A5260] dark:text-neutral-400">
              {locale === 'vi'
                ? 'Cần giải đáp riêng cho khu đất hoặc ngân sách dự kiến? Gọi trực tiếp hotline 093 819 45 91.'
                : 'Have questions about your site or budget? Reach our architects directly at +84 938 194 591.'}
            </p>
          </div>

          <div className="lg:col-span-8 divide-y divide-black/10 dark:divide-white/10 border-y border-black/10 dark:border-white/10">
            {FAQ_ITEMS.map((item) => {
              const isOpen = openFaqId === item.id;
              return (
                <div key={item.id} className="py-4">
                  <button
                    type="button"
                    onClick={() => setOpenFaqId(isOpen ? '' : item.id)}
                    className="w-full text-left flex items-center justify-between gap-4 cursor-pointer group"
                  >
                    <span className="text-[14.5px] font-semibold text-[#0E1116] dark:text-[#F4F1EB] group-hover:text-[#D4551A] transition-colors">
                      {item.question[locale]}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 text-[#D4551A] transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-2.5 text-[13px] leading-relaxed text-[#4A5260] dark:text-neutral-300 pr-8">
                      {item.answer[locale]}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}

/* =========================================================
   FULL-SCREEN ARCHITECTURAL INDEX OVERLAY MENU
   ========================================================= */
interface FullScreenIndexMenuProps {
  open: boolean;
  activeView: ViewId;
  locale: Locale;
  onClose: () => void;
  onNavigate: (view: ViewId) => void;
  onChangeLocale: (l: Locale) => void;
  onOpenBooking: () => void;
}

const INDEX_ITEMS: {
  id: ViewId;
  code: string;
  label: Record<Locale, string>;
  hint: Record<Locale, string>;
  preview: string;
}[] = [
  {
    id: 'home',
    code: '01',
    label: { vi: 'Tổng quan', en: 'Overview', ja: '概要' },
    hint: { vi: 'Triết lý, 3D Hero & Vật liệu', en: 'Philosophy, 3D Hero & Swatches', ja: '理念・3Dモデル・素材' },
    preview: '/photos/ref-pavilion.jpg',
  },
  {
    id: 'projects',
    code: '02',
    label: { vi: 'Dự án', en: 'Projects', ja: 'プロジェクト' },
    hint: { vi: 'Lưu trữ toàn màn hình & bảng tra cứu', en: 'Full-screen archive & ledger', ja: '全画面アーカイブ' },
    preview: '/photos/monolith-villa.jpg',
  },
  {
    id: 'services',
    code: '03',
    label: { vi: 'Dịch vụ & Quy trình', en: 'Services & Process', ja: 'サービス・工程' },
    hint: { vi: '06 dịch vụ, bảng giá & FAQ', en: '06 services, fee tiers & FAQ', ja: '6専門分野・料金・FAQ' },
    preview: '/photos/courtyard-house.jpg',
  },
  {
    id: 'studio3d',
    code: '04',
    label: { vi: '3D & Web AR', en: '3D & Web AR', ja: '3D・Web AR' },
    hint: { vi: 'Xoay 360°, AR & xuất CAD DXF', en: '360° orbit, AR & DXF export', ja: '360°回転・AR・CAD出力' },
    preview: '/photos/solis-cliff-villa.jpg',
  },
  {
    id: 'materials',
    code: '05',
    label: { vi: 'Vật liệu & BOM', en: 'Materials & BOM', ja: '建材・見積' },
    hint: { vi: 'Đơn giá thực tế từ nhà cung cấp', en: 'Live supplier pricing & calculator', ja: 'リアルタイム単価' },
    preview: '/photos/wabi-sabi-residence.jpg',
  },
  {
    id: 'workspace',
    code: '06',
    label: { vi: 'AI & Studio CMS', en: 'AI & Studio CMS', ja: 'AI・CMS' },
    hint: { vi: 'AI phối cảnh, quản trị & thống kê', en: 'AI concepts, CMS & analytics', ja: 'AI提案・CMS・分析' },
    preview: '/photos/horizon-penthouse.jpg',
  },
  {
    id: 'contact',
    code: '07',
    label: { vi: 'Liên hệ & Bản đồ', en: 'Contact & Map', ja: '連絡先・地図' },
    hint: { vi: 'Studio Gò Vấp & bản đồ OpenStreetMap', en: 'Go Vap studio & live map', ja: 'スタジオ案内・地図' },
    preview: '/photos/twilight-villa.jpg',
  },
  {
    id: 'admin',
    code: '08',
    label: { vi: 'Admin CMS', en: 'Admin CMS', ja: '管理CMS' },
    hint: { vi: 'Quản trị nội dung, giá vật liệu & tài khoản', en: 'Content, pricing & accounts console', ja: 'コンテンツ・アカウント管理' },
    preview: '/photos/atelier-noir.jpg',
  },
];

export function FullScreenIndexMenu({
  open,
  activeView,
  locale,
  onClose,
  onNavigate,
  onChangeLocale,
  onOpenBooking,
}: FullScreenIndexMenuProps) {
  const [hoverId, setHoverId] = useState<ViewId>(activeView);
  if (!open) return null;

  const activePreview = INDEX_ITEMS.find((i) => i.id === hoverId) ?? INDEX_ITEMS[0];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0E1116] text-[#FAF8F4] flex flex-col justify-between p-6 sm:p-10 overflow-y-auto view-stage"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-w-[1440px] w-full mx-auto flex items-center justify-between border-b border-white/12 pb-5">
        <span className="font-mono text-[11px] tracking-[0.22em] text-[#D4551A] uppercase">
          CUBIC · DIRECTORY INDEX
        </span>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-2 px-4 py-2 border border-white/20 font-mono text-[11px] tracking-widest hover:border-[#D4551A] hover:text-[#D4551A] transition-colors cursor-pointer"
        >
          <span>{locale === 'vi' ? 'ĐÓNG' : 'CLOSE'}</span>
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="max-w-[1440px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 py-8 items-center flex-1">
        <div className="lg:col-span-7 divide-y divide-white/10">
          {INDEX_ITEMS.map((item) => {
            const isCurrent = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setHoverId(item.id)}
                onClick={() => {
                  onNavigate(item.id);
                  onClose();
                }}
                className="drawer-index-link w-full py-3.5 sm:py-4 flex items-baseline justify-between gap-4 text-left cursor-pointer group"
              >
                <div className="flex items-baseline gap-4">
                  <span className="font-mono text-xs text-[#D4551A]">{item.code}</span>
                  <span
                    className={`font-serif text-3xl sm:text-5xl font-medium tracking-tight transition-colors ${
                      isCurrent ? 'text-[#D4551A]' : 'text-[#FAF8F4] group-hover:text-[#D4551A]'
                    }`}
                  >
                    {item.label[locale]}
                  </span>
                </div>
                <span className="hidden sm:inline font-mono text-[10.5px] text-neutral-400">
                  {item.hint[locale]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="hidden lg:flex lg:col-span-5 flex-col gap-4">
          <div className="aspect-[4/3] overflow-hidden border border-white/15 bg-neutral-900">
            <img
              src={activePreview.preview}
              alt={activePreview.label[locale]}
              className="w-full h-full object-cover transition-transform duration-500"
            />
          </div>
          <div className="flex items-center justify-between font-mono text-[11px] text-neutral-400">
            <span>{activePreview.code} — {activePreview.hint[locale]}</span>
            <span className="text-[#D4551A]">10.84°N 106.65°E</span>
          </div>
        </div>
      </div>

      <div className="max-w-[1440px] w-full mx-auto pt-5 border-t border-white/12 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex flex-wrap items-center gap-6 font-mono text-[11px] text-neutral-400">
          <span>093 819 45 91</span>
          <span>50/15 Đường 45, Gò Vấp, TP.HCM</span>
          <a href="https://cubicarchi.com" target="_blank" rel="noopener noreferrer" className="text-[#D4551A] hover:underline">
            cubicarchi.com
          </a>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center border border-white/20 p-0.5 font-mono text-[10px]">
            {(['vi', 'en', 'ja'] as Locale[]).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => onChangeLocale(l)}
                className={`px-2.5 py-1 uppercase cursor-pointer ${
                  locale === l ? 'bg-[#D4551A] text-white' : 'text-neutral-400'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenBooking();
            }}
            className="hinge-btn-ember px-4 py-2 font-mono text-[10.5px] font-semibold tracking-wider uppercase cursor-pointer"
          >
            {locale === 'vi' ? 'Đặt cọc online' : 'Book Online'}
          </button>
        </div>
      </div>
    </div>
  );
}
