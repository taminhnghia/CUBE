import {
  AlertCircle,
  ArrowUpRight,
  Building2,
  Check,
  CheckCircle2,
  Crown,
  FileText,
  Inbox,
  KeyRound,
  Layers,
  LayoutDashboard,
  Lock,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { Fragment, useCallback, useEffect, useState, type FormEvent } from 'react';
import type {
  AnalyticsSummary,
  ArticleItem,
  AuditLogEntry,
  AuthStatus,
  BookingRecord,
  ContactInquiry,
  Locale,
  MaterialItem,
  PermissionKey,
  ProjectCategory,
  ProjectItem,
  PublicUser,
  PublishStatus,
  UserRole,
} from '../types.ts';
import { formatMoney } from '../utils/i18n.ts';
import {
  PERMISSION_CATALOG,
  permissionsMatchDefaults,
  ROLE_CATALOG,
  ROLE_DEFAULT_PERMISSIONS,
  userHasPermission,
  VALID_ROLES,
} from '../utils/permissions.ts';

type AdminTab = 'overview' | 'projects' | 'articles' | 'leads' | 'materials' | 'accounts';

interface AdminOverviewData {
  counts: {
    projects: number;
    publishedProjects: number;
    articles: number;
    materials: number;
    tasksOpen: number;
    inquiries: number;
    bookings: number;
    users: number;
  };
  revenueDepositVnd: number;
  auditLogs: AuditLogEntry[];
}

interface AdminCMSProps {
  locale: Locale;
  authToken: string;
  authUser: PublicUser | null;
  projects: ProjectItem[];
  articles: ArticleItem[];
  materials: MaterialItem[];
  analytics: AnalyticsSummary;
  onAuthChange: (token: string, user: PublicUser) => void;
  onLogout: () => void;
  onProjectsChange: (next: ProjectItem[]) => void;
  onArticlesChange: (next: ArticleItem[]) => void;
  onMaterialsChange: (next: MaterialItem[]) => void;
  onRefreshPrices: () => Promise<void>;
}

const PHOTO_LIBRARY = [
  '/photos/monolith-villa.jpg',
  '/photos/courtyard-house.jpg',
  '/photos/horizon-penthouse.jpg',
  '/photos/wabi-sabi-residence.jpg',
  '/photos/atelier-noir.jpg',
  '/photos/solis-cliff-villa.jpg',
  '/photos/raw-concrete-townhouse.jpg',
  '/photos/kanso-renovation.jpg',
  '/photos/serenity-timber-loft.jpg',
  '/photos/twilight-villa.jpg',
  '/photos/interior-fitout.jpg',
  '/photos/ref-pavilion.jpg',
  '/photos/ref-halong.jpg',
  '/photos/ref-indochine.jpg',
  '/photos/ref-office.jpg',
  '/photos/ref-penthouse.jpg',
  '/photos/ref-resort.jpg',
];

const PERMISSION_GROUP_LABELS: Record<'cms' | 'business' | 'system', { vi: string; en: string }> = {
  cms: { vi: 'Nội dung & Vật liệu CMS', en: 'CMS Content & Materials' },
  business: { vi: 'Khách hàng & Cộng tác', en: 'Clients & Collaboration' },
  system: { vi: 'Hệ thống & Bảo mật', en: 'System & Security' },
};

interface SafeJsonResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  error: string | null;
  networkError: boolean;
}

async function safeFetchJson<T = Record<string, unknown>>(
  url: string,
  init: RequestInit = {},
): Promise<SafeJsonResult<T>> {
  try {
    const res = await fetch(url, {
      ...init,
      cache: 'no-store',
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        ...(init.headers || {}),
      },
    });
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('application/json')) {
      return {
        ok: false,
        status: res.status,
        data: null,
        error: null,
        networkError: true,
      };
    }
    const data = (await res.json().catch(() => null)) as T | null;
    if (!data) {
      return {
        ok: false,
        status: res.status,
        data: null,
        error: null,
        networkError: true,
      };
    }
    const maybeError =
      typeof data === 'object' && 'error' in data
        ? (data as { error?: unknown }).error
        : undefined;
    const errMsg = typeof maybeError === 'string' ? maybeError : null;
    return {
      ok: res.ok,
      status: res.status,
      data,
      error: res.ok ? null : errMsg,
      networkError: false,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      data: null,
      error: null,
      networkError: true,
    };
  }
}

export function AdminCMS({
  locale,
  authToken,
  authUser,
  projects,
  articles,
  materials,
  analytics,
  onAuthChange,
  onLogout,
  onProjectsChange,
  onArticlesChange,
  onMaterialsChange,
  onRefreshPrices,
}: AdminCMSProps) {
  const isVi = locale === 'vi';

  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [statusError, setStatusError] = useState('');

  // Auth form states
  const [setupName, setSetupName] = useState('CUBIC Studio Owner');
  const [authEmail, setAuthEmail] = useState('taminhnghia.com@gmail.com');
  const [authPassword, setAuthPassword] = useState('');
  const [authConfirmPassword, setAuthConfirmPassword] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState('');

  // Console state
  const [tab, setTab] = useState<AdminTab>('overview');
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Project editor state
  const [editingProject, setEditingProject] = useState<ProjectItem | null>(null);
  const [projectFormOpen, setProjectFormOpen] = useState(false);
  const [prjTitleVi, setPrjTitleVi] = useState('');
  const [prjTitleEn, setPrjTitleEn] = useState('');
  const [prjLocationVi, setPrjLocationVi] = useState('TP.HCM');
  const [prjCity, setPrjCity] = useState('TP.HCM');
  const [prjCategory, setPrjCategory] = useState<ProjectCategory>('residential');
  const [prjArea, setPrjArea] = useState(320);
  const [prjYear, setPrjYear] = useState(2026);
  const [prjLead, setPrjLead] = useState('KTS. Nguyễn Minh Quân');
  const [prjStatus, setPrjStatus] = useState<PublishStatus>('published');
  const [prjFeatured, setPrjFeatured] = useState(true);
  const [prjImage, setPrjImage] = useState(PHOTO_LIBRARY[0]);
  const [prjSummaryVi, setPrjSummaryVi] = useState('');
  const [confirmDeletePrjId, setConfirmDeletePrjId] = useState<string | null>(null);

  // Article editor state
  const [editingArticle, setEditingArticle] = useState<ArticleItem | null>(null);
  const [articleFormOpen, setArticleFormOpen] = useState(false);
  const [artTitleVi, setArtTitleVi] = useState('');
  const [artCategory, setArtCategory] = useState('Kiến trúc');
  const [artStatus, setArtStatus] = useState<PublishStatus>('published');
  const [artImage, setArtImage] = useState('/photos/twilight-villa.jpg');
  const [artExcerptVi, setArtExcerptVi] = useState('');
  const [artContentVi, setArtContentVi] = useState('');
  const [aiDrafting, setAiDrafting] = useState(false);
  const [confirmDeleteArtId, setConfirmDeleteArtId] = useState<string | null>(null);

  // Material editor drafts
  const [matDrafts, setMatDrafts] = useState<Record<string, { priceVnd: string; supplier: string; inStock: boolean }>>({});
  const [savingMatId, setSavingMatId] = useState<string | null>(null);
  const [refreshingPrices, setRefreshingPrices] = useState(false);

  // Account management state
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserRole, setNewUserRole] = useState<UserRole>('editor');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserCustomOpen, setNewUserCustomOpen] = useState(false);
  const [newUserPerms, setNewUserPerms] = useState<PermissionKey[]>([...ROLE_DEFAULT_PERMISSIONS.editor]);
  const [creatingUser, setCreatingUser] = useState(false);
  const [permUserId, setPermUserId] = useState<string | null>(null);
  const [permDraft, setPermDraft] = useState<PermissionKey[]>([]);
  const [savingPermUserId, setSavingPermUserId] = useState<string | null>(null);
  const [resetUserId, setResetUserId] = useState<string | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);

  // Own password change state
  const [currPw, setCurrPw] = useState('');
  const [nextPw, setNextPw] = useState('');
  const [changingPw, setChangingPw] = useState(false);

  const canWriteProjects = userHasPermission(authUser, 'projects:write');
  const canDeleteProjects = userHasPermission(authUser, 'projects:delete');
  const canWriteArticles = userHasPermission(authUser, 'articles:write');
  const canDeleteArticles = userHasPermission(authUser, 'articles:delete');
  const canWriteMaterials = userHasPermission(authUser, 'materials:write');
  const canReadLeads = userHasPermission(authUser, 'leads:read');
  const canManageLeads = userHasPermission(authUser, 'leads:manage');
  const canReadAudit = userHasPermission(authUser, 'audit:read');
  const canManageUsers = userHasPermission(authUser, 'users:manage');
  const isAdmin = authUser?.role === 'admin';

  const authHeaders = useCallback(
    () => ({
      'Content-Type': 'application/json',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    }),
    [authToken],
  );

  const flash = useCallback((ok: boolean, text: string) => {
    setNotice({ ok, text });
    setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  }, []);

  // Sync material drafts whenever materials update
  useEffect(() => {
    const next: Record<string, { priceVnd: string; supplier: string; inStock: boolean }> = {};
    for (const m of materials) {
      next[m.id] = {
        priceVnd: String(m.priceVnd),
        supplier: m.supplier,
        inStock: m.inStock,
      };
    }
    setMatDrafts(next);
  }, [materials]);

  // Check if first-run setup is needed when signed out (auto-retries once on transient failure)
  const checkAuthStatus = useCallback(async (isManualRetry = false) => {
    setStatusLoading(true);
    setStatusError('');
    if (isManualRetry) setAuthError('');

    const fetchOnce = () => safeFetchJson<AuthStatus>('/api/auth/status');
    let result = await fetchOnce();
    if (!result.ok && result.networkError) {
      await new Promise((r) => setTimeout(r, 600));
      result = await fetchOnce();
    }

    if (result.ok && result.data) {
      setAuthStatus(result.data);
      setStatusError('');
    } else {
      setAuthStatus(null);
      setStatusError(
        result.error ||
          (isVi
            ? 'Không kết nối được API máy chủ. Vui lòng thử lại hoặc tải lại trang (Ctrl+Shift+R).'
            : 'Unable to reach server API. Please retry or hard-reload (Ctrl+Shift+R).'),
      );
    }
    setStatusLoading(false);
  }, [isVi]);

  useEffect(() => {
    if (!authToken) {
      checkAuthStatus();
    }
  }, [authToken, checkAuthStatus]);

  // Load admin data when signed in
  const loadAdminData = useCallback(async () => {
    if (!authToken || !authUser) return;
    setLoadingData(true);
    try {
      const hdrs = { Authorization: `Bearer ${authToken}` };
      const ovRes = await fetch('/api/admin/overview', { headers: hdrs });
      if (ovRes.status === 401) {
        onLogout();
        return;
      }
      if (ovRes.ok) {
        const ov = (await ovRes.json()) as AdminOverviewData;
        setOverview(ov);
        if (ov.auditLogs) setAuditLogs(ov.auditLogs);
      }

      const requests: Promise<void>[] = [];
      if (userHasPermission(authUser, 'leads:read')) {
        requests.push(
          fetch('/api/admin/inquiries', { headers: hdrs }).then(async (r) => {
            if (r.ok) {
              const d = await r.json();
              setInquiries(Array.isArray(d.inquiries) ? d.inquiries : []);
            }
          }),
          fetch('/api/admin/bookings', { headers: hdrs }).then(async (r) => {
            if (r.ok) {
              const d = await r.json();
              setBookings(Array.isArray(d.bookings) ? d.bookings : []);
            }
          }),
        );
      } else {
        setInquiries([]);
        setBookings([]);
      }

      if (userHasPermission(authUser, 'audit:read')) {
        requests.push(
          fetch('/api/admin/audit', { headers: hdrs }).then(async (r) => {
            if (r.ok) {
              const d = await r.json();
              setAuditLogs(Array.isArray(d.auditLogs) ? d.auditLogs : []);
            }
          }),
        );
      } else {
        setAuditLogs([]);
      }

      if (userHasPermission(authUser, 'users:manage')) {
        requests.push(
          fetch('/api/admin/users', { headers: hdrs }).then(async (r) => {
            if (r.ok) {
              const d = await r.json();
              setUsers(Array.isArray(d.users) ? d.users : []);
            }
          }),
        );
      } else {
        setUsers([]);
      }

      await Promise.all(requests);
    } catch {
      flash(false, isVi ? 'Không thể tải dữ liệu quản trị.' : 'Failed to load admin data.');
    } finally {
      setLoadingData(false);
    }
  }, [authToken, authUser, onLogout, flash, isVi]);

  useEffect(() => {
    if (authToken && authUser) {
      loadAdminData();
    }
  }, [authToken, authUser, loadAdminData]);

  const handleSetupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (authPassword.length < 8) {
      setAuthError(isVi ? 'Mật khẩu tối thiểu 8 ký tự.' : 'Password must be at least 8 characters.');
      return;
    }
    if (authPassword !== authConfirmPassword) {
      setAuthError(isVi ? 'Mật khẩu xác nhận không khớp.' : 'Passwords do not match.');
      return;
    }
    setAuthSubmitting(true);
    const result = await safeFetchJson<{ token: string; user: PublicUser; error?: string }>(
      '/api/auth/setup',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: setupName, email: authEmail, password: authPassword }),
      },
    );
    setAuthSubmitting(false);

    if (result.ok && result.data?.token && result.data?.user) {
      setAuthPassword('');
      setAuthConfirmPassword('');
      onAuthChange(result.data.token, result.data.user);
      return;
    }

    if (result.status === 409) {
      setAuthError(
        result.error ||
          (isVi
            ? 'Hệ thống đã có tài khoản Admin. Vui lòng đăng nhập.'
            : 'Admin account already exists. Please sign in.'),
      );
      checkAuthStatus();
      return;
    }
    if (result.status === 429) {
      setAuthError(
        isVi
          ? 'Thử quá nhiều lần. Vui lòng đợi ít phút rồi thử lại.'
          : 'Too many attempts. Please wait and try again.',
      );
      return;
    }
    if (result.networkError) {
      setAuthError(
        isVi
          ? 'Không kết nối được API máy chủ. Vui lòng thử lại.'
          : 'Unable to reach server API. Please try again.',
      );
      return;
    }
    setAuthError(
      result.error || (isVi ? 'Khởi tạo tài khoản thất bại.' : 'Setup failed.'),
    );
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    const result = await safeFetchJson<{ token: string; user: PublicUser; error?: string }>(
      '/api/auth/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: authEmail, password: authPassword }),
      },
    );
    setAuthSubmitting(false);

    if (result.ok && result.data?.token && result.data?.user) {
      setAuthPassword('');
      onAuthChange(result.data.token, result.data.user);
      return;
    }

    if (result.status === 401) {
      setAuthError(
        result.error ||
          (isVi ? 'Email hoặc mật khẩu không đúng.' : 'Invalid email or password.'),
      );
      return;
    }
    if (result.status === 409) {
      setAuthError(
        result.error ||
          (isVi ? 'Trạng thái hệ thống đã thay đổi. Đang kiểm tra lại...' : 'System state changed. Rechecking...'),
      );
      checkAuthStatus();
      return;
    }
    if (result.status === 429) {
      setAuthError(
        isVi
          ? 'Thử đăng nhập quá nhiều lần. Vui lòng đợi ít phút.'
          : 'Too many sign-in attempts. Please wait a moment.',
      );
      return;
    }
    if (result.networkError) {
      setAuthError(
        isVi
          ? 'Không kết nối được API máy chủ. Vui lòng thử lại.'
          : 'Unable to reach server API. Please try again.',
      );
      return;
    }
    setAuthError(result.error || (isVi ? 'Đăng nhập thất bại.' : 'Sign-in failed.'));
  };

  const handleLogoutClick = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', headers: authHeaders() });
    } catch {}
    onLogout();
    setOverview(null);
    setUsers([]);
    setInquiries([]);
    setBookings([]);
    setAuditLogs([]);
  };

  // ================= PROJECTS CRUD =================
  const openCreateProject = () => {
    setEditingProject(null);
    setPrjTitleVi('');
    setPrjTitleEn('');
    setPrjLocationVi('Thảo Điền, TP.HCM');
    setPrjCity('TP.HCM');
    setPrjCategory('residential');
    setPrjArea(360);
    setPrjYear(2026);
    setPrjLead('KTS. Nguyễn Minh Quân');
    setPrjStatus('published');
    setPrjFeatured(true);
    setPrjImage(PHOTO_LIBRARY[0]);
    setPrjSummaryVi('');
    setProjectFormOpen(true);
  };

  const openEditProject = (p: ProjectItem) => {
    setEditingProject(p);
    setPrjTitleVi(p.title.vi);
    setPrjTitleEn(p.title.en);
    setPrjLocationVi(p.location.vi);
    setPrjCity(p.city);
    setPrjCategory(p.category);
    setPrjArea(p.areaSqm);
    setPrjYear(p.year);
    setPrjLead(p.architectLead);
    setPrjStatus(p.status);
    setPrjFeatured(p.featured);
    setPrjImage(p.image);
    setPrjSummaryVi(p.summary.vi);
    setProjectFormOpen(true);
  };

  const handleSaveProject = async (e: FormEvent) => {
    e.preventDefault();
    if (!prjTitleVi.trim()) return;
    const payload = {
      title: { vi: prjTitleVi.trim(), en: prjTitleEn.trim() || prjTitleVi.trim(), ja: prjTitleEn.trim() || prjTitleVi.trim() },
      location: { vi: prjLocationVi.trim(), en: prjLocationVi.trim(), ja: prjLocationVi.trim() },
      city: prjCity.trim(),
      category: prjCategory,
      areaSqm: Number(prjArea) || 300,
      year: Number(prjYear) || 2026,
      architectLead: prjLead.trim(),
      status: prjStatus,
      featured: prjFeatured,
      image: prjImage,
      summary: { vi: prjSummaryVi.trim(), en: prjSummaryVi.trim(), ja: prjSummaryVi.trim() },
    };

    try {
      const url = editingProject ? `/api/cms/projects/${editingProject.id}` : '/api/cms/projects';
      const method = editingProject ? 'PUT' : 'POST';
      const res = await fetch(url, { method, headers: authHeaders(), body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok) {
        flash(false, data.error || 'Could not save project.');
        return;
      }
      if (editingProject) {
        onProjectsChange(projects.map((p) => (p.id === data.id ? data : p)));
        flash(true, isVi ? `Đã cập nhật dự án "${data.title.vi}".` : `Updated "${data.title.en}".`);
      } else {
        onProjectsChange([data, ...projects]);
        flash(true, isVi ? `Đã thêm dự án mới "${data.title.vi}".` : `Created "${data.title.en}".`);
      }
      setProjectFormOpen(false);
      loadAdminData();
    } catch {
      flash(false, isVi ? 'Lỗi lưu dự án.' : 'Error saving project.');
    }
  };

  const handleDeleteProject = async (id: string) => {
    try {
      const res = await fetch(`/api/cms/projects/${id}`, { method: 'DELETE', headers: authHeaders() });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        flash(false, d.error || 'Delete failed.');
        return;
      }
      onProjectsChange(projects.filter((p) => p.id !== id));
      setConfirmDeletePrjId(null);
      flash(true, isVi ? 'Đã xóa dự án.' : 'Project deleted.');
      loadAdminData();
    } catch {
      flash(false, isVi ? 'Lỗi xóa dự án.' : 'Error deleting project.');
    }
  };

  // ================= ARTICLES CRUD =================
  const openCreateArticle = () => {
    setEditingArticle(null);
    setArtTitleVi('');
    setArtCategory('Kiến trúc');
    setArtStatus('published');
    setArtImage('/photos/twilight-villa.jpg');
    setArtExcerptVi('');
    setArtContentVi('');
    setArticleFormOpen(true);
  };

  const openEditArticle = (a: ArticleItem) => {
    setEditingArticle(a);
    setArtTitleVi(a.title.vi);
    setArtCategory(a.category);
    setArtStatus(a.status);
    setArtImage(a.image || '/photos/twilight-villa.jpg');
    setArtExcerptVi(a.excerpt.vi);
    setArtContentVi(a.content.vi);
    setArticleFormOpen(true);
  };

  const handleAiDraftArticle = async () => {
    setAiDrafting(true);
    try {
      const res = await fetch('/api/ai/content-suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: artTitleVi || 'Xu hướng kiến trúc nhiệt đới tối giản 2026',
          projectType: artCategory || 'Luxury Villa',
          locale,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        flash(false, data.error || 'AI draft unavailable.');
        return;
      }
      if (data.draft) {
        setArtTitleVi(data.draft.title || artTitleVi);
        setArtCategory(data.draft.category || artCategory);
        setArtExcerptVi(data.draft.excerpt || artExcerptVi);
        setArtContentVi(data.draft.content || artContentVi);
        flash(true, isVi ? 'Đã tạo bản nháp bằng AI.' : 'AI draft generated.');
      }
    } catch {
      flash(false, isVi ? 'Không thể kết nối AI.' : 'Unable to reach AI service.');
    } finally {
      setAiDrafting(false);
    }
  };

  const handleSaveArticle = async (e: FormEvent) => {
    e.preventDefault();
    if (!artTitleVi.trim()) return;
    const payload = {
      title: { vi: artTitleVi.trim(), en: artTitleVi.trim(), ja: artTitleVi.trim() },
      category: artCategory.trim() || 'Design Journal',
      status: artStatus,
      image: artImage,
      excerpt: { vi: artExcerptVi.trim(), en: artExcerptVi.trim(), ja: artExcerptVi.trim() },
      content: { vi: artContentVi.trim(), en: artContentVi.trim(), ja: artContentVi.trim() },
    };

    try {
      const url = editingArticle ? `/api/cms/articles/${editingArticle.id}` : '/api/cms/articles';
      const method = editingArticle ? 'PUT' : 'POST';
      const res = await fetch(url, { method, headers: authHeaders(), body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok) {
        flash(false, data.error || 'Could not save article.');
        return;
      }
      if (editingArticle) {
        onArticlesChange(articles.map((a) => (a.id === data.id ? data : a)));
        flash(true, isVi ? 'Đã cập nhật bài viết.' : 'Article updated.');
      } else {
        onArticlesChange([data, ...articles]);
        flash(true, isVi ? 'Đã đăng bài viết mới.' : 'Article published.');
      }
      setArticleFormOpen(false);
      loadAdminData();
    } catch {
      flash(false, isVi ? 'Lỗi lưu bài viết.' : 'Error saving article.');
    }
  };

  const handleDeleteArticle = async (id: string) => {
    try {
      const res = await fetch(`/api/cms/articles/${id}`, { method: 'DELETE', headers: authHeaders() });
      if (!res.ok) {
        flash(false, isVi ? 'Không thể xóa bài viết.' : 'Delete failed.');
        return;
      }
      onArticlesChange(articles.filter((a) => a.id !== id));
      setConfirmDeleteArtId(null);
      flash(true, isVi ? 'Đã xóa bài viết.' : 'Article deleted.');
      loadAdminData();
    } catch {
      flash(false, isVi ? 'Lỗi xóa bài viết.' : 'Error deleting article.');
    }
  };

  // ================= MATERIALS INLINE EDIT =================
  const handleSaveMaterial = async (id: string) => {
    const draft = matDrafts[id];
    if (!draft) return;
    setSavingMatId(id);
    try {
      const res = await fetch(`/api/cms/materials/${id}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({
          priceVnd: Number(draft.priceVnd),
          supplier: draft.supplier,
          inStock: draft.inStock,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        flash(false, data.error || 'Could not update material.');
        return;
      }
      if (data.material) {
        onMaterialsChange(materials.map((m) => (m.id === id ? data.material : m)));
        flash(true, isVi ? `Đã cập nhật giá ${data.material.code}.` : `Updated ${data.material.code}.`);
        loadAdminData();
      }
    } catch {
      flash(false, isVi ? 'Lỗi cập nhật vật liệu.' : 'Error updating material.');
    } finally {
      setSavingMatId(null);
    }
  };

  const handleDeleteInquiry = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/inquiries/${id}`, { method: 'DELETE', headers: authHeaders() });
      if (res.ok) {
        setInquiries((prev) => prev.filter((i) => i.id !== id));
        flash(true, isVi ? 'Đã đánh dấu xử lý & xóa yêu cầu.' : 'Inquiry removed.');
        loadAdminData();
      }
    } catch {}
  };

  // ================= ACCOUNTS MANAGEMENT =================
  const togglePermInList = (list: PermissionKey[], key: PermissionKey): PermissionKey[] =>
    list.includes(key) ? list.filter((p) => p !== key) : [...list, key];

  const handleSelectNewUserRole = (nextRole: UserRole) => {
    setNewUserRole(nextRole);
    setNewUserPerms([...ROLE_DEFAULT_PERMISSIONS[nextRole]]);
  };

  const openPermissionEditor = (u: PublicUser) => {
    if (permUserId === u.id) {
      setPermUserId(null);
      return;
    }
    setPermUserId(u.id);
    setPermDraft([...(u.permissions ?? ROLE_DEFAULT_PERMISSIONS[u.role])]);
    setResetUserId(null);
  };

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    if (!newUserName.trim() || !newUserEmail.trim() || newUserPassword.length < 8) {
      flash(false, isVi ? 'Điền đủ tên, email và mật khẩu (>= 8 ký tự).' : 'Name, email, and 8+ char password required.');
      return;
    }
    setCreatingUser(true);
    try {
      const payload: {
        name: string;
        email: string;
        role: UserRole;
        password: string;
        permissions?: PermissionKey[];
      } = {
        name: newUserName.trim(),
        email: newUserEmail.trim(),
        role: newUserRole,
        password: newUserPassword,
      };
      if (newUserRole !== 'admin' && newUserCustomOpen) {
        payload.permissions = newUserPerms;
      }
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        flash(false, data.error || 'Failed to create account.');
        return;
      }
      setUsers((prev) => [...prev, data.user]);
      setNewUserName('');
      setNewUserEmail('');
      setNewUserPassword('');
      setNewUserCustomOpen(false);
      setNewUserPerms([...ROLE_DEFAULT_PERMISSIONS[newUserRole]]);
      flash(
        true,
        isVi
          ? `Đã tạo tài khoản ${data.user.email} (${ROLE_CATALOG[data.user.role as UserRole].label.vi}).`
          : `Created ${data.user.email}.`,
      );
      loadAdminData();
    } catch {
      flash(false, isVi ? 'Lỗi tạo tài khoản.' : 'Error creating account.');
    } finally {
      setCreatingUser(false);
    }
  };

  const handleUpdateUser = async (
    id: string,
    patch: {
      role?: UserRole;
      active?: boolean;
      resetPassword?: string;
      permissions?: PermissionKey[];
      resetPermissionsToDefault?: boolean;
    },
  ) => {
    const isPermUpdate = Array.isArray(patch.permissions) || Boolean(patch.resetPermissionsToDefault);
    if (isPermUpdate) setSavingPermUserId(id);
    try {
      const res = await fetch(`/api/admin/users/${id}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) {
        flash(false, data.error || 'Update failed.');
        return;
      }
      setUsers((prev) => prev.map((u) => (u.id === id ? data.user : u)));
      if (permUserId === id && data.user?.permissions) {
        setPermDraft([...data.user.permissions]);
      }
      if (patch.resetPassword) {
        setResetUserId(null);
        setResetPasswordValue('');
      }
      flash(
        true,
        patch.resetPassword
          ? isVi
            ? 'Đã đặt lại mật khẩu và thu hồi phiên cũ.'
            : 'Password reset and old sessions revoked.'
          : isPermUpdate
          ? isVi
            ? 'Đã lưu quyền chi tiết (áp dụng ngay lập tức).'
            : 'Granular permissions saved immediately.'
          : isVi
          ? 'Đã cập nhật vai trò / trạng thái tài khoản.'
          : 'Account updated.',
      );
      loadAdminData();
    } catch {
      flash(false, isVi ? 'Lỗi cập nhật tài khoản.' : 'Error updating account.');
    } finally {
      if (isPermUpdate) setSavingPermUserId(null);
    }
  };

  const handleDeleteUser = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/users/${id}`, { method: 'DELETE', headers: authHeaders() });
      const data = await res.json();
      if (!res.ok) {
        flash(false, data.error || 'Delete failed.');
        return;
      }
      setUsers((prev) => prev.filter((u) => u.id !== id));
      setConfirmDeleteUserId(null);
      flash(true, isVi ? 'Đã xóa tài khoản.' : 'Account deleted.');
      loadAdminData();
    } catch {
      flash(false, isVi ? 'Lỗi xóa tài khoản.' : 'Error deleting account.');
    }
  };

  const handleChangeOwnPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (nextPw.length < 8) {
      flash(false, isVi ? 'Mật khẩu mới tối thiểu 8 ký tự.' : 'New password must be at least 8 characters.');
      return;
    }
    setChangingPw(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ currentPassword: currPw, newPassword: nextPw }),
      });
      const data = await res.json();
      if (!res.ok) {
        flash(false, data.error || 'Password change failed.');
        return;
      }
      setCurrPw('');
      setNextPw('');
      flash(true, isVi ? 'Đã đổi mật khẩu cá nhân thành công.' : 'Password updated.');
      loadAdminData();
    } catch {
      flash(false, isVi ? 'Lỗi đổi mật khẩu.' : 'Error changing password.');
    } finally {
      setChangingPw(false);
    }
  };

  // =======================================================
  // UNAUTHENTICATED SCREEN: FIRST-RUN SETUP OR SIGN-IN
  // =======================================================
  if (!authToken || !authUser) {
    const isSetup = authStatus && !authStatus.initialized;
    return (
      <main className="view-stage min-h-[calc(100vh-64px)] w-full architect-grid-light flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-[1020px] grid grid-cols-1 lg:grid-cols-12 border border-black/15 dark:border-white/15 bg-white dark:bg-[#111419] shadow-[0_30px_70px_-38px_rgba(14,17,22,0.3)] overflow-hidden">
          {/* Left Architectural Dossier Panel */}
          <div className="lg:col-span-5 bg-[#0E1116] text-[#F4F1EB] p-8 sm:p-10 flex flex-col justify-between gap-8">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 font-mono text-[10px] tracking-[0.2em] text-[#D4551A] uppercase">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>CUBIC ADMIN CMS</span>
              </div>
              <h1 className="font-serif text-3xl sm:text-4xl font-semibold leading-[1.1] tracking-[-0.02em]">
                {isSetup
                  ? isVi
                    ? 'Khởi tạo tài khoản quản trị đầu tiên.'
                    : 'Initialize your primary Admin account.'
                  : isVi
                  ? 'Cổng quản trị nội dung & tài khoản.'
                  : 'Content & Account Control Console.'}
              </h1>
              <p className="text-xs leading-relaxed text-neutral-300">
                {isVi
                  ? 'Quản lý dự án, bài viết tạp chí, bảng giá vật liệu trực tuyến, yêu cầu tư vấn khách hàng và phân quyền tài khoản đội ngũ CUBIC.'
                  : 'Manage portfolio projects, journal stories, live material pricing, client inquiries, bookings, and team access roles.'}
              </p>
            </div>

            <div className="space-y-2.5 border-t border-white/12 pt-5 text-[11px] text-neutral-400">
              <div className="flex items-center gap-2">
                <Lock className="w-3.5 h-3.5 text-[#D4551A] shrink-0" />
                <span>
                  {isVi
                    ? 'Phiên đăng nhập giữ trong bộ nhớ tạm của tab (tự đăng xuất khi tải lại).'
                    : 'Session token stays strictly in tab memory for enhanced protection.'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <KeyRound className="w-3.5 h-3.5 text-[#B8935A] shrink-0" />
                <span>
                  {isVi
                    ? 'Mật khẩu được mã hóa muối riêng trên máy chủ.'
                    : 'Passwords are protected with salted cryptographic hashing server-side.'}
                </span>
              </div>
              {authStatus?.envPasscodeConfigured && (
                <div className="pt-1 font-mono text-[10px] text-emerald-400">
                  {isVi ? '• Đã bật mã dự phòng ADMIN_PASSCODE trong Secrets' : '• ADMIN_PASSCODE secret override enabled'}
                </div>
              )}
            </div>
          </div>

          {/* Right Form Panel */}
          <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center">
            {statusLoading && !authStatus ? (
              <div className="py-12 flex flex-col items-center gap-3 text-[#4A5260] dark:text-neutral-400">
                <div className="w-6 h-6 border-2 border-[#D4551A] border-t-transparent rounded-full animate-spin" />
                <span className="font-mono text-[10px] uppercase tracking-[0.18em]">
                  {isVi ? 'ĐANG KIỂM TRA HỆ THỐNG...' : 'CHECKING STATUS...'}
                </span>
              </div>
            ) : statusError && !authStatus ? (
              <div className="space-y-5 py-4">
                <div className="space-y-2 pb-4 border-b border-black/10 dark:border-white/10">
                  <div className="inline-flex items-center gap-2 font-mono text-[10px] font-semibold tracking-[0.18em] text-red-600 dark:text-red-400 uppercase">
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>{isVi ? 'MẤT KẾT NỐI API' : 'API CONNECTION ERROR'}</span>
                  </div>
                  <h2 className="font-serif text-2xl font-semibold text-[#0E1116] dark:text-[#F4F1EB]">
                    {isVi ? 'Không kết nối được API máy chủ' : 'Unable to reach server API'}
                  </h2>
                  <p className="text-xs leading-relaxed text-[#4A5260] dark:text-neutral-400">
                    {statusError}
                  </p>
                </div>

                <div className="p-3.5 bg-[#FAF8F4] dark:bg-[#171B23] border border-black/10 dark:border-white/10 text-[11px] leading-relaxed text-[#4A5260] dark:text-neutral-300">
                  {isVi
                    ? 'Nếu trình duyệt còn lưu bản đệm cũ, hãy nhấn Ctrl+Shift+R (hoặc Cmd+Shift+R trên Mac) để làm mới hoàn toàn.'
                    : 'If your browser holds a cached version, press Ctrl+Shift+R (or Cmd+Shift+R on Mac) to force a clean reload.'}
                </div>

                <button
                  type="button"
                  onClick={() => checkAuthStatus(true)}
                  className="hinge-btn-ember w-full py-3.5 inline-flex items-center justify-center gap-2 font-mono text-[11px] font-semibold tracking-[0.16em] uppercase cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Thử lại kết nối' : 'Retry Connection'}</span>
                </button>
              </div>
            ) : !authStatus ? (
              <div className="py-12 flex flex-col items-center gap-3 text-[#4A5260] dark:text-neutral-400">
                <div className="w-6 h-6 border-2 border-[#D4551A] border-t-transparent rounded-full animate-spin" />
                <span className="font-mono text-[10px] uppercase tracking-[0.18em]">
                  {isVi ? 'ĐANG KIỂM TRA HỆ THỐNG...' : 'CHECKING STATUS...'}
                </span>
              </div>
            ) : isSetup ? (
              <form onSubmit={handleSetupSubmit} className="space-y-4">
                <div className="space-y-1 pb-2 border-b border-black/10 dark:border-white/10">
                  <div className="font-mono text-[10px] font-semibold tracking-[0.18em] text-[#D4551A] uppercase">
                    {isVi ? 'THIẾT LẬP LẦN ĐẦU' : 'FIRST-RUN SETUP'}
                  </div>
                  <p className="text-xs text-[#4A5260] dark:text-neutral-400">
                    {isVi
                      ? 'Biểu mẫu này tự khóa ngay sau khi bạn tạo xong tài khoản Admin chính.'
                      : 'This claim form locks permanently once the first Admin account is created.'}
                  </p>
                </div>

                <label className="block space-y-1.5">
                  <span className="font-mono text-[10px] tracking-[0.14em] text-[#4A5260] dark:text-neutral-400 uppercase">
                    {isVi ? 'HỌ TÊN QUẢN TRỊ VIÊN' : 'ADMIN NAME'}
                  </span>
                  <input
                    type="text"
                    required
                    value={setupName}
                    onChange={(e) => setSetupName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] dark:bg-[#171B23] border border-black/15 dark:border-white/15 focus:outline-none focus:border-[#D4551A]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="font-mono text-[10px] tracking-[0.14em] text-[#4A5260] dark:text-neutral-400 uppercase">
                    EMAIL ADMIN
                  </span>
                  <input
                    type="email"
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] dark:bg-[#171B23] border border-black/15 dark:border-white/15 focus:outline-none focus:border-[#D4551A]"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <label className="block space-y-1.5">
                    <span className="font-mono text-[10px] tracking-[0.14em] text-[#4A5260] dark:text-neutral-400 uppercase">
                      {isVi ? 'MẬT KHẨU (>= 8 KÝ TỰ)' : 'PASSWORD (8+ CHARS)'}
                    </span>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] dark:bg-[#171B23] border border-black/15 dark:border-white/15 focus:outline-none focus:border-[#D4551A]"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="font-mono text-[10px] tracking-[0.14em] text-[#4A5260] dark:text-neutral-400 uppercase">
                      {isVi ? 'XÁC NHẬN MẬT KHẨU' : 'CONFIRM PASSWORD'}
                    </span>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={authConfirmPassword}
                      onChange={(e) => setAuthConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] dark:bg-[#171B23] border border-black/15 dark:border-white/15 focus:outline-none focus:border-[#D4551A]"
                    />
                  </label>
                </div>

                {authError && (
                  <div className="flex items-start gap-2 p-3 text-xs bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{authError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="hinge-btn-ember w-full py-3.5 font-mono text-[11px] font-semibold tracking-[0.16em] uppercase disabled:opacity-60 cursor-pointer"
                >
                  {authSubmitting
                    ? isVi
                      ? 'ĐANG KHỞI TẠO...'
                      : 'CREATING...'
                    : isVi
                    ? 'TẠO TÀI KHOẢN ADMIN & MỞ CMS'
                    : 'CREATE ADMIN & OPEN CMS'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div className="space-y-1 pb-2 border-b border-black/10 dark:border-white/10">
                  <div className="font-mono text-[10px] font-semibold tracking-[0.18em] text-[#D4551A] uppercase">
                    {isVi ? 'ĐĂNG NHẬP HỆ THỐNG' : 'STAFF SIGN IN'}
                  </div>
                  <p className="text-xs text-[#4A5260] dark:text-neutral-400">
                    {isVi
                      ? 'Dành cho Admin, Biên tập viên CMS và Kiến trúc sư được cấp quyền.'
                      : 'Authorized access for Admins, CMS Editors, and Studio Architects.'}
                  </p>
                </div>

                <label className="block space-y-1.5">
                  <span className="font-mono text-[10px] tracking-[0.14em] text-[#4A5260] dark:text-neutral-400 uppercase">
                    EMAIL
                  </span>
                  <input
                    type="email"
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] dark:bg-[#171B23] border border-black/15 dark:border-white/15 focus:outline-none focus:border-[#D4551A]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="font-mono text-[10px] tracking-[0.14em] text-[#4A5260] dark:text-neutral-400 uppercase">
                    {isVi ? 'MẬT KHẨU' : 'PASSWORD'}
                  </span>
                  <input
                    type="password"
                    required
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] dark:bg-[#171B23] border border-black/15 dark:border-white/15 focus:outline-none focus:border-[#D4551A]"
                  />
                </label>

                {authError && (
                  <div className="flex items-start gap-2 p-3 text-xs bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{authError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="hinge-btn-primary w-full py-3.5 font-mono text-[11px] font-semibold tracking-[0.16em] uppercase disabled:opacity-60 cursor-pointer"
                >
                  {authSubmitting
                    ? isVi
                      ? 'ĐANG XÁC THỰC...'
                      : 'SIGNING IN...'
                    : isVi
                    ? 'ĐĂNG NHẬP ADMIN CMS'
                    : 'SIGN IN TO ADMIN CMS'}
                </button>
              </form>
            )}
          </div>
        </div>
      </main>
    );
  }

  // =======================================================
  // AUTHENTICATED FULL-VIEWPORT ADMIN CONSOLE
  // =======================================================
  const navTabs: { id: AdminTab; label: string; Icon: typeof LayoutDashboard; badge?: number; hidden?: boolean }[] = [
    { id: 'overview', label: isVi ? 'Tổng quan' : 'Overview', Icon: LayoutDashboard },
    { id: 'projects', label: isVi ? 'Dự án CMS' : 'Projects', Icon: Building2, badge: projects.length },
    { id: 'articles', label: isVi ? 'Bài viết CMS' : 'Articles', Icon: FileText, badge: articles.length },
    {
      id: 'leads',
      label: isVi ? 'Khách hàng & Cọc' : 'Leads & Bookings',
      Icon: Inbox,
      badge: inquiries.length + bookings.length,
      hidden: !canReadLeads,
    },
    { id: 'materials', label: isVi ? 'Giá vật liệu' : 'Materials', Icon: Layers, badge: materials.length, hidden: !canWriteMaterials },
    { id: 'accounts', label: isVi ? 'Thành viên & Phân quyền' : 'Roles & Security', Icon: Users, badge: canManageUsers ? users.length : undefined },
  ];

  const roleMeta = ROLE_CATALOG[authUser.role] ?? ROLE_CATALOG.viewer;

  return (
    <main className="view-stage min-h-[calc(100vh-64px)] w-full bg-[#FAF8F4] dark:bg-[#0B0D11]">
      {/* Top Full-Bleed Admin Bar */}
      <div className="bg-white dark:bg-[#111419] border-b border-black/10 dark:border-white/10">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 font-mono text-[10px] font-semibold tracking-[0.2em] text-[#D4551A] uppercase">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>CUBIC · ADMIN CMS CONSOLE</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-[1.9rem] font-semibold leading-tight">
              {isVi ? `Xin chào, ${authUser.name}` : `Welcome, ${authUser.name}`}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {authUser.isOwner && (
              <span className="inline-flex items-center gap-1 px-2 py-1 border border-[#B8935A]/45 bg-[#B8935A]/15 text-[#8A6932] dark:text-[#E2C28A] font-mono text-[10px] font-semibold tracking-wider uppercase">
                <Crown className="w-3 h-3" />
                <span>{isVi ? 'Chủ sở hữu' : 'Owner'}</span>
              </span>
            )}
            <span className={`px-2.5 py-1 border font-mono text-[10px] font-semibold tracking-wider uppercase ${roleMeta.cls}`}>
              {isVi ? roleMeta.label.vi : roleMeta.label.en}
            </span>
            <span className="hidden md:inline font-mono text-[10.5px] text-[#5B6472] dark:text-neutral-400">
              {authUser.email}
            </span>
            <button
              type="button"
              onClick={loadAdminData}
              disabled={loadingData}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-black/15 dark:border-white/15 font-mono text-[10px] hover:border-[#D4551A] hover:text-[#D4551A] transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${loadingData ? 'animate-spin' : ''}`} />
              <span>{isVi ? 'Làm mới' : 'Refresh'}</span>
            </button>
            <button
              type="button"
              onClick={handleLogoutClick}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#0E1116] text-white dark:bg-[#1E232E] hover:bg-[#D4551A] font-mono text-[10px] font-semibold tracking-wider uppercase transition-colors cursor-pointer"
            >
              <LogOut className="w-3 h-3" />
              <span>{isVi ? 'Đăng xuất' : 'Sign Out'}</span>
            </button>
          </div>
        </div>

        {/* Sub-Tab Bar */}
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 flex items-center gap-1 overflow-x-auto border-t border-black/8 dark:border-white/8">
          {navTabs
            .filter((t) => !t.hidden)
            .map(({ id, label, Icon, badge }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`inline-flex items-center gap-2 px-4 py-3 font-mono text-[10.5px] tracking-[0.1em] uppercase border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'border-[#D4551A] text-[#0E1116] dark:text-white font-semibold'
                      : 'border-transparent text-[#4A5260] dark:text-neutral-400 hover:text-[#0E1116] dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                  {typeof badge === 'number' && (
                    <span className={`px-1.5 py-0.5 text-[9px] font-semibold ${active ? 'bg-[#D4551A] text-white' : 'bg-black/6 dark:bg-white/10'}`}>
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
        </div>
      </div>

      {/* Inline Feedback Notice */}
      {notice && (
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 pt-5">
          <div
            className={`flex items-center justify-between gap-3 px-4 py-3 text-xs border ${
              notice.ok
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
                : 'bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-300'
            }`}
          >
            <div className="flex items-center gap-2">
              {notice.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
              <span>{notice.text}</span>
            </div>
            <button type="button" onClick={() => setNotice(null)} className="cursor-pointer opacity-70 hover:opacity-100">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-8 space-y-8">
        {/* ==================== TAB: OVERVIEW ==================== */}
        {tab === 'overview' && (
          <div className="space-y-8">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: isVi ? 'Dự án lưu trữ' : 'Portfolio Projects', value: String(projects.length).padStart(2, '0'), sub: `${overview?.counts.publishedProjects ?? projects.length} published` },
                { label: isVi ? 'Bài viết tạp chí' : 'Journal Articles', value: String(articles.length).padStart(2, '0'), sub: `${materials.length} live materials` },
                { label: isVi ? 'Yêu cầu tư vấn' : 'Client Inquiries', value: canReadLeads ? String(overview?.counts.inquiries ?? inquiries.length).padStart(2, '0') : '—', sub: canReadLeads ? `${overview?.counts.bookings ?? bookings.length} online bookings` : isVi ? 'Không có quyền xem' : 'Restricted role' },
                { label: isVi ? 'Tiền cọc xác nhận' : 'Booking Deposits', value: canReadLeads ? formatMoney(overview?.revenueDepositVnd ?? analytics.revenueDepositVnd, locale) : '—', sub: canManageUsers ? `${users.length || overview?.counts.users || 1} accounts` : `${analytics.totalViews} visits` },
              ].map((card) => (
                <div key={card.label} className="bg-white dark:bg-[#14171E] border border-black/10 dark:border-white/10 p-5 space-y-2">
                  <div className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#5B6472] dark:text-neutral-400">
                    {card.label}
                  </div>
                  <div className="font-serif text-3xl font-semibold text-[#0E1116] dark:text-[#F4F1EB]">{card.value}</div>
                  <div className="font-mono text-[10px] text-[#D4551A]">{card.sub}</div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Quick Actions */}
              <div className="lg:col-span-5 bg-white dark:bg-[#14171E] border border-black/10 dark:border-white/10 p-6 space-y-4">
                <h2 className="font-serif text-xl font-semibold">{isVi ? 'Thao tác nhanh' : 'Quick Actions'}</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {canWriteProjects && (
                    <button
                      type="button"
                      onClick={() => {
                        setTab('projects');
                        openCreateProject();
                      }}
                      className="hinge-card p-4 border border-black/10 dark:border-white/10 text-left space-y-1 cursor-pointer hover:border-[#D4551A]"
                    >
                      <div className="flex items-center justify-between text-[#D4551A]">
                        <Plus className="w-4 h-4" />
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </div>
                      <div className="text-sm font-semibold">{isVi ? 'Thêm dự án mới' : 'New Project'}</div>
                      <div className="text-[11px] text-[#5B6472] dark:text-neutral-400">{isVi ? 'Đăng ngay ra trang chủ' : 'Publish to archive'}</div>
                    </button>
                  )}
                  {canWriteArticles && (
                    <button
                      type="button"
                      onClick={() => {
                        setTab('articles');
                        openCreateArticle();
                      }}
                      className="hinge-card p-4 border border-black/10 dark:border-white/10 text-left space-y-1 cursor-pointer hover:border-[#D4551A]"
                    >
                      <div className="flex items-center justify-between text-[#D4551A]">
                        <Sparkles className="w-4 h-4" />
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </div>
                      <div className="text-sm font-semibold">{isVi ? 'Viết bài bằng AI' : 'New AI Article'}</div>
                      <div className="text-[11px] text-[#5B6472] dark:text-neutral-400">{isVi ? 'Tự soạn nội dung SEO' : 'Editorial draft'}</div>
                    </button>
                  )}
                  {canWriteMaterials && (
                    <button
                      type="button"
                      onClick={() => setTab('materials')}
                      className="hinge-card p-4 border border-black/10 dark:border-white/10 text-left space-y-1 cursor-pointer hover:border-[#D4551A]"
                    >
                      <Layers className="w-4 h-4 text-[#D4551A]" />
                      <div className="text-sm font-semibold">{isVi ? 'Cập nhật giá vật liệu' : 'Edit Prices'}</div>
                      <div className="text-[11px] text-[#5B6472] dark:text-neutral-400">{isVi ? 'Tồn kho & nhà cung cấp' : 'Stock & supplier'}</div>
                    </button>
                  )}
                  {canReadLeads && !canWriteMaterials && (
                    <button
                      type="button"
                      onClick={() => setTab('leads')}
                      className="hinge-card p-4 border border-black/10 dark:border-white/10 text-left space-y-1 cursor-pointer hover:border-[#D4551A]"
                    >
                      <Inbox className="w-4 h-4 text-[#D4551A]" />
                      <div className="text-sm font-semibold">{isVi ? 'Xử lý khách hàng' : 'Client Leads'}</div>
                      <div className="text-[11px] text-[#5B6472] dark:text-neutral-400">{isVi ? 'Tư vấn & đơn đặt cọc' : 'Inquiries & deposits'}</div>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setTab('accounts')}
                    className="hinge-card p-4 border border-black/10 dark:border-white/10 text-left space-y-1 cursor-pointer hover:border-[#D4551A]"
                  >
                    <Users className="w-4 h-4 text-[#D4551A]" />
                    <div className="text-sm font-semibold">
                      {canManageUsers ? (isVi ? 'Thành viên & Phân quyền' : 'Roles & Accounts') : isVi ? 'Quyền & Mật khẩu' : 'Access & Security'}
                    </div>
                    <div className="text-[11px] text-[#5B6472] dark:text-neutral-400">
                      {canManageUsers ? 'Admin · Editor · Sales · KTS · Viewer' : isVi ? 'Xem quyền & đổi mật khẩu' : 'View role & password'}
                    </div>
                  </button>
                </div>
              </div>

              {/* Recent Audit Log */}
              <div className="lg:col-span-7 bg-white dark:bg-[#14171E] border border-black/10 dark:border-white/10 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-serif text-xl font-semibold">{isVi ? 'Nhật ký hoạt động gần đây' : 'Recent Activity Log'}</h2>
                  <span className="font-mono text-[10px] text-[#5B6472] dark:text-neutral-400 uppercase">{auditLogs.length} events</span>
                </div>
                {auditLogs.length === 0 ? (
                  <p className="text-xs text-[#5B6472] dark:text-neutral-400 py-8 text-center">
                    {canReadAudit ? (isVi ? 'Chưa có hoạt động nào.' : 'No audit entries yet.') : isVi ? 'Cần quyền audit:read để xem nhật ký hoạt động.' : 'Requires audit:read permission.'}
                  </p>
                ) : (
                  <div className="divide-y divide-black/8 dark:divide-white/8 max-h-[290px] overflow-y-auto">
                    {auditLogs.slice(0, 10).map((log) => (
                      <div key={log.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <span className="font-mono text-[10px] font-semibold text-[#D4551A] mr-2">{log.action}</span>
                          <span className="text-[#0E1116] dark:text-neutral-200">{log.target}</span>
                          <div className="text-[10.5px] text-[#5B6472] dark:text-neutral-400 mt-0.5">
                            {log.actorEmail} ({log.actorRole})
                          </div>
                        </div>
                        <span className="font-mono text-[9.5px] text-[#5B6472] dark:text-neutral-500 shrink-0">
                          {new Date(log.timestamp).toLocaleString(isVi ? 'vi-VN' : 'en-US')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB: PROJECTS CMS ==================== */}
        {tab === 'projects' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-serif text-2xl font-semibold">{isVi ? 'Quản lý Dự án' : 'Projects CMS'}</h2>
                <p className="text-xs text-[#4A5260] dark:text-neutral-400">
                  {isVi ? 'Thay đổi cập nhật tức thì trên trang chủ và lưu trữ Dự án.' : 'Updates reflect immediately on the public portfolio.'}
                </p>
              </div>
              {canWriteProjects && (
                <button
                  type="button"
                  onClick={openCreateProject}
                  className="hinge-btn-ember inline-flex items-center gap-2 px-5 py-2.5 font-mono text-[10.5px] font-semibold tracking-[0.14em] uppercase cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Thêm dự án' : 'Add Project'}</span>
                </button>
              )}
            </div>

            {projectFormOpen && canWriteProjects && (
              <form onSubmit={handleSaveProject} className="bg-white dark:bg-[#14171E] border border-[#D4551A]/40 p-6 space-y-5">
                <div className="flex items-center justify-between border-b border-black/10 dark:border-white/10 pb-3">
                  <h3 className="font-serif text-xl font-semibold">
                    {editingProject ? (isVi ? 'Chỉnh sửa dự án' : 'Edit Project') : isVi ? 'Tạo dự án mới' : 'Create New Project'}
                  </h3>
                  <button type="button" onClick={() => setProjectFormOpen(false)} className="p-1.5 hover:text-[#D4551A] cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <label className="block space-y-1">
                    <span className="font-mono text-[9.5px] uppercase text-[#5B6472]">{isVi ? 'Tên dự án (VI) *' : 'Title (VI) *'}</span>
                    <input
                      required
                      value={prjTitleVi}
                      onChange={(e) => setPrjTitleVi(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#FAF8F4] dark:bg-[#1A1F29] border border-black/15 dark:border-white/15 focus:outline-none focus:border-[#D4551A]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-mono text-[9.5px] uppercase text-[#5B6472]">{isVi ? 'Tên dự án (EN)' : 'Title (EN)'}</span>
                    <input
                      value={prjTitleEn}
                      onChange={(e) => setPrjTitleEn(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#FAF8F4] dark:bg-[#1A1F29] border border-black/15 dark:border-white/15 focus:outline-none focus:border-[#D4551A]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-mono text-[9.5px] uppercase text-[#5B6472]">{isVi ? 'Loại hình' : 'Category'}</span>
                    <select
                      value={prjCategory}
                      onChange={(e) => setPrjCategory(e.target.value as ProjectCategory)}
                      className="w-full px-3 py-2 text-sm bg-[#FAF8F4] dark:bg-[#1A1F29] border border-black/15 dark:border-white/15 focus:outline-none focus:border-[#D4551A]"
                    >
                      <option value="residential">Villa / Biệt thự</option>
                      <option value="townhouse">Townhouse / Nhà phố</option>
                      <option value="apartment">Penthouse / Căn hộ</option>
                      <option value="interior">Interior / Nội thất</option>
                      <option value="commercial">Commercial / Thương mại</option>
                      <option value="construction">Construction / Thi công</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="font-mono text-[9.5px] uppercase text-[#5B6472]">{isVi ? 'Vị trí' : 'Location'}</span>
                    <input
                      value={prjLocationVi}
                      onChange={(e) => setPrjLocationVi(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#FAF8F4] dark:bg-[#1A1F29] border border-black/15 dark:border-white/15 focus:outline-none focus:border-[#D4551A]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-mono text-[9.5px] uppercase text-[#5B6472]">{isVi ? 'Thành phố' : 'City'}</span>
                    <input
                      value={prjCity}
                      onChange={(e) => setPrjCity(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#FAF8F4] dark:bg-[#1A1F29] border border-black/15 dark:border-white/15 focus:outline-none focus:border-[#D4551A]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-mono text-[9.5px] uppercase text-[#5B6472]">{isVi ? 'KTS Chủ trì' : 'Lead Architect'}</span>
                    <input
                      value={prjLead}
                      onChange={(e) => setPrjLead(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#FAF8F4] dark:bg-[#1A1F29] border border-black/15 dark:border-white/15 focus:outline-none focus:border-[#D4551A]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-mono text-[9.5px] uppercase text-[#5B6472]">{isVi ? 'Diện tích (m²)' : 'Area (m²)'}</span>
                    <input
                      type="number"
                      value={prjArea}
                      onChange={(e) => setPrjArea(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm bg-[#FAF8F4] dark:bg-[#1A1F29] border border-black/15 dark:border-white/15 focus:outline-none focus:border-[#D4551A]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-mono text-[9.5px] uppercase text-[#5B6472]">{isVi ? 'Năm' : 'Year'}</span>
                    <input
                      type="number"
                      value={prjYear}
                      onChange={(e) => setPrjYear(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm bg-[#FAF8F4] dark:bg-[#1A1F29] border border-black/15 dark:border-white/15 focus:outline-none focus:border-[#D4551A]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-mono text-[9.5px] uppercase text-[#5B6472]">{isVi ? 'Trạng thái' : 'Status'}</span>
                    <select
                      value={prjStatus}
                      onChange={(e) => setPrjStatus(e.target.value as PublishStatus)}
                      className="w-full px-3 py-2 text-sm bg-[#FAF8F4] dark:bg-[#1A1F29] border border-black/15 dark:border-white/15 focus:outline-none focus:border-[#D4551A]"
                    >
                      <option value="published">Published</option>
                      <option value="draft">Draft</option>
                      <option value="archived">Archived</option>
                    </select>
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="font-mono text-[9.5px] uppercase text-[#5B6472]">{isVi ? 'Mô tả ngắn' : 'Summary'}</span>
                  <textarea
                    rows={2}
                    value={prjSummaryVi}
                    onChange={(e) => setPrjSummaryVi(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#FAF8F4] dark:bg-[#1A1F29] border border-black/15 dark:border-white/15 focus:outline-none focus:border-[#D4551A]"
                  />
                </label>

                <div className="space-y-2">
                  <span className="font-mono text-[9.5px] uppercase text-[#5B6472]">{isVi ? 'Chọn ảnh đại diện thực tế' : 'Select Real Photo'}</span>
                  <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-9 gap-2">
                    {PHOTO_LIBRARY.map((src) => (
                      <button
                        key={src}
                        type="button"
                        onClick={() => setPrjImage(src)}
                        className={`aspect-[4/3] overflow-hidden border-2 cursor-pointer transition-all ${
                          prjImage === src ? 'border-[#D4551A] scale-[1.03]' : 'border-transparent opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img src={src} alt={src} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-black/10 dark:border-white/10">
                  <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={prjFeatured}
                      onChange={(e) => setPrjFeatured(e.target.checked)}
                      className="accent-[#D4551A]"
                    />
                    <span>{isVi ? 'Đánh dấu dự án nổi bật (Featured)' : 'Mark as Featured'}</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setProjectFormOpen(false)}
                      className="px-4 py-2 border border-black/15 dark:border-white/15 font-mono text-[10.5px] uppercase cursor-pointer"
                    >
                      {isVi ? 'Hủy' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      className="hinge-btn-primary inline-flex items-center gap-1.5 px-5 py-2 font-mono text-[10.5px] font-semibold uppercase cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{isVi ? 'Lưu dự án' : 'Save Project'}</span>
                    </button>
                  </div>
                </div>
              </form>
            )}

            <div className="overflow-x-auto bg-white dark:bg-[#14171E] border border-black/12 dark:border-white/12">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-black/10 dark:border-white/10 bg-[#F0ECE4]/70 dark:bg-[#191D25] font-mono text-[10px] uppercase tracking-[0.12em] text-[#4A5260] dark:text-neutral-400">
                    <th className="py-3 px-4">{isVi ? 'Dự án' : 'Project'}</th>
                    <th className="py-3 px-4">{isVi ? 'Loại hình' : 'Category'}</th>
                    <th className="py-3 px-4">{isVi ? 'Quy mô' : 'Area'}</th>
                    <th className="py-3 px-4">{isVi ? 'Trạng thái' : 'Status'}</th>
                    {(canWriteProjects || canDeleteProjects) && <th className="py-3 px-4 text-right">{isVi ? 'Tác vụ' : 'Actions'}</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/8 dark:divide-white/8 text-[13px]">
                  {projects.map((p) => (
                    <tr key={p.id} className="hover:bg-[#FAF8F4] dark:hover:bg-white/4">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <img src={p.image} alt={p.title[locale]} className="w-12 h-9 object-cover border border-black/10 shrink-0" />
                          <div>
                            <div className="font-semibold">{p.title[locale]}</div>
                            <div className="font-mono text-[10px] text-[#5B6472] dark:text-neutral-400">{p.cadCode} · {p.city}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[10.5px] uppercase">{p.category}</td>
                      <td className="py-3 px-4 font-mono text-xs">{p.areaSqm} m² · {p.year}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 font-mono text-[9.5px] uppercase border ${
                          p.status === 'published'
                            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                            : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25'
                        }`}>
                          {p.status}
                        </span>
                      </td>
                      {(canWriteProjects || canDeleteProjects) && (
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                          {canWriteProjects && (
                            <button
                              type="button"
                              onClick={() => openEditProject(p)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 border border-black/15 dark:border-white/15 font-mono text-[10px] hover:border-[#D4551A] hover:text-[#D4551A] cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" /> {isVi ? 'Sửa' : 'Edit'}
                            </button>
                          )}
                          {canDeleteProjects && (
                            confirmDeletePrjId === p.id ? (
                              <button
                                type="button"
                                onClick={() => handleDeleteProject(p.id)}
                                className="px-2.5 py-1 bg-red-600 text-white font-mono text-[10px] cursor-pointer"
                              >
                                {isVi ? 'Xác nhận xóa' : 'Confirm'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeletePrjId(p.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 border border-red-500/30 text-red-600 dark:text-red-400 font-mono text-[10px] hover:bg-red-500/10 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================== TAB: ARTICLES CMS ==================== */}
        {tab === 'articles' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-serif text-2xl font-semibold">{isVi ? 'Tạp chí & Bài viết SEO' : 'Journal & SEO Articles'}</h2>
                <p className="text-xs text-[#4A5260] dark:text-neutral-400">
                  {isVi ? 'Hỗ trợ soạn bản nháp tự động bằng AI cho bài viết kiến trúc.' : 'Create editorial articles with optional AI drafting.'}
                </p>
              </div>
              {canWriteArticles && (
                <button
                  type="button"
                  onClick={openCreateArticle}
                  className="hinge-btn-ember inline-flex items-center gap-2 px-5 py-2.5 font-mono text-[10.5px] font-semibold tracking-[0.14em] uppercase cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Viết bài mới' : 'New Article'}</span>
                </button>
              )}
            </div>

            {articleFormOpen && canWriteArticles && (
              <form onSubmit={handleSaveArticle} className="bg-white dark:bg-[#14171E] border border-[#D4551A]/40 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/10 dark:border-white/10 pb-3">
                  <h3 className="font-serif text-xl font-semibold">
                    {editingArticle ? (isVi ? 'Chỉnh sửa bài viết' : 'Edit Article') : isVi ? 'Soạn bài viết mới' : 'Compose Article'}
                  </h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleAiDraftArticle}
                      disabled={aiDrafting}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#D4551A]/10 border border-[#D4551A]/35 text-[#D4551A] font-mono text-[10px] font-semibold uppercase hover:bg-[#D4551A] hover:text-white transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{aiDrafting ? (isVi ? 'Đang soạn...' : 'Drafting...') : isVi ? 'Gợi ý bằng AI' : 'AI Draft'}</span>
                    </button>
                    <button type="button" onClick={() => setArticleFormOpen(false)} className="p-1.5 cursor-pointer">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <label className="sm:col-span-2 block space-y-1">
                    <span className="font-mono text-[9.5px] uppercase text-[#5B6472]">{isVi ? 'Tiêu đề bài viết *' : 'Title *'}</span>
                    <input
                      required
                      value={artTitleVi}
                      onChange={(e) => setArtTitleVi(e.target.value)}
                      placeholder={isVi ? 'VD: Giải pháp vi khí hậu cho biệt thự nhiệt đới' : 'Topic or article title'}
                      className="w-full px-3 py-2 text-sm bg-[#FAF8F4] dark:bg-[#1A1F29] border border-black/15 dark:border-white/15 focus:outline-none focus:border-[#D4551A]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-mono text-[9.5px] uppercase text-[#5B6472]">{isVi ? 'Chuyên mục' : 'Category'}</span>
                    <input
                      value={artCategory}
                      onChange={(e) => setArtCategory(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#FAF8F4] dark:bg-[#1A1F29] border border-black/15 dark:border-white/15 focus:outline-none focus:border-[#D4551A]"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1">
                    <span className="font-mono text-[9.5px] uppercase text-[#5B6472]">{isVi ? 'Trạng thái' : 'Status'}</span>
                    <select
                      value={artStatus}
                      onChange={(e) => setArtStatus(e.target.value as PublishStatus)}
                      className="w-full px-3 py-2 text-sm bg-[#FAF8F4] dark:bg-[#1A1F29] border border-black/15 dark:border-white/15"
                    >
                      <option value="published">Published</option>
                      <option value="draft">Draft</option>
                      <option value="archived">Archived</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="font-mono text-[9.5px] uppercase text-[#5B6472]">{isVi ? 'Ảnh bìa' : 'Cover Image'}</span>
                    <select
                      value={artImage}
                      onChange={(e) => setArtImage(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#FAF8F4] dark:bg-[#1A1F29] border border-black/15 dark:border-white/15"
                    >
                      {PHOTO_LIBRARY.map((src) => (
                        <option key={src} value={src}>{src.replace('/photos/', '')}</option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="font-mono text-[9.5px] uppercase text-[#5B6472]">{isVi ? 'Tóm tắt SEO (Excerpt)' : 'Excerpt'}</span>
                  <textarea
                    rows={2}
                    value={artExcerptVi}
                    onChange={(e) => setArtExcerptVi(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#FAF8F4] dark:bg-[#1A1F29] border border-black/15 dark:border-white/15 focus:outline-none focus:border-[#D4551A]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-mono text-[9.5px] uppercase text-[#5B6472]">{isVi ? 'Nội dung chi tiết' : 'Body Content'}</span>
                  <textarea
                    rows={5}
                    value={artContentVi}
                    onChange={(e) => setArtContentVi(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#FAF8F4] dark:bg-[#1A1F29] border border-black/15 dark:border-white/15 focus:outline-none focus:border-[#D4551A]"
                  />
                </label>

                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setArticleFormOpen(false)} className="px-4 py-2 border border-black/15 dark:border-white/15 font-mono text-[10.5px] uppercase cursor-pointer">
                    {isVi ? 'Hủy' : 'Cancel'}
                  </button>
                  <button type="submit" className="hinge-btn-primary inline-flex items-center gap-1.5 px-5 py-2 font-mono text-[10.5px] font-semibold uppercase cursor-pointer">
                    <Save className="w-3.5 h-3.5" />
                    <span>{isVi ? 'Lưu bài viết' : 'Save Article'}</span>
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {articles.map((art) => (
                <article key={art.id} className="bg-white dark:bg-[#14171E] border border-black/10 dark:border-white/10 flex flex-col justify-between">
                  <div>
                    <div className="aspect-[16/9] overflow-hidden bg-neutral-200 dark:bg-neutral-900">
                      <img src={art.image || '/photos/twilight-villa.jpg'} alt={art.title[locale]} className="w-full h-full object-cover" />
                    </div>
                    <div className="p-4 space-y-2">
                      <div className="flex items-center justify-between font-mono text-[9.5px] text-[#D4551A] uppercase">
                        <span>{art.category}</span>
                        <span>{art.status}</span>
                      </div>
                      <h3 className="font-serif text-lg font-semibold leading-snug line-clamp-2">{art.title[locale]}</h3>
                      <p className="text-xs text-[#4A5260] dark:text-neutral-400 line-clamp-2">{art.excerpt[locale]}</p>
                    </div>
                  </div>
                  {(canWriteArticles || canDeleteArticles) && (
                    <div className="px-4 py-3 border-t border-black/8 dark:border-white/8 flex items-center justify-between">
                      <span className="font-mono text-[10px] text-[#5B6472]">{art.publishedAt}</span>
                      <div className="flex items-center gap-1.5">
                        {canWriteArticles && (
                          <button
                            type="button"
                            onClick={() => openEditArticle(art)}
                            className="px-2.5 py-1 border border-black/15 dark:border-white/15 font-mono text-[10px] hover:border-[#D4551A] hover:text-[#D4551A] cursor-pointer"
                          >
                            {isVi ? 'Sửa' : 'Edit'}
                          </button>
                        )}
                        {canDeleteArticles && (
                          confirmDeleteArtId === art.id ? (
                            <button type="button" onClick={() => handleDeleteArticle(art.id)} className="px-2.5 py-1 bg-red-600 text-white font-mono text-[10px] cursor-pointer">
                              {isVi ? 'Xóa?' : 'Confirm'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteArtId(art.id)}
                              className="p-1 border border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/10 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  )}
                </article>
              ))}
            </div>
          </div>
        )}

        {/* ==================== TAB: LEADS & BOOKINGS ==================== */}
        {tab === 'leads' && canReadLeads && (
          <div className="space-y-8">
            <div className="space-y-3">
              <h2 className="font-serif text-2xl font-semibold">
                {isVi ? `Yêu cầu tư vấn (${inquiries.length})` : `Consultation Inquiries (${inquiries.length})`}
              </h2>
              {inquiries.length === 0 ? (
                <div className="bg-white dark:bg-[#14171E] border border-black/10 dark:border-white/10 p-8 text-center text-xs text-[#5B6472]">
                  {isVi ? 'Chưa có yêu cầu tư vấn mới từ trang Liên hệ.' : 'No inquiries submitted yet.'}
                </div>
              ) : (
                <div className="overflow-x-auto bg-white dark:bg-[#14171E] border border-black/12 dark:border-white/12">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-black/10 dark:border-white/10 bg-[#F0ECE4]/70 dark:bg-[#191D25] font-mono text-[10px] uppercase text-[#4A5260] dark:text-neutral-400">
                        <th className="py-3 px-4">{isVi ? 'Khách hàng' : 'Client'}</th>
                        <th className="py-3 px-4">{isVi ? 'Liên hệ' : 'Contact'}</th>
                        <th className="py-3 px-4">{isVi ? 'Dịch vụ / Quy mô' : 'Service'}</th>
                        <th className="py-3 px-4">{isVi ? 'Nội dung' : 'Brief'}</th>
                        {canManageLeads && <th className="py-3 px-4 text-right">{isVi ? 'Xử lý' : 'Action'}</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/8 dark:divide-white/8">
                      {inquiries.map((inq) => (
                        <tr key={inq.id}>
                          <td className="py-3 px-4 font-semibold">{inq.name}</td>
                          <td className="py-3 px-4 font-mono text-[11px]">
                            <div>{inq.phone}</div>
                            <div className="text-[#5B6472]">{inq.email}</div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium">{inq.service}</div>
                            <div className="text-[#5B6472]">{inq.projectScale}</div>
                          </td>
                          <td className="py-3 px-4 max-w-xs text-[#4A5260] dark:text-neutral-300">{inq.message}</td>
                          {canManageLeads && (
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => handleDeleteInquiry(inq.id)}
                                className="px-2.5 py-1 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 font-mono text-[10px] hover:bg-emerald-500/10 cursor-pointer"
                              >
                                {isVi ? 'Đã xử lý' : 'Done'}
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="space-y-3">
              <h2 className="font-serif text-2xl font-semibold">
                {isVi ? `Đặt lịch & Tiền cọc (${bookings.length})` : `Online Deposit Bookings (${bookings.length})`}
              </h2>
              {bookings.length === 0 ? (
                <div className="bg-white dark:bg-[#14171E] border border-black/10 dark:border-white/10 p-8 text-center text-xs text-[#5B6472]">
                  {isVi ? 'Chưa có đơn đặt cọc online nào.' : 'No online deposit bookings yet.'}
                </div>
              ) : (
                <div className="overflow-x-auto bg-white dark:bg-[#14171E] border border-black/12 dark:border-white/12">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-black/10 dark:border-white/10 bg-[#F0ECE4]/70 dark:bg-[#191D25] font-mono text-[10px] uppercase text-[#4A5260] dark:text-neutral-400">
                        <th className="py-3 px-4">{isVi ? 'Mã' : 'Ref'}</th>
                        <th className="py-3 px-4">{isVi ? 'Khách hàng' : 'Client'}</th>
                        <th className="py-3 px-4">{isVi ? 'Gói' : 'Package'}</th>
                        <th className="py-3 px-4">{isVi ? 'Số tiền cọc' : 'Deposit'}</th>
                        <th className="py-3 px-4">{isVi ? 'Phương thức' : 'Method'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/8 dark:divide-white/8">
                      {bookings.map((b) => (
                        <tr key={b.id}>
                          <td className="py-3 px-4 font-mono text-[#D4551A]">{b.reference}</td>
                          <td className="py-3 px-4">
                            <div className="font-semibold">{b.name}</div>
                            <div className="font-mono text-[10px] text-[#5B6472]">{b.phone} · {b.email}</div>
                          </td>
                          <td className="py-3 px-4 uppercase font-mono text-[10.5px]">{b.packageId} ({b.areaSqm}m²)</td>
                          <td className="py-3 px-4 font-mono font-semibold">{formatMoney(b.depositVnd, locale)}</td>
                          <td className="py-3 px-4 font-mono text-[10.5px] uppercase">{b.paymentMethod}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB: MATERIALS PRICING ==================== */}
        {tab === 'materials' && canWriteMaterials && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-serif text-2xl font-semibold">{isVi ? 'Quản trị giá vật liệu & kho' : 'Materials Price Editor'}</h2>
                <p className="text-xs text-[#4A5260] dark:text-neutral-400">
                  {isVi ? 'Chỉnh trực tiếp đơn giá VND, nhà cung cấp và tình trạng sẵn hàng.' : 'Edit live VND unit pricing, suppliers, and stock status.'}
                </p>
              </div>
              <button
                type="button"
                disabled={refreshingPrices}
                onClick={async () => {
                  setRefreshingPrices(true);
                  await onRefreshPrices();
                  setRefreshingPrices(false);
                  flash(true, isVi ? 'Đã đồng bộ biến động giá thị trường.' : 'Live market prices synced.');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 border border-black/15 dark:border-white/15 font-mono text-[10.5px] uppercase hover:border-[#D4551A] hover:text-[#D4551A] cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshingPrices ? 'animate-spin' : ''}`} />
                <span>{isVi ? 'Đồng bộ giá thị trường' : 'Sync Market Prices'}</span>
              </button>
            </div>

            <div className="overflow-x-auto bg-white dark:bg-[#14171E] border border-black/12 dark:border-white/12">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-black/10 dark:border-white/10 bg-[#F0ECE4]/70 dark:bg-[#191D25] font-mono text-[10px] uppercase text-[#4A5260] dark:text-neutral-400">
                    <th className="py-3 px-4">{isVi ? 'Vật liệu' : 'Material'}</th>
                    <th className="py-3 px-4">{isVi ? 'Nhà cung cấp' : 'Supplier'}</th>
                    <th className="py-3 px-4">{isVi ? 'Đơn giá (VND)' : 'Price (VND)'}</th>
                    <th className="py-3 px-4">{isVi ? 'Kho hàng' : 'Stock'}</th>
                    <th className="py-3 px-4 text-right">{isVi ? 'Lưu' : 'Save'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/8 dark:divide-white/8">
                  {materials.map((m) => {
                    const draft = matDrafts[m.id] ?? { priceVnd: String(m.priceVnd), supplier: m.supplier, inStock: m.inStock };
                    return (
                      <tr key={m.id}>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <span className="w-6 h-6 border border-black/15 shrink-0" style={{ backgroundColor: m.swatchHex }} />
                            <div>
                              <div className="font-semibold">{m.name[locale]}</div>
                              <div className="font-mono text-[10px] text-[#5B6472]">{m.code} · /{m.unit}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <input
                            value={draft.supplier}
                            onChange={(e) =>
                              setMatDrafts((prev) => ({ ...prev, [m.id]: { ...draft, supplier: e.target.value } }))
                            }
                            className="w-full min-w-[140px] px-2.5 py-1.5 bg-[#FAF8F4] dark:bg-[#1A1F29] border border-black/12 dark:border-white/12 focus:outline-none focus:border-[#D4551A]"
                          />
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="number"
                            value={draft.priceVnd}
                            onChange={(e) =>
                              setMatDrafts((prev) => ({ ...prev, [m.id]: { ...draft, priceVnd: e.target.value } }))
                            }
                            className="w-32 px-2.5 py-1.5 font-mono bg-[#FAF8F4] dark:bg-[#1A1F29] border border-black/12 dark:border-white/12 focus:outline-none focus:border-[#D4551A]"
                          />
                        </td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() =>
                              setMatDrafts((prev) => ({ ...prev, [m.id]: { ...draft, inStock: !draft.inStock } }))
                            }
                            className={`px-2.5 py-1 border font-mono text-[9.5px] uppercase cursor-pointer ${
                              draft.inStock
                                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                                : 'bg-red-500/10 text-red-600 dark:text-red-300 border-red-500/30'
                            }`}
                          >
                            {draft.inStock ? (isVi ? 'Còn hàng' : 'In Stock') : isVi ? 'Tạm hết' : 'Out'}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            disabled={savingMatId === m.id}
                            onClick={() => handleSaveMaterial(m.id)}
                            className="hinge-btn-primary inline-flex items-center gap-1 px-3 py-1.5 font-mono text-[10px] font-semibold uppercase cursor-pointer disabled:opacity-60"
                          >
                            <Save className="w-3 h-3" />
                            <span>{savingMatId === m.id ? '...' : isVi ? 'Lưu' : 'Save'}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================== TAB: ACCOUNTS, ROLES & PERMISSIONS ==================== */}
        {tab === 'accounts' && (
          <div className="space-y-8">
            {/* Current User Permissions Summary */}
            <div className="bg-white dark:bg-[#14171E] border border-black/12 dark:border-white/12 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-semibold tracking-[0.16em] text-[#D4551A] uppercase">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{isVi ? 'QUYỀN HẠN HIỆN TẠI CỦA BẠN' : 'YOUR ACTIVE ACCESS'}</span>
                </div>
                <p className="text-xs text-[#4A5260] dark:text-neutral-400">
                  {isVi ? roleMeta.desc.vi : roleMeta.desc.en}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PERMISSION_CATALOG.filter((p) => userHasPermission(authUser, p.key)).map((p) => (
                  <span
                    key={p.key}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-mono bg-[#FAF8F4] dark:bg-[#1A1F29] border border-black/10 dark:border-white/10 text-[#0E1116] dark:text-neutral-200"
                  >
                    <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    <span>{isVi ? p.label.vi : p.label.en}</span>
                  </span>
                ))}
                {PERMISSION_CATALOG.filter((p) => userHasPermission(authUser, p.key)).length === 0 && (
                  <span className="font-mono text-[10px] text-[#5B6472] dark:text-neutral-400">
                    {isVi ? 'Chế độ chỉ xem (Read-only)' : 'Read-only access'}
                  </span>
                )}
              </div>
            </div>

            {canManageUsers && (
              <>
                {/* Role Count Summary Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  {VALID_ROLES.map((r) => {
                    const rm = ROLE_CATALOG[r];
                    const count = users.filter((u) => u.role === r && u.active).length;
                    return (
                      <div key={r} className="bg-white dark:bg-[#14171E] border border-black/10 dark:border-white/10 p-4 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`px-2 py-0.5 border font-mono text-[9.5px] font-semibold uppercase ${rm.cls}`}>
                            {isVi ? rm.short.vi : rm.short.en}
                          </span>
                          <span className="font-serif text-2xl font-semibold text-[#0E1116] dark:text-[#F4F1EB]">{count}</span>
                        </div>
                        <div className="text-[11px] leading-snug text-[#5B6472] dark:text-neutral-400 line-clamp-2">
                          {isVi ? rm.desc.vi : rm.desc.en}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                  {/* Create Account Form */}
                  <form onSubmit={handleCreateUser} className="xl:col-span-4 bg-white dark:bg-[#14171E] border border-black/12 dark:border-white/12 p-6 space-y-4">
                    <div className="flex items-center gap-2 font-mono text-[10px] font-semibold tracking-[0.16em] text-[#D4551A] uppercase">
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>{isVi ? 'CẤP TÀI KHOẢN THÀNH VIÊN' : 'CREATE MEMBER ACCOUNT'}</span>
                    </div>

                    <label className="block space-y-1">
                      <span className="font-mono text-[9.5px] uppercase text-[#5B6472]">{isVi ? 'Họ tên *' : 'Name *'}</span>
                      <input
                        required
                        value={newUserName}
                        onChange={(e) => setNewUserName(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-[#FAF8F4] dark:bg-[#1A1F29] border border-black/15 dark:border-white/15 focus:outline-none focus:border-[#D4551A]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="font-mono text-[9.5px] uppercase text-[#5B6472]">Email *</span>
                      <input
                        type="email"
                        required
                        value={newUserEmail}
                        onChange={(e) => setNewUserEmail(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-[#FAF8F4] dark:bg-[#1A1F29] border border-black/15 dark:border-white/15 focus:outline-none focus:border-[#D4551A]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="font-mono text-[9.5px] uppercase text-[#5B6472]">{isVi ? 'Vai trò phân quyền' : 'Role'}</span>
                      <select
                        value={newUserRole}
                        onChange={(e) => handleSelectNewUserRole(e.target.value as UserRole)}
                        className="w-full px-3 py-2 text-sm bg-[#FAF8F4] dark:bg-[#1A1F29] border border-black/15 dark:border-white/15 focus:outline-none focus:border-[#D4551A]"
                      >
                        {VALID_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {ROLE_CATALOG[r].label[isVi ? 'vi' : 'en']} — {ROLE_CATALOG[r].short[isVi ? 'vi' : 'en']}
                          </option>
                        ))}
                      </select>
                      <span className="block text-[11px] text-[#5B6472] dark:text-neutral-400 pt-0.5">
                        {isVi ? ROLE_CATALOG[newUserRole].desc.vi : ROLE_CATALOG[newUserRole].desc.en}
                      </span>
                    </label>

                    {newUserRole !== 'admin' && (
                      <div className="border border-black/10 dark:border-white/10 bg-[#FAF8F4]/70 dark:bg-[#171B23]">
                        <button
                          type="button"
                          onClick={() => setNewUserCustomOpen((v) => !v)}
                          className="w-full px-3 py-2 flex items-center justify-between font-mono text-[10px] uppercase text-[#0E1116] dark:text-neutral-200 cursor-pointer hover:text-[#D4551A]"
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <SlidersHorizontal className="w-3 h-3 text-[#D4551A]" />
                            <span>{isVi ? 'Tùy chỉnh quyền chi tiết' : 'Customize Permissions'}</span>
                          </span>
                          <span className="text-[#D4551A]">
                            {newUserPerms.length}/{PERMISSION_CATALOG.length - 1}
                          </span>
                        </button>
                        {newUserCustomOpen && (
                          <div className="px-3 pb-3 pt-1 space-y-1.5 border-t border-black/8 dark:border-white/8">
                            {PERMISSION_CATALOG.filter((p) => !p.adminOnly).map((p) => {
                              const checked = newUserPerms.includes(p.key);
                              return (
                                <label key={p.key} className="flex items-start gap-2 text-[11px] cursor-pointer py-0.5">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => setNewUserPerms((prev) => togglePermInList(prev, p.key))}
                                    className="mt-0.5 accent-[#D4551A]"
                                  />
                                  <span className="leading-snug text-[#0E1116] dark:text-neutral-200">
                                    {isVi ? p.label.vi : p.label.en}
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    <label className="block space-y-1">
                      <span className="font-mono text-[9.5px] uppercase text-[#5B6472]">{isVi ? 'Mật khẩu (>= 8 ký tự) *' : 'Password (8+ chars) *'}</span>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={newUserPassword}
                        onChange={(e) => setNewUserPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full px-3 py-2 text-sm bg-[#FAF8F4] dark:bg-[#1A1F29] border border-black/15 dark:border-white/15 focus:outline-none focus:border-[#D4551A]"
                      />
                    </label>

                    <button
                      type="submit"
                      disabled={creatingUser}
                      className="hinge-btn-ember w-full py-3 font-mono text-[10.5px] font-semibold tracking-[0.14em] uppercase cursor-pointer disabled:opacity-60"
                    >
                      {creatingUser ? (isVi ? 'ĐANG TẠO...' : 'CREATING...') : isVi ? 'TẠO TÀI KHOẢN' : 'ADD ACCOUNT'}
                    </button>
                  </form>

                  {/* Members & Permissions Table */}
                  <div className="xl:col-span-8 bg-white dark:bg-[#14171E] border border-black/12 dark:border-white/12 overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-black/10 dark:border-white/10 bg-[#F0ECE4]/70 dark:bg-[#191D25] font-mono text-[10px] uppercase text-[#4A5260] dark:text-neutral-400">
                          <th className="py-3 px-4">{isVi ? 'Thành viên' : 'Member'}</th>
                          <th className="py-3 px-4">{isVi ? 'Vai trò' : 'Role'}</th>
                          <th className="py-3 px-4">{isVi ? 'Quyền hạn' : 'Permissions'}</th>
                          <th className="py-3 px-4">{isVi ? 'Trạng thái' : 'Status'}</th>
                          <th className="py-3 px-4 text-right">{isVi ? 'Quản trị' : 'Actions'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/8 dark:divide-white/8">
                        {users.map((u) => {
                          const isSelf = u.id === authUser.id;
                          const protectedOwner = Boolean(u.isOwner) && !authUser.isOwner;
                          const lockedRoleOrStatus = isSelf || Boolean(u.isOwner) || protectedOwner;
                          const uRoleMeta = ROLE_CATALOG[u.role] ?? ROLE_CATALOG.viewer;
                          const permCount = u.role === 'admin' ? PERMISSION_CATALOG.length : (u.permissions?.length ?? 0);
                          const isExpanded = permUserId === u.id;
                          const isDirty =
                            isExpanded &&
                            u.role !== 'admin' &&
                            (permDraft.length !== (u.permissions?.length ?? 0) ||
                              permDraft.some((p) => !(u.permissions ?? []).includes(p)));

                          return (
                            <Fragment key={u.id}>
                              <tr className={isExpanded ? 'bg-[#FAF8F4] dark:bg-white/4' : ''}>
                                <td className="py-3 px-4">
                                  <div className="flex flex-wrap items-center gap-1.5 font-semibold">
                                    <span>{u.name}</span>
                                    {u.isOwner && (
                                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-[#B8935A]/15 text-[#8A6932] dark:text-[#E2C28A] border border-[#B8935A]/40 font-mono text-[9px] uppercase">
                                        <Crown className="w-2.5 h-2.5" />
                                        Owner
                                      </span>
                                    )}
                                    {isSelf && (
                                      <span className="font-mono text-[9.5px] text-[#D4551A]">({isVi ? 'Bạn' : 'You'})</span>
                                    )}
                                  </div>
                                  <div className="font-mono text-[10.5px] text-[#5B6472]">{u.email}</div>
                                </td>
                                <td className="py-3 px-4">
                                  <select
                                    value={u.role}
                                    disabled={lockedRoleOrStatus}
                                    title={
                                      isSelf
                                        ? isVi ? 'Không thể tự hạ quyền chính mình' : 'Cannot change your own role'
                                        : u.isOwner
                                        ? isVi ? 'Tài khoản Chủ sở hữu luôn là Admin' : 'Owner is permanently Admin'
                                        : undefined
                                    }
                                    onChange={(e) => handleUpdateUser(u.id, { role: e.target.value as UserRole })}
                                    className={`px-2 py-1 font-mono text-[10px] border disabled:opacity-65 disabled:cursor-not-allowed ${uRoleMeta.cls} bg-transparent`}
                                  >
                                    {VALID_ROLES.map((r) => (
                                      <option key={r} value={r} className="bg-white dark:bg-[#14171E] text-[#0E1116] dark:text-white">
                                        {ROLE_CATALOG[r].label[isVi ? 'vi' : 'en']}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                                <td className="py-3 px-4">
                                  <button
                                    type="button"
                                    onClick={() => openPermissionEditor(u)}
                                    disabled={protectedOwner}
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 border font-mono text-[9.5px] uppercase cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${
                                      isExpanded
                                        ? 'border-[#D4551A] bg-[#D4551A] text-white'
                                        : u.hasCustomPermissions
                                        ? 'border-[#B8935A]/50 bg-[#B8935A]/12 text-[#8A6932] dark:text-[#E2C28A] hover:border-[#D4551A]'
                                        : 'border-black/15 dark:border-white/15 hover:border-[#D4551A] hover:text-[#D4551A]'
                                    }`}
                                  >
                                    <SlidersHorizontal className="w-3 h-3" />
                                    <span>
                                      {u.role === 'admin'
                                        ? isVi ? 'Toàn quyền' : 'Full'
                                        : `${permCount}/${PERMISSION_CATALOG.length - 1}${u.hasCustomPermissions ? ' *' : ''}`}
                                    </span>
                                  </button>
                                </td>
                                <td className="py-3 px-4">
                                  <button
                                    type="button"
                                    disabled={lockedRoleOrStatus}
                                    onClick={() => handleUpdateUser(u.id, { active: !u.active })}
                                    className={`px-2 py-0.5 font-mono text-[9.5px] uppercase border cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                                      u.active
                                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                                        : 'bg-red-500/10 text-red-600 dark:text-red-300 border-red-500/30'
                                    }`}
                                  >
                                    {u.active ? (isVi ? 'Hoạt động' : 'Active') : isVi ? 'Tạm khóa' : 'Disabled'}
                                  </button>
                                </td>
                                <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                                  {resetUserId === u.id ? (
                                    <span className="inline-flex items-center gap-1">
                                      <input
                                        type="password"
                                        placeholder={isVi ? 'MK mới (8+)' : 'New (8+)'}
                                        value={resetPasswordValue}
                                        onChange={(e) => setResetPasswordValue(e.target.value)}
                                        className="w-24 px-2 py-1 text-[11px] bg-[#FAF8F4] dark:bg-[#1A1F29] border border-black/15"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => handleUpdateUser(u.id, { resetPassword: resetPasswordValue })}
                                        className="px-2 py-1 bg-[#D4551A] text-white font-mono text-[9.5px] cursor-pointer"
                                      >
                                        OK
                                      </button>
                                      <button type="button" onClick={() => setResetUserId(null)} className="px-1.5 py-1 text-[10px] cursor-pointer">
                                        ✕
                                      </button>
                                    </span>
                                  ) : (
                                    !protectedOwner && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setResetUserId(u.id);
                                          setResetPasswordValue('');
                                        }}
                                        className="px-2 py-1 border border-black/15 dark:border-white/15 font-mono text-[9.5px] hover:border-[#D4551A] hover:text-[#D4551A] cursor-pointer"
                                      >
                                        {isVi ? 'Đặt lại MK' : 'Reset PW'}
                                      </button>
                                    )
                                  )}
                                  {!isSelf && !u.isOwner && (
                                    confirmDeleteUserId === u.id ? (
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteUser(u.id)}
                                        className="px-2 py-1 bg-red-600 text-white font-mono text-[9.5px] cursor-pointer"
                                      >
                                        {isVi ? 'Xóa?' : 'Confirm'}
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteUserId(u.id)}
                                        className="p-1 border border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/10 cursor-pointer"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    )
                                  )}
                                </td>
                              </tr>

                              {/* Expandable Granular Permission Drawer Row */}
                              {isExpanded && (
                                <tr className="bg-[#FAF8F4] dark:bg-[#0F1218]">
                                  <td colSpan={5} className="p-5 border-t border-[#D4551A]/25">
                                    <div className="space-y-4">
                                      <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div>
                                          <div className="font-mono text-[10px] font-semibold tracking-[0.14em] text-[#D4551A] uppercase">
                                            {isVi ? `PHÂN QUYỀN CHI TIẾT · ${u.name}` : `GRANULAR PERMISSIONS · ${u.name}`}
                                          </div>
                                          <p className="text-[11px] text-[#5B6472] dark:text-neutral-400">
                                            {u.role === 'admin'
                                              ? isVi
                                                ? 'Vai trò Admin luôn sở hữu toàn bộ 10 quyền hệ thống (kể cả quản lý thành viên). Hạ vai trò sang Editor/Sales để giới hạn quyền.'
                                                : 'Admin accounts always hold all 10 permissions. Switch to Editor/Sales/Architect to customize.'
                                              : isVi
                                              ? 'Bật/tắt từng quyền cụ thể. Thay đổi có hiệu lực ngay lập tức mà không cần thành viên đăng nhập lại.'
                                              : 'Toggle individual capabilities. Changes apply immediately on the next request.'}
                                          </p>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => setPermUserId(null)}
                                          className="p-1 text-[#5B6472] hover:text-[#D4551A] cursor-pointer"
                                        >
                                          <X className="w-4 h-4" />
                                        </button>
                                      </div>

                                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        {(['cms', 'business', 'system'] as const).map((group) => (
                                          <div key={group} className="bg-white dark:bg-[#14171E] border border-black/10 dark:border-white/10 p-3.5 space-y-2.5">
                                            <div className="font-mono text-[9.5px] font-semibold tracking-[0.14em] uppercase text-[#5B6472] dark:text-neutral-400 border-b border-black/8 dark:border-white/8 pb-1.5">
                                              {isVi ? PERMISSION_GROUP_LABELS[group].vi : PERMISSION_GROUP_LABELS[group].en}
                                            </div>
                                            <div className="space-y-2">
                                              {PERMISSION_CATALOG.filter((p) => p.group === group).map((p) => {
                                                const disabled = u.role === 'admin' || Boolean(p.adminOnly);
                                                const checked = u.role === 'admin' ? true : permDraft.includes(p.key);
                                                return (
                                                  <label
                                                    key={p.key}
                                                    className={`flex items-start gap-2.5 text-xs ${disabled ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'}`}
                                                  >
                                                    <input
                                                      type="checkbox"
                                                      checked={checked}
                                                      disabled={disabled}
                                                      onChange={() => setPermDraft((prev) => togglePermInList(prev, p.key))}
                                                      className="mt-0.5 accent-[#D4551A]"
                                                    />
                                                    <span className="leading-snug">
                                                      <span className="flex items-center gap-1 font-medium text-[#0E1116] dark:text-neutral-100">
                                                        {p.adminOnly && <Lock className="w-2.5 h-2.5 text-[#D4551A]" />}
                                                        <span>{isVi ? p.label.vi : p.label.en}</span>
                                                      </span>
                                                      <span className="block text-[10.5px] text-[#5B6472] dark:text-neutral-400">
                                                        {isVi ? p.desc.vi : p.desc.en}
                                                      </span>
                                                    </span>
                                                  </label>
                                                );
                                              })}
                                            </div>
                                          </div>
                                        ))}
                                      </div>

                                      {u.role !== 'admin' && (
                                        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                                          <button
                                            type="button"
                                            disabled={savingPermUserId === u.id || permissionsMatchDefaults(u.role, permDraft)}
                                            onClick={() => handleUpdateUser(u.id, { resetPermissionsToDefault: true })}
                                            className="inline-flex items-center gap-1.5 px-3 py-2 border border-black/15 dark:border-white/15 font-mono text-[10px] uppercase hover:border-[#D4551A] hover:text-[#D4551A] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                                          >
                                            <RotateCcw className="w-3 h-3" />
                                            <span>{isVi ? 'Khôi phục mặc định vai trò' : 'Reset to Role Defaults'}</span>
                                          </button>
                                          <div className="flex items-center gap-2">
                                            <button
                                              type="button"
                                              onClick={() => setPermUserId(null)}
                                              className="px-3.5 py-2 border border-black/15 dark:border-white/15 font-mono text-[10px] uppercase cursor-pointer"
                                            >
                                              {isVi ? 'Đóng' : 'Close'}
                                            </button>
                                            <button
                                              type="button"
                                              disabled={savingPermUserId === u.id || !isDirty}
                                              onClick={() => handleUpdateUser(u.id, { permissions: permDraft })}
                                              className="hinge-btn-primary inline-flex items-center gap-1.5 px-4 py-2 font-mono text-[10px] font-semibold uppercase cursor-pointer disabled:opacity-50"
                                            >
                                              <Save className="w-3 h-3" />
                                              <span>
                                                {savingPermUserId === u.id
                                                  ? isVi ? 'ĐANG LƯU...' : 'SAVING...'
                                                  : isVi ? 'LƯU PHÂN QUYỀN' : 'SAVE PERMISSIONS'}
                                              </span>
                                            </button>
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Default Role-Permission Reference Matrix */}
                <div className="bg-white dark:bg-[#14171E] border border-black/12 dark:border-white/12 overflow-x-auto">
                  <div className="px-5 py-4 border-b border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-serif text-xl font-semibold">
                        {isVi ? 'Ma trận phân quyền mặc định theo vai trò' : 'Default Role-Permission Matrix'}
                      </h3>
                      <p className="text-[11px] text-[#5B6472] dark:text-neutral-400">
                        {isVi
                          ? 'Mọi vai trò trừ Admin đều có thể tùy chỉnh riêng từng quyền ở bảng trên. Quyền quản lý thành viên chỉ cấp cho Admin để tránh leo thang quyền.'
                          : 'Every role except Admin can be customized per member above. Member management stays locked to Admin.'}
                      </p>
                    </div>
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#D4551A]">
                      5 ROLES × {PERMISSION_CATALOG.length} PERMS
                    </span>
                  </div>
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-black/10 dark:border-white/10 bg-[#F0ECE4]/60 dark:bg-[#191D25] font-mono text-[10px] uppercase text-[#4A5260] dark:text-neutral-400">
                        <th className="py-2.5 px-4">{isVi ? 'Quyền chức năng' : 'Capability'}</th>
                        {VALID_ROLES.map((r) => (
                          <th key={r} className="py-2.5 px-3 text-center whitespace-nowrap">
                            {isVi ? ROLE_CATALOG[r].short.vi : ROLE_CATALOG[r].short.en}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/8 dark:divide-white/8">
                      {PERMISSION_CATALOG.map((p) => (
                        <tr key={p.key} className="hover:bg-[#FAF8F4]/60 dark:hover:bg-white/3">
                          <td className="py-2.5 px-4">
                            <div className="flex items-center gap-1.5 font-medium text-[#0E1116] dark:text-neutral-100">
                              {p.adminOnly && <Lock className="w-3 h-3 text-[#D4551A]" />}
                              <span>{isVi ? p.label.vi : p.label.en}</span>
                            </div>
                            <div className="text-[10.5px] text-[#5B6472] dark:text-neutral-400">
                              {isVi ? p.desc.vi : p.desc.en}
                            </div>
                          </td>
                          {VALID_ROLES.map((r) => {
                            const has = ROLE_DEFAULT_PERMISSIONS[r].includes(p.key);
                            return (
                              <td key={r} className="py-2.5 px-3 text-center">
                                {has ? (
                                  <span className="inline-flex items-center justify-center w-6 h-6 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                                    <Check className="w-3.5 h-3.5" />
                                  </span>
                                ) : (
                                  <span className="inline-block w-3 h-[1.5px] bg-black/20 dark:bg-white/20 align-middle" />
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {/* Own Password Change */}
            {authUser.id !== 'env-admin' && (
              <form onSubmit={handleChangeOwnPassword} className="max-w-xl bg-white dark:bg-[#14171E] border border-black/12 dark:border-white/12 p-6 space-y-4">
                <div className="flex items-center gap-2 font-mono text-[10px] font-semibold tracking-[0.16em] text-[#D4551A] uppercase">
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{isVi ? 'ĐỔI MẬT KHẨU CÁ NHÂN' : 'CHANGE MY PASSWORD'}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1">
                    <span className="font-mono text-[9.5px] uppercase text-[#5B6472]">{isVi ? 'Mật khẩu hiện tại' : 'Current Password'}</span>
                    <input
                      type="password"
                      required
                      value={currPw}
                      onChange={(e) => setCurrPw(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#FAF8F4] dark:bg-[#1A1F29] border border-black/15 dark:border-white/15 focus:outline-none focus:border-[#D4551A]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-mono text-[9.5px] uppercase text-[#5B6472]">{isVi ? 'Mật khẩu mới (8+)' : 'New Password (8+)'}</span>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={nextPw}
                      onChange={(e) => setNextPw(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#FAF8F4] dark:bg-[#1A1F29] border border-black/15 dark:border-white/15 focus:outline-none focus:border-[#D4551A]"
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={changingPw}
                  className="hinge-btn-primary px-5 py-2.5 font-mono text-[10.5px] font-semibold uppercase cursor-pointer disabled:opacity-60"
                >
                  {changingPw ? (isVi ? 'ĐANG CẬP NHẬT...' : 'UPDATING...') : isVi ? 'CẬP NHẬT MẬT KHẨU' : 'UPDATE PASSWORD'}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
