import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  INITIAL_ANALYTICS,
  INITIAL_ARTICLES,
  INITIAL_MATERIALS,
  INITIAL_OFFICES,
  INITIAL_PROJECTS,
  INITIAL_TASKS,
} from './src/data/seed.ts';
import type {
  AnalyticsSummary,
  ArticleItem,
  AuditLogEntry,
  BookingRecord,
  CollabTask,
  MaterialItem,
  PermissionKey,
  ProjectItem,
  PublicUser,
  UserRole,
} from './src/types.ts';
import {
  ALL_PERMISSIONS,
  isValidRole,
  permissionsMatchDefaults,
  resolveEffectivePermissions,
  ROLE_DEFAULT_PERMISSIONS,
  sanitizePermissions,
  userHasPermission,
} from './src/utils/permissions.ts';

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_FILE = path.join(DATA_DIR, 'cubic-store.json');

const SEED_VERSION = 2;

interface ContactInquiry {
  id: string;
  name: string;
  phone: string;
  email: string;
  service: string;
  projectScale: string;
  message: string;
  createdAt: string;
}

interface UserRecord {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  isOwner?: boolean;
  permissions?: PermissionKey[];
  passwordHash: string;
  passwordSalt: string;
  createdAt: string;
  lastLoginAt: string | null;
}

interface SessionRecord {
  userId: string;
  email: string;
  role: UserRole;
  name: string;
  expiresAt: number;
}

interface AuthedRequest extends Request {
  authUser?: PublicUser;
  authToken?: string;
}

interface StoreState {
  seedVersion: number;
  projects: ProjectItem[];
  articles: ArticleItem[];
  materials: MaterialItem[];
  tasks: CollabTask[];
  analytics: AnalyticsSummary;
  bookings: BookingRecord[];
  inquiries: ContactInquiry[];
  users: UserRecord[];
  auditLogs: AuditLogEntry[];
  lastSyncedAt: string;
}

function loadStore(): StoreState {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = JSON.parse(fs.readFileSync(STORE_FILE, 'utf-8')) as Partial<StoreState>;
      const users = Array.isArray(raw.users) ? raw.users : [];
      const auditLogs = Array.isArray(raw.auditLogs) ? raw.auditLogs : [];
      if (raw.seedVersion === SEED_VERSION) {
        return {
          seedVersion: SEED_VERSION,
          projects: Array.isArray(raw.projects) && raw.projects.length ? raw.projects : structuredClone(INITIAL_PROJECTS),
          articles: Array.isArray(raw.articles) && raw.articles.length ? raw.articles : structuredClone(INITIAL_ARTICLES),
          materials: Array.isArray(raw.materials) && raw.materials.length ? raw.materials : structuredClone(INITIAL_MATERIALS),
          tasks: Array.isArray(raw.tasks) ? raw.tasks : structuredClone(INITIAL_TASKS),
          analytics: raw.analytics ?? structuredClone(INITIAL_ANALYTICS),
          bookings: Array.isArray(raw.bookings) ? raw.bookings : [],
          inquiries: Array.isArray(raw.inquiries) ? raw.inquiries : [],
          users,
          auditLogs,
          lastSyncedAt: raw.lastSyncedAt ?? new Date().toISOString(),
        };
      }
      return {
        seedVersion: SEED_VERSION,
        projects: structuredClone(INITIAL_PROJECTS),
        articles: structuredClone(INITIAL_ARTICLES),
        materials: structuredClone(INITIAL_MATERIALS),
        tasks: structuredClone(INITIAL_TASKS),
        analytics: structuredClone(INITIAL_ANALYTICS),
        bookings: Array.isArray(raw.bookings) ? raw.bookings : [],
        inquiries: Array.isArray(raw.inquiries) ? raw.inquiries : [],
        users,
        auditLogs,
        lastSyncedAt: new Date().toISOString(),
      };
    }
  } catch (err) {
    console.warn('Could not read local store, initializing defaults:', err);
  }
  return {
    seedVersion: SEED_VERSION,
    projects: structuredClone(INITIAL_PROJECTS),
    articles: structuredClone(INITIAL_ARTICLES),
    materials: structuredClone(INITIAL_MATERIALS),
    tasks: structuredClone(INITIAL_TASKS),
    analytics: structuredClone(INITIAL_ANALYTICS),
    bookings: [],
    inquiries: [],
    users: [],
    auditLogs: [],
    lastSyncedAt: new Date().toISOString(),
  };
}

let store = loadStore();

function saveStore() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    store.lastSyncedAt = new Date().toISOString();
    fs.writeFileSync(STORE_FILE, JSON.stringify(store, null, 2), 'utf-8');
  } catch (err) {
    console.warn('Store persist warning:', err);
  }
}

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function sanitizeString(val: unknown, maxLen = 400): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function sanitizeImageUrl(val: unknown, fallback: string): string {
  const s = sanitizeString(val, 300);
  if (!s) return fallback;
  if (s.startsWith('/photos/') || s.startsWith('/assets/')) return s;
  try {
    const u = new URL(s);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
  } catch {}
  return fallback;
}

function toPublicUser(u: UserRecord): PublicUser {
  const safeRole: UserRole = isValidRole(u.role) ? u.role : 'viewer';
  const effective = resolveEffectivePermissions(safeRole, u.permissions);
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: safeRole,
    active: u.active,
    isOwner: Boolean(u.isOwner),
    permissions: effective,
    hasCustomPermissions: safeRole !== 'admin' && !permissionsMatchDefaults(safeRole, effective),
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt,
  };
}

function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password: string, salt: string, expectedHashHex: string): boolean {
  try {
    const actual = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHashHex, 'hex');
    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function safeEqualStrings(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const sessions = new Map<string, SessionRecord>();
const authAttempts = new Map<string, { count: number; resetAt: number }>();

function checkAuthRateLimit(ip: string): boolean {
  const now = Date.now();
  const bucket = authAttempts.get(ip);
  if (!bucket || bucket.resetAt <= now) {
    authAttempts.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return true;
  }
  if (bucket.count >= 12) return false;
  bucket.count += 1;
  return true;
}

function recordAudit(actor: PublicUser, action: string, target: string) {
  store.auditLogs = [
    {
      id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: sanitizeString(action, 80),
      target: sanitizeString(target, 140),
      timestamp: new Date().toISOString(),
    },
    ...store.auditLogs.slice(0, 149),
  ];
}

function issueSession(user: UserRecord): string {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, {
    userId: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return token;
}

function extractBearerToken(req: Request): string {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return '';
  return header.slice(7).trim();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Vui lòng đăng nhập tài khoản quản trị để tiếp tục.' });
    return;
  }
  const sess = sessions.get(token);
  if (!sess || sess.expiresAt < Date.now()) {
    if (sess) sessions.delete(token);
    res.status(401).json({ error: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.' });
    return;
  }
  if (sess.userId === 'env-admin') {
    req.authUser = {
      id: 'env-admin',
      name: sess.name,
      email: sess.email,
      role: 'admin',
      active: true,
      isOwner: true,
      permissions: [...ALL_PERMISSIONS],
      hasCustomPermissions: false,
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString(),
    };
    req.authToken = token;
    next();
    return;
  }
  const user = store.users.find((u) => u.id === sess.userId);
  if (!user || !user.active) {
    sessions.delete(token);
    res.status(401).json({ error: 'Tài khoản không còn hiệu lực hoặc đã bị vô hiệu hóa.' });
    return;
  }
  req.authUser = toPublicUser(user);
  req.authToken = token;
  next();
}

function requirePermission(...perms: PermissionKey[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Vui lòng đăng nhập tài khoản quản trị để tiếp tục.' });
      return;
    }
    const allowed = perms.every((perm) => userHasPermission(req.authUser, perm));
    if (!allowed) {
      res.status(403).json({
        error: 'Tài khoản của bạn chưa được cấp quyền thực hiện thao tác này.',
        missingPermission: perms.find((perm) => !userHasPermission(req.authUser, perm)),
      });
      return;
    }
    next();
  };
}

function activeAdminCount(): number {
  return store.users.filter((u) => u.role === 'admin' && u.active).length;
}

function logEvent(type: string, label: string) {
  const a = store.analytics;
  if (type === 'page_view') a.totalViews += 1;
  if (type === '3d_open') a.viewer3dOpens += 1;
  if (type === 'ar_open') a.arLaunches += 1;
  if (type === 'cad_export') a.cadExports += 1;
  if (type === 'quote_generated') a.quotesGenerated += 1;
  if (type === 'ai_concept') a.aiConsults += 1;
  if (type === 'booking_completed') a.bookingsCount += 1;

  const todayBucket = a.dailySeries[a.dailySeries.length - 1];
  if (todayBucket) {
    if (type === 'page_view') todayBucket.views += 1;
    if (type === '3d_open' || type === 'ar_open') todayBucket.interactive3d += 1;
    if (type === 'booking_completed' || type === 'quote_generated') todayBucket.leads += 1;
  }

  a.funnel = [
    { stage: 'Visits', count: a.totalViews },
    { stage: '3D / AR', count: a.viewer3dOpens },
    { stage: 'Quote / AI', count: a.quotesGenerated + a.aiConsults },
    { stage: 'Booking', count: a.bookingsCount },
  ];

  a.recentEvents = [
    {
      id: `evt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      type,
      label: sanitizeString(label, 120) || type,
      timestamp: new Date().toISOString(),
    },
    ...a.recentEvents.slice(0, 14),
  ];
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  // Basic security headers + never cache API auth/CMS responses
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (req.path.startsWith('/api/')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
      res.setHeader('Pragma', 'no-cache');
    }
    next();
  });

  // Public bootstrap endpoint (no PII: excludes users, inquiries, bookings, auditLogs)
  app.get('/api/bootstrap', (_req: Request, res: Response) => {
    res.json({
      projects: store.projects,
      articles: store.articles,
      materials: store.materials,
      tasks: store.tasks,
      analytics: store.analytics,
      offices: INITIAL_OFFICES,
      lastSyncedAt: store.lastSyncedAt,
    });
  });

  // =======================================================
  // AUTH & FIRST-RUN ADMIN CLAIM
  // =======================================================
  app.get('/api/auth/status', (_req: Request, res: Response) => {
    res.json({
      initialized: store.users.length > 0,
      envPasscodeConfigured: Boolean(process.env.ADMIN_PASSCODE?.trim()),
    });
  });

  app.post('/api/auth/setup', (req: Request, res: Response) => {
    const ip = req.ip || 'local';
    if (!checkAuthRateLimit(ip)) {
      res.status(429).json({ error: 'Quá nhiều lần thử. Vui lòng đợi 15 phút.' });
      return;
    }
    if (store.users.length > 0) {
      res.status(409).json({ error: 'Hệ thống đã được khởi tạo tài khoản Admin. Vui lòng đăng nhập.' });
      return;
    }
    const name = sanitizeString(req.body?.name, 80) || 'CUBIC Admin';
    const email = sanitizeString(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Email không hợp lệ.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Mật khẩu Admin phải có ít nhất 8 ký tự.' });
      return;
    }
    const { salt, hash } = hashPassword(password);
    const now = new Date().toISOString();
    const adminUser: UserRecord = {
      id: `usr-${Date.now()}`,
      name,
      email,
      role: 'admin',
      active: true,
      isOwner: true,
      permissions: [...ALL_PERMISSIONS],
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: now,
      lastLoginAt: now,
    };
    store.users.push(adminUser);
    const pub = toPublicUser(adminUser);
    recordAudit(pub, 'admin.setup', `Khởi tạo tài khoản quản trị đầu tiên (${email})`);
    saveStore();
    const token = issueSession(adminUser);
    res.status(201).json({ token, user: pub });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const ip = req.ip || 'local';
    if (!checkAuthRateLimit(ip)) {
      res.status(429).json({ error: 'Quá nhiều lần đăng nhập sai. Vui lòng đợi 15 phút.' });
      return;
    }
    const email = sanitizeString(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password) {
      res.status(400).json({ error: 'Vui lòng nhập mật khẩu.' });
      return;
    }

    // Optional server-side ADMIN_PASSCODE secret override
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode && safeEqualStrings(password, envPasscode)) {
      const envAdmin: UserRecord = {
        id: 'env-admin',
        name: 'Studio Owner',
        email: email || 'admin@cubicarchi.com',
        role: 'admin',
        active: true,
        isOwner: true,
        permissions: [...ALL_PERMISSIONS],
        passwordHash: '',
        passwordSalt: '',
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
      };
      const pub = toPublicUser(envAdmin);
      recordAudit(pub, 'auth.login', 'Đăng nhập bằng mã ADMIN_PASSCODE');
      saveStore();
      const token = issueSession(envAdmin);
      res.json({ token, user: pub });
      return;
    }

    const user = store.users.find((u) => u.email === email);
    if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
      res.status(401).json({ error: 'Email hoặc mật khẩu không đúng.' });
      return;
    }
    if (!user.active) {
      res.status(403).json({ error: 'Tài khoản này đã bị tạm khóa. Liên hệ Admin chính.' });
      return;
    }
    user.lastLoginAt = new Date().toISOString();
    const pub = toPublicUser(user);
    recordAudit(pub, 'auth.login', 'Đăng nhập Admin CMS');
    saveStore();
    const token = issueSession(user);
    res.json({ token, user: pub });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
    res.json({ user: req.authUser });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res: Response) => {
    if (req.authToken) sessions.delete(req.authToken);
    res.json({ ok: true });
  });

  app.post('/api/auth/change-password', requireAuth, (req: AuthedRequest, res: Response) => {
    if (!req.authUser || req.authUser.id === 'env-admin') {
      res.status(400).json({ error: 'Tài khoản Secret không thể đổi mật khẩu trực tiếp.' });
      return;
    }
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (newPassword.length < 8) {
      res.status(400).json({ error: 'Mật khẩu mới phải có ít nhất 8 ký tự.' });
      return;
    }
    const user = store.users.find((u) => u.id === req.authUser!.id);
    if (!user || !verifyPassword(currentPassword, user.passwordSalt, user.passwordHash)) {
      res.status(401).json({ error: 'Mật khẩu hiện tại không chính xác.' });
      return;
    }
    const { salt, hash } = hashPassword(newPassword);
    user.passwordSalt = salt;
    user.passwordHash = hash;
    // Revoke other active sessions for this user while keeping the current session alive
    for (const [tok, sess] of sessions.entries()) {
      if (sess.userId === user.id && tok !== req.authToken) {
        sessions.delete(tok);
      }
    }
    recordAudit(req.authUser, 'auth.password_change', user.email);
    saveStore();
    res.json({ ok: true });
  });

  // =======================================================
  // ADMIN ACCOUNTS, LEADS, BOOKINGS & AUDIT (PROTECTED)
  // =======================================================
  app.get('/api/admin/overview', requireAuth, (req: AuthedRequest, res: Response) => {
    const canSeeLeads = userHasPermission(req.authUser, 'leads:read');
    const canSeeAudit = userHasPermission(req.authUser, 'audit:read');
    const canManageUsers = userHasPermission(req.authUser, 'users:manage');
    res.json({
      counts: {
        projects: store.projects.length,
        publishedProjects: store.projects.filter((p) => p.status === 'published').length,
        articles: store.articles.length,
        materials: store.materials.length,
        tasksOpen: store.tasks.filter((t) => !t.done).length,
        inquiries: canSeeLeads ? store.inquiries.length : 0,
        bookings: canSeeLeads ? store.bookings.length : 0,
        users: canManageUsers ? store.users.length : 0,
      },
      revenueDepositVnd: canSeeLeads ? store.analytics.revenueDepositVnd : 0,
      auditLogs: canSeeAudit ? store.auditLogs.slice(0, 40) : [],
    });
  });

  app.get('/api/admin/users', requireAuth, requirePermission('users:manage'), (_req: AuthedRequest, res: Response) => {
    res.json({ users: store.users.map(toPublicUser) });
  });

  app.post('/api/admin/users', requireAuth, requirePermission('users:manage'), (req: AuthedRequest, res: Response) => {
    const name = sanitizeString(req.body?.name, 80);
    const email = sanitizeString(req.body?.email, 120).toLowerCase();
    const role: UserRole = isValidRole(req.body?.role) ? req.body.role : 'editor';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!name || !email || !email.includes('@')) {
      res.status(400).json({ error: 'Vui lòng nhập đầy đủ tên và email hợp lệ.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Mật khẩu tài khoản mới tối thiểu 8 ký tự.' });
      return;
    }
    if (store.users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'Email này đã tồn tại trong hệ thống.' });
      return;
    }
    const permissions =
      role === 'admin'
        ? [...ALL_PERMISSIONS]
        : Array.isArray(req.body?.permissions)
        ? sanitizePermissions(req.body.permissions, role)
        : [...ROLE_DEFAULT_PERMISSIONS[role]];

    const { salt, hash } = hashPassword(password);
    const user: UserRecord = {
      id: `usr-${Date.now()}-${Math.floor(Math.random() * 100)}`,
      name,
      email,
      role,
      active: true,
      isOwner: false,
      permissions,
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: new Date().toISOString(),
      lastLoginAt: null,
    };
    store.users.push(user);
    recordAudit(req.authUser!, 'user.create', `${email} (${role} · ${permissions.length} quyền)`);
    saveStore();
    res.status(201).json({ user: toPublicUser(user) });
  });

  app.patch('/api/admin/users/:id', requireAuth, requirePermission('users:manage'), (req: AuthedRequest, res: Response) => {
    const target = store.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
      return;
    }
    const actorIsOwner = Boolean(req.authUser!.isOwner);
    const isSelf = target.id === req.authUser!.id;

    if (target.isOwner && !actorIsOwner) {
      res.status(403).json({ error: 'Chỉ Chủ sở hữu hệ thống mới có thể chỉnh sửa tài khoản Owner.' });
      return;
    }

    const nextRole: UserRole = isValidRole(req.body?.role) ? req.body.role : target.role;
    const nextActive = typeof req.body?.active === 'boolean' ? req.body.active : target.active;

    if (isSelf && (nextRole !== 'admin' || !nextActive)) {
      res.status(400).json({ error: 'Không thể tự hạ quyền hoặc tự khóa tài khoản đang đăng nhập.' });
      return;
    }

    if (target.isOwner && (nextRole !== 'admin' || !nextActive)) {
      res.status(400).json({ error: 'Không thể hạ quyền hoặc khóa tài khoản Chủ sở hữu.' });
      return;
    }

    if (target.role === 'admin' && target.active && (nextRole !== 'admin' || !nextActive)) {
      if (activeAdminCount() <= 1) {
        res.status(400).json({ error: 'Phải giữ lại ít nhất 01 tài khoản Admin đang hoạt động.' });
        return;
      }
    }

    const prevRole = target.role;
    const roleChanged = nextRole !== prevRole;

    if (typeof req.body?.name === 'string' && sanitizeString(req.body.name, 80)) {
      target.name = sanitizeString(req.body.name, 80);
    }
    target.role = nextRole;
    target.active = nextActive;

    let permissionsUpdated = false;
    if (nextRole === 'admin') {
      target.permissions = [...ALL_PERMISSIONS];
    } else if (Array.isArray(req.body?.permissions)) {
      target.permissions = sanitizePermissions(req.body.permissions, nextRole);
      permissionsUpdated = true;
    } else if (req.body?.resetPermissionsToDefault === true || roleChanged) {
      target.permissions = [...ROLE_DEFAULT_PERMISSIONS[nextRole]];
      permissionsUpdated = true;
    }

    let passwordReset = false;
    if (typeof req.body?.resetPassword === 'string' && req.body.resetPassword.length > 0) {
      if (req.body.resetPassword.length < 8) {
        res.status(400).json({ error: 'Mật khẩu đặt lại phải có ít nhất 8 ký tự.' });
        return;
      }
      const { salt, hash } = hashPassword(req.body.resetPassword);
      target.passwordSalt = salt;
      target.passwordHash = hash;
      passwordReset = true;
      for (const [tok, sess] of sessions.entries()) {
        if (sess.userId === target.id) sessions.delete(tok);
      }
    } else if (!nextActive) {
      for (const [tok, sess] of sessions.entries()) {
        if (sess.userId === target.id) sessions.delete(tok);
      }
    }

    const action = permissionsUpdated && !roleChanged && !passwordReset ? 'user.permissions' : 'user.update';
    recordAudit(
      req.authUser!,
      action,
      `${target.email} (${target.role}${target.active ? '' : ', khóa'}${passwordReset ? ', reset MK' : ''}${permissionsUpdated ? `, ${target.permissions?.length ?? 0} quyền` : ''})`,
    );
    saveStore();
    res.json({ user: toPublicUser(target) });
  });

  app.delete('/api/admin/users/:id', requireAuth, requirePermission('users:manage'), (req: AuthedRequest, res: Response) => {
    const idx = store.users.findIndex((u) => u.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
      return;
    }
    const target = store.users[idx];
    if (target.id === req.authUser!.id) {
      res.status(400).json({ error: 'Không thể tự xóa tài khoản đang đăng nhập.' });
      return;
    }
    if (target.isOwner) {
      res.status(403).json({ error: 'Không thể xóa tài khoản Chủ sở hữu hệ thống.' });
      return;
    }
    if (target.role === 'admin' && target.active && activeAdminCount() <= 1) {
      res.status(400).json({ error: 'Phải giữ lại ít nhất 01 tài khoản Admin đang hoạt động.' });
      return;
    }
    store.users.splice(idx, 1);
    for (const [tok, sess] of sessions.entries()) {
      if (sess.userId === target.id) sessions.delete(tok);
    }
    recordAudit(req.authUser!, 'user.delete', target.email);
    saveStore();
    res.json({ ok: true });
  });

  app.get('/api/admin/inquiries', requireAuth, requirePermission('leads:read'), (_req: AuthedRequest, res: Response) => {
    res.json({ inquiries: store.inquiries });
  });

  app.delete('/api/admin/inquiries/:id', requireAuth, requirePermission('leads:manage'), (req: AuthedRequest, res: Response) => {
    store.inquiries = store.inquiries.filter((i) => i.id !== req.params.id);
    recordAudit(req.authUser!, 'inquiry.delete', String(req.params.id));
    saveStore();
    res.json({ ok: true });
  });

  app.get('/api/admin/bookings', requireAuth, requirePermission('leads:read'), (_req: AuthedRequest, res: Response) => {
    res.json({ bookings: store.bookings });
  });

  app.get('/api/admin/audit', requireAuth, requirePermission('audit:read'), (_req: AuthedRequest, res: Response) => {
    res.json({ auditLogs: store.auditLogs.slice(0, 80) });
  });

  // CMS: Projects CRUD (Protected by server-side auth + granular permission)
  app.post('/api/cms/projects', requireAuth, requirePermission('projects:write'), (req: AuthedRequest, res: Response) => {
    const body = req.body as Partial<ProjectItem>;
    const titleText = sanitizeString(body.title?.vi || body.title?.en, 120);
    if (!titleText) {
      res.status(400).json({ error: 'Project title is required.' });
      return;
    }
    const id = `prj-${Date.now()}`;
    const newProject: ProjectItem = {
      id,
      codeNum: String(store.projects.length + 1).padStart(2, '0'),
      slug: titleText.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || id,
      title: {
        vi: sanitizeString(body.title?.vi || titleText, 120),
        en: sanitizeString(body.title?.en || titleText, 120),
        ja: sanitizeString(body.title?.ja || titleText, 120),
      },
      location: {
        vi: sanitizeString(body.location?.vi || 'Việt Nam', 120),
        en: sanitizeString(body.location?.en || 'Vietnam', 120),
        ja: sanitizeString(body.location?.ja || 'ベトナム', 120),
      },
      city: sanitizeString(body.city || 'TP.HCM', 60),
      lat: typeof body.lat === 'number' && Number.isFinite(body.lat) ? body.lat : 10.8404,
      lng: typeof body.lng === 'number' && Number.isFinite(body.lng) ? body.lng : 106.6512,
      category: ['residential', 'townhouse', 'apartment', 'interior', 'commercial', 'construction'].includes(String(body.category))
        ? (body.category as ProjectItem['category'])
        : 'residential',
      year: Number(body.year) || 2026,
      areaSqm: Math.max(20, Number(body.areaSqm) || 320),
      floors: Math.max(1, Number(body.floors) || 2),
      client: sanitizeString(body.client || 'Private Client', 80),
      status: ['published', 'draft', 'archived'].includes(String(body.status))
        ? (body.status as ProjectItem['status'])
        : 'published',
      featured: Boolean(body.featured),
      image: sanitizeImageUrl(body.image, INITIAL_PROJECTS[0].image),
      summary: {
        vi: sanitizeString(body.summary?.vi || '', 500),
        en: sanitizeString(body.summary?.en || body.summary?.vi || '', 500),
        ja: sanitizeString(body.summary?.ja || body.summary?.en || body.summary?.vi || '', 500),
      },
      challenge: {
        vi: sanitizeString(body.challenge?.vi || 'Tối ưu ánh sáng và thông gió tự nhiên.', 500),
        en: sanitizeString(body.challenge?.en || 'Optimize natural daylight and passive ventilation.', 500),
        ja: sanitizeString(body.challenge?.ja || '自然採光と通風の最適化。', 500),
      },
      solution: {
        vi: sanitizeString(body.solution?.vi || 'Kết cấu lập phương hiện đại kết hợp vật liệu địa phương bền vững.', 500),
        en: sanitizeString(body.solution?.en || 'Modern cubic structure paired with resilient local materials.', 500),
        ja: sanitizeString(body.solution?.ja || '現代キュービック構造と耐久性の高い地域素材の融合。', 500),
      },
      materialsUsed: Array.isArray(body.materialsUsed) ? body.materialsUsed.slice(0, 6) : ['mat-travertine', 'mat-walnut'],
      cadCode: sanitizeString(body.cadCode || `CBC-${new Date().getFullYear()}-${Math.floor(Math.random() * 90 + 10)}`, 24),
      dimensions: {
        width: Math.max(6, Number(body.dimensions?.width) || 18),
        depth: Math.max(6, Number(body.dimensions?.depth) || 14),
        height: Math.max(3, Number(body.dimensions?.height) || 7.5),
      },
      architectLead: sanitizeString(body.architectLead || 'KTS. Nguyễn Minh Quân', 80),
      views: 1,
    };
    store.projects.unshift(newProject);
    recordAudit(req.authUser!, 'project.create', `${newProject.cadCode} · ${newProject.title.vi}`);
    saveStore();
    res.status(201).json(newProject);
  });

  app.put('/api/cms/projects/:id', requireAuth, requirePermission('projects:write'), (req: AuthedRequest, res: Response) => {
    const idx = store.projects.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    const existing = store.projects[idx];
    const body = req.body as Partial<ProjectItem>;
    const updated: ProjectItem = {
      ...existing,
      title: body.title
        ? {
            vi: sanitizeString(body.title.vi ?? existing.title.vi, 120),
            en: sanitizeString(body.title.en ?? existing.title.en, 120),
            ja: sanitizeString(body.title.ja ?? existing.title.ja, 120),
          }
        : existing.title,
      location: body.location
        ? {
            vi: sanitizeString(body.location.vi ?? existing.location.vi, 120),
            en: sanitizeString(body.location.en ?? existing.location.en, 120),
            ja: sanitizeString(body.location.ja ?? existing.location.ja, 120),
          }
        : existing.location,
      city: body.city ? sanitizeString(body.city, 60) : existing.city,
      category: ['residential', 'townhouse', 'apartment', 'interior', 'commercial', 'construction'].includes(String(body.category))
        ? (body.category as ProjectItem['category'])
        : existing.category,
      status: ['published', 'draft', 'archived'].includes(String(body.status))
        ? (body.status as ProjectItem['status'])
        : existing.status,
      featured: typeof body.featured === 'boolean' ? body.featured : existing.featured,
      areaSqm: typeof body.areaSqm === 'number' && Number.isFinite(body.areaSqm) ? Math.max(20, body.areaSqm) : existing.areaSqm,
      year: typeof body.year === 'number' && Number.isFinite(body.year) ? body.year : existing.year,
      architectLead: body.architectLead ? sanitizeString(body.architectLead, 80) : existing.architectLead,
      image: body.image ? sanitizeImageUrl(body.image, existing.image) : existing.image,
      summary: body.summary
        ? {
            vi: sanitizeString(body.summary.vi ?? existing.summary.vi, 500),
            en: sanitizeString(body.summary.en ?? existing.summary.en, 500),
            ja: sanitizeString(body.summary.ja ?? existing.summary.ja, 500),
          }
        : existing.summary,
      id: existing.id,
    };
    store.projects[idx] = updated;
    recordAudit(req.authUser!, 'project.update', `${updated.cadCode} · ${updated.title.vi}`);
    saveStore();
    res.json(updated);
  });

  app.delete('/api/cms/projects/:id', requireAuth, requirePermission('projects:delete'), (req: AuthedRequest, res: Response) => {
    const idx = store.projects.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    const removed = store.projects[idx];
    store.projects.splice(idx, 1);
    recordAudit(req.authUser!, 'project.delete', `${removed.cadCode} · ${removed.title.vi}`);
    saveStore();
    res.json({ ok: true });
  });

  // CMS: Articles CRUD + Material Price Editor (Protected)
  app.post('/api/cms/articles', requireAuth, requirePermission('articles:write'), (req: AuthedRequest, res: Response) => {
    const body = req.body as Partial<ArticleItem>;
    const title = sanitizeString(body.title?.vi || body.title?.en, 160);
    if (!title) {
      res.status(400).json({ error: 'Article title is required.' });
      return;
    }
    const art: ArticleItem = {
      id: `art-${Date.now()}`,
      title: {
        vi: sanitizeString(body.title?.vi || title, 160),
        en: sanitizeString(body.title?.en || title, 160),
        ja: sanitizeString(body.title?.ja || title, 160),
      },
      category: sanitizeString(body.category || 'Design Journal', 60),
      excerpt: {
        vi: sanitizeString(body.excerpt?.vi || '', 320),
        en: sanitizeString(body.excerpt?.en || body.excerpt?.vi || '', 320),
        ja: sanitizeString(body.excerpt?.ja || body.excerpt?.en || '', 320),
      },
      content: {
        vi: sanitizeString(body.content?.vi || '', 2500),
        en: sanitizeString(body.content?.en || body.content?.vi || '', 2500),
        ja: sanitizeString(body.content?.ja || body.content?.en || '', 2500),
      },
      author: sanitizeString(body.author || req.authUser?.name || 'CUBIC Editorial', 80),
      readTimeMin: Math.max(1, Math.min(30, Number(body.readTimeMin) || 5)),
      publishedAt: new Date().toISOString().slice(0, 10),
      status: ['published', 'draft', 'archived'].includes(String(body.status))
        ? (body.status as ArticleItem['status'])
        : 'published',
      image: sanitizeImageUrl(body.image, '/photos/twilight-villa.jpg'),
    };
    store.articles.unshift(art);
    recordAudit(req.authUser!, 'article.create', art.title.vi);
    saveStore();
    res.status(201).json(art);
  });

  app.put('/api/cms/articles/:id', requireAuth, requirePermission('articles:write'), (req: AuthedRequest, res: Response) => {
    const idx = store.articles.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Article not found.' });
      return;
    }
    const existing = store.articles[idx];
    const body = req.body as Partial<ArticleItem>;
    const updated: ArticleItem = {
      ...existing,
      title: body.title
        ? {
            vi: sanitizeString(body.title.vi ?? existing.title.vi, 160),
            en: sanitizeString(body.title.en ?? existing.title.en, 160),
            ja: sanitizeString(body.title.ja ?? existing.title.ja, 160),
          }
        : existing.title,
      category: body.category ? sanitizeString(body.category, 60) : existing.category,
      status: ['published', 'draft', 'archived'].includes(String(body.status))
        ? (body.status as ArticleItem['status'])
        : existing.status,
      excerpt: body.excerpt
        ? {
            vi: sanitizeString(body.excerpt.vi ?? existing.excerpt.vi, 320),
            en: sanitizeString(body.excerpt.en ?? existing.excerpt.en, 320),
            ja: sanitizeString(body.excerpt.ja ?? existing.excerpt.ja, 320),
          }
        : existing.excerpt,
      content: body.content
        ? {
            vi: sanitizeString(body.content.vi ?? existing.content.vi, 2500),
            en: sanitizeString(body.content.en ?? existing.content.en, 2500),
            ja: sanitizeString(body.content.ja ?? existing.content.ja, 2500),
          }
        : existing.content,
      id: existing.id,
    };
    store.articles[idx] = updated;
    recordAudit(req.authUser!, 'article.update', updated.title.vi);
    saveStore();
    res.json(updated);
  });

  app.delete('/api/cms/articles/:id', requireAuth, requirePermission('articles:delete'), (req: AuthedRequest, res: Response) => {
    const existing = store.articles.find((a) => a.id === req.params.id);
    store.articles = store.articles.filter((a) => a.id !== req.params.id);
    if (existing) recordAudit(req.authUser!, 'article.delete', existing.title.vi);
    saveStore();
    res.json({ ok: true });
  });

  app.patch('/api/cms/materials/:id', requireAuth, requirePermission('materials:write'), (req: AuthedRequest, res: Response) => {
    const mat = store.materials.find((m) => m.id === req.params.id);
    if (!mat) {
      res.status(404).json({ error: 'Material not found.' });
      return;
    }
    const nextPrice = Number(req.body?.priceVnd);
    if (Number.isFinite(nextPrice) && nextPrice > 0) {
      mat.previousPriceVnd = mat.priceVnd;
      mat.priceVnd = Math.round(nextPrice);
      mat.deltaPct = Number((((mat.priceVnd - mat.previousPriceVnd) / mat.previousPriceVnd) * 100).toFixed(1));
      mat.history = [...mat.history.slice(1), { date: 'CMS', price: mat.priceVnd }];
    }
    if (typeof req.body?.inStock === 'boolean') mat.inStock = req.body.inStock;
    if (typeof req.body?.supplier === 'string' && sanitizeString(req.body.supplier, 80)) {
      mat.supplier = sanitizeString(req.body.supplier, 80);
    }
    mat.updatedAt = new Date().toISOString();
    recordAudit(req.authUser!, 'material.update', `${mat.code} -> ${mat.priceVnd.toLocaleString()} VND`);
    saveStore();
    res.json({ material: mat });
  });

  // Collaboration tasks & comments (Protected for team mutations with collab:write permission)
  app.post('/api/collab/tasks', requireAuth, requirePermission('collab:write'), (req: AuthedRequest, res: Response) => {
    const body = req.body as Partial<CollabTask>;
    const title = sanitizeString(body.title, 200);
    if (!title) {
      res.status(400).json({ error: 'Task title is required.' });
      return;
    }
    const task: CollabTask = {
      id: `tsk-${Date.now()}`,
      projectId: sanitizeString(body.projectId || store.projects[0]?.id || '', 60),
      title,
      phase: ['concept', 'bim', 'materials', 'supervision'].includes(String(body.phase))
        ? (body.phase as CollabTask['phase'])
        : 'concept',
      assignee: sanitizeString(body.assignee || 'KTS. Nguyễn Minh Quân', 80),
      priority: ['high', 'medium', 'low'].includes(String(body.priority))
        ? (body.priority as CollabTask['priority'])
        : 'medium',
      dueDate: sanitizeString(body.dueDate || '2026-12-30', 20),
      done: false,
      comments: [],
    };
    store.tasks.unshift(task);
    saveStore();
    res.status(201).json(task);
  });

  app.patch('/api/collab/tasks/:id', requireAuth, requirePermission('collab:write'), (req: AuthedRequest, res: Response) => {
    const task = store.tasks.find((t) => t.id === req.params.id);
    if (!task) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    if (typeof req.body?.done === 'boolean') task.done = req.body.done;
    if (['concept', 'bim', 'materials', 'supervision'].includes(String(req.body?.phase))) {
      task.phase = req.body.phase;
    }
    saveStore();
    res.json(task);
  });

  app.post('/api/collab/tasks/:id/comments', requireAuth, requirePermission('collab:write'), (req: AuthedRequest, res: Response) => {
    const task = store.tasks.find((t) => t.id === req.params.id);
    if (!task) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    const text = sanitizeString(req.body?.text, 500);
    if (!text) {
      res.status(400).json({ error: 'Comment text is required.' });
      return;
    }
    const comment = {
      id: `cmt-${Date.now()}`,
      author: sanitizeString(req.body?.author || 'Studio Architect', 60),
      role: sanitizeString(req.body?.role || 'Team', 40),
      text,
      createdAt: new Date().toISOString(),
    };
    task.comments.push(comment);
    saveStore();
    res.status(201).json(task);
  });

  // Real-time supplier material price refresh
  app.post('/api/materials/refresh', (_req: Request, res: Response) => {
    const now = new Date().toISOString();
    store.materials = store.materials.map((m) => {
      const drift = (Math.random() - 0.48) * 0.036; // +/- ~1.8% realistic market move
      const nextPrice = Math.round((m.priceVnd * (1 + drift)) / 10000) * 10000;
      const deltaPct = Number((((nextPrice - m.priceVnd) / m.priceVnd) * 100).toFixed(1));
      const history = [...m.history.slice(1), { date: 'Live', price: nextPrice }];
      return {
        ...m,
        previousPriceVnd: m.priceVnd,
        priceVnd: nextPrice,
        deltaPct,
        updatedAt: now,
        history,
      };
    });
    saveStore();
    res.json({ materials: store.materials, updatedAt: now });
  });

  // Analytics tracking
  app.post('/api/analytics/event', (req: Request, res: Response) => {
    const type = sanitizeString(req.body?.type, 40);
    const label = sanitizeString(req.body?.label, 120);
    if (type) {
      logEvent(type, label);
      saveStore();
    }
    res.json({ analytics: store.analytics });
  });

  // Embedded contact consultation inquiry
  app.post('/api/contact', (req: Request, res: Response) => {
    const name = sanitizeString(req.body?.name, 100);
    const phone = sanitizeString(req.body?.phone, 40);
    const email = sanitizeString(req.body?.email, 120);
    const service = sanitizeString(req.body?.service, 120);
    const projectScale = sanitizeString(req.body?.projectScale, 160);
    const message = sanitizeString(req.body?.message, 1000);
    if (!name || !phone || !message) {
      res.status(400).json({ error: 'Vui lòng điền đầy đủ họ tên, số điện thoại và mô tả nhu cầu.' });
      return;
    }
    const inquiry: ContactInquiry = {
      id: `inq-${Date.now()}`,
      name,
      phone,
      email,
      service,
      projectScale,
      message,
      createdAt: new Date().toISOString(),
    };
    store.inquiries.unshift(inquiry);
    logEvent('quote_generated', `Inquiry: ${name} (${service || 'General'})`);
    saveStore();
    res.status(201).json({
      ok: true,
      reference: `CBC-INQ-${String(Date.now()).slice(-5)}`,
      inquiry,
      analytics: store.analytics,
    });
  });

  // Consultation booking + online deposit receipt
  app.post('/api/bookings', (req: Request, res: Response) => {
    const body = req.body as Partial<BookingRecord>;
    const name = sanitizeString(body.name, 100);
    const email = sanitizeString(body.email, 120);
    const phone = sanitizeString(body.phone, 40);
    if (!name || !email || !email.includes('@')) {
      res.status(400).json({ error: 'Valid name and email are required.' });
      return;
    }
    const pkgPrices: Record<BookingRecord['packageId'], number> = {
      discovery: 15000000,
      concept3d: 45000000,
      fullbim: 95000000,
    };
    const packageId: BookingRecord['packageId'] =
      body.packageId && body.packageId in pkgPrices ? body.packageId : 'discovery';
    const depositVnd = pkgPrices[packageId];
    const ref = `CBC-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
    const record: BookingRecord = {
      id: `bkg-${Date.now()}`,
      reference: ref,
      name,
      email,
      phone,
      projectType: sanitizeString(body.projectType || 'Villa', 60),
      areaSqm: Math.max(30, Number(body.areaSqm) || 280),
      packageId,
      depositVnd,
      paymentMethod: ['card', 'vietqr', 'bank_transfer'].includes(String(body.paymentMethod))
        ? (body.paymentMethod as BookingRecord['paymentMethod'])
        : 'vietqr',
      notes: sanitizeString(body.notes || '', 600),
      createdAt: new Date().toISOString(),
      status: 'confirmed',
    };
    store.bookings.unshift(record);
    store.analytics.revenueDepositVnd += depositVnd;
    logEvent('booking_completed', `${record.projectType} · ${record.areaSqm}m² (${ref})`);
    saveStore();
    res.status(201).json({ booking: record, analytics: store.analytics });
  });

  // Sync endpoint (no PII)
  app.post('/api/sync', (_req: Request, res: Response) => {
    saveStore();
    res.json({
      ok: true,
      lastSyncedAt: store.lastSyncedAt,
      projects: store.projects,
      articles: store.articles,
      materials: store.materials,
      tasks: store.tasks,
      analytics: store.analytics,
    });
  });

  // Gemini AI: Smart Interior & Spatial Design Concept Generator
  app.post('/api/ai/design-concept', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
      });
      return;
    }
    const {
      roomType = 'Luxury Villa Living Room',
      style = 'Warm Minimalism',
      areaSqm = 180,
      budgetTier = 'Ultra-Luxury',
      lightOrientation = 'East / Southeast',
      paletteMood = 'Travertine, Walnut & Brushed Bronze',
      preferences = '',
      locale = 'vi',
    } = req.body ?? {};

    const langName = locale === 'vi' ? 'Vietnamese' : locale === 'ja' ? 'Japanese' : 'English';
    const prompt = `Create a bespoke architectural and interior spatial concept in ${langName} for a discerning luxury client.
Parameters:
- Space type: ${sanitizeString(roomType, 120)}
- Style direction: ${sanitizeString(style, 100)}
- Area: ${Number(areaSqm) || 180} m²
- Budget tier: ${sanitizeString(budgetTier, 60)}
- Natural daylight orientation: ${sanitizeString(lightOrientation, 80)}
- Preferred material mood: ${sanitizeString(paletteMood, 120)}
- Personal preferences: ${sanitizeString(preferences, 500) || 'Quiet elegance, acoustic calm, indoor-outdoor connection.'}
Reference realistic suppliers available in Vietnam when naming supplier hints (e.g., Vicostone, An Cường, EuroWindow, Häfele Vietnam, Secoin, Đồng Tâm). Return crisp, practical architectural specifications.`;

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          'You are the Principal Design Director at CUBIC Architecture & Interior. Provide museum-grade architectural concepts with precise spatial ratios, lighting Kelvin specs, material pairings, and SEO-ready editorial copy.',
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              conceptTitle: { type: 'string' },
              architecturalNarrative: { type: 'string' },
              spatialZoning: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    zone: { type: 'string' },
                    areaRatio: { type: 'string' },
                    functionNote: { type: 'string' },
                  },
                  required: ['zone', 'areaRatio', 'functionNote'],
                },
              },
              materialPalette: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    materialName: { type: 'string' },
                    application: { type: 'string' },
                    swatchHex: { type: 'string' },
                    supplierHint: { type: 'string' },
                  },
                  required: ['materialName', 'application', 'swatchHex', 'supplierHint'],
                },
              },
              lightingPlan: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    period: { type: 'string' },
                    colorTempKelvin: { type: 'string' },
                    strategy: { type: 'string' },
                  },
                  required: ['period', 'colorTempKelvin', 'strategy'],
                },
              },
              climateAndAcousticNotes: {
                type: 'array',
                items: { type: 'string' },
              },
              estimatedBudgetRange: { type: 'string' },
              seoHeadline: { type: 'string' },
              seoMetaDescription: { type: 'string' },
            },
            required: [
              'conceptTitle',
              'architecturalNarrative',
              'spatialZoning',
              'materialPalette',
              'lightingPlan',
              'climateAndAcousticNotes',
              'estimatedBudgetRange',
              'seoHeadline',
              'seoMetaDescription',
            ],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Empty response from AI service.' });
        return;
      }
      const parsed = JSON.parse(rawText);
      logEvent('ai_concept', `${roomType} · ${style}`);
      saveStore();
      res.json({ concept: parsed, analytics: store.analytics });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to generate AI design concept.';
      console.error('Gemini design concept error:', message);
      res.status(500).json({ error: message });
    }
  });

  // Gemini AI: CMS Content & SEO Copy Suggestion
  app.post('/api/ai/content-suggest', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
      });
      return;
    }
    const { topic = '', projectType = 'Luxury Villa', locale = 'vi' } = req.body ?? {};
    const langName = locale === 'vi' ? 'Vietnamese' : locale === 'ja' ? 'Japanese' : 'English';
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Write an editorial architecture monograph blurb and SEO article draft in ${langName} about: "${sanitizeString(topic || projectType, 220)}". Project category: ${sanitizeString(projectType, 60)}. Keep tone refined, concise, and authoritative without marketing hype.`,
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              excerpt: { type: 'string' },
              content: { type: 'string' },
              category: { type: 'string' },
            },
            required: ['title', 'excerpt', 'content', 'category'],
          },
        },
      });
      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Empty AI response.' });
        return;
      }
      logEvent('ai_concept', `CMS Copy: ${sanitizeString(topic, 40) || projectType}`);
      saveStore();
      res.json({ draft: JSON.parse(rawText), analytics: store.analytics });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to suggest CMS content.';
      console.error('Gemini content suggest error:', message);
      res.status(500).json({ error: message });
    }
  });

  // Gemini AI: Smart Material & Value Engineering Advisor
  app.post('/api/ai/material-advice', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
      });
      return;
    }
    const { selectedMaterials = [], areaSqm = 200, locale = 'vi' } = req.body ?? {};
    const langName = locale === 'vi' ? 'Vietnamese' : locale === 'ja' ? 'Japanese' : 'English';
    const names = Array.isArray(selectedMaterials)
      ? selectedMaterials.map((s) => sanitizeString(s, 80)).filter(Boolean).join(', ')
      : '';
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `As a senior architectural specification specialist, evaluate this material selection for a ${Number(areaSqm) || 200} m² luxury project in Vietnam: [${names || 'Roman Travertine, Engineered Walnut, Triple Low-E Glazing'}]. Reply in ${langName} with 3-4 concise bullet insights covering climate durability, acoustic harmony, cost optimization, and pairing refinements.`,
        generation_config: { thinking_level: 'low' },
        store: false,
      });
      res.json({ advice: interaction.output_text?.trim() || '' });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to retrieve material advice.';
      res.status(500).json({ error: message });
    }
  });

  // Always return JSON for unmatched /api/* routes (never fall through to index.html)
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Dev Vite middleware vs production static serve
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    // Serve a clean WebSocket-free /@vite/client stub so HMR-disabled dev previews never log WebSocket errors
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function injectQuery(url, query) {
  if (!url || !query) return url;
  return url + (url.includes('?') ? '&' : '?') + query;
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export class ErrorOverlay extends HTMLElement {}
`);
    });
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false, watch: null },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CUBIC Architecture server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server boot error:', err);
  process.exit(1);
});
