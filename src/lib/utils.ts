import type {
  IncidentCategory,
  IncidentPriority,
  IncidentReport,
  MenuItem,
  MenuPortionInfo,
  SppgUnit,
  StudentIdentity,
  VerifiedUserProfile,
} from '../types/simbg';

const DEVICE_ID_KEY = 'simbg_device_id';
const STUDENT_ID_KEY = 'simbg_student_identity';
const VERIFIED_USER_KEY = 'simbg_verified_user';
const FOLLOWED_SPPG_KEY = 'simbg_followed_sppgs';
const REACTION_MAP_KEY = 'simbg_menu_reactions';
const LIKED_MENUS_KEY = 'simbg_liked_menus';
const FAVORITE_MENUS_KEY = 'simbg_favorite_menus';
const COMMENT_RATE_KEY = 'simbg_last_comment_meta';
const SAVED_TICKETS_KEY = 'simbg_saved_tickets';

export function getTodayDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftDateStr(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

export function formatIndoDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(dt);
}

export function formatShortDay(dateStr: string): { dayName: string; dayNum: string; monthShort: string } {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return {
    dayName: new Intl.DateTimeFormat('id-ID', { weekday: 'short' }).format(dt),
    dayNum: String(d),
    monthShort: new Intl.DateTimeFormat('id-ID', { month: 'short' }).format(dt),
  };
}

export function formatTimestamp(ts: unknown): string {
  if (!ts) return 'Baru saja';
  let date: Date | null = null;
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    date = (ts as { toDate: () => Date }).toDate();
  } else if (ts instanceof Date) {
    date = ts;
  } else if (typeof ts === 'string' || typeof ts === 'number') {
    date = new Date(ts);
  }
  if (!date || Number.isNaN(date.getTime())) return 'Baru saja';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatUploadTimestamp(ts: unknown): string {
  if (!ts) return '';
  let date: Date | null = null;
  if (
    typeof ts === 'object' &&
    ts !== null &&
    'toDate' in ts &&
    typeof (ts as { toDate: () => Date }).toDate === 'function'
  ) {
    date = (ts as { toDate: () => Date }).toDate();
  } else if (ts instanceof Date) {
    date = ts;
  } else if (typeof ts === 'string' || typeof ts === 'number') {
    date = new Date(ts);
  }
  if (!date || Number.isNaN(date.getTime())) return '';
  const formatted = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(date);
  return `${formatted} WIB`;
}

export function getOrCreateDeviceId(): string {
  try {
    let id = localStorage.getItem(DEVICE_ID_KEY);
    if (!id || !/^[a-zA-Z0-9_-]{8,64}$/.test(id)) {
      const randomPart = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);
      id = `dev_${randomPart}`;
      localStorage.setItem(DEVICE_ID_KEY, id);
    }
    return id;
  } catch {
    return `dev_${Math.random().toString(36).slice(2, 12)}`;
  }
}

export function getStoredStudentIdentity(): StudentIdentity | null {
  try {
    const raw = localStorage.getItem(STUDENT_ID_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StudentIdentity>;
    if (typeof parsed.nickname === 'string' && typeof parsed.className === 'string') {
      return { nickname: parsed.nickname, className: parsed.className };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveStudentIdentity(identity: StudentIdentity): void {
  try {
    localStorage.setItem(STUDENT_ID_KEY, JSON.stringify(identity));
  } catch {
    // ignore storage errors
  }
}

export function getVerifiedUser(): VerifiedUserProfile | null {
  try {
    const raw = localStorage.getItem(VERIFIED_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<VerifiedUserProfile>;
    if (
      typeof parsed.name === 'string' &&
      (parsed.role === 'Siswa' || parsed.role === 'Orang Tua/Wali') &&
      typeof parsed.sppgId === 'string' &&
      parsed.sppgId.trim().length > 0 &&
      typeof parsed.schoolOrClass === 'string' &&
      typeof parsed.contact === 'string' &&
      parsed.pinVerified === true
    ) {
      return {
        name: parsed.name,
        role: parsed.role,
        sppgId: parsed.sppgId,
        sppgName: parsed.sppgName || parsed.sppgId,
        schoolName: parsed.schoolName || parsed.schoolOrClass,
        schoolOrClass: parsed.schoolOrClass,
        contact: parsed.contact,
        pinVerified: true,
        verifiedAt: parsed.verifiedAt || new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveVerifiedUser(profile: VerifiedUserProfile): void {
  try {
    localStorage.setItem(VERIFIED_USER_KEY, JSON.stringify(profile));
    saveStudentIdentity({
      nickname: `${profile.name} (${profile.role})`,
      className: profile.schoolOrClass,
    });
  } catch {
    // ignore storage errors
  }
}

export function clearVerifiedUser(): void {
  try {
    localStorage.removeItem(VERIFIED_USER_KEY);
  } catch {
    // ignore
  }
}

export function getFollowedSppgIds(defaultIds: string[]): string[] {
  try {
    const raw = localStorage.getItem(FOLLOWED_SPPG_KEY);
    if (raw === null) {
      localStorage.setItem(FOLLOWED_SPPG_KEY, JSON.stringify(defaultIds));
      return defaultIds;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : defaultIds;
  } catch {
    return defaultIds;
  }
}

export function saveFollowedSppgIds(ids: string[]): void {
  try {
    localStorage.setItem(FOLLOWED_SPPG_KEY, JSON.stringify(Array.from(new Set(ids))));
  } catch {
    // ignore
  }
}

export function getLocalReactions(): Record<string, string> {
  try {
    const raw = localStorage.getItem(REACTION_MAP_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function saveLocalReaction(menuId: string, reactionType: string): void {
  try {
    const current = getLocalReactions();
    current[menuId] = reactionType;
    localStorage.setItem(REACTION_MAP_KEY, JSON.stringify(current));
  } catch {
    // ignore
  }
}

export function getLikedMenus(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(LIKED_MENUS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function saveLikedMenu(menuId: string, liked: boolean): void {
  try {
    const current = getLikedMenus();
    if (liked) current[menuId] = true;
    else delete current[menuId];
    localStorage.setItem(LIKED_MENUS_KEY, JSON.stringify(current));
  } catch {
    // ignore
  }
}

export function getFavoriteMenus(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(FAVORITE_MENUS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function saveFavoriteMenu(menuId: string, favorited: boolean): void {
  try {
    const current = getFavoriteMenus();
    if (favorited) current[menuId] = true;
    else delete current[menuId];
    localStorage.setItem(FAVORITE_MENUS_KEY, JSON.stringify(current));
  } catch {
    // ignore
  }
}

export function checkCommentRateLimit(newContent: string): { allowed: boolean; reason?: string } {
  try {
    const raw = localStorage.getItem(COMMENT_RATE_KEY);
    if (!raw) return { allowed: true };
    const parsed = JSON.parse(raw) as { timestamp: number; lastText: string };
    const elapsedSec = Math.floor((Date.now() - parsed.timestamp) / 1000);
    if (elapsedSec < 30) {
      return {
        allowed: false,
        reason: `Tunggu ${30 - elapsedSec} detik sebelum mengirim komentar berikutnya.`,
      };
    }
    if (parsed.lastText.trim().toLowerCase() === newContent.trim().toLowerCase() && elapsedSec < 300) {
      return {
        allowed: false,
        reason: 'Komentar yang sama persis baru saja dikirim. Tulis tanggapan yang berbeda.',
      };
    }
    return { allowed: true };
  } catch {
    return { allowed: true };
  }
}

export function recordCommentSubmitted(content: string): void {
  try {
    localStorage.setItem(
      COMMENT_RATE_KEY,
      JSON.stringify({ timestamp: Date.now(), lastText: content }),
    );
  } catch {
    // ignore
  }
}

export function getSavedTickets(): string[] {
  try {
    const raw = localStorage.getItem(SAVED_TICKETS_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function saveTicketLocally(ticketCode: string): void {
  try {
    const existing = getSavedTickets().filter((t) => t !== ticketCode);
    localStorage.setItem(SAVED_TICKETS_KEY, JSON.stringify([ticketCode, ...existing].slice(0, 10)));
  } catch {
    // ignore
  }
}

const DEFAULT_BLACKLIST = [
  'anjing',
  'babi',
  'bangsat',
  'bajingan',
  'tolol',
  'goblok',
  'idiot',
  'bodoh',
  'kontol',
  'memek',
  'ngentot',
  'jancok',
  'kampret',
  'brengsek',
  'tai',
  'asu',
];

export function findBlacklistedWord(text: string, customBlacklist: string[] = []): string | null {
  const combined = Array.from(new Set([...DEFAULT_BLACKLIST, ...customBlacklist.map((w) => w.trim().toLowerCase()).filter(Boolean)]));
  const normalized = text.toLowerCase();
  for (const word of combined) {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
    if (regex.test(normalized)) {
      return word;
    }
  }
  return null;
}

export async function hashClassPin(sppgId: string, pin: string): Promise<string> {
  const data = new TextEncoder().encode(`${sppgId}:${pin.trim()}`);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyUnitSchoolPin(unit: SppgUnit, inputPin: string): Promise<boolean> {
  const clean = inputPin.trim();
  if (!clean) return !unit.requireClassPin;
  if (unit.classPinHash) {
    const hashed = await hashClassPin(unit.sppgId, clean);
    if (hashed === unit.classPinHash) return true;
    const hashedUpper = await hashClassPin(unit.sppgId, clean.toUpperCase());
    if (hashedUpper === unit.classPinHash) return true;
    return false;
  }
  if (unit.schoolAccessCode) {
    return clean.toUpperCase() === unit.schoolAccessCode.trim().toUpperCase();
  }
  return !unit.requireClassPin;
}

export function generateTicketCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  for (let i = 0; i < 6; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return `MBG-${code}`;
}

export async function uploadCompressedCanvas(
  canvas: HTMLCanvasElement,
): Promise<{ url: string; sizeBytes: number; uploadedAt: string }> {
  let quality = 0.82;
  let dataUrl = canvas.toDataURL('image/jpeg', quality);
  // Target < 450 KB raw binary (~600 KB base64)
  while (dataUrl.length > 600_000 && quality > 0.35) {
    quality -= 0.12;
    dataUrl = canvas.toDataURL('image/jpeg', quality);
  }

  const fallbackUploadedAt = new Date().toISOString();
  try {
    const res = await fetch('/api/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl }),
    });
    const payload = (await res.json()) as {
      url?: string;
      sizeBytes?: number;
      uploadedAt?: string;
      error?: string;
    };
    if (res.ok && payload.url) {
      return {
        url: payload.url,
        sizeBytes: payload.sizeBytes || 0,
        uploadedAt: payload.uploadedAt || fallbackUploadedAt,
      };
    }
  } catch {
    // Fall back to local compressed DataURL for offline/prototype simulation
  }
  return {
    url: dataUrl,
    sizeBytes: Math.round(dataUrl.length * 0.75),
    uploadedAt: fallbackUploadedAt,
  };
}

export async function compressAndUploadImage(
  file: File,
): Promise<{ url: string; sizeBytes: number; uploadedAt: string }> {
  const imageBitmap = await createImageBitmap(file);
  const maxDim = 1200;
  let width = imageBitmap.width;
  let height = imageBitmap.height;
  if (width > maxDim || height > maxDim) {
    if (width >= height) {
      height = Math.round((height * maxDim) / width);
      width = maxDim;
    } else {
      width = Math.round((width * maxDim) / height);
      height = maxDim;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser tidak mendukung pemrosesan gambar.');
  }
  ctx.drawImage(imageBitmap, 0, 0, width, height);
  imageBitmap.close();

  return uploadCompressedCanvas(canvas);
}

export function getEffectiveIncidentPriority(
  report: Pick<IncidentReport, 'priorityLevel' | 'category'>,
): IncidentPriority {
  if (report.priorityLevel === 'evaluasi' || report.priorityLevel === 'prioritas') {
    return report.priorityLevel;
  }
  const highPriorityCategories: IncidentCategory[] = [
    'Makanan Basi/Berbau',
    'Benda Asing',
    'Salah Menu',
  ];
  return highPriorityCategories.includes(report.category) ? 'prioritas' : 'evaluasi';
}

export function getUnitServedSchools(
  unit: Pick<SppgUnit, 'schoolName' | 'servedSchools'>,
): string[] {
  if (unit.servedSchools && unit.servedSchools.length > 0) {
    return unit.servedSchools.map((s) => s.trim()).filter(Boolean);
  }
  return unit.schoolName?.trim() ? [unit.schoolName.trim()] : [];
}

export function getMenuPortions(
  menu: Pick<MenuItem, 'calories' | 'proteinGrams' | 'portions'>,
): { large: MenuPortionInfo; small: MenuPortionInfo } {
  const baseCalories = typeof menu.calories === 'number' && menu.calories > 0 ? menu.calories : undefined;
  const baseProtein = typeof menu.proteinGrams === 'number' && menu.proteinGrams > 0 ? menu.proteinGrams : undefined;

  const large: MenuPortionInfo = {
    calories: menu.portions?.large?.calories ?? baseCalories,
    proteinGrams: menu.portions?.large?.proteinGrams ?? baseProtein,
    targetLabel: menu.portions?.large?.targetLabel || 'SMP / SMA / SMK & SD Kls 4–6',
    servingNotes:
      menu.portions?.large?.servingNotes ||
      'Takaran porsi besar sesuai AKG remaja & kelas atas.',
  };

  const small: MenuPortionInfo = {
    calories:
      menu.portions?.small?.calories ??
      (baseCalories ? Math.round(baseCalories * 0.68) : undefined),
    proteinGrams:
      menu.portions?.small?.proteinGrams ??
      (baseProtein ? Math.round(baseProtein * 0.68) : undefined),
    targetLabel: menu.portions?.small?.targetLabel || 'PAUD / TK & SD Kls 1–3',
    servingNotes:
      menu.portions?.small?.servingNotes ||
      'Takaran porsi kecil disesuaikan kebutuhan anak usia dini & kelas bawah.',
  };

  return { large, small };
}
