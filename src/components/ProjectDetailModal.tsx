import { ArrowRight, Box, Download, FileCode2, MapPin, Maximize2, MoveHorizontal, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Locale, MaterialItem, ProjectItem } from '../types.ts';
import { exportProjectDxf, exportProjectSvgPlan } from '../utils/cadExport.ts';
import { formatMoney, UI_COPY } from '../utils/i18n.ts';

interface ProjectDetailModalProps {
  project: ProjectItem | null;
  allProjects: ProjectItem[];
  materials: MaterialItem[];
  locale: Locale;
  onClose: () => void;
  onSelectProject: (p: ProjectItem) => void;
  onOpen3D: (project: ProjectItem) => void;
  onLocateOnMap: (project: ProjectItem) => void;
  onConsultSimilar: (project: ProjectItem) => void;
  onTrackEvent: (type: string, label: string) => void;
}

type ModalTab = 'photos' | 'plan' | 'sketch' | 'compare';

export function ProjectDetailModal({
  project,
  allProjects,
  materials,
  locale,
  onClose,
  onSelectProject,
  onOpen3D,
  onLocateOnMap,
  onConsultSimilar,
  onTrackEvent,
}: ProjectDetailModalProps) {
  const [tab, setTab] = useState<ModalTab>('photos');
  const [activeImg, setActiveImg] = useState<string>('');
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [comparePos, setComparePos] = useState(50);

  useEffect(() => {
    if (!project) return;
    setTab('photos');
    setActiveImg(project.image);
    setLightboxOpen(false);
    setComparePos(50);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxOpen) setLightboxOpen(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [project, lightboxOpen, onClose]);

  if (!project) return null;

  const copy = UI_COPY[locale];
  const gallery = project.gallery?.length ? project.gallery : [project.image];
  const related = allProjects.filter((p) => p.id !== project.id).slice(0, 3);
  const linkedMaterials = materials.filter((m) => project.materialsUsed.includes(m.id));
  const beforeImg = project.beforeImage || gallery[1] || project.image;

  const spec = {
    code: project.cadCode,
    title: project.title.en,
    width: project.dimensions.width,
    depth: project.dimensions.depth,
    height: project.dimensions.height,
    floors: project.floors,
    architectLead: project.architectLead,
  };

  const tabs: { id: ModalTab; label: string }[] = [
    { id: 'photos', label: locale === 'vi' ? 'Ảnh kiến trúc' : locale === 'ja' ? '建築写真' : 'Photography' },
    { id: 'plan', label: locale === 'vi' ? 'Mặt bằng kỹ thuật' : locale === 'ja' ? '平面図' : 'Floor Plan' },
    { id: 'sketch', label: locale === 'vi' ? 'Phác thảo kiến trúc' : locale === 'ja' ? 'スケッチ' : 'Massing Sketch' },
    { id: 'compare', label: locale === 'vi' ? 'So sánh Trước / Sau' : locale === 'ja' ? '前後比較' : 'Before / After' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B0C0E]/96 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[1160px] mx-auto px-4 sm:px-6 py-5 sm:py-7 min-h-screen flex flex-col gap-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar matching CUBIC modal screenshot */}
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <span className="font-mono text-[11px] tracking-[0.2em] text-[#D4551A] uppercase">
            {project.cadCode} · CUBIC PORTFOLIO DOSSIER
          </span>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 font-mono text-[11px] tracking-wider border border-white/20 text-[#F7F4EE] hover:border-[#D4551A] hover:text-[#D4551A] transition-colors cursor-pointer"
          >
            <span>{copy.common.close} [ESC]</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Title + Category Kicker */}
        <div className="space-y-3">
          <div className="font-mono text-[11px] tracking-[0.18em] text-[#D4551A] uppercase">
            {project.codeNum || '01'} / {copy.categories[project.category]} — {project.location[locale]}
          </div>
          <h2 className="font-serif text-2xl sm:text-4xl font-semibold tracking-[-0.015em] leading-[1.12] text-[#F7F4EE]">
            {project.title[locale]}
          </h2>

          {/* 4 Interactive Tabs */}
          <div className="flex flex-wrap items-center gap-2 pt-2">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3.5 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                  tab === t.id
                    ? 'bg-[#D4551A] border-[#D4551A] text-white'
                    : 'bg-[#14161A] border-white/15 text-neutral-300 hover:border-white/40 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Main Split Layout: Left Stage + Right Specifications Sidebar */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Interactive Visual Stage */}
          <div className="lg:col-span-8 space-y-3">
            {tab === 'photos' && (
              <>
                <div className="relative aspect-[16/10] bg-neutral-900 overflow-hidden border border-white/10 group">
                  <img
                    src={activeImg || project.image}
                    alt={project.title[locale]}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setLightboxOpen(true)}
                    className="inline-flex items-center gap-1.5 absolute bottom-3 right-3 px-3 py-1.5 bg-[#0B0C0E]/88 border border-white/20 text-[10px] font-mono tracking-wider text-white hover:border-[#D4551A] transition-colors cursor-pointer"
                  >
                    <Maximize2 className="w-3 h-3" />
                    <span>{locale === 'vi' ? 'NHẤN ĐỂ PHÓNG TO TOÀN MÀN HÌNH' : 'FULLSCREEN ZOOM'}</span>
                  </button>
                </div>

                {gallery.length > 1 && (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                    {gallery.map((src, idx) => (
                      <button
                        key={`${src}-${idx}`}
                        type="button"
                        onClick={() => setActiveImg(src)}
                        className={`aspect-[16/10] overflow-hidden border transition-all cursor-pointer ${
                          (activeImg || project.image) === src
                            ? 'border-[#D4551A] opacity-100'
                            : 'border-white/10 opacity-65 hover:opacity-100'
                        }`}
                      >
                        <img src={src} alt={`${project.title[locale]} ${idx + 1}`} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}

            {tab === 'plan' && (
              <div className="bg-[#111316] border border-white/12 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs text-[#D4551A] tracking-wider">
                    {locale === 'vi' ? 'MẶT BẰNG KỸ THUẬT' : 'TECHNICAL FLOOR PLAN'} · SCALE 1:150
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        exportProjectDxf(spec);
                        onTrackEvent('cad_export', `${project.cadCode} DXF`);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-mono bg-[#D4551A] text-white cursor-pointer"
                    >
                      <FileCode2 className="w-3.5 h-3.5" /> DXF
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        exportProjectSvgPlan(spec);
                        onTrackEvent('cad_export', `${project.cadCode} SVG`);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-mono border border-white/20 text-white hover:bg-white/10 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> SVG
                    </button>
                  </div>
                </div>
                <svg viewBox="0 0 600 360" className="w-full h-auto bg-[#0B0C0E] border border-white/10">
                  <g stroke="#ffffff" strokeOpacity="0.08" strokeDasharray="4 4">
                    <line x1="70" y1="25" x2="70" y2="335" />
                    <line x1="210" y1="25" x2="210" y2="335" />
                    <line x1="360" y1="25" x2="360" y2="335" />
                    <line x1="530" y1="25" x2="530" y2="335" />
                    <line x1="40" y1="120" x2="560" y2="120" />
                    <line x1="40" y1="240" x2="560" y2="240" />
                  </g>
                  <rect x="70" y="45" width="460" height="215" fill="none" stroke="#F7F4EE" strokeWidth="3" />
                  <line x1="255" y1="45" x2="255" y2="180" stroke="#F7F4EE" strokeWidth="2.2" />
                  <line x1="255" y1="180" x2="530" y2="180" stroke="#F7F4EE" strokeWidth="2.2" />
                  <rect x="115" y="255" width="280" height="10" fill="#D4551A" fillOpacity="0.8" />
                  <rect x="70" y="275" width="330" height="48" fill="#1b4f54" fillOpacity="0.45" stroke="#5a9099" />
                  <text x="105" y="135" fontFamily="monospace" fontSize="13" fill="#F7F4EE">LIVING &amp; ATRIUM</text>
                  <text x="325" y="115" fontFamily="monospace" fontSize="13" fill="#F7F4EE">MASTER SUITE</text>
                  <text x="325" y="225" fontFamily="monospace" fontSize="13" fill="#F7F4EE">DINING / KITCHEN</text>
                  <text x="155" y="304" fontFamily="monospace" fontSize="11" fill="#8fd0da">INFINITY POOL / COURT</text>
                  <text x="275" y="32" fontFamily="monospace" fontSize="12" fill="#D4551A">{project.dimensions.width} m</text>
                  <text x="16" y="160" fontFamily="monospace" fontSize="12" fill="#D4551A">{project.dimensions.depth}m</text>
                </svg>
              </div>
            )}

            {tab === 'sketch' && (
              <div className="bg-[#F2EEE7] text-[#111215] border border-white/15 p-5 space-y-3">
                <div className="flex items-center justify-between font-mono text-[11px] tracking-wider text-neutral-600">
                  <span>ISOMETRIC CONCEPT STUDY</span>
                  <span>{project.cadCode}</span>
                </div>
                <svg viewBox="0 0 600 340" className="w-full h-auto bg-[#F7F4EE] border border-black/10">
                  <g stroke="#111215" strokeWidth="1.5" fill="none">
                    {/* Ground grid */}
                    <path d="M80 250 L310 140 L530 225 L300 320 Z" strokeOpacity="0.2" />
                    {/* Lower volume */}
                    <polygon points="150,215 335,145 455,195 270,265" fill="#E5DFD3" />
                    <polygon points="150,215 270,265 270,295 150,245" fill="#CFC7B8" />
                    <polygon points="270,265 455,195 455,225 270,295" fill="#B6ADA0" />
                    {/* Cantilever upper volume */}
                    <polygon points="120,145 350,55 480,112 250,202" fill="#FFFFFF" strokeWidth="2.2" />
                    <polygon points="120,145 250,202 250,240 120,183" fill="#DDD6C9" strokeWidth="2" />
                    <polygon points="250,202 480,112 480,150 250,240" fill="#18191D" strokeWidth="2" />
                    {/* Orange structural accent lines */}
                    <line x1="250" y1="202" x2="250" y2="275" stroke="#D4551A" strokeWidth="2.5" strokeDasharray="5 3" />
                    <line x1="120" y1="183" x2="250" y2="240" stroke="#D4551A" strokeWidth="2.5" />
                    <text x="122" y="128" fontFamily="monospace" fontSize="11" fill="#D4551A" stroke="none">CANTILEVER ZONE</text>
                    <text x="372" y="275" fontFamily="monospace" fontSize="11" fill="#111215" stroke="none">H = {project.dimensions.height}m</text>
                  </g>
                </svg>
              </div>
            )}

            {tab === 'compare' && (
              <div className="space-y-2">
                <div className="relative aspect-[16/10] overflow-hidden border border-white/15 bg-neutral-900 select-none">
                  {/* After (Completed) */}
                  <img
                    src={project.image}
                    alt="Completed"
                    className="w-full h-full object-cover"
                  />
                  {/* Before (Concept / Reference) clipped cleanly */}
                  <div
                    className="absolute inset-0 overflow-hidden"
                    style={{ clipPath: `inset(0 ${100 - comparePos}% 0 0)` }}
                  >
                    <img
                      src={beforeImg}
                      alt="Concept Reference"
                      className="w-full h-full object-cover grayscale contrast-110"
                    />
                  </div>
                  {/* Divider Line + Handle */}
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-[#D4551A] pointer-events-none"
                    style={{ left: `${comparePos}%` }}
                  >
                    <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-[#D4551A] text-white flex items-center justify-center shadow-lg">
                      <MoveHorizontal className="w-4 h-4" />
                    </div>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={95}
                    value={comparePos}
                    onChange={(e) => setComparePos(Number(e.target.value))}
                    aria-label="Before and after comparison slider"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-1 bg-[#0B0C0E]/85 font-mono text-[10px] tracking-wider text-neutral-200 pointer-events-none">
                    {locale === 'vi' ? 'TRƯỚC / PHÁC THẢO' : 'BEFORE'}
                  </span>
                  <span className="absolute top-3 right-3 px-2.5 py-1 bg-[#D4551A] font-mono text-[10px] tracking-wider text-white pointer-events-none">
                    {locale === 'vi' ? 'SAU / HOÀN THIỆN' : 'AFTER'}
                  </span>
                </div>
                <p className="text-[11px] font-mono text-neutral-400">
                  {locale === 'vi'
                    ? 'Kéo thanh trượt ngang để đối chiếu phương án ý tưởng và không gian hoàn thiện.'
                    : 'Drag horizontally to compare the architectural concept against the completed space.'}
                </p>
              </div>
            )}
          </div>

          {/* Right Technical Specification Panel */}
          <aside className="lg:col-span-4 space-y-4">
            <div className="bg-[#111316] border border-white/12 p-5 sm:p-6 space-y-5">
              <div className="font-mono text-[10px] tracking-[0.2em] text-[#D4551A] uppercase">
                {locale === 'vi' ? 'THÔNG SỐ DỰ ÁN' : 'PROJECT SPECIFICATIONS'}
              </div>

              <p className="text-sm leading-relaxed text-neutral-300">
                {project.summary[locale]}
              </p>

              <dl className="divide-y divide-white/8 text-xs">
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-neutral-400">{locale === 'vi' ? 'Vị trí' : 'Location'}</dt>
                  <dd className="font-medium text-[#F7F4EE] text-right">{project.location[locale]}</dd>
                </div>
                {project.landAreaSqm && (
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-neutral-400">{locale === 'vi' ? 'Diện tích đất' : 'Site Area'}</dt>
                    <dd className="font-mono text-[#F7F4EE]">{project.landAreaSqm} m²</dd>
                  </div>
                )}
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-neutral-400">{locale === 'vi' ? 'Diện tích sàn' : 'Floor Area'}</dt>
                  <dd className="font-mono text-[#F7F4EE]">{project.areaSqm} m²</dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-neutral-400">{locale === 'vi' ? 'Thiết kế' : 'Design'}</dt>
                  <dd className="text-[#F7F4EE] text-right">{project.scopeLabel?.[locale] || 'Architecture & Interior'}</dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-neutral-400">{locale === 'vi' ? 'Thi công' : 'Execution'}</dt>
                  <dd className="text-[#F7F4EE] text-right">{project.buildLabel?.[locale] || 'Design & Build'}</dd>
                </div>
              </dl>

              {/* Material Palette Tags */}
              {(project.materialTags?.length || linkedMaterials.length > 0) && (
                <div className="pt-2 space-y-2.5">
                  <div className="font-mono text-[10px] tracking-[0.2em] text-neutral-400 uppercase">
                    {locale === 'vi' ? 'BẢNG VẬT LIỆU CHÍNH' : 'KEY MATERIALS'}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(project.materialTags || linkedMaterials.map((m) => m.name[locale])).map((tag) => (
                      <span
                        key={tag}
                        className="px-2.5 py-1 bg-[#1A1D22] border border-white/10 text-[10px] font-mono text-neutral-300"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Live Supplier Price Preview */}
              {linkedMaterials.length > 0 && (
                <div className="pt-2 space-y-1.5 border-t border-white/8">
                  {linkedMaterials.slice(0, 3).map((m) => (
                    <div key={m.id} className="flex items-center justify-between text-[11px] gap-2">
                      <span className="text-neutral-400 truncate">{m.name[locale]}</span>
                      <span className="font-mono text-neutral-200 whitespace-nowrap">
                        {formatMoney(m.priceVnd, locale)}/{m.unit}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                onConsultSimilar(project);
                onClose();
              }}
              className="hinge-btn-ember w-full py-3 px-5 inline-flex items-center justify-center gap-2 font-mono text-[11px] font-semibold tracking-[0.15em] uppercase cursor-pointer"
            >
              <span>{locale === 'vi' ? 'TƯ VẤN DỰ ÁN TƯƠNG TỰ' : 'CONSULT SIMILAR PROJECT'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onOpen3D(project);
                  onClose();
                }}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-[11px] font-mono border border-white/15 bg-[#14161A] text-neutral-200 hover:border-[#D4551A] hover:text-white transition-colors cursor-pointer"
              >
                <Box className="w-3.5 h-3.5 text-[#D4551A]" />
                <span>3D &amp; AR</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onLocateOnMap(project);
                  onClose();
                }}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-[11px] font-mono border border-white/15 bg-[#14161A] text-neutral-200 hover:border-[#D4551A] hover:text-white transition-colors cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5 text-[#D4551A]" />
                <span>{locale === 'vi' ? 'Bản đồ' : 'Map'}</span>
              </button>
            </div>
          </aside>
        </div>

        {/* Related Projects Bottom Row */}
        {related.length > 0 && (
          <div className="pt-6 border-t border-white/10 space-y-4">
            <div className="font-mono text-[10px] tracking-[0.2em] text-neutral-400 uppercase">
              {locale === 'vi' ? 'DỰ ÁN LIÊN QUAN KHÁC' : 'RELATED PROJECTS'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {related.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => onSelectProject(r)}
                  className="group text-left space-y-2 cursor-pointer"
                >
                  <div className="aspect-[16/10] overflow-hidden border border-white/10 bg-neutral-900">
                    <img
                      src={r.image}
                      alt={r.title[locale]}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="text-xs font-medium text-neutral-200 group-hover:text-[#D4551A] transition-colors">
                    {r.codeNum} — {r.title[locale]}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Lightbox Fullscreen Overlay */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-[60] bg-black/95 flex items-center justify-center p-4"
          onClick={(e) => {
            e.stopPropagation();
            setLightboxOpen(false);
          }}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute top-4 right-4 w-10 h-10 flex items-center justify-center border border-white/25 text-white hover:border-[#D4551A] cursor-pointer"
            aria-label="Close zoom"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={activeImg || project.image}
            alt={project.title[locale]}
            className="max-w-full max-h-[90vh] object-contain"
          />
        </div>
      )}
    </div>
  );
}
