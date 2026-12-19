import {
  BarChart3,
  CheckSquare,
  Download,
  FileText,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { IMAGE_PATHS } from '../data/seed.ts';
import type {
  AiDesignConcept,
  AnalyticsSummary,
  ArticleItem,
  CollabTask,
  Locale,
  ProjectItem,
} from '../types.ts';
import { exportCsv } from '../utils/cadExport.ts';
import { formatMoney } from '../utils/i18n.ts';

interface StudioWorkspaceProps {
  locale: Locale;
  projects: ProjectItem[];
  articles: ArticleItem[];
  tasks: CollabTask[];
  analytics: AnalyticsSummary;
  lastSyncedAt: string;
  onSyncNow: () => Promise<void>;
  onCreateProject: (draft: Partial<ProjectItem>) => Promise<void>;
  onDeleteProject: (id: string) => Promise<void>;
  onCreateArticle: (draft: Partial<ArticleItem>) => Promise<void>;
  onDeleteArticle: (id: string) => Promise<void>;
  onCreateTask: (draft: Partial<CollabTask>) => Promise<void>;
  onToggleTask: (task: CollabTask) => Promise<void>;
  onAddComment: (taskId: string, text: string, author: string) => Promise<void>;
  onTrackEvent: (type: string, label: string) => void;
}

type StudioTab = 'ai' | 'cms' | 'collab' | 'analytics';

export function StudioWorkspace({
  locale,
  projects,
  articles,
  tasks,
  analytics,
  lastSyncedAt,
  onSyncNow,
  onCreateProject,
  onDeleteProject,
  onCreateArticle,
  onDeleteArticle,
  onCreateTask,
  onToggleTask,
  onAddComment,
  onTrackEvent,
}: StudioWorkspaceProps) {
  const [tab, setTab] = useState<StudioTab>('ai');
  const [syncing, setSyncing] = useState(false);

  // AI Spatial Advisor state
  const [roomType, setRoomType] = useState('Luxury Villa Living & Dining');
  const [style, setStyle] = useState('Warm Minimalism');
  const [areaSqm, setAreaSqm] = useState(220);
  const [budgetTier, setBudgetTier] = useState('Ultra-Luxury');
  const [lightOrientation, setLightOrientation] = useState('Southeast (Morning Sun)');
  const [paletteMood, setPaletteMood] = useState('Honed Travertine, Walnut & Brushed Bronze');
  const [preferences, setPreferences] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [concept, setConcept] = useState<AiDesignConcept | null>(null);

  // CMS state
  const [newPrjTitle, setNewPrjTitle] = useState('');
  const [newPrjCity, setNewPrjCity] = useState('Đà Nẵng');
  const [newPrjCat, setNewPrjCat] = useState<ProjectItem['category']>('residential');
  const [newPrjArea, setNewPrjArea] = useState(420);
  const [newPrjSummary, setNewPrjSummary] = useState('');

  const [newArtTopic, setNewArtTopic] = useState('');
  const [newArtTitle, setNewArtTitle] = useState('');
  const [newArtExcerpt, setNewArtExcerpt] = useState('');
  const [newArtContent, setNewArtContent] = useState('');
  const [cmsAiLoading, setCmsAiLoading] = useState(false);
  const [cmsAiError, setCmsAiError] = useState('');

  // Collaboration state
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPhase, setNewTaskPhase] = useState<CollabTask['phase']>('bim');
  const [newTaskAssignee, setNewTaskAssignee] = useState('KTS. Nguyễn Minh Quân');
  const [newTaskProject, setNewTaskProject] = useState(projects[0]?.id ?? '');
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  const handleGenerateConcept = async (e: FormEvent) => {
    e.preventDefault();
    setAiLoading(true);
    setAiError('');
    try {
      const res = await fetch('/api/ai/design-concept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomType,
          style,
          areaSqm,
          budgetTier,
          lightOrientation,
          paletteMood,
          preferences,
          locale,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI service unavailable.');
      setConcept(data.concept);
      onTrackEvent('ai_concept', `${roomType} · ${style}`);
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : 'Unable to generate concept.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleCmsAiSuggest = async () => {
    setCmsAiLoading(true);
    setCmsAiError('');
    try {
      const res = await fetch('/api/ai/content-suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: newArtTopic || 'Minimalist tropical architecture with natural travertine',
          projectType: newPrjCat,
          locale,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI copywriting unavailable.');
      setNewArtTitle(data.draft.title);
      setNewArtExcerpt(data.draft.excerpt);
      setNewArtContent(data.draft.content);
    } catch (err: unknown) {
      setCmsAiError(err instanceof Error ? err.message : 'Failed to suggest copy.');
    } finally {
      setCmsAiLoading(false);
    }
  };

  const handleSaveConceptAsArticle = async () => {
    if (!concept) return;
    await onCreateArticle({
      title: { vi: concept.seoHeadline, en: concept.seoHeadline, ja: concept.seoHeadline },
      category: 'AI Concept Brief',
      excerpt: { vi: concept.seoMetaDescription, en: concept.seoMetaDescription, ja: concept.seoMetaDescription },
      content: { vi: concept.architecturalNarrative, en: concept.architecturalNarrative, ja: concept.architecturalNarrative },
      author: 'CUBIC AI Advisor',
      status: 'draft',
    });
    setTab('cms');
  };

  const handleSync = async () => {
    setSyncing(true);
    try {
      await onSyncNow();
    } finally {
      setSyncing(false);
    }
  };

  const handleExportAnalytics = () => {
    exportCsv(
      `CUBIC_Analytics_Report_${new Date().toISOString().slice(0, 10)}.csv`,
      ['Day', 'Page Views', '3D & AR Opens', 'Qualified Leads'],
      analytics.dailySeries.map((d) => [d.day, d.views, d.interactive3d, d.leads]),
    );
  };

  return (
    <div className="space-y-8">
      {/* Header & Cloud Sync Action */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-black/10 dark:border-white/10">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#141517] dark:text-[#F2F2EF]">
            {locale === 'vi'
              ? 'Không gian Quản trị, Cộng tác & AI'
              : locale === 'ja'
              ? 'スタジオ管理・協業・AI提案'
              : 'Studio Workspace, CMS & AI Advisor'}
          </h1>
          <p className="mt-1.5 text-xs font-mono text-neutral-500 dark:text-neutral-400">
            {locale === 'vi' ? 'Đồng bộ gần nhất:' : 'Last synced:'}{' '}
            {new Date(lastSyncedAt).toLocaleString()} · Autosave enabled
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSync}
            disabled={syncing}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-black/15 dark:border-white/20 bg-white dark:bg-[#141619] hover:bg-black/5 dark:hover:bg-white/10 whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{locale === 'vi' ? 'Đồng bộ đám mây' : 'Sync Cloud'}</span>
          </button>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-black/5 dark:bg-white/6 w-fit">
        {[
          { id: 'ai' as const, label: locale === 'vi' ? 'AI Gợi ý Không gian' : 'AI Space Advisor', Icon: Sparkles },
          { id: 'cms' as const, label: 'Headless CMS', Icon: FileText },
          { id: 'collab' as const, label: locale === 'vi' ? 'Cộng tác KTS' : 'Team Collab', Icon: CheckSquare },
          { id: 'analytics' as const, label: locale === 'vi' ? 'Phân tích Realtime' : 'Analytics', Icon: BarChart3 },
        ].map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === id
                ? 'bg-white dark:bg-[#141619] text-[#141517] dark:text-[#F2F2EF] shadow-xs'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-[#141517] dark:hover:text-[#F2F2EF]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: AI SPATIAL & INTERIOR DESIGN ADVISOR */}
      {tab === 'ai' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleGenerateConcept}
            className="lg:col-span-5 border border-black/10 dark:border-white/10 bg-white dark:bg-[#141619] p-6 space-y-4"
          >
            <div>
              <h2 className="font-serif text-2xl font-medium">
                {locale === 'vi' ? 'Hồ sơ sở thích không gian' : 'Personal Design Brief'}
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                {locale === 'vi'
                  ? 'AI phân tích ánh sáng, vật liệu, âm học và gợi ý bố trí theo gu cá nhân.'
                  : 'Tailored zoning, Kelvin lighting schedule, supplier palette, and SEO narrative.'}
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">{locale === 'vi' ? 'Loại không gian' : 'Space Type'}</label>
              <select
                value={roomType}
                onChange={(e) => setRoomType(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F6F5F2] dark:bg-[#0C0D0F] border border-black/15 dark:border-white/15"
              >
                <option value="Luxury Villa Living & Dining">Luxury Villa Living &amp; Dining</option>
                <option value="Penthouse Master Suite">Penthouse Master Suite</option>
                <option value="Tropical Courtyard Residence">Tropical Courtyard Residence</option>
                <option value="Boutique Hotel Arrival Lobby">Boutique Hotel Arrival Lobby</option>
                <option value="Executive Architectural Studio">Executive Architectural Studio</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">{locale === 'vi' ? 'Phong cách' : 'Style'}</label>
                <select
                  value={style}
                  onChange={(e) => setStyle(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F6F5F2] dark:bg-[#0C0D0F] border border-black/15 dark:border-white/15"
                >
                  <option value="Warm Minimalism">Warm Minimalism</option>
                  <option value="Japandi">Japandi</option>
                  <option value="Indochine Contemporary">Indochine Contemporary</option>
                  <option value="Quiet Luxury">Quiet Luxury</option>
                  <option value="Tropical Brutalism">Tropical Brutalism</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">{locale === 'vi' ? 'Diện tích (m²)' : 'Area (m²)'}</label>
                <input
                  type="number"
                  min={20}
                  max={10000}
                  value={areaSqm}
                  onChange={(e) => setAreaSqm(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F6F5F2] dark:bg-[#0C0D0F] border border-black/15 dark:border-white/15"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">{locale === 'vi' ? 'Phân khúc ngân sách' : 'Budget Tier'}</label>
                <select
                  value={budgetTier}
                  onChange={(e) => setBudgetTier(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F6F5F2] dark:bg-[#0C0D0F] border border-black/15 dark:border-white/15"
                >
                  <option value="Premium">Premium</option>
                  <option value="Luxury">Luxury</option>
                  <option value="Ultra-Luxury">Ultra-Luxury</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">{locale === 'vi' ? 'Hướng nắng tự nhiên' : 'Light Orientation'}</label>
                <select
                  value={lightOrientation}
                  onChange={(e) => setLightOrientation(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F6F5F2] dark:bg-[#0C0D0F] border border-black/15 dark:border-white/15"
                >
                  <option value="Southeast (Morning Sun)">Southeast</option>
                  <option value="West (Intense Afternoon)">West</option>
                  <option value="North (Diffused Even Light)">North</option>
                  <option value="South (Balanced All-Day)">South</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">{locale === 'vi' ? 'Chất liệu ưu tiên' : 'Material Mood'}</label>
              <input
                type="text"
                value={paletteMood}
                onChange={(e) => setPaletteMood(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F6F5F2] dark:bg-[#0C0D0F] border border-black/15 dark:border-white/15"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">{locale === 'vi' ? 'Yêu cầu cá nhân' : 'Personal Preferences'}</label>
              <textarea
                rows={3}
                value={preferences}
                onChange={(e) => setPreferences(e.target.value)}
                placeholder={locale === 'vi' ? 'Thích không gian yên tĩnh, có góc đọc sách nhìn ra sân vườn và đèn vàng ấm buổi tối...' : 'Quiet reading alcove facing courtyard, hidden acoustic panels, warm gallery evening light...'}
                className="w-full px-3 py-2 text-sm bg-[#F6F5F2] dark:bg-[#0C0D0F] border border-black/15 dark:border-white/15"
              />
            </div>

            <button
              type="submit"
              disabled={aiLoading}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-xs font-semibold bg-[#141517] dark:bg-[#C89B63] text-white dark:text-[#141517] hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>{aiLoading ? (locale === 'vi' ? 'Đang tạo phối cảnh...' : 'Generating Concept...') : (locale === 'vi' ? 'Tạo gợi ý phối cảnh AI' : 'Generate AI Design Concept')}</span>
            </button>

            {aiError && (
              <div className="p-3 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900">
                {aiError}
              </div>
            )}
          </form>

          <div className="lg:col-span-7 border border-black/10 dark:border-white/10 bg-white dark:bg-[#141619] p-6 sm:p-8 min-h-[420px]">
            {!concept ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-16 text-neutral-500 dark:text-neutral-400">
                <Sparkles className="w-8 h-8 mb-3 text-[#9A6E3A] dark:text-[#C89B63]" />
                <p className="font-serif text-xl text-[#141517] dark:text-[#F2F2EF]">
                  {locale === 'vi' ? 'Đề xuất phối cảnh sẽ hiển thị tại đây' : 'Your Bespoke Architectural Brief'}
                </p>
                <p className="text-xs max-w-sm mt-2">
                  {locale === 'vi'
                    ? 'Nhập thông số không gian bên trái để nhận bố cục công năng, kịch bản ánh sáng, bảng mã vật liệu thực tế và mô tả SEO.'
                    : 'Submit your preferences on the left to receive spatial zoning, lighting Kelvin plans, supplier-matched palettes, and SEO copy.'}
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-black/10 dark:border-white/10">
                  <div>
                    <div className="text-xs font-mono text-[#9A6E3A] dark:text-[#C89B63]">{concept.estimatedBudgetRange}</div>
                    <h3 className="font-serif text-2xl sm:text-3xl font-medium mt-1">{concept.conceptTitle}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveConceptAsArticle}
                    className="px-3.5 py-2 text-xs font-medium border border-black/15 dark:border-white/20 hover:bg-black/5 dark:hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {locale === 'vi' ? 'Lưu vào CMS Draft' : 'Save to CMS Draft'}
                  </button>
                </div>

                <p className="text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
                  {concept.architecturalNarrative}
                </p>

                <div>
                  <h4 className="text-xs font-semibold mb-2">{locale === 'vi' ? 'Phân khu công năng' : 'Spatial Zoning'}</h4>
                  <div className="divide-y divide-black/8 dark:divide-white/8 border border-black/8 dark:border-white/8">
                    {concept.spatialZoning.map((z) => (
                      <div key={z.zone} className="p-3 flex items-start justify-between gap-4 text-xs">
                        <div>
                          <div className="font-semibold text-[#141517] dark:text-[#F2F2EF]">{z.zone}</div>
                          <div className="text-neutral-600 dark:text-neutral-400 mt-0.5">{z.functionNote}</div>
                        </div>
                        <span className="font-mono shrink-0 text-[#9A6E3A] dark:text-[#C89B63]">{z.areaRatio}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-semibold mb-2">{locale === 'vi' ? 'Bảng vật liệu gợi ý' : 'Curated Material Palette'}</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {concept.materialPalette.map((m) => (
                      <div key={m.materialName} className="p-3 border border-black/8 dark:border-white/8 flex items-start gap-3">
                        <span
                          className="w-8 h-8 border border-black/15 shrink-0"
                          style={{ backgroundColor: /^#[0-9a-fA-F]{6}$/.test(m.swatchHex) ? m.swatchHex : '#C8BFA8' }}
                        />
                        <div className="min-w-0 text-xs">
                          <div className="font-semibold truncate">{m.materialName}</div>
                          <div className="text-neutral-500 truncate">{m.application}</div>
                          <div className="text-[11px] font-mono text-[#9A6E3A] dark:text-[#C89B63] mt-0.5">{m.supplierHint}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div>
                    <h4 className="text-xs font-semibold mb-2">{locale === 'vi' ? 'Kịch bản chiếu sáng' : 'Lighting Schedule'}</h4>
                    <div className="space-y-2">
                      {concept.lightingPlan.map((l) => (
                        <div key={l.period} className="text-xs p-2.5 bg-[#F6F5F2] dark:bg-[#0C0D0F]">
                          <div className="flex justify-between font-medium">
                            <span>{l.period}</span>
                            <span className="font-mono text-[#9A6E3A] dark:text-[#C89B63]">{l.colorTempKelvin}</span>
                          </div>
                          <p className="text-neutral-600 dark:text-neutral-400 mt-0.5">{l.strategy}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold mb-2">{locale === 'vi' ? 'Vi khí hậu & Âm học' : 'Climate & Acoustics'}</h4>
                    <ul className="space-y-1.5 text-xs text-neutral-600 dark:text-neutral-400 list-disc pl-4">
                      {concept.climateAndAcousticNotes.map((n, idx) => (
                        <li key={idx}>{n}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: HEADLESS CMS */}
      {tab === 'cms' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          {/* Projects CMS */}
          <div className="border border-black/10 dark:border-white/10 bg-white dark:bg-[#141619] p-6 space-y-5">
            <h2 className="font-serif text-2xl font-medium">
              {locale === 'vi' ? 'Quản lý dự án (CMS)' : 'Projects Collection'}
            </h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newPrjTitle.trim()) return;
                await onCreateProject({
                  title: { vi: newPrjTitle, en: newPrjTitle, ja: newPrjTitle },
                  location: { vi: newPrjCity, en: newPrjCity, ja: newPrjCity },
                  city: newPrjCity,
                  category: newPrjCat,
                  areaSqm: newPrjArea,
                  image: IMAGE_PATHS.refIndochine,
                  summary: { vi: newPrjSummary, en: newPrjSummary, ja: newPrjSummary },
                  status: 'published',
                });
                setNewPrjTitle('');
                setNewPrjSummary('');
              }}
              className="space-y-3 pb-5 border-b border-black/10 dark:border-white/10"
            >
              <input
                type="text"
                required
                value={newPrjTitle}
                onChange={(e) => setNewPrjTitle(e.target.value)}
                placeholder={locale === 'vi' ? 'Tên dự án mới...' : 'New project title...'}
                className="w-full px-3 py-2 text-sm bg-[#F6F5F2] dark:bg-[#0C0D0F] border border-black/15 dark:border-white/15"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={newPrjCity}
                  onChange={(e) => setNewPrjCity(e.target.value)}
                  placeholder="City"
                  className="px-3 py-2 text-xs bg-[#F6F5F2] dark:bg-[#0C0D0F] border border-black/15 dark:border-white/15"
                />
                <select
                  value={newPrjCat}
                  onChange={(e) => setNewPrjCat(e.target.value as ProjectItem['category'])}
                  className="px-2 py-2 text-xs bg-[#F6F5F2] dark:bg-[#0C0D0F] border border-black/15 dark:border-white/15"
                >
                  <option value="residential">Villa / Biệt thự</option>
                  <option value="townhouse">Townhouse / Nhà phố</option>
                  <option value="apartment">Apartment / Căn hộ</option>
                  <option value="interior">Interior / Nội thất</option>
                  <option value="commercial">Commercial / Thương mại</option>
                  <option value="construction">Build / Thi công</option>
                </select>
                <input
                  type="number"
                  min={20}
                  value={newPrjArea}
                  onChange={(e) => setNewPrjArea(Number(e.target.value))}
                  className="px-3 py-2 text-xs font-mono tabular-nums bg-[#F6F5F2] dark:bg-[#0C0D0F] border border-black/15 dark:border-white/15"
                />
              </div>
              <textarea
                rows={2}
                value={newPrjSummary}
                onChange={(e) => setNewPrjSummary(e.target.value)}
                placeholder={locale === 'vi' ? 'Mô tả ngắn chuẩn SEO...' : 'SEO-ready summary...'}
                className="w-full px-3 py-2 text-xs bg-[#F6F5F2] dark:bg-[#0C0D0F] border border-black/15 dark:border-white/15"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#141517] dark:bg-[#F2F2EF] text-white dark:text-[#141517] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{locale === 'vi' ? 'Xuất bản dự án' : 'Publish Project'}</span>
              </button>
            </form>

            <div className="divide-y divide-black/8 dark:divide-white/8 max-h-96 overflow-y-auto">
              {projects.map((p) => (
                <div key={p.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="font-medium truncate">{p.title[locale]}</div>
                    <div className="text-[11px] font-mono text-neutral-500">
                      {p.cadCode} · {p.city} · {p.areaSqm.toLocaleString()} m² · {p.status}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteProject(p.id)}
                    className="p-1.5 text-neutral-400 hover:text-red-600 cursor-pointer shrink-0"
                    aria-label="Delete project"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Journal Articles CMS + AI Copy Suggest */}
          <div className="border border-black/10 dark:border-white/10 bg-white dark:bg-[#141619] p-6 space-y-5">
            <h2 className="font-serif text-2xl font-medium">
              {locale === 'vi' ? 'Bài viết & AI biên tập SEO' : 'Editorial Journal & AI Copy'}
            </h2>
            <div className="space-y-3 pb-5 border-b border-black/10 dark:border-white/10">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newArtTopic}
                  onChange={(e) => setNewArtTopic(e.target.value)}
                  placeholder={locale === 'vi' ? 'Chủ đề để AI viết nháp...' : 'Topic for AI article draft...'}
                  className="flex-1 px-3 py-2 text-xs bg-[#F6F5F2] dark:bg-[#0C0D0F] border border-black/15 dark:border-white/15"
                />
                <button
                  type="button"
                  onClick={handleCmsAiSuggest}
                  disabled={cmsAiLoading}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#9A6E3A] text-[#9A6E3A] dark:text-[#C89B63] whitespace-nowrap cursor-pointer disabled:opacity-60"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{cmsAiLoading ? '...' : 'AI Draft'}</span>
                </button>
              </div>
              {cmsAiError && <div className="text-xs text-red-600 dark:text-red-400">{cmsAiError}</div>}

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newArtTitle.trim()) return;
                  await onCreateArticle({
                    title: { vi: newArtTitle, en: newArtTitle, ja: newArtTitle },
                    excerpt: { vi: newArtExcerpt, en: newArtExcerpt, ja: newArtExcerpt },
                    content: { vi: newArtContent, en: newArtContent, ja: newArtContent },
                    category: 'Design Journal',
                    status: 'published',
                  });
                  setNewArtTitle('');
                  setNewArtExcerpt('');
                  setNewArtContent('');
                  setNewArtTopic('');
                }}
                className="space-y-2.5"
              >
                <input
                  type="text"
                  required
                  value={newArtTitle}
                  onChange={(e) => setNewArtTitle(e.target.value)}
                  placeholder={locale === 'vi' ? 'Tiêu đề bài viết' : 'Article headline'}
                  className="w-full px-3 py-2 text-sm bg-[#F6F5F2] dark:bg-[#0C0D0F] border border-black/15 dark:border-white/15"
                />
                <input
                  type="text"
                  value={newArtExcerpt}
                  onChange={(e) => setNewArtExcerpt(e.target.value)}
                  placeholder={locale === 'vi' ? 'Meta description ngắn gọn' : 'SEO excerpt'}
                  className="w-full px-3 py-2 text-xs bg-[#F6F5F2] dark:bg-[#0C0D0F] border border-black/15 dark:border-white/15"
                />
                <textarea
                  rows={2}
                  value={newArtContent}
                  onChange={(e) => setNewArtContent(e.target.value)}
                  placeholder={locale === 'vi' ? 'Nội dung bài viết...' : 'Article body...'}
                  className="w-full px-3 py-2 text-xs bg-[#F6F5F2] dark:bg-[#0C0D0F] border border-black/15 dark:border-white/15"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#141517] dark:bg-[#F2F2EF] text-white dark:text-[#141517] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{locale === 'vi' ? 'Đăng bài viết' : 'Publish Article'}</span>
                </button>
              </form>
            </div>

            <div className="divide-y divide-black/8 dark:divide-white/8 max-h-72 overflow-y-auto">
              {articles.map((art) => (
                <div key={art.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="font-medium truncate">{art.title[locale]}</div>
                    <div className="text-[11px] text-neutral-500">
                      {art.category} · {art.publishedAt} · {art.status}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteArticle(art.id)}
                    className="p-1.5 text-neutral-400 hover:text-red-600 cursor-pointer shrink-0"
                    aria-label="Delete article"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ARCHITECT COLLABORATION */}
      {tab === 'collab' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newTaskTitle.trim()) return;
              await onCreateTask({
                title: newTaskTitle.trim(),
                phase: newTaskPhase,
                assignee: newTaskAssignee,
                projectId: newTaskProject || projects[0]?.id,
                priority: 'medium',
              });
              setNewTaskTitle('');
            }}
            className="border border-black/10 dark:border-white/10 bg-white dark:bg-[#141619] p-4 grid grid-cols-1 md:grid-cols-12 gap-3"
          >
            <input
              type="text"
              required
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder={locale === 'vi' ? 'Giao đầu việc mới cho nhóm kiến trúc sư...' : 'Assign architectural task or BIM check...'}
              className="md:col-span-5 px-3 py-2 text-sm bg-[#F6F5F2] dark:bg-[#0C0D0F] border border-black/15 dark:border-white/15"
            />
            <select
              value={newTaskProject}
              onChange={(e) => setNewTaskProject(e.target.value)}
              className="md:col-span-3 px-2.5 py-2 text-xs bg-[#F6F5F2] dark:bg-[#0C0D0F] border border-black/15 dark:border-white/15"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.cadCode} · {p.city}</option>
              ))}
            </select>
            <select
              value={newTaskPhase}
              onChange={(e) => setNewTaskPhase(e.target.value as CollabTask['phase'])}
              className="md:col-span-2 px-2.5 py-2 text-xs bg-[#F6F5F2] dark:bg-[#0C0D0F] border border-black/15 dark:border-white/15"
            >
              <option value="concept">Concept</option>
              <option value="bim">BIM / CAD</option>
              <option value="materials">Materials</option>
              <option value="supervision">Supervision</option>
            </select>
            <button
              type="submit"
              className="md:col-span-2 px-4 py-2 text-xs font-medium bg-[#141517] dark:bg-[#F2F2EF] text-white dark:text-[#141517] cursor-pointer"
            >
              {locale === 'vi' ? 'Thêm việc' : 'Add Task'}
            </button>
          </form>

          <div className="space-y-4">
            {tasks.map((task) => {
              const prj = projects.find((p) => p.id === task.projectId);
              const draft = commentDrafts[task.id] ?? '';
              return (
                <div
                  key={task.id}
                  className="border border-black/10 dark:border-white/10 bg-white dark:bg-[#141619] p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-4">
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={task.done}
                        onChange={() => onToggleTask(task)}
                        className="mt-1 accent-[#9A6E3A] w-4 h-4 cursor-pointer"
                      />
                      <div>
                        <div className={`text-sm font-medium ${task.done ? 'line-through text-neutral-400' : 'text-[#141517] dark:text-[#F2F2EF]'}`}>
                          {task.title}
                        </div>
                        <div className="text-xs text-neutral-500 mt-0.5 font-mono">
                          {prj?.cadCode ?? 'STUDIO'} · {task.phase.toUpperCase()} · {task.assignee} · Due {task.dueDate}
                        </div>
                      </div>
                    </label>
                    <span className="text-xs font-mono text-neutral-500 shrink-0">{task.priority}</span>
                  </div>

                  {task.comments.length > 0 && (
                    <div className="pl-7 space-y-2 pt-2 border-t border-black/6 dark:border-white/6">
                      {task.comments.map((c) => (
                        <div key={c.id} className="text-xs text-neutral-600 dark:text-neutral-300">
                          <span className="font-semibold text-[#141517] dark:text-[#F2F2EF]">{c.author}</span>
                          <span className="text-neutral-400"> ({c.role}): </span>
                          {c.text}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="pl-7 flex gap-2">
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) => setCommentDrafts((prev) => ({ ...prev, [task.id]: e.target.value }))}
                      placeholder={locale === 'vi' ? 'Thêm nhận xét kỹ thuật...' : 'Add review note...'}
                      className="flex-1 px-3 py-1.5 text-xs bg-[#F6F5F2] dark:bg-[#0C0D0F] border border-black/15 dark:border-white/15"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        if (!draft.trim()) return;
                        await onAddComment(task.id, draft.trim(), newTaskAssignee);
                        setCommentDrafts((prev) => ({ ...prev, [task.id]: '' }));
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs border border-black/15 dark:border-white/20 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <MessageSquare className="w-3 h-3" />
                      <Send className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: REAL-TIME ANALYTICS */}
      {tab === 'analytics' && (
        <div className="space-y-6">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleExportAnalytics}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#141517] dark:bg-[#F2F2EF] text-white dark:text-[#141517] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{locale === 'vi' ? 'Xuất báo cáo CSV' : 'Export Analytics CSV'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 border border-black/10 dark:border-white/10 bg-white dark:bg-[#141619]">
            {[
              { label: locale === 'vi' ? 'Lượt xem trang' : 'Total Views', value: analytics.totalViews.toLocaleString() },
              { label: locale === 'vi' ? 'Phiên 3D & AR' : '3D / AR Sessions', value: (analytics.viewer3dOpens + analytics.arLaunches).toLocaleString() },
              { label: locale === 'vi' ? 'Xuất CAD & Render' : 'CAD & Renders', value: analytics.cadExports.toLocaleString() },
              { label: locale === 'vi' ? 'Tạm ứng xác nhận' : 'Confirmed Deposits', value: formatMoney(analytics.revenueDepositVnd, locale) },
            ].map((kpi, i) => (
              <div key={kpi.label} className={`p-5 ${i > 0 ? 'border-l border-black/8 dark:border-white/8' : ''}`}>
                <div className="text-xs text-neutral-500 dark:text-neutral-400">{kpi.label}</div>
                <div className="mt-2 font-mono text-2xl font-medium tabular-nums text-[#141517] dark:text-[#F2F2EF]">
                  {kpi.value}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 border border-black/10 dark:border-white/10 bg-white dark:bg-[#141619] p-5">
              <div className="text-xs font-medium text-neutral-500 mb-4">
                {locale === 'vi' ? 'Lưu lượng & Tương tác 3D 7 ngày gần nhất' : '7-Day Traffic & 3D Engagement'}
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analytics.dailySeries}>
                    <XAxis dataKey="day" tick={{ fontSize: 11 }} stroke="#888" />
                    <YAxis tick={{ fontSize: 11 }} stroke="#888" />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#141517', border: '1px solid rgba(255,255,255,0.12)', color: '#fff', fontSize: 12 }}
                    />
                    <Area type="monotone" dataKey="views" stroke="#141517" fill="#141517" fillOpacity={0.1} name="Views" />
                    <Area type="monotone" dataKey="interactive3d" stroke="#9A6E3A" fill="#9A6E3A" fillOpacity={0.22} name="3D/AR" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-4 border border-black/10 dark:border-white/10 bg-white dark:bg-[#141619] p-5">
              <div className="text-xs font-medium text-neutral-500 mb-4">
                {locale === 'vi' ? 'Phễu chuyển đổi' : 'Conversion Funnel'}
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.funnel} layout="vertical">
                    <XAxis type="number" hide />
                    <YAxis type="category" dataKey="stage" width={78} tick={{ fontSize: 11 }} stroke="#888" />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#141517', border: '1px solid rgba(255,255,255,0.12)', color: '#fff', fontSize: 12 }}
                    />
                    <Bar dataKey="count" fill="#9A6E3A" radius={[0, 2, 2, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="border border-black/10 dark:border-white/10 bg-white dark:bg-[#141619] p-5">
            <div className="text-xs font-medium text-neutral-500 mb-3">
              {locale === 'vi' ? 'Hoạt động gần đây' : 'Recent Activity'}
            </div>
            <div className="divide-y divide-black/6 dark:divide-white/6 text-xs">
              {analytics.recentEvents.slice(0, 6).map((evt) => (
                <div key={evt.id} className="py-2.5 flex items-center justify-between gap-4">
                  <span className="font-medium text-[#141517] dark:text-[#F2F2EF]">{evt.label}</span>
                  <span className="font-mono text-neutral-500 shrink-0">
                    {evt.type} · {new Date(evt.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
