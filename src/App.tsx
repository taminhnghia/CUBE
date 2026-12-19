import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Box,
  CheckCircle2,
  Compass,
  Home,
  Layers,
  LayoutGrid,
  Menu,
  Moon,
  Phone,
  Quote,
  ShieldCheck,
  Sparkles,
  Sun,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react';
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from 'react';
import { ConsultationModal } from './components/ConsultationModal.tsx';
import { CubicLogo } from './components/CubicLogo.tsx';
import { FreeProjectMap } from './components/FreeProjectMap.tsx';
import { ProjectDetailModal } from './components/ProjectDetailModal.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { ServiceDetailModal } from './components/ServiceDetailModal.tsx';
import {
  FullScreenIndexMenu,
  ProjectsArchiveView,
  ServicesDossierView,
} from './components/StudioTabs.tsx';
import {
  INITIAL_ANALYTICS,
  INITIAL_ARTICLES,
  INITIAL_MATERIALS,
  INITIAL_OFFICES,
  INITIAL_PROJECTS,
  INITIAL_SERVICES,
  INITIAL_TASKS,
} from './data/seed.ts';
import {
  PARTNER_BRANDS,
  STUDIO_AWARDS,
  STUDIO_LEADERS,
  TESTIMONIALS,
} from './data/studioContent.ts';
import { useOnlineStatus } from './hooks/usePWAInstall.ts';
import type {
  AnalyticsSummary,
  ArticleItem,
  BookingRecord,
  CollabTask,
  Locale,
  MaterialItem,
  ProjectItem,
  PublicUser,
  ServiceItem,
  ViewId,
} from './types.ts';
import { formatMoney, UI_COPY } from './utils/i18n.ts';

// Lazy-load heavy interactive modules (Three.js + Recharts) for instant initial load
const HeroVilla3D = lazy(() =>
  import('./components/HeroVilla3D.tsx').then((m) => ({ default: m.HeroVilla3D })),
);
const Studio3DViewer = lazy(() =>
  import('./components/Studio3DViewer.tsx').then((m) => ({ default: m.Studio3DViewer })),
);
const MaterialsHub = lazy(() =>
  import('./components/MaterialsHub.tsx').then((m) => ({ default: m.MaterialsHub })),
);
const StudioWorkspace = lazy(() =>
  import('./components/StudioWorkspace.tsx').then((m) => ({ default: m.StudioWorkspace })),
);
const AdminCMS = lazy(() =>
  import('./components/AdminCMS.tsx').then((m) => ({ default: m.AdminCMS })),
);

const CACHE_KEY = 'cubic_app_cache_v4';

function ModuleSkeleton() {
  return (
    <div className="w-full min-h-[calc(100vh-140px)] flex items-center justify-center border border-black/10 dark:border-white/10 bg-white dark:bg-[#111419] text-[#4A5260] dark:text-neutral-400">
      <div className="flex flex-col items-center gap-3">
        <div className="w-6 h-6 border-2 border-[#D4551A] border-t-transparent rounded-full animate-spin" />
        <span className="font-mono text-[10px] tracking-[0.2em] uppercase">CUBIC STUDIO</span>
      </div>
    </div>
  );
}

export default function App() {
  const isOnline = useOnlineStatus();

  const [locale, setLocale] = useState<Locale>(() => {
    try {
      const saved = localStorage.getItem('cubic_locale') as Locale | null;
      return saved === 'en' || saved === 'ja' ? saved : 'vi';
    } catch {
      return 'vi';
    }
  });

  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false;
    return document.documentElement.classList.contains('dark');
  });

  const [view, setView] = useState<ViewId>('home');
  const [indexMenuOpen, setIndexMenuOpen] = useState(false);

  const [projects, setProjects] = useState<ProjectItem[]>(INITIAL_PROJECTS);
  const [articles, setArticles] = useState<ArticleItem[]>(INITIAL_ARTICLES);
  const [materials, setMaterials] = useState<MaterialItem[]>(INITIAL_MATERIALS);
  const [tasks, setTasks] = useState<CollabTask[]>(INITIAL_TASKS);
  const [analytics, setAnalytics] = useState<AnalyticsSummary>(INITIAL_ANALYTICS);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>(new Date().toISOString());

  // Admin auth state strictly in React memory (never localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string>('');
  const [authUser, setAuthUser] = useState<PublicUser | null>(null);

  // Interactive curated moodboard & services state
  const [activeMaterialId, setActiveMaterialId] = useState<string>(INITIAL_MATERIALS[0]?.id ?? '');
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);
  const [selectedService, setSelectedService] = useState<ServiceItem | null>(null);
  const [studio3dProject, setStudio3dProject] = useState<ProjectItem>(INITIAL_PROJECTS[0]);
  const [consultOpen, setConsultOpen] = useState(false);
  const [mapFocus, setMapFocus] = useState<{ lat: number; lng: number; id: string } | null>(null);
  const [activeArticle, setActiveArticle] = useState<ArticleItem | null>(null);

  // Full-screen Contact Form State
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactService, setContactService] = useState('05 — Thiết kế và thi công trọn gói');
  const [contactScale, setContactScale] = useState('');
  const [contactMsg, setContactMsg] = useState('');
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactResult, setContactResult] = useState<{ ok: boolean; text: string } | null>(null);

  const copy = UI_COPY[locale];
  const hqOffice = INITIAL_OFFICES[0];

  const activeMaterial =
    materials.find((m) => m.id === activeMaterialId) ?? materials[0] ?? INITIAL_MATERIALS[0];

  const toggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      try {
        localStorage.setItem('cubic_theme', next ? 'dark' : 'light');
      } catch {}
      return next;
    });
  };

  const changeLocale = (next: Locale) => {
    setLocale(next);
    try {
      localStorage.setItem('cubic_locale', next);
    } catch {}
    document.documentElement.lang = next;
  };

  // Persist offline cache
  useEffect(() => {
    try {
      localStorage.setItem(
        CACHE_KEY,
        JSON.stringify({ projects, articles, materials, tasks, analytics, lastSyncedAt }),
      );
    } catch {}
  }, [projects, articles, materials, tasks, analytics, lastSyncedAt]);

  // Hydrate cache then fetch live backend bootstrap
  useEffect(() => {
    try {
      const cached = localStorage.getItem(CACHE_KEY);
      if (cached) {
        const data = JSON.parse(cached);
        if (Array.isArray(data.projects) && data.projects.length) setProjects(data.projects);
        if (Array.isArray(data.articles) && data.articles.length) setArticles(data.articles);
        if (Array.isArray(data.materials) && data.materials.length) setMaterials(data.materials);
        if (Array.isArray(data.tasks)) setTasks(data.tasks);
        if (data.analytics) setAnalytics(data.analytics);
        if (data.lastSyncedAt) setLastSyncedAt(data.lastSyncedAt);
      }
    } catch {}

    fetch('/api/bootstrap')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        if (Array.isArray(data.projects) && data.projects.length) setProjects(data.projects);
        if (Array.isArray(data.articles) && data.articles.length) setArticles(data.articles);
        if (Array.isArray(data.materials) && data.materials.length) setMaterials(data.materials);
        if (Array.isArray(data.tasks)) setTasks(data.tasks);
        if (data.analytics) setAnalytics(data.analytics);
        if (data.lastSyncedAt) setLastSyncedAt(data.lastSyncedAt);
      })
      .catch(() => {});
  }, []);

  const trackEvent = useCallback((type: string, label: string) => {
    fetch('/api/analytics/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, label }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.analytics) setAnalytics(d.analytics);
      })
      .catch(() => {});
  }, []);

  const navigateToView = (target: ViewId) => {
    setView(target);
    setIndexMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
    trackEvent('page_view', `View: ${target}`);
  };

  const handleRefreshPrices = async () => {
    const res = await fetch('/api/materials/refresh', { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      setMaterials(data.materials);
      setLastSyncedAt(data.updatedAt);
    }
  };

  const handleSyncNow = async () => {
    const res = await fetch('/api/sync', { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      setProjects(data.projects);
      setArticles(data.articles);
      setMaterials(data.materials);
      setTasks(data.tasks);
      setAnalytics(data.analytics);
      setLastSyncedAt(data.lastSyncedAt);
    }
  };

  const authHeaders = useCallback(
    () => ({
      'Content-Type': 'application/json',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    }),
    [authToken],
  );

  const handleAuthUnauthorized = useCallback(() => {
    setAuthToken('');
    setAuthUser(null);
    setView('admin');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleCreateProject = async (draft: Partial<ProjectItem>) => {
    const res = await fetch('/api/cms/projects', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(draft),
    });
    if (res.status === 401 || res.status === 403) {
      handleAuthUnauthorized();
      return;
    }
    if (res.ok) {
      const created = (await res.json()) as ProjectItem;
      setProjects((prev) => [created, ...prev]);
      setLastSyncedAt(new Date().toISOString());
    }
  };

  const handleDeleteProject = async (id: string) => {
    const res = await fetch(`/api/cms/projects/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (res.status === 401 || res.status === 403) {
      handleAuthUnauthorized();
      return;
    }
    if (res.ok) {
      setProjects((prev) => prev.filter((p) => p.id !== id));
    }
  };

  const handleCreateArticle = async (draft: Partial<ArticleItem>) => {
    const res = await fetch('/api/cms/articles', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(draft),
    });
    if (res.status === 401 || res.status === 403) {
      handleAuthUnauthorized();
      return;
    }
    if (res.ok) {
      const created = (await res.json()) as ArticleItem;
      setArticles((prev) => [created, ...prev]);
    }
  };

  const handleDeleteArticle = async (id: string) => {
    const res = await fetch(`/api/cms/articles/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (res.status === 401 || res.status === 403) {
      handleAuthUnauthorized();
      return;
    }
    if (res.ok) {
      setArticles((prev) => prev.filter((a) => a.id !== id));
    }
  };

  const handleCreateTask = async (draft: Partial<CollabTask>) => {
    const res = await fetch('/api/collab/tasks', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(draft),
    });
    if (res.status === 401 || res.status === 403) {
      handleAuthUnauthorized();
      return;
    }
    if (res.ok) {
      const created = (await res.json()) as CollabTask;
      setTasks((prev) => [created, ...prev]);
    }
  };

  const handleToggleTask = async (task: CollabTask) => {
    const res = await fetch(`/api/collab/tasks/${task.id}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ done: !task.done }),
    });
    if (res.status === 401 || res.status === 403) {
      handleAuthUnauthorized();
      return;
    }
    if (res.ok) {
      const updated = (await res.json()) as CollabTask;
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    }
  };

  const handleAddComment = async (taskId: string, text: string, author: string) => {
    const res = await fetch(`/api/collab/tasks/${taskId}/comments`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ text, author, role: 'Architect' }),
    });
    if (res.status === 401 || res.status === 403) {
      handleAuthUnauthorized();
      return;
    }
    if (res.ok) {
      const updated = (await res.json()) as CollabTask;
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    }
  };

  const handleLocateOnMap = (project: ProjectItem) => {
    setMapFocus({ lat: project.lat, lng: project.lng, id: project.id });
    navigateToView('contact');
  };

  const handleOpen3D = (project: ProjectItem) => {
    setStudio3dProject(project);
    navigateToView('studio3d');
  };

  const handleConsultService = (service: ServiceItem) => {
    setContactService(`${service.code} — ${service.title[locale]}`);
    navigateToView('contact');
  };

  const handleConsultSimilar = (project: ProjectItem) => {
    setContactScale(`${copy.categories[project.category]} ~${project.areaSqm}m²`);
    setContactMsg(
      locale === 'vi'
        ? `Tôi quan tâm phong cách thiết kế tương tự dự án ${project.title.vi} (${project.location.vi}).`
        : `Interested in a design concept similar to ${project.title.en} (${project.location.en}).`,
    );
    navigateToView('contact');
  };

  const handleContactSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setContactSubmitting(true);
    setContactResult(null);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: contactName,
          phone: contactPhone,
          email: contactEmail,
          service: contactService,
          projectScale: contactScale,
          message: contactMsg,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setContactResult({ ok: false, text: data.error || 'Không thể gửi yêu cầu.' });
      } else {
        if (data.analytics) setAnalytics(data.analytics);
        setContactResult({
          ok: true,
          text:
            locale === 'vi'
              ? `Đã tiếp nhận yêu cầu (${data.reference}). Kiến trúc sư CUBIC sẽ liên hệ trong 24 giờ.`
              : `Inquiry received (${data.reference}). Our architects will respond within 24 hours.`,
        });
        setContactName('');
        setContactPhone('');
        setContactEmail('');
        setContactScale('');
        setContactMsg('');
      }
    } catch {
      setContactResult({ ok: false, text: 'Lỗi kết nối. Vui lòng thử lại hoặc gọi 093 819 45 91.' });
    } finally {
      setContactSubmitting(false);
    }
  };

  const primaryTabs: { id: ViewId; code: string; label: string }[] = [
    { id: 'home', code: '01', label: locale === 'vi' ? 'Tổng quan' : locale === 'ja' ? '概要' : 'Overview' },
    { id: 'projects', code: '02', label: locale === 'vi' ? 'Dự án' : locale === 'ja' ? '実績' : 'Projects' },
    { id: 'services', code: '03', label: locale === 'vi' ? 'Dịch vụ' : locale === 'ja' ? '業務' : 'Services' },
    { id: 'studio3d', code: '04', label: '3D & AR' },
    { id: 'materials', code: '05', label: locale === 'vi' ? 'Vật liệu' : locale === 'ja' ? '建材' : 'Materials' },
    { id: 'workspace', code: '06', label: locale === 'vi' ? 'AI Studio' : 'AI Studio' },
  ];

  const featuredProjects = projects.slice(0, 6);
  const leadArticle = articles[0];
  const secondaryArticles = articles.slice(1, 3);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#0E1116] dark:bg-[#0B0D11] dark:text-[#F4F1EB] pb-14 lg:pb-0 transition-colors duration-300">
      {/* =======================================================
          SINGLE UNIFIED h-16 ARCHITECTURAL COMMAND HEADER
          - Dual-tone Shutter + Micro-Index Navigation
          - Every tab opens FULL DESKTOP VIEWPORT!
         ======================================================= */}
      <header className="sticky top-0 z-40 h-16 bg-[#FAF8F4]/95 dark:bg-[#0B0D11]/95 border-b border-black/10 dark:border-white/10 backdrop-blur-md no-print">
        <div className="h-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => navigateToView('home')}
            className="cursor-pointer shrink-0"
            aria-label="CUBIC Architecture & Interior"
          >
            <CubicLogo lightText={isDark} />
          </button>

          {/* Desktop 6 Full-Viewport Tabs with Architectural Shutter + Micro-Index Effect */}
          <nav className="hidden lg:flex items-center gap-5 xl:gap-7" aria-label="Primary Navigation">
            {primaryTabs.map((tab) => {
              const active = view === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-active={active}
                  onClick={() => navigateToView(tab.id)}
                  className="arch-nav-link"
                >
                  <span className="arch-nav-index">{tab.code}</span>
                  <span className="arch-nav-label" data-text={tab.label}>
                    {tab.label}
                  </span>
                  <span className="arch-nav-rule" aria-hidden="true" />
                </button>
              );
            })}
          </nav>

          {/* Minimal Crisp Control Cluster */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex items-center border border-black/12 dark:border-white/15 bg-white dark:bg-[#12151C] p-0.5 font-mono text-[10px]">
              {(['vi', 'en', 'ja'] as Locale[]).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => changeLocale(l)}
                  className={`px-1.5 py-0.5 uppercase transition-colors cursor-pointer ${
                    locale === l
                      ? 'bg-[#0E1116] dark:bg-[#D4551A] text-white font-semibold'
                      : 'text-[#5B6472] dark:text-neutral-400 hover:text-[#0E1116] dark:hover:text-white'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="w-8 h-8 flex items-center justify-center border border-black/12 dark:border-white/15 bg-white dark:bg-[#14171E] text-[#0E1116] dark:text-neutral-200 hover:border-[#D4551A] hover:text-[#D4551A] transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>

            <div className="hidden md:block">
              <PWAInstallButton locale={locale} />
            </div>

            <button
              type="button"
              onClick={() => navigateToView('admin')}
              aria-label="Admin CMS"
              title="Admin CMS"
              className={`h-8 px-2.5 inline-flex items-center gap-1.5 border transition-colors cursor-pointer font-mono text-[10px] font-semibold tracking-wider uppercase ${
                view === 'admin' || authUser
                  ? 'border-[#D4551A] bg-[#D4551A]/10 text-[#D4551A]'
                  : 'border-black/15 dark:border-white/20 bg-white dark:bg-[#14171E] text-[#0E1116] dark:text-[#F4F1EB] hover:border-[#D4551A] hover:text-[#D4551A]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">{authUser ? authUser.role : 'CMS'}</span>
            </button>

            <button
              type="button"
              onClick={() => navigateToView('contact')}
              className={`px-4 py-2 font-mono text-[10.5px] font-semibold tracking-[0.14em] uppercase whitespace-nowrap cursor-pointer transition-colors ${
                view === 'contact' ? 'hinge-btn-ember' : 'hinge-btn-primary'
              }`}
            >
              <span>{locale === 'vi' ? 'Liên hệ' : locale === 'ja' ? '相談' : 'Contact'}</span>
            </button>

            {/* Fullscreen Index Overlay Trigger */}
            <button
              type="button"
              onClick={() => setIndexMenuOpen(true)}
              aria-label="Open full-screen index menu"
              className="h-8 px-2.5 inline-flex items-center gap-1.5 border border-black/15 dark:border-white/20 text-[#0E1116] dark:text-[#F4F1EB] hover:border-[#D4551A] hover:text-[#D4551A] transition-colors cursor-pointer font-mono text-[10px] font-medium tracking-wider"
            >
              <Menu className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">INDEX</span>
            </button>
          </div>
        </div>
      </header>

      {/* =======================================================
          VIEW 01: HOME — FULL-VIEWPORT EDITORIAL MONOGRAPH
         ======================================================= */}
      {view === 'home' && (
        <main className="view-stage flex-1 w-full">
          {/* HERO — FULL-WIDTH ASYMMETRIC STAGE */}
          <section className="architect-grid-light border-b border-black/10 dark:border-white/10 min-h-[calc(100vh-64px)] flex flex-col justify-between">
            <div className="max-w-[1440px] w-full mx-auto px-5 sm:px-8 lg:px-10 py-8 lg:py-12 flex-1 flex items-center">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center w-full">
                {/* Left Editorial Column */}
                <div className="lg:col-span-5 space-y-5">
                  <div className="flex items-center gap-2.5 font-mono text-[10px] font-medium tracking-[0.2em] text-[#4A5260] dark:text-neutral-400 uppercase">
                    <span className="w-7 h-px bg-[#D4551A]" />
                    <span>{copy.hero.kicker}</span>
                  </div>

                  <h1 className="font-serif text-[clamp(2.35rem,3.65vw,3.65rem)] font-semibold leading-[1.06] tracking-[-0.02em] text-[#0E1116] dark:text-[#F4F1EB]">
                    <span className="block">{copy.hero.titleLine1}</span>
                    <span className="block whitespace-nowrap">{copy.hero.titleLine2}</span>
                    <span className="block italic font-medium text-[#D4551A] whitespace-nowrap">
                      {copy.hero.titleLine3}
                    </span>
                  </h1>

                  <p className="text-[14px] leading-[1.7] text-[#4A5260] dark:text-neutral-300 max-w-[42ch]">
                    {copy.hero.lead}
                  </p>

                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => navigateToView('projects')}
                      className="hinge-btn-primary inline-flex items-center gap-2 px-6 py-3 font-mono text-[10.5px] font-semibold tracking-[0.14em] uppercase cursor-pointer"
                    >
                      <span>{copy.hero.ctaPrimary}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateToView('studio3d')}
                      className="inline-flex items-center gap-2 px-5 py-3 font-mono text-[10.5px] font-semibold tracking-[0.14em] uppercase border border-black/20 dark:border-white/20 bg-white dark:bg-transparent text-[#0E1116] dark:text-[#F4F1EB] hover:border-[#D4551A] hover:text-[#D4551A] transition-colors cursor-pointer"
                    >
                      <Box className="w-3.5 h-3.5" />
                      <span>3D &amp; AR</span>
                    </button>
                  </div>

                  <div className="pt-3 border-t border-black/10 dark:border-white/10 max-w-xs flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] tracking-[0.12em] text-[#5B6472] dark:text-neutral-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Phone className="w-3 h-3 text-[#D4551A]" />
                      093 819 45 91
                    </span>
                    <span className="text-[#B8935A]">•</span>
                    <span>Gò Vấp, TP.HCM</span>
                  </div>
                </div>

                {/* Right Crisp Architectural 3D Gallery Frame (Single Border, Zero Overflow) */}
                <div className="lg:col-span-7">
                  <div className="bg-white dark:bg-[#14171E] p-2 border border-black/12 dark:border-white/12 shadow-[0_26px_64px_-34px_rgba(14,17,22,0.32)]">
                    <div className="h-[360px] sm:h-[440px] lg:h-[500px] w-full overflow-hidden">
                      <Suspense
                        fallback={
                          <div className="w-full h-full bg-[#ECE7DE] overflow-hidden">
                            <img
                              src="/photos/ref-pavilion.jpg"
                              alt="CUBIC Architecture"
                              fetchPriority="high"
                              className="w-full h-full object-cover"
                            />
                          </div>
                        }
                      >
                        <HeroVilla3D locale={locale} />
                      </Suspense>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Full-Width Architectural Metrics Ribbon (Balanced Vertical Rhythm) */}
            <div className="border-t border-black/10 dark:border-white/10 bg-white dark:bg-[#111419]">
              <div className="max-w-[1440px] mx-auto grid grid-cols-2 lg:grid-cols-4">
                {[
                  { idx: '01', value: '12+', label: locale === 'vi' ? 'Năm kinh nghiệm' : 'Years Practice' },
                  { idx: '02', value: '68+', label: locale === 'vi' ? 'Công trình bàn giao' : 'Built Commissions' },
                  { idx: '03', value: '98%', label: locale === 'vi' ? 'Đúng tiến độ & BOQ' : 'On-Budget Delivery' },
                  { idx: '04', value: '05 YR', label: locale === 'vi' ? 'Bảo hành kết cấu' : 'Structural Warranty' },
                ].map((m, idx) => (
                  <div
                    key={m.label}
                    className={`px-6 sm:px-8 py-5 flex items-center justify-between gap-4 ${
                      idx > 0 ? 'lg:border-l border-black/10 dark:border-white/10' : ''
                    } ${idx % 2 === 1 ? 'border-l border-black/10 dark:border-white/10' : ''} ${
                      idx >= 2 ? 'border-t border-black/10 dark:border-white/10 lg:border-t-0' : ''
                    }`}
                  >
                    <div className="flex flex-col gap-0.5">
                      <span className="font-serif text-3xl sm:text-[2.1rem] leading-none font-semibold tracking-tight text-[#0E1116] dark:text-[#F4F1EB]">
                        {m.value}
                      </span>
                      <span className="font-mono text-[9.5px] tracking-[0.12em] text-[#4A5260] dark:text-neutral-400 uppercase mt-1">
                        {m.label}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-[#B8935A]/80 self-start">{m.idx}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* 01 / MATERIAL MOODBOARD & DIGITAL SUITE */}
          <section className="bg-[#FAF8F4] dark:bg-[#0B0D11] py-14 sm:py-20">
            <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 space-y-10">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end pb-6 border-b border-black/10 dark:border-white/10">
                <div className="lg:col-span-7 space-y-2">
                  <div className="font-mono text-[10px] font-semibold tracking-[0.2em] text-[#D4551A] uppercase">
                    01 / {locale === 'vi' ? 'TRIẾT LÝ & VẬT LIỆU' : 'MATERIAL PHILOSOPHY'}
                  </div>
                  <h2 className="font-serif text-[clamp(1.85rem,2.9vw,2.7rem)] font-semibold leading-[1.12] tracking-[-0.015em]">
                    {locale === 'vi'
                      ? 'Kiến trúc chuẩn mực bắt đầu từ bề mặt vật liệu thật.'
                      : 'Authentic architecture begins with tactile material honesty.'}
                  </h2>
                </div>
                <p className="lg:col-span-5 text-[13.5px] leading-[1.65] text-[#4A5260] dark:text-neutral-400">
                  {locale === 'vi'
                    ? 'Kiểm chứng màu sắc, độ nhám và đơn giá thực tế từ các nhà cung cấp uy tín ngay trước khi triển khai hồ sơ thi công.'
                    : 'Compare finishes, surface roughness, and real-time supplier pricing directly before construction begins.'}
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 border border-black/12 dark:border-white/12 bg-white dark:bg-[#111419] overflow-hidden">
                <div className="lg:col-span-7 p-5 sm:p-6 space-y-4 border-b lg:border-b-0 lg:border-r border-black/10 dark:border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-semibold tracking-[0.16em] text-[#4A5260] dark:text-neutral-400 uppercase">
                      {locale === 'vi' ? 'BẢNG VẬT LIỆU TƯƠNG TÁC' : 'INTERACTIVE SWATCH BOARD'}
                    </span>
                    <button
                      type="button"
                      onClick={() => navigateToView('materials')}
                      className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#D4551A] hover:underline cursor-pointer"
                    >
                      <span>{locale === 'vi' ? 'Mở bảng giá đầy đủ' : 'Full Materials Hub'}</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {materials.slice(0, 8).map((mat) => {
                      const active = mat.id === activeMaterial?.id;
                      return (
                        <button
                          key={mat.id}
                          type="button"
                          onClick={() => setActiveMaterialId(mat.id)}
                          className={`group text-left p-2.5 border transition-all cursor-pointer ${
                            active
                              ? 'border-[#D4551A] bg-[#FAF8F4] dark:bg-white/6 shadow-sm'
                              : 'border-black/10 dark:border-white/10 hover:border-black/30'
                          }`}
                        >
                          <div
                            className="h-12 w-full border border-black/10 mb-2 transition-transform group-hover:scale-[1.02]"
                            style={{ backgroundColor: mat.swatchHex }}
                          />
                          <div className="font-mono text-[9.5px] text-[#5B6472] dark:text-neutral-400">{mat.code}</div>
                          <div className="text-[11.5px] font-semibold line-clamp-1 mt-0.5">{mat.name[locale]}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {activeMaterial && (
                  <div className="lg:col-span-5 p-6 bg-[#F0ECE4]/55 dark:bg-[#151820] flex flex-col justify-between gap-5">
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="space-y-1">
                          <span className="font-mono text-[10px] font-semibold tracking-[0.16em] text-[#D4551A] uppercase">
                            {activeMaterial.code} · {activeMaterial.origin}
                          </span>
                          <h3 className="font-serif text-2xl font-semibold leading-tight">
                            {activeMaterial.name[locale]}
                          </h3>
                        </div>
                        <span
                          className="w-11 h-11 shrink-0 border border-black/15"
                          style={{ backgroundColor: activeMaterial.swatchHex }}
                        />
                      </div>
                      <dl className="divide-y divide-black/10 dark:divide-white/10 text-xs">
                        <div className="py-2 flex justify-between gap-3">
                          <dt className="text-[#4A5260] dark:text-neutral-400">{locale === 'vi' ? 'Nhà cung cấp' : 'Supplier'}</dt>
                          <dd className="font-medium text-right">{activeMaterial.supplier}</dd>
                        </div>
                        <div className="py-2 flex justify-between gap-3">
                          <dt className="text-[#4A5260] dark:text-neutral-400">{locale === 'vi' ? 'Chứng chỉ' : 'Sustainability'}</dt>
                          <dd className="font-mono text-[11px]">{activeMaterial.sustainability}</dd>
                        </div>
                        <div className="py-2 flex justify-between gap-3 items-center">
                          <dt className="text-[#4A5260] dark:text-neutral-400">{locale === 'vi' ? 'Độ nhám' : 'Roughness'}</dt>
                          <dd className="flex items-center gap-2">
                            <span className="w-20 h-1.5 bg-black/10 dark:bg-white/15 overflow-hidden">
                              <span
                                className="block h-full bg-[#D4551A]"
                                style={{ width: `${Math.round(activeMaterial.roughness * 100)}%` }}
                              />
                            </span>
                            <span className="font-mono text-[10px]">{activeMaterial.roughness.toFixed(2)}</span>
                          </dd>
                        </div>
                      </dl>
                    </div>
                    <div className="pt-3 border-t border-black/10 dark:border-white/10 flex items-end justify-between gap-3">
                      <div>
                        <div className="font-mono text-[9.5px] uppercase text-[#4A5260] dark:text-neutral-400">
                          {locale === 'vi' ? 'Đơn giá tham chiếu' : 'Reference Price'}
                        </div>
                        <div className="font-mono text-xl font-semibold mt-0.5">
                          {formatMoney(activeMaterial.priceVnd, locale)}
                          <span className="text-xs font-normal text-[#4A5260] dark:text-neutral-400">/{activeMaterial.unit}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigateToView('materials')}
                        className="hinge-btn-primary px-4 py-2 font-mono text-[10px] font-semibold tracking-[0.12em] uppercase cursor-pointer"
                      >
                        <span>{locale === 'vi' ? 'DỰ TOÁN' : 'ESTIMATE'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* 3 Compact Platform Launchers */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  {
                    code: '04 · 3D & AR',
                    title: locale === 'vi' ? 'Phòng thí nghiệm 3D / Web AR' : '3D & Web AR Studio',
                    desc: locale === 'vi' ? 'Xoay 360°, tách lớp kết cấu, xuất DXF/SVG/PNG trực tiếp.' : 'Orbit 360°, explode slabs, export DXF/SVG/PNG live.',
                    Icon: Box,
                    to: 'studio3d' as ViewId,
                  },
                  {
                    code: '05 · LIVE BOM',
                    title: locale === 'vi' ? 'Thư viện vật liệu & Báo giá' : 'Live Material Pricing',
                    desc: locale === 'vi' ? 'Cập nhật biến động giá nhà cung cấp và lập dự toán m².' : 'Track supplier price shifts and calculate m² BOMs.',
                    Icon: Layers,
                    to: 'materials' as ViewId,
                  },
                  {
                    code: '06 · AI & CMS',
                    title: locale === 'vi' ? 'AI Tư vấn & Quản trị Studio' : 'AI Advisor & CMS',
                    desc: locale === 'vi' ? 'Gợi ý phối cảnh không gian bằng AI, CMS & bảng KTS.' : 'AI concepts, Headless CMS, team board & analytics.',
                    Icon: Sparkles,
                    to: 'workspace' as ViewId,
                  },
                ].map(({ code, title, desc, Icon, to }) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => navigateToView(to)}
                    className="hinge-card text-left bg-white dark:bg-[#111419] border border-black/10 dark:border-white/10 p-5 flex items-start justify-between gap-4 cursor-pointer group"
                  >
                    <div className="space-y-1.5">
                      <span className="font-mono text-[9.5px] font-semibold tracking-[0.16em] text-[#D4551A]">{code}</span>
                      <h3 className="text-[15px] font-semibold group-hover:text-[#D4551A] transition-colors">{title}</h3>
                      <p className="text-xs leading-relaxed text-[#4A5260] dark:text-neutral-400">{desc}</p>
                    </div>
                    <Icon className="w-4 h-4 shrink-0 text-[#4A5260] group-hover:text-[#D4551A] mt-1" />
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* 02 / FEATURED PROJECTS TEASER (Links to Full-Viewport Projects Archive) */}
          <section className="bg-[#F0ECE4] dark:bg-[#101318] border-y border-black/10 dark:border-white/10 py-14 sm:py-20">
            <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-black/10 dark:border-white/10">
                <div className="space-y-2">
                  <div className="font-mono text-[10px] font-semibold tracking-[0.2em] text-[#D4551A] uppercase">
                    02 / {copy.nav.projects}
                  </div>
                  <h2 className="font-serif text-[clamp(1.85rem,2.8vw,2.65rem)] font-semibold leading-[1.12]">
                    {copy.sections.projectsTitle}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigateToView('projects')}
                  className="hinge-btn-primary inline-flex items-center gap-2 px-5 py-2.5 font-mono text-[10.5px] font-semibold tracking-[0.14em] uppercase cursor-pointer self-start sm:self-auto"
                >
                  <span>{locale === 'vi' ? `XEM TOÀN BỘ ${projects.length} DỰ ÁN` : `VIEW ALL ${projects.length} WORKS`}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {featuredProjects.map((prj, idx) => (
                  <article
                    key={prj.id}
                    onClick={() => setSelectedProject(prj)}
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
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpen3D(prj);
                        }}
                        className="inline-flex items-center gap-1 absolute bottom-2.5 right-2.5 px-2.5 py-1 bg-[#0E1116]/90 text-white font-mono text-[9.5px] hover:bg-[#D4551A] transition-colors cursor-pointer"
                      >
                        <Box className="w-3 h-3" /> 3D/AR
                      </button>
                    </div>
                    <div className="p-4 flex flex-col gap-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-[15px] font-semibold line-clamp-1 group-hover:text-[#D4551A] transition-colors">
                            {prj.title[locale]}
                          </h3>
                          <p className="text-xs text-[#4A5260] dark:text-neutral-400 truncate mt-0.5">
                            {prj.location[locale]}
                          </p>
                        </div>
                        <span className="font-serif text-xl text-[#B8935A] leading-none shrink-0">
                          {prj.codeNum || String(idx + 1).padStart(2, '0')}
                        </span>
                      </div>
                      <div className="pt-2 border-t border-black/8 dark:border-white/8 flex items-center justify-between font-mono text-[10px] text-[#5B6472] dark:text-neutral-400">
                        <span>{prj.areaSqm} m² · {prj.year}</span>
                        <span className="text-[#D4551A] font-medium">{copy.common.viewDetails} →</span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>

          {/* 03 / LEADERSHIP TEAM & STUDIO PRINCIPALS */}
          <section className="bg-white dark:bg-[#0E1116] border-b border-black/10 dark:border-white/10 py-14 sm:py-20">
            <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-black/10 dark:border-white/10">
                <div className="space-y-2">
                  <div className="font-mono text-[10px] font-semibold tracking-[0.2em] text-[#D4551A] uppercase">
                    03 / {locale === 'vi' ? 'ĐỘI NGŨ CHỦ TRÌ' : 'STUDIO LEADERSHIP'}
                  </div>
                  <h2 className="font-serif text-[clamp(1.85rem,2.8vw,2.6rem)] font-semibold leading-[1.12]">
                    {locale === 'vi' ? 'Hội đồng kiến trúc sư & kỹ sư BIM.' : 'Principal architects & technical leads.'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigateToView('services')}
                  className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold tracking-[0.14em] text-[#D4551A] hover:underline uppercase cursor-pointer"
                >
                  <span>{locale === 'vi' ? 'Xem quy trình làm việc' : 'View Design Process'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {STUDIO_LEADERS.map((lead) => (
                  <div
                    key={lead.id}
                    className="hinge-card bg-[#FAF8F4] dark:bg-[#14171E] border border-black/10 dark:border-white/10 p-5 flex flex-col justify-between gap-5"
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span
                          className="w-12 h-12 flex items-center justify-center font-serif text-xl font-semibold text-white"
                          style={{ backgroundColor: lead.accent }}
                        >
                          {lead.monogram}
                        </span>
                        <span className="font-mono text-[10px] text-[#5B6472] dark:text-neutral-400">
                          {lead.years} {locale === 'vi' ? 'NĂM KN' : 'YRS'}
                        </span>
                      </div>
                      <div>
                        <h3 className="text-[15px] font-semibold leading-snug">{lead.name}</h3>
                        <p className="text-[11px] font-mono text-[#D4551A] mt-0.5">{lead.role[locale]}</p>
                      </div>
                      <p className="text-xs leading-relaxed text-[#4A5260] dark:text-neutral-400">
                        {lead.specialty[locale]}
                      </p>
                    </div>
                    <div className="pt-3 border-t border-black/8 dark:border-white/8 font-mono text-[10px] text-[#5B6472] dark:text-neutral-400">
                      {lead.credentials}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* 04 / AWARDS & MATERIAL PARTNERS LEDGER */}
          <section className="architect-grid-warm border-b border-black/10 dark:border-white/10 py-14 sm:py-16">
            <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 grid grid-cols-1 lg:grid-cols-12 gap-10">
              {/* Awards */}
              <div className="lg:col-span-6 space-y-5">
                <div className="flex items-center gap-2 font-mono text-[10px] font-semibold tracking-[0.2em] text-[#D4551A] uppercase">
                  <Award className="w-3.5 h-3.5" />
                  <span>{locale === 'vi' ? 'GHI NHẬN & CHỨNG NHẬN' : 'RECOGNITION & CERTIFICATIONS'}</span>
                </div>
                <div className="divide-y divide-black/12 dark:divide-white/12 border-y border-black/12 dark:border-white/12">
                  {STUDIO_AWARDS.map((aw) => (
                    <div key={aw.year + aw.org} className="py-3.5 flex items-baseline justify-between gap-4">
                      <div className="flex items-baseline gap-4">
                        <span className="font-mono text-xs font-semibold text-[#D4551A]">{aw.year}</span>
                        <span className="text-[14px] font-semibold">{aw.title[locale]}</span>
                      </div>
                      <span className="font-mono text-[10px] text-[#5B6472] dark:text-neutral-400 text-right shrink-0">
                        {aw.org}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Partners */}
              <div className="lg:col-span-6 space-y-5">
                <div className="font-mono text-[10px] font-semibold tracking-[0.2em] text-[#D4551A] uppercase">
                  {locale === 'vi' ? 'ĐỐI TÁC VẬT LIỆU & THIẾT BỊ' : 'MATERIAL & SYSTEM PARTNERS'}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {PARTNER_BRANDS.map((brand) => (
                    <div
                      key={brand.name}
                      className="bg-white dark:bg-[#14171E] border border-black/10 dark:border-white/10 p-3.5 flex flex-col justify-between gap-1.5"
                    >
                      <span className="font-serif text-lg font-semibold leading-none">{brand.name}</span>
                      <span className="font-mono text-[9.5px] text-[#5B6472] dark:text-neutral-400">
                        {brand.category[locale]}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* 05 / TESTIMONIALS */}
          <section className="bg-[#FAF8F4] dark:bg-[#0B0D11] border-b border-black/10 dark:border-white/10 py-14 sm:py-20">
            <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 space-y-8">
              <div className="space-y-2">
                <div className="font-mono text-[10px] font-semibold tracking-[0.2em] text-[#D4551A] uppercase">
                  {locale === 'vi' ? 'CHIA SẺ TỪ GIA CHỦ' : 'CLIENT PERSPECTIVES'}
                </div>
                <h2 className="font-serif text-[clamp(1.85rem,2.7vw,2.5rem)] font-semibold">
                  {locale === 'vi' ? 'Trải nghiệm thực tế sau bàn giao.' : 'Built trust after handover.'}
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {TESTIMONIALS.map((t) => (
                  <blockquote
                    key={t.id}
                    className="bg-white dark:bg-[#14171E] border border-black/10 dark:border-white/10 p-6 flex flex-col justify-between gap-6"
                  >
                    <div className="space-y-3">
                      <Quote className="w-5 h-5 text-[#B8935A]" />
                      <p className="text-[13.5px] leading-[1.68] text-[#2B313B] dark:text-neutral-200 italic">
                        “{t.quote[locale]}”
                      </p>
                    </div>
                    <footer className="pt-4 border-t border-black/8 dark:border-white/8 flex items-end justify-between gap-2">
                      <div>
                        <div className="text-[13px] font-semibold">{t.author}</div>
                        <div className="text-[11px] text-[#5B6472] dark:text-neutral-400">{t.projectLabel[locale]}</div>
                      </div>
                      <span className="font-mono text-[10px] text-[#D4551A]">{t.areaSqm}m² · {t.year}</span>
                    </footer>
                  </blockquote>
                ))}
              </div>
            </div>
          </section>

          {/* 06 / JOURNAL MAGAZINE SPLIT */}
          <section className="bg-white dark:bg-[#0E1116] py-14 sm:py-20">
            <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-black/10 dark:border-white/10">
                <div className="space-y-2">
                  <div className="font-mono text-[10px] font-semibold tracking-[0.2em] text-[#D4551A] uppercase">
                    {copy.sections.journalKicker}
                  </div>
                  <h2 className="font-serif text-[clamp(1.85rem,2.7vw,2.5rem)] font-semibold">
                    {copy.sections.journalTitle}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigateToView('admin')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 border border-black/15 dark:border-white/20 font-mono text-[10px] font-semibold tracking-[0.14em] uppercase hover:border-[#D4551A] hover:text-[#D4551A] cursor-pointer"
                >
                  <span>{locale === 'vi' ? 'QUẢN TRỊ CMS' : 'OPEN ADMIN CMS'}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {leadArticle && (
                  <article
                    onClick={() => setActiveArticle(leadArticle)}
                    className="lg:col-span-7 hinge-card bg-[#FAF8F4] dark:bg-[#14171E] border border-black/10 dark:border-white/10 overflow-hidden cursor-pointer group flex flex-col"
                  >
                    <div className="aspect-[16/9] overflow-hidden bg-neutral-200 dark:bg-neutral-900">
                      <img
                        src={leadArticle.image || '/photos/twilight-villa.jpg'}
                        alt={leadArticle.title[locale]}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    </div>
                    <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-2">
                        <div className="font-mono text-[10px] font-semibold tracking-[0.16em] text-[#D4551A] uppercase">
                          {leadArticle.category} · {leadArticle.readTimeMin} MIN
                        </div>
                        <h3 className="font-serif text-2xl sm:text-[1.8rem] font-semibold leading-snug group-hover:text-[#D4551A] transition-colors">
                          {leadArticle.title[locale]}
                        </h3>
                        <p className="text-[13px] leading-relaxed text-[#4A5260] dark:text-neutral-400 line-clamp-2">
                          {leadArticle.excerpt[locale]}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold tracking-[0.12em] group-hover:text-[#D4551A]">
                        <span>{copy.common.readArticle}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </article>
                )}

                <div className="lg:col-span-5 flex flex-col gap-5">
                  {secondaryArticles.map((art) => (
                    <article
                      key={art.id}
                      onClick={() => setActiveArticle(art)}
                      className="lg:flex-1 hinge-card bg-[#FAF8F4] dark:bg-[#14171E] border border-black/10 dark:border-white/10 overflow-hidden cursor-pointer group grid grid-cols-1 sm:grid-cols-12"
                    >
                      <div className="sm:col-span-5 aspect-[16/10] sm:aspect-auto overflow-hidden bg-neutral-200 dark:bg-neutral-900">
                        <img
                          src={art.image || '/photos/interior-fitout.jpg'}
                          alt={art.title[locale]}
                          loading="lazy"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
                        />
                      </div>
                      <div className="sm:col-span-7 p-5 flex flex-col justify-between gap-3">
                        <div className="space-y-1.5">
                          <div className="font-mono text-[9.5px] font-semibold tracking-[0.16em] text-[#D4551A] uppercase">
                            {art.category} · {art.readTimeMin} MIN
                          </div>
                          <h3 className="font-serif text-lg font-semibold leading-snug group-hover:text-[#D4551A] transition-colors line-clamp-2">
                            {art.title[locale]}
                          </h3>
                          <p className="text-xs leading-relaxed text-[#4A5260] dark:text-neutral-400 line-clamp-2">
                            {art.excerpt[locale]}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#D4551A]">
                          <span>{copy.common.readArticle}</span>
                          <ArrowRight className="w-3 h-3" />
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </main>
      )}

      {/* =======================================================
          VIEW 02: PROJECTS — FULL-VIEWPORT ARCHIVE (GRID / LEDGER)
         ======================================================= */}
      {view === 'projects' && (
        <ProjectsArchiveView
          projects={projects}
          locale={locale}
          onSelectProject={(p) => setSelectedProject(p)}
          onOpen3D={handleOpen3D}
          onLocateOnMap={handleLocateOnMap}
        />
      )}

      {/* =======================================================
          VIEW 03: SERVICES — FULL-VIEWPORT DOSSIER, FEES & FAQ
         ======================================================= */}
      {view === 'services' && (
        <ServicesDossierView
          locale={locale}
          onSelectService={(s) => setSelectedService(s)}
          onConsultService={handleConsultService}
          onOpenBooking={() => setConsultOpen(true)}
        />
      )}

      {/* =======================================================
          VIEW 04: 3D & WEB AR LAB — FULL-VIEWPORT WORKSPACE
         ======================================================= */}
      {view === 'studio3d' && (
        <main className="view-stage flex-1 min-h-[calc(100vh-64px)] w-full bg-[#FAF8F4] dark:bg-[#0B0D11]">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
            <Suspense fallback={<ModuleSkeleton />}>
              <Studio3DViewer
                activeProject={studio3dProject}
                projects={projects}
                locale={locale}
                isDarkTheme={isDark}
                onSelectProject={setStudio3dProject}
                onTrackEvent={trackEvent}
              />
            </Suspense>
          </div>
        </main>
      )}

      {/* =======================================================
          VIEW 05: MATERIALS & LIVE PRICING — FULL-VIEWPORT HUB
         ======================================================= */}
      {view === 'materials' && (
        <main className="view-stage flex-1 min-h-[calc(100vh-64px)] w-full bg-[#FAF8F4] dark:bg-[#0B0D11]">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
            <Suspense fallback={<ModuleSkeleton />}>
              <MaterialsHub
                materials={materials}
                locale={locale}
                onRefreshPrices={handleRefreshPrices}
                onTrackEvent={trackEvent}
              />
            </Suspense>
          </div>
        </main>
      )}

      {/* =======================================================
          VIEW 06: AI ADVISOR / CMS / COLLAB / ANALYTICS — FULL-VIEWPORT
         ======================================================= */}
      {view === 'workspace' && (
        <main className="view-stage flex-1 min-h-[calc(100vh-64px)] w-full bg-[#FAF8F4] dark:bg-[#0B0D11]">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
            <Suspense fallback={<ModuleSkeleton />}>
              <StudioWorkspace
                locale={locale}
                projects={projects}
                articles={articles}
                tasks={tasks}
                analytics={analytics}
                lastSyncedAt={lastSyncedAt}
                onSyncNow={handleSyncNow}
                onCreateProject={handleCreateProject}
                onDeleteProject={handleDeleteProject}
                onCreateArticle={handleCreateArticle}
                onDeleteArticle={handleDeleteArticle}
                onCreateTask={handleCreateTask}
                onToggleTask={handleToggleTask}
                onAddComment={handleAddComment}
                onTrackEvent={trackEvent}
              />
            </Suspense>
          </div>
        </main>
      )}

      {/* =======================================================
          VIEW 07: CONTACT & LIVE MAP — FULL-VIEWPORT STUDIO PAGE
         ======================================================= */}
      {view === 'contact' && (
        <main className="view-stage flex-1 min-h-[calc(100vh-64px)] w-full bg-[#F0ECE4] dark:bg-[#0F1217]">
          <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-10 sm:py-12 space-y-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
              {/* Left Light Studio Coordinates Sheet */}
              <div className="lg:col-span-5 bg-white dark:bg-[#14171E] border border-black/12 dark:border-white/12 p-7 sm:p-9 flex flex-col justify-between gap-7">
                <div className="space-y-3">
                  <div className="font-mono text-[10px] font-semibold tracking-[0.2em] text-[#D4551A] uppercase">
                    07 / {copy.nav.contact}
                  </div>
                  <h1 className="font-serif text-[clamp(2rem,3vw,2.9rem)] font-semibold leading-[1.08] tracking-[-0.02em]">
                    {copy.sections.contactTitle}
                  </h1>
                  <p className="text-[13.5px] leading-relaxed text-[#4A5260] dark:text-neutral-400">
                    {copy.sections.contactSub}
                  </p>
                </div>

                <div className="space-y-4 border-l-2 border-[#D4551A] pl-4">
                  <div>
                    <div className="font-mono text-[9.5px] tracking-[0.18em] text-[#5B6472] dark:text-neutral-400 uppercase">
                      HOTLINE / ZALO
                    </div>
                    <a
                      href="tel:+84938194591"
                      className="mt-0.5 block font-mono text-lg font-semibold hover:text-[#D4551A] transition-colors"
                    >
                      {hqOffice.phone}
                    </a>
                  </div>
                  <div>
                    <div className="font-mono text-[9.5px] tracking-[0.18em] text-[#5B6472] dark:text-neutral-400 uppercase">
                      {locale === 'vi' ? 'VĂN PHÒNG STUDIO' : 'STUDIO ADDRESS'}
                    </div>
                    <div className="mt-0.5 text-[13.5px] leading-relaxed">{hqOffice.address[locale]}</div>
                  </div>
                  <div>
                    <div className="font-mono text-[9.5px] tracking-[0.18em] text-[#5B6472] dark:text-neutral-400 uppercase">
                      {locale === 'vi' ? 'GIỜ LÀM VIỆC' : 'STUDIO HOURS'}
                    </div>
                    <div className="mt-0.5 text-xs font-mono text-[#4A5260] dark:text-neutral-300">
                      {locale === 'vi' ? 'Thứ 2 – Thứ 7 · 08:30 – 18:00' : 'Mon – Sat · 08:30 – 18:00'}
                    </div>
                  </div>
                  <div>
                    <div className="font-mono text-[9.5px] tracking-[0.18em] text-[#5B6472] dark:text-neutral-400 uppercase">
                      WEBSITE
                    </div>
                    <a
                      href="https://cubicarchi.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-0.5 block font-mono text-xs text-[#D4551A] hover:underline"
                    >
                      https://cubicarchi.com
                    </a>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setConsultOpen(true)}
                  className="w-full py-3.5 px-4 border border-black/15 dark:border-white/20 font-mono text-[10.5px] font-semibold tracking-[0.14em] uppercase hover:border-[#D4551A] hover:text-[#D4551A] transition-colors cursor-pointer"
                >
                  {locale === 'vi'
                    ? 'ĐẶT LỊCH & THANH TOÁN GIỮ CHỖ →'
                    : 'ONLINE CONSULTATION & DEPOSIT →'}
                </button>
              </div>

              {/* Right Deep Ink Consultation Card */}
              <form
                onSubmit={handleContactSubmit}
                className="lg:col-span-7 bg-[#0E1116] text-[#F4F1EB] border border-[#0E1116] dark:border-white/12 p-7 sm:p-9 space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1.5">
                    <span className="font-mono text-[9.5px] tracking-[0.16em] text-neutral-400 uppercase">
                      {locale === 'vi' ? 'HỌ VÀ TÊN *' : 'FULL NAME *'}
                    </span>
                    <input
                      type="text"
                      required
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder={locale === 'vi' ? 'Nguyễn Văn A' : 'Your name'}
                      className="w-full px-3.5 py-2.5 text-[13px] bg-[#161A22] border border-white/12 text-[#F4F1EB] placeholder:text-neutral-500 focus:outline-none focus:border-[#D4551A]"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="font-mono text-[9.5px] tracking-[0.16em] text-neutral-400 uppercase">
                      {locale === 'vi' ? 'ĐIỆN THOẠI / ZALO *' : 'PHONE / ZALO *'}
                    </span>
                    <input
                      type="tel"
                      required
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      placeholder="093 819 45 91"
                      className="w-full px-3.5 py-2.5 text-[13px] bg-[#161A22] border border-white/12 text-[#F4F1EB] placeholder:text-neutral-500 focus:outline-none focus:border-[#D4551A]"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1.5">
                    <span className="font-mono text-[9.5px] tracking-[0.16em] text-neutral-400 uppercase">EMAIL</span>
                    <input
                      type="email"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="studio@example.com"
                      className="w-full px-3.5 py-2.5 text-[13px] bg-[#161A22] border border-white/12 text-[#F4F1EB] placeholder:text-neutral-500 focus:outline-none focus:border-[#D4551A]"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="font-mono text-[9.5px] tracking-[0.16em] text-neutral-400 uppercase">
                      {locale === 'vi' ? 'DỊCH VỤ QUAN TÂM' : 'SERVICE'}
                    </span>
                    <select
                      value={contactService}
                      onChange={(e) => setContactService(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-[13px] bg-[#161A22] border border-white/12 text-[#F4F1EB] focus:outline-none focus:border-[#D4551A]"
                    >
                      {INITIAL_SERVICES.map((s) => {
                        const val = `${s.code} — ${s.title[locale]}`;
                        return (
                          <option key={s.id} value={val}>
                            {val}
                          </option>
                        );
                      })}
                    </select>
                  </label>
                </div>

                <label className="block space-y-1.5">
                  <span className="font-mono text-[9.5px] tracking-[0.16em] text-neutral-400 uppercase">
                    {locale === 'vi' ? 'LOẠI HÌNH & DIỆN TÍCH' : 'TYPOLOGY & AREA'}
                  </span>
                  <input
                    type="text"
                    value={contactScale}
                    onChange={(e) => setContactScale(e.target.value)}
                    placeholder={locale === 'vi' ? 'VD: Biệt thự 300m² / Căn hộ 120m²' : 'e.g. Villa 300m²'}
                    className="w-full px-3.5 py-2.5 text-[13px] bg-[#161A22] border border-white/12 text-[#F4F1EB] placeholder:text-neutral-500 focus:outline-none focus:border-[#D4551A]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="font-mono text-[9.5px] tracking-[0.16em] text-neutral-400 uppercase">
                    {locale === 'vi' ? 'MÔ TẢ NHU CẦU *' : 'PROJECT BRIEF *'}
                  </span>
                  <textarea
                    required
                    rows={4}
                    value={contactMsg}
                    onChange={(e) => setContactMsg(e.target.value)}
                    placeholder={
                      locale === 'vi'
                        ? 'Vị trí khu đất, phong cách mong muốn và thời gian dự kiến...'
                        : 'Site location, architectural style, and timeline...'
                    }
                    className="w-full px-3.5 py-2.5 text-[13px] bg-[#161A22] border border-white/12 text-[#F4F1EB] placeholder:text-neutral-500 focus:outline-none focus:border-[#D4551A]"
                  />
                </label>

                {contactResult && (
                  <div
                    className={`flex items-start gap-2.5 p-3 text-xs border ${
                      contactResult.ok
                        ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
                        : 'bg-red-950/50 border-red-500/40 text-red-200'
                    }`}
                  >
                    {contactResult.ok && <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />}
                    <span>{contactResult.text}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={contactSubmitting}
                    className="hinge-btn-ember inline-flex items-center gap-2 px-7 py-3.5 font-mono text-[10.5px] font-semibold tracking-[0.14em] uppercase disabled:opacity-60 cursor-pointer"
                  >
                    <span>
                      {contactSubmitting
                        ? locale === 'vi'
                          ? 'ĐANG GỬI...'
                          : 'SENDING...'
                        : locale === 'vi'
                        ? 'GỬI YÊU CẦU TƯ VẤN'
                        : 'SEND INQUIRY'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-[11px] text-neutral-400">
                    {locale === 'vi' ? 'Phản hồi trong 24 giờ làm việc.' : '24-hour response time.'}
                  </span>
                </div>
              </form>
            </div>

            {/* Full-Width Free OpenStreetMap */}
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                  <h2 className="font-serif text-2xl font-semibold">{copy.sections.mapTitle}</h2>
                  <p className="text-xs text-[#4A5260] dark:text-neutral-400 mt-0.5">{copy.sections.mapSub}</p>
                </div>
                <span className="font-mono text-[10px] font-semibold tracking-[0.16em] text-[#D4551A]">
                  10.84°N, 106.65°E
                </span>
              </div>
              <FreeProjectMap
                offices={INITIAL_OFFICES}
                projects={projects}
                locale={locale}
                focusTarget={mapFocus}
                onSelectProject={(p) => setSelectedProject(p)}
              />
            </div>
          </div>
        </main>
      )}

      {/* =======================================================
          VIEW 08: ADMIN CMS & ACCOUNT MANAGEMENT — FULL-VIEWPORT
         ======================================================= */}
      {view === 'admin' && (
        <Suspense fallback={<ModuleSkeleton />}>
          <AdminCMS
            locale={locale}
            authToken={authToken}
            authUser={authUser}
            projects={projects}
            articles={articles}
            materials={materials}
            analytics={analytics}
            onAuthChange={(token, user) => {
              setAuthToken(token);
              setAuthUser(user);
            }}
            onLogout={() => {
              setAuthToken('');
              setAuthUser(null);
            }}
            onProjectsChange={(next) => {
              setProjects(next);
              setLastSyncedAt(new Date().toISOString());
            }}
            onArticlesChange={(next) => {
              setArticles(next);
              setLastSyncedAt(new Date().toISOString());
            }}
            onMaterialsChange={(next) => {
              setMaterials(next);
              setLastSyncedAt(new Date().toISOString());
            }}
            onRefreshPrices={handleRefreshPrices}
          />
        </Suspense>
      )}

      {/* =======================================================
          COMPACT REFINED FOOTER
         ======================================================= */}
      <footer className="bg-white dark:bg-[#090B0E] border-t border-black/10 dark:border-white/10 text-[#4A5260] dark:text-[#9CA3AF] no-print">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-10 grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-5 space-y-3">
            <CubicLogo lightText={isDark} />
            <p className="text-xs leading-relaxed max-w-sm">
              {locale === 'vi'
                ? 'Kiến tạo không gian sống và làm việc chuẩn mực, kết hợp tư duy kiến trúc đương đại với giá trị thi công bền vững.'
                : 'Crafting benchmark residential and commercial environments uniting contemporary architecture with enduring construction fidelity.'}
            </p>
          </div>

          <div className="md:col-span-4 space-y-2.5">
            <div className="font-mono text-[10px] font-semibold tracking-[0.18em] text-[#0E1116] dark:text-[#F4F1EB] uppercase">
              {locale === 'vi' ? 'ĐIỀU HƯỚNG' : 'NAVIGATION'}
            </div>
            <div className="grid grid-cols-2 gap-y-1.5 gap-x-6 text-xs">
              {primaryTabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => navigateToView(t.id)}
                  className="text-left hover:text-[#D4551A] transition-colors cursor-pointer"
                >
                  {t.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => navigateToView('admin')}
                className="text-left font-medium text-[#D4551A] hover:underline cursor-pointer"
              >
                Admin CMS
              </button>
            </div>
          </div>

          <div className="md:col-span-3 space-y-1.5 text-xs">
            <div className="font-mono text-[10px] font-semibold tracking-[0.18em] text-[#0E1116] dark:text-[#F4F1EB] uppercase">
              STUDIO
            </div>
            <div className="font-mono text-[#0E1116] dark:text-neutral-200 font-medium">093 819 45 91</div>
            <div className="leading-relaxed">50/15 Đường 45, P. An Hội Tây, Gò Vấp, TP.HCM</div>
            <a
              href="https://cubicarchi.com"
              target="_blank"
              rel="noopener noreferrer"
              className="block font-mono text-[#D4551A] hover:underline"
            >
              https://cubicarchi.com
            </a>
          </div>
        </div>

        <div className="border-t border-black/8 dark:border-white/8">
          <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-3.5 flex flex-col sm:flex-row justify-between gap-2 text-[11px] text-[#5B6472] dark:text-neutral-500">
            <span>© 2026 CUBIC Architecture &amp; Interior. All rights reserved.</span>
            <span>Map data © OpenStreetMap contributors</span>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Touch Navigation Bar */}
      <nav
        className="lg:hidden fixed inset-x-0 bottom-0 z-40 h-14 bg-[#FAF8F4]/96 dark:bg-[#0B0D11]/96 border-t border-black/10 dark:border-white/12 grid grid-cols-5 backdrop-blur-md no-print"
        aria-label="Mobile Navigation"
      >
        {[
          { id: 'home' as ViewId, label: locale === 'vi' ? 'Tổng quan' : 'Home', Icon: Home },
          { id: 'projects' as ViewId, label: locale === 'vi' ? 'Dự án' : 'Works', Icon: LayoutGrid },
          { id: 'services' as ViewId, label: locale === 'vi' ? 'Dịch vụ' : 'Services', Icon: Wrench },
          { id: 'studio3d' as ViewId, label: '3D/AR', Icon: Compass },
          { id: 'contact' as ViewId, label: locale === 'vi' ? 'Liên hệ' : 'Contact', Icon: Phone },
        ].map(({ id, label, Icon }) => {
          const active = view === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => navigateToView(id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
                active ? 'text-[#D4551A]' : 'text-[#5B6472] dark:text-neutral-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-[68px]">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Offline Toast */}
      {!isOnline && (
        <div className="fixed bottom-16 lg:bottom-4 left-4 z-50 inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#D4551A] text-white shadow-lg no-print">
          <WifiOff className="w-3.5 h-3.5" />
          <span>{copy.common.offlineBanner}</span>
        </div>
      )}

      {/* Fullscreen Architectural Index Menu */}
      <FullScreenIndexMenu
        open={indexMenuOpen}
        activeView={view}
        locale={locale}
        onClose={() => setIndexMenuOpen(false)}
        onNavigate={navigateToView}
        onChangeLocale={changeLocale}
        onOpenBooking={() => setConsultOpen(true)}
      />

      {/* Modals */}
      <ServiceDetailModal
        service={selectedService}
        locale={locale}
        onClose={() => setSelectedService(null)}
        onConsultService={handleConsultService}
      />

      <ProjectDetailModal
        project={selectedProject}
        allProjects={projects}
        materials={materials}
        locale={locale}
        onClose={() => setSelectedProject(null)}
        onSelectProject={(p) => setSelectedProject(p)}
        onOpen3D={handleOpen3D}
        onLocateOnMap={handleLocateOnMap}
        onConsultSimilar={handleConsultSimilar}
        onTrackEvent={trackEvent}
      />

      <ConsultationModal
        open={consultOpen}
        locale={locale}
        onClose={() => setConsultOpen(false)}
        onBookingCreated={(bkg: BookingRecord) => {
          setAnalytics((prev) => ({
            ...prev,
            bookingsCount: prev.bookingsCount + 1,
            revenueDepositVnd: prev.revenueDepositVnd + bkg.depositVnd,
          }));
        }}
      />

      {/* Luminous Editorial Journal Reader Modal */}
      {activeArticle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1116]/75 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveArticle(null)}
        >
          <article
            className="relative w-full max-w-2xl bg-[#FAF8F4] dark:bg-[#14171E] text-[#0E1116] dark:text-[#F4F1EB] border border-black/15 dark:border-white/15 p-6 sm:p-8 space-y-4 shadow-2xl my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActiveArticle(null)}
              aria-label="Close"
              className="absolute top-4 right-4 w-9 h-9 flex items-center justify-center border border-black/15 dark:border-white/15 text-[#4A5260] dark:text-neutral-300 hover:text-[#D4551A] hover:border-[#D4551A] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="font-mono text-[10px] font-semibold tracking-[0.18em] text-[#D4551A] uppercase pr-10">
              {activeArticle.category} · {activeArticle.author}
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold leading-tight tracking-[-0.015em] pr-10">
              {activeArticle.title[locale]}
            </h2>
            {activeArticle.image && (
              <div className="aspect-[16/9] overflow-hidden border border-black/10 dark:border-white/10 bg-neutral-200 dark:bg-neutral-900">
                <img
                  src={activeArticle.image}
                  alt={activeArticle.title[locale]}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <p className="text-[14px] leading-[1.7] text-[#2B313B] dark:text-neutral-300 whitespace-pre-wrap">
              {activeArticle.content[locale]}
            </p>
            <div className="pt-3 border-t border-black/10 dark:border-white/10 flex items-center justify-between text-[11px] font-mono text-[#5B6472] dark:text-neutral-400">
              <span>{activeArticle.publishedAt}</span>
              <span>{activeArticle.readTimeMin} min read</span>
            </div>
          </article>
        </div>
      )}
    </div>
  );
}
