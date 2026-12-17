export type MenuStage = 'scheduled' | 'photo_ready';

export type ReactionType = 'gasabar' | 'enak' | 'porsi_pas' | 'kurang_pas';

export type IncidentCategory =
  | 'Makanan Basi/Berbau'
  | 'Kemasan Rusak'
  | 'Porsi Kurang'
  | 'Salah Menu'
  | 'Benda Asing'
  | 'Lainnya';

export type IncidentPriority = 'evaluasi' | 'prioritas';

export type IncidentStatus =
  | 'Menunggu Dicek'
  | 'Sedang Dicek'
  | 'Selesai Ditindaklanjuti';

export interface ReactionCounts {
  gasabar: number;
  enak: number;
  porsi_pas: number;
  kurang_pas: number;
}

export type SppgVerificationStatus = 'verified' | 'pending' | 'suspended';

export interface SppgUnit {
  sppgId: string;
  slug: string;
  name: string;
  schoolName: string;
  district?: string;
  address?: string;
  servedSchools?: string[];
  verificationStatus?: SppgVerificationStatus;
  picName?: string;
  picContact?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  requireClassPin: boolean;
  classPinHash?: string;
  schoolAccessCode?: string;
  blacklistWords?: string[];
  updatedAt?: unknown;
}

export interface MenuPortionInfo {
  calories?: number;
  proteinGrams?: number;
  targetLabel?: string;
  servingNotes?: string;
}

export interface MenuItem {
  id: string;
  sppgId: string;
  date: string; // YYYY-MM-DD
  title: string;
  components: string[];
  calories?: number;
  proteinGrams?: number;
  portions?: {
    large?: MenuPortionInfo;
    small?: MenuPortionInfo;
  };
  allergens: string[];
  stage: MenuStage;
  photoUrls: string[];
  photoUploadedAt?: string;
  photoTimestamps?: string[];
  notes?: string;
  likeCount?: number;
  reactionCounts: ReactionCounts;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type CommentVisibility = 'public' | 'sppg_only';

export interface CommentItem {
  id: string;
  sppgId: string;
  menuId: string;
  nickname: string;
  className: string;
  content: string;
  photoUrl?: string;
  photoUploadedAt?: string;
  visibility?: CommentVisibility;
  authorDeviceId?: string;
  adminReplyText?: string;
  adminReplyAt?: unknown;
  flagCount: number;
  flaggedByDevices: string[];
  status: 'visible' | 'hidden';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface IncidentReport {
  id: string;
  ticketCode: string;
  sppgId: string;
  menuId: string;
  menuDate: string;
  menuTitle: string;
  nickname: string;
  className: string;
  priorityLevel?: IncidentPriority;
  category: IncidentCategory;
  description: string;
  photoUrl?: string;
  photoUploadedAt?: string;
  status: IncidentStatus;
  adminNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudentIdentity {
  nickname: string;
  className: string;
}

export type AppRole = 'viewers' | 'sppg' | 'admin';

export type UserRole = 'Siswa' | 'Orang Tua/Wali';

export interface VerifiedUserProfile {
  name: string;
  role: UserRole;
  sppgId: string;
  sppgName: string;
  schoolName: string;
  schoolOrClass: string;
  contact: string;
  pinVerified?: boolean;
  verifiedAt: string;
}

export interface AdminUserRecord {
  uid: string;
  email: string;
  sppgId: string;
  displayName: string;
  createdAt?: unknown;
}
