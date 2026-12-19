export type UserRole = 'admin' | 'editor' | 'sales' | 'architect' | 'viewer';

export type PermissionKey =
  | 'projects:write'
  | 'projects:delete'
  | 'articles:write'
  | 'articles:delete'
  | 'materials:write'
  | 'leads:read'
  | 'leads:manage'
  | 'collab:write'
  | 'audit:read'
  | 'users:manage';

export const VALID_ROLES: readonly UserRole[] = [
  'admin',
  'editor',
  'sales',
  'architect',
  'viewer',
] as const;

export const ALL_PERMISSIONS: readonly PermissionKey[] = [
  'projects:write',
  'projects:delete',
  'articles:write',
  'articles:delete',
  'materials:write',
  'leads:read',
  'leads:manage',
  'collab:write',
  'audit:read',
  'users:manage',
] as const;

export const DELEGABLE_PERMISSIONS: readonly PermissionKey[] = ALL_PERMISSIONS.filter(
  (p) => p !== 'users:manage',
);

export const ROLE_DEFAULT_PERMISSIONS: Record<UserRole, readonly PermissionKey[]> = {
  admin: ALL_PERMISSIONS,
  editor: [
    'projects:write',
    'projects:delete',
    'articles:write',
    'articles:delete',
    'materials:write',
    'leads:read',
    'collab:write',
    'audit:read',
  ],
  sales: ['leads:read', 'leads:manage'],
  architect: ['projects:write', 'collab:write'],
  viewer: [],
};

export interface PermissionMeta {
  key: PermissionKey;
  group: 'cms' | 'business' | 'system';
  label: { vi: string; en: string };
  desc: { vi: string; en: string };
  adminOnly?: boolean;
}

export const PERMISSION_CATALOG: readonly PermissionMeta[] = [
  {
    key: 'projects:write',
    group: 'cms',
    label: { vi: 'Thêm / Sửa dự án', en: 'Create / Edit Projects' },
    desc: { vi: 'Tạo mới và cập nhật hồ sơ dự án CMS', en: 'Create and edit portfolio entries' },
  },
  {
    key: 'projects:delete',
    group: 'cms',
    label: { vi: 'Xóa dự án', en: 'Delete Projects' },
    desc: { vi: 'Xóa vĩnh viễn dự án khỏi danh mục', en: 'Permanently delete portfolio projects' },
  },
  {
    key: 'articles:write',
    group: 'cms',
    label: { vi: 'Thêm / Sửa bài viết', en: 'Create / Edit Articles' },
    desc: { vi: 'Soạn thảo, gợi ý AI và xuất bản tạp chí', en: 'Draft and publish journal stories' },
  },
  {
    key: 'articles:delete',
    group: 'cms',
    label: { vi: 'Xóa bài viết', en: 'Delete Articles' },
    desc: { vi: 'Gỡ bỏ bài viết khỏi trang Nhật ký', en: 'Remove articles from the journal' },
  },
  {
    key: 'materials:write',
    group: 'cms',
    label: { vi: 'Sửa giá & kho vật liệu', en: 'Edit Materials & Pricing' },
    desc: { vi: 'Điều chỉnh đơn giá VND, nhà cung cấp và tồn kho', en: 'Update VND pricing, suppliers, and stock' },
  },
  {
    key: 'leads:read',
    group: 'business',
    label: { vi: 'Xem khách hàng & cọc', en: 'View Leads & Bookings' },
    desc: { vi: 'Xem yêu cầu tư vấn, SĐT, email và đơn cọc', en: 'Read client inquiries and booking deposits' },
  },
  {
    key: 'leads:manage',
    group: 'business',
    label: { vi: 'Xử lý yêu cầu tư vấn', en: 'Manage Inquiries' },
    desc: { vi: 'Đánh dấu hoàn tất hoặc xóa yêu cầu khách hàng', en: 'Mark handled and remove client inquiries' },
  },
  {
    key: 'collab:write',
    group: 'business',
    label: { vi: 'Cộng tác BIM / Công việc', en: 'BIM Task Collaboration' },
    desc: { vi: 'Tạo việc, cập nhật trạng thái và bình luận', en: 'Create, update, and comment on BIM tasks' },
  },
  {
    key: 'audit:read',
    group: 'system',
    label: { vi: 'Xem nhật ký hoạt động', en: 'View Audit Logs' },
    desc: { vi: 'Theo dõi lịch sử thao tác quản trị hệ thống', en: 'Review system activity and change logs' },
  },
  {
    key: 'users:manage',
    group: 'system',
    label: { vi: 'Quản lý thành viên & Admin', en: 'Manage Members & Admins' },
    desc: { vi: 'Chỉ dành riêng cho vai trò Quản trị viên (Admin)', en: 'Reserved exclusively for the Admin role' },
    adminOnly: true,
  },
];

export interface RoleMeta {
  id: UserRole;
  label: { vi: string; en: string };
  short: { vi: string; en: string };
  desc: { vi: string; en: string };
  cls: string;
}

export const ROLE_CATALOG: Record<UserRole, RoleMeta> = {
  admin: {
    id: 'admin',
    label: { vi: 'Quản trị viên', en: 'Admin' },
    short: { vi: 'Admin', en: 'Admin' },
    desc: {
      vi: 'Toàn quyền hệ thống, quản lý thành viên, phân quyền và bảo mật.',
      en: 'Full access to CMS, leads, logs, member accounts, and permissions.',
    },
    cls: 'bg-[#D4551A]/12 text-[#D4551A] border-[#D4551A]/30',
  },
  editor: {
    id: 'editor',
    label: { vi: 'Biên tập CMS', en: 'Editor' },
    short: { vi: 'Editor', en: 'Editor' },
    desc: {
      vi: 'Quản trị dự án, bài viết, vật liệu và theo dõi khách hàng tư vấn.',
      en: 'Manage projects, articles, materials pricing, and view inquiries.',
    },
    cls: 'bg-[#B8935A]/15 text-[#8A6932] dark:text-[#D9BA82] border-[#B8935A]/35',
  },
  sales: {
    id: 'sales',
    label: { vi: 'Tư vấn & CSKH', en: 'Sales' },
    short: { vi: 'Sales', en: 'Sales' },
    desc: {
      vi: 'Xem và xử lý yêu cầu tư vấn khách hàng cùng đơn đặt cọc online.',
      en: 'View and process client inquiries and online deposit bookings.',
    },
    cls: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/30',
  },
  architect: {
    id: 'architect',
    label: { vi: 'Kiến trúc sư', en: 'Architect' },
    short: { vi: 'KTS', en: 'Arch' },
    desc: {
      vi: 'Cập nhật hồ sơ dự án và cộng tác công việc kỹ thuật BIM.',
      en: 'Edit project records and collaborate on BIM studio tasks.',
    },
    cls: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  },
  viewer: {
    id: 'viewer',
    label: { vi: 'Chỉ xem', en: 'Viewer' },
    short: { vi: 'Viewer', en: 'Viewer' },
    desc: {
      vi: 'Xem báo cáo tổng quan, danh mục dự án và bài viết (không chỉnh sửa).',
      en: 'Read-only access to overview, projects, and journal entries.',
    },
    cls: 'bg-slate-500/12 text-slate-700 dark:text-slate-300 border-slate-500/30',
  },
};

export function isValidRole(value: unknown): value is UserRole {
  return typeof value === 'string' && (VALID_ROLES as readonly string[]).includes(value);
}

export function sanitizePermissions(input: unknown, role: UserRole): PermissionKey[] {
  if (role === 'admin') {
    return [...ALL_PERMISSIONS];
  }
  if (!Array.isArray(input)) {
    return [...ROLE_DEFAULT_PERMISSIONS[role]];
  }
  const allowed = new Set<string>(DELEGABLE_PERMISSIONS);
  const unique = new Set<PermissionKey>();
  for (const item of input) {
    if (typeof item === 'string' && allowed.has(item)) {
      unique.add(item as PermissionKey);
    }
  }
  return ALL_PERMISSIONS.filter((p) => unique.has(p));
}

export function resolveEffectivePermissions(
  role: UserRole,
  customPermissions?: readonly PermissionKey[] | null,
): PermissionKey[] {
  if (role === 'admin') return [...ALL_PERMISSIONS];
  if (Array.isArray(customPermissions)) {
    return sanitizePermissions(customPermissions, role);
  }
  return [...ROLE_DEFAULT_PERMISSIONS[role]];
}

export function permissionsMatchDefaults(role: UserRole, perms: readonly PermissionKey[]): boolean {
  if (role === 'admin') return true;
  const defaults = ROLE_DEFAULT_PERMISSIONS[role];
  if (defaults.length !== perms.length) return false;
  const set = new Set(perms);
  return defaults.every((p) => set.has(p));
}

export function userHasPermission(
  user: { role: UserRole; permissions?: readonly PermissionKey[] } | null | undefined,
  perm: PermissionKey,
): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  const effective = resolveEffectivePermissions(user.role, user.permissions);
  return effective.includes(perm);
}
