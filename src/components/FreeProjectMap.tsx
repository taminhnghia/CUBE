import L from 'leaflet';
import { ExternalLink, MapPin } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Locale, OfficeLocation, ProjectItem } from '../types.ts';

interface FreeProjectMapProps {
  offices: OfficeLocation[];
  projects: ProjectItem[];
  locale: Locale;
  focusTarget?: { lat: number; lng: number; id: string } | null;
  onSelectProject?: (project: ProjectItem) => void;
}

export function FreeProjectMap({
  offices,
  projects,
  locale,
  focusTarget,
  onSelectProject,
}: FreeProjectMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const [selectedId, setSelectedId] = useState<string>(offices[0]?.id ?? '');

  const items = useMemo(
    () => [
      ...offices.map((o) => ({
        id: o.id,
        kind: 'office' as const,
        code: o.isHQ ? 'HQ' : 'SG',
        title: o.label[locale],
        subtitle: o.address[locale],
        meta: `${o.phone} · ${o.email}`,
        lat: o.lat,
        lng: o.lng,
        project: undefined as ProjectItem | undefined,
      })),
      ...projects.map((p, idx) => ({
        id: p.id,
        kind: 'project' as const,
        code: String(idx + 1).padStart(2, '0'),
        title: p.title[locale],
        subtitle: p.location[locale],
        meta: `${p.year} · ${p.areaSqm.toLocaleString()} m² · ${p.cadCode}`,
        lat: p.lat,
        lng: p.lng,
        project: p,
      })),
    ],
    [offices, projects, locale],
  );

  const activeItem = items.find((i) => i.id === selectedId) ?? items[0];

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [10.76, 106.85],
      zoom: 10,
      scrollWheelZoom: false,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layer = markersLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map) return;

    layer.clearLayers();
    items.forEach((item) => {
      const icon = L.divIcon({
        className: '',
        html: `<div class="cubic-map-marker ${item.kind === 'office' ? 'cubic-map-marker--office' : ''}">${item.code}</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });
      const marker = L.marker([item.lat, item.lng], { icon });
      marker.on('click', () => {
        setSelectedId(item.id);
        map.flyTo([item.lat, item.lng], item.kind === 'office' ? 15 : 13, { duration: 0.7 });
      });
      marker.bindTooltip(item.title, { direction: 'top', offset: [0, -14] });
      marker.addTo(layer);
    });
  }, [items]);

  useEffect(() => {
    if (!focusTarget || !mapRef.current) return;
    setSelectedId(focusTarget.id);
    mapRef.current.flyTo([focusTarget.lat, focusTarget.lng], 13, { duration: 0.8 });
  }, [focusTarget]);

  const handleSelectItem = (id: string) => {
    const item = items.find((x) => x.id === id);
    if (!item) return;
    setSelectedId(id);
    mapRef.current?.flyTo([item.lat, item.lng], item.kind === 'office' ? 15 : 13, { duration: 0.65 });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 border border-black/12 dark:border-white/12 bg-white dark:bg-[#111318] text-[#0E1116] dark:text-[#F4F1EB] overflow-hidden shadow-sm">
      {/* Location Directory */}
      <div className="lg:col-span-4 flex flex-col border-b lg:border-b-0 lg:border-r border-black/10 dark:border-white/10 max-h-[420px] overflow-y-auto bg-[#FAF8F4] dark:bg-[#0F1216]">
        <div className="px-4 py-3.5 border-b border-black/10 dark:border-white/10 flex items-center justify-between">
          <span className="text-[11px] font-mono text-[#4A5260] dark:text-neutral-400">
            {offices.length} Studio · {projects.length} {locale === 'vi' ? 'Dự án' : locale === 'ja' ? '実績' : 'Projects'}
          </span>
          <button
            type="button"
            onClick={() => mapRef.current?.flyTo([10.76, 106.85], 10, { duration: 0.6 })}
            className="text-[11px] font-mono font-semibold text-[#D4551A] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            {locale === 'vi' ? 'Xem tất cả' : locale === 'ja' ? '全体表示' : 'Fit All'}
          </button>
        </div>

        <div className="divide-y divide-black/8 dark:divide-white/8">
          {items.map((item) => {
            const isActive = item.id === activeItem?.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectItem(item.id)}
                className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-white dark:bg-white/10 border-l-2 border-l-[#D4551A]'
                    : 'hover:bg-white/70 dark:hover:bg-white/5 border-l-2 border-l-transparent'
                }`}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 font-mono text-[10px] font-semibold px-1.5 py-0.5 shrink-0 ${
                      item.kind === 'office'
                        ? 'bg-[#D4551A] text-white'
                        : 'bg-[#0E1116] dark:bg-white/15 text-white'
                    }`}
                  >
                    {item.code}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#0E1116] dark:text-[#F4F1EB] truncate">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-[#4A5260] dark:text-neutral-400 mt-0.5 line-clamp-1">
                      {item.subtitle}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live OpenStreetMap Canvas */}
      <div className="lg:col-span-8 relative flex flex-col min-h-[320px] lg:min-h-[420px]">
        <div ref={containerRef} className="w-full flex-1 min-h-[320px] lg:min-h-[420px] bg-[#E8E4DC] dark:bg-[#131519]" />

        {activeItem && (
          <div className="p-4 bg-white dark:bg-[#0E1116] border-t border-black/10 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] text-[#4A5260] dark:text-neutral-400">
                <MapPin className="w-3.5 h-3.5 text-[#D4551A] shrink-0" />
                <span className="truncate font-mono">{activeItem.meta}</span>
              </div>
              <div className="text-sm font-bold text-[#0E1116] dark:text-[#F4F1EB] mt-0.5">
                {activeItem.title}
              </div>
              <div className="text-xs text-[#4A5260] dark:text-neutral-400 mt-0.5">
                {activeItem.subtitle}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {activeItem.project && onSelectProject && (
                <button
                  type="button"
                  onClick={() => onSelectProject(activeItem.project!)}
                  className="px-3 py-2 text-[11px] font-mono font-medium border border-black/15 dark:border-white/20 text-[#0E1116] dark:text-[#F4F1EB] hover:border-[#D4551A] hover:text-[#D4551A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {locale === 'vi' ? 'Xem hồ sơ' : locale === 'ja' ? '詳細を見る' : 'View Project'}
                </button>
              )}
              <a
                href={`https://www.openstreetmap.org/?mlat=${activeItem.lat}&mlon=${activeItem.lng}#map=15/${activeItem.lat}/${activeItem.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-[11px] font-mono font-semibold bg-[#0E1116] dark:bg-[#D4551A] text-white hover:bg-[#D4551A] transition-colors whitespace-nowrap shrink-0"
              >
                <span>{locale === 'vi' ? 'Chỉ đường' : locale === 'ja' ? '地図を開く' : 'Directions'}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
