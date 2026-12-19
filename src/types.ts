import type { PermissionKey, UserRole } from './utils/permissions.ts';
export type { PermissionKey, UserRole };

export type Locale = 'vi' | 'en' | 'ja';
export type ViewId = 'home' | 'projects' | 'services' | 'studio3d' | 'materials' | 'workspace' | 'contact' | 'admin';
export type ProjectCategory =
  | 'residential'
  | 'townhouse'
  | 'apartment'
  | 'interior'
  | 'commercial'
  | 'construction';
export type PublishStatus = 'published' | 'draft' | 'archived';

export interface LocalizedText {
  vi: string;
  en: string;
  ja: string;
}

export interface LocalizedList {
  vi: string[];
  en: string[];
  ja: string[];
}

export interface ServiceItem {
  id: string;
  code: string;
  title: LocalizedText;
  shortDesc: LocalizedText;
  scope: LocalizedList;
  deliverables: LocalizedList;
  image: string;
}

export interface ProcessStepItem {
  code: string;
  title: LocalizedText;
  desc: LocalizedText;
  milestone: LocalizedText;
}

export interface ProjectItem {
  id: string;
  codeNum?: string;
  slug: string;
  title: LocalizedText;
  location: LocalizedText;
  city: string;
  lat: number;
  lng: number;
  category: ProjectCategory;
  year: number;
  areaSqm: number;
  landAreaSqm?: number;
  floors: number;
  client: string;
  status: PublishStatus;
  featured: boolean;
  image: string;
  gallery?: string[];
  beforeImage?: string;
  summary: LocalizedText;
  challenge: LocalizedText;
  solution: LocalizedText;
  scopeLabel?: LocalizedText;
  buildLabel?: LocalizedText;
  materialsUsed: string[];
  materialTags?: string[];
  cadCode: string;
  dimensions: { width: number; depth: number; height: number };
  architectLead: string;
  views: number;
}

export interface ArticleItem {
  id: string;
  title: LocalizedText;
  category: string;
  excerpt: LocalizedText;
  content: LocalizedText;
  author: string;
  readTimeMin: number;
  publishedAt: string;
  status: PublishStatus;
  image?: string;
}

export interface MaterialItem {
  id: string;
  code: string;
  name: LocalizedText;
  category: 'stone' | 'timber' | 'glazing' | 'metal' | 'concrete' | 'acoustic';
  supplier: string;
  origin: string;
  unit: string;
  priceVnd: number;
  previousPriceVnd: number;
  deltaPct: number;
  leadTimeDays: number;
  inStock: boolean;
  sustainability: string;
  swatchHex: string;
  roughness: number;
  updatedAt: string;
  history: { date: string; price: number }[];
}

export interface TaskComment {
  id: string;
  author: string;
  role: string;
  text: string;
  createdAt: string;
}

export interface CollabTask {
  id: string;
  projectId: string;
  title: string;
  phase: 'concept' | 'bim' | 'materials' | 'supervision';
  assignee: string;
  priority: 'high' | 'medium' | 'low';
  dueDate: string;
  done: boolean;
  comments: TaskComment[];
}

export interface AnalyticsSummary {
  totalViews: number;
  viewer3dOpens: number;
  arLaunches: number;
  cadExports: number;
  quotesGenerated: number;
  aiConsults: number;
  bookingsCount: number;
  revenueDepositVnd: number;
  dailySeries: { day: string; views: number; interactive3d: number; leads: number }[];
  funnel: { stage: string; count: number }[];
  devices: { name: string; value: number }[];
  recentEvents: { id: string; type: string; label: string; timestamp: string }[];
}

export interface BookingRecord {
  id: string;
  reference: string;
  name: string;
  email: string;
  phone: string;
  projectType: string;
  areaSqm: number;
  packageId: 'discovery' | 'concept3d' | 'fullbim';
  depositVnd: number;
  paymentMethod: 'card' | 'vietqr' | 'bank_transfer';
  notes: string;
  createdAt: string;
  status: 'confirmed';
}

export interface AiDesignConcept {
  conceptTitle: string;
  architecturalNarrative: string;
  spatialZoning: { zone: string; areaRatio: string; functionNote: string }[];
  materialPalette: { materialName: string; application: string; swatchHex: string; supplierHint: string }[];
  lightingPlan: { period: string; colorTempKelvin: string; strategy: string }[];
  climateAndAcousticNotes: string[];
  estimatedBudgetRange: string;
  seoHeadline: string;
  seoMetaDescription: string;
}

export interface OfficeLocation {
  id: string;
  label: LocalizedText;
  address: LocalizedText;
  phone: string;
  website?: string;
  email: string;
  lat: number;
  lng: number;
  isHQ: boolean;
}

export interface AppBootstrap {
  projects: ProjectItem[];
  articles: ArticleItem[];
  materials: MaterialItem[];
  tasks: CollabTask[];
  analytics: AnalyticsSummary;
  offices: OfficeLocation[];
  lastSyncedAt: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  isOwner?: boolean;
  permissions: PermissionKey[];
  hasCustomPermissions?: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface ContactInquiry {
  id: string;
  name: string;
  phone: string;
  email: string;
  service: string;
  projectScale: string;
  message: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  target: string;
  timestamp: string;
}

export interface AuthStatus {
  initialized: boolean;
  envPasscodeConfigured: boolean;
}
