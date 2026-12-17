import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup } from 'firebase/auth';
import type { User } from 'firebase/auth';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  BadgeCheck,
  BarChart3,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Eye,
  EyeOff,
  Flag,
  Home,
  Lock,
  LogIn,
  MessageSquare,
  Plus,
  PlusCircle,
  QrCode,
  Search,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  Utensils,
  X,
} from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import {
  deleteMenu,
  fetchCommentsForSppg,
  fetchIncidentReportsForSppg,
  replyCommentAsSppg,
  saveSppgUnitSettings,
  seedInitialSppgAndMenus,
  setCommentVisibility,
  removeComment,
  updateIncidentTicket,
  upsertMenu,
} from '../lib/simbgService';
import type {
  AppRole,
  CommentItem,
  IncidentPriority,
  IncidentReport,
  IncidentStatus,
  MenuItem,
  SppgUnit,
  SppgVerificationStatus,
  VerifiedUserProfile,
} from '../types/simbg';
import { HeroOverviewCard } from './HeroOverviewCard';
import { CameraCaptureModal } from './CameraCaptureModal';
import { AdminBerandaView } from './AdminBerandaView';
import { AdminStatsView } from './AdminStatsView';
import {
  compressAndUploadImage,
  formatTimestamp,
  formatUploadTimestamp,
  getEffectiveIncidentPriority,
  getTodayDateStr,
  getUnitServedSchools,
  hashClassPin,
} from '../lib/utils';

type AdminTab =
  | 'beranda'
  | 'laporan'
  | 'unit'
  | 'statistik'
  | 'menu'
  | 'komentar'
  | 'pengaturan';
type UnitSubTab = 'menu' | 'komentar' | 'laporan' | 'pengaturan';

interface AdminDashboardProps {
  theme?: 'light' | 'dark';
  role: AppRole;
  onChangeRole: (role: AppRole) => void;
  onExitToViewers: () => void;
  onLoginAsViewer?: (profile: VerifiedUserProfile) => void;
  allUnits: SppgUnit[];
  sppgUnit: SppgUnit;
  allMenus: MenuItem[];
  menus: MenuItem[];
  allComments: CommentItem[];
  localComments: CommentItem[];
  allReports: IncidentReport[];
  localReports: IncidentReport[];
  hasPersistedUnit: boolean;
  onSelectAdminUnit: (sppgId: string) => void;
  onDataChanged: () => Promise<void>;
  onLocalUpsertMenu: (menu: MenuItem) => void;
  onLocalDeleteMenu: (menuId: string) => void;
  onLocalReplyComment: (commentId: string, replyText: string) => void;
  onLocalToggleComment: (commentId: string, status: 'visible' | 'hidden') => void;
  onLocalDeleteComment: (commentId: string) => void;
  onLocalUpdateTicket: (ticketCode: string, status: IncidentStatus, adminNote: string) => void;
  onLocalUpdateUnit: (unit: SppgUnit) => void;
  onLocalCreateUnit?: (unit: SppgUnit) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  theme = 'light',
  role,
  onChangeRole,
  onExitToViewers,
  onLoginAsViewer,
  allUnits,
  sppgUnit,
  allMenus,
  menus,
  allComments,
  localComments,
  allReports,
  localReports,
  hasPersistedUnit,
  onSelectAdminUnit,
  onDataChanged,
  onLocalUpsertMenu,
  onLocalDeleteMenu,
  onLocalReplyComment,
  onLocalToggleComment,
  onLocalDeleteComment,
  onLocalUpdateTicket,
  onLocalUpdateUnit,
  onLocalCreateUnit,
}) => {
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [loginIdentity, setLoginIdentity] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [selectedDummySppgId, setSelectedDummySppgId] = useState(sppgUnit.sppgId);
  const [showSppgDirectory, setShowSppgDirectory] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>(role === 'admin' ? 'beranda' : 'menu');
  const [selectedUnitDetailId, setSelectedUnitDetailId] = useState<string | null>(null);
  const [unitSubTab, setUnitSubTab] = useState<UnitSubTab>('menu');
  const [unitSearchQuery, setUnitSearchQuery] = useState('');
  const [unitStatusFilter, setUnitStatusFilter] = useState<'all' | SppgVerificationStatus>('all');
  const [seeding, setSeeding] = useState(false);

  const [cloudComments, setCloudComments] = useState<CommentItem[]>([]);
  const [cloudReports, setCloudReports] = useState<IncidentReport[]>([]);
  const [loadingAdminData, setLoadingAdminData] = useState(false);
  const [toast, setToast] = useState<string>('');

  const [editingMenu, setEditingMenu] = useState<MenuItem | null>(null);
  const [menuDate, setMenuDate] = useState(getTodayDateStr());
  const [menuTitle, setMenuTitle] = useState('');
  const [menuComponentsText, setMenuComponentsText] = useState('');
  const [menuCalories, setMenuCalories] = useState('');
  const [menuProtein, setMenuProtein] = useState('');
  const [largeServingNotes, setLargeServingNotes] = useState('');
  const [smallCalories, setSmallCalories] = useState('');
  const [smallProtein, setSmallProtein] = useState('');
  const [smallServingNotes, setSmallServingNotes] = useState('');
  const [menuAllergensText, setMenuAllergensText] = useState('');
  const [menuNotes, setMenuNotes] = useState('');
  const [menuPhotoEntries, setMenuPhotoEntries] = useState<{ url: string; uploadedAt: string }[]>([]);
  const [uploadingMenuPhoto, setUploadingMenuPhoto] = useState(false);
  const [savingMenu, setSavingMenu] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [showMenuEditor, setShowMenuEditor] = useState(false);
  const [showAdvancedMenuFields, setShowAdvancedMenuFields] = useState(false);

  const menuPhotos = menuPhotoEntries.map((p) => p.url);

  const [commentFilter, setCommentFilter] = useState<'all' | 'private' | 'flagged' | 'hidden'>('all');
  const [reportFilter, setReportFilter] = useState<'all' | IncidentPriority>('all');
  const [reportStatusFilter, setReportStatusFilter] = useState<'all' | IncidentStatus>('all');
  const [reportUnitFilter, setReportUnitFilter] = useState<string>('all');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const [ticketNotes, setTicketNotes] = useState<Record<string, string>>({});
  const [ticketStatuses, setTicketStatuses] = useState<Record<string, IncidentStatus>>({});
  const [savingTicketId, setSavingTicketId] = useState<string | null>(null);

  const [unitName, setUnitName] = useState(sppgUnit.name);
  const [servedSchoolsText, setServedSchoolsText] = useState(
    getUnitServedSchools(sppgUnit).join('\n'),
  );
  const [unitSlug, setUnitSlug] = useState(sppgUnit.slug);
  const [unitAddress, setUnitAddress] = useState(sppgUnit.address || '');
  const [requirePin, setRequirePin] = useState(sppgUnit.requireClassPin);
  const [newClassPin, setNewClassPin] = useState('');
  const [blacklistText, setBlacklistText] = useState((sppgUnit.blacklistWords || []).join(', '));
  const [savingSettings, setSavingSettings] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const [showRegisterSppg, setShowRegisterSppg] = useState(false);
  const [regUnitName, setRegUnitName] = useState('');
  const [regSchoolsText, setRegSchoolsText] = useState('');
  const [regDistrict, setRegDistrict] = useState('Kec. Bawang');
  const [regAddress, setRegAddress] = useState('');
  const [regPicName, setRegPicName] = useState('');
  const [regPicContact, setRegPicContact] = useState('');
  const [regSuccessMsg, setRegSuccessMsg] = useState('');

  const isCloudMode = Boolean(user) && role !== 'viewers';
  const activeComments = isCloudMode
    ? cloudComments
    : role === 'admin'
      ? allComments
      : localComments;
  const activeReports = isCloudMode
    ? cloudReports
    : role === 'admin'
      ? allReports
      : localReports;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    setUnitName(sppgUnit.name);
    setServedSchoolsText(getUnitServedSchools(sppgUnit).join('\n'));
    setUnitSlug(sppgUnit.slug);
    setUnitAddress(sppgUnit.address || '');
    setRequirePin(sppgUnit.requireClassPin);
    setBlacklistText((sppgUnit.blacklistWords || []).join(', '));
    setEditingMenu(null);
  }, [sppgUnit]);

  useEffect(() => {
    const initNotes: Record<string, string> = {};
    const initStatuses: Record<string, IncidentStatus> = {};
    activeReports.forEach((r) => {
      initNotes[r.ticketCode] = r.adminNote || '';
      initStatuses[r.ticketCode] = r.status;
    });
    setTicketNotes(initNotes);
    setTicketStatuses(initStatuses);
  }, [activeReports]);

  const schoolShareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?sppg=${unitSlug || sppgUnit.slug}`
      : `/?sppg=${sppgUnit.slug}`;

  useEffect(() => {
    QRCode.toDataURL(schoolShareUrl, {
      width: 320,
      margin: 2,
      color: { dark: '#1B4965', light: '#FFFFFF' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [schoolShareUrl]);

  const loadAdminQueues = async () => {
    if (!user || role === 'viewers') return;
    setLoadingAdminData(true);
    try {
      const [cList, rList] = await Promise.all([
        fetchCommentsForSppg(sppgUnit.sppgId),
        fetchIncidentReportsForSppg(sppgUnit.sppgId),
      ]);
      setCloudComments(cList);
      setCloudReports(rList);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Gagal memuat data moderasi admin. Pastikan akun Anda terdaftar sebagai Admin SPPG.',
      );
    } finally {
      setLoadingAdminData(false);
    }
  };

  useEffect(() => {
    if (authReady && user && role !== 'viewers') {
      void loadAdminQueues();
    }
  }, [authReady, user, role, sppgUnit.sppgId]);

  useEffect(() => {
    if (role === 'sppg') {
      setSelectedUnitDetailId(null);
      if (['beranda', 'unit', 'statistik'].includes(activeTab)) {
        setActiveTab('menu');
      }
    } else if (role === 'admin') {
      if (!['beranda', 'laporan', 'unit', 'statistik'].includes(activeTab)) {
        setActiveTab('beranda');
      }
    }
  }, [role]);

  const handleLoginCloud = async () => {
    setAuthError('');
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
      onChangeRole('admin');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Login Google dibatalkan atau gagal.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleEnterRoleSppg = (sppgId: string) => {
    setAuthError('');
    const targetUnit = allUnits.find((u) => u.sppgId === sppgId);
    if (!targetUnit) return;
    if (targetUnit.verificationStatus === 'suspended') {
      setAuthError(
        `Akses akun ${targetUnit.name} sedang ditangguhkan oleh Admin Kab. Banjarnegara. Hubungi Admin untuk pengaktifan kembali.`,
      );
      return;
    }
    if (targetUnit.verificationStatus !== 'verified') {
      setAuthError(
        `Akun ${targetUnit.name} masih menunggu verifikasi Admin Kab. Banjarnegara agar terpercaya sebelum dapat mengelola menu.`,
      );
      return;
    }
    onSelectAdminUnit(sppgId);
    onChangeRole('sppg');
    setActiveTab('menu');
  };

  const handleRegisterSppgSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setRegSuccessMsg('');
    const parsedSchools = regSchoolsText
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!regUnitName.trim() || parsedSchools.length === 0 || !regPicName.trim() || !regPicContact.trim()) {
      setAuthError('Lengkapi nama unit SPPG, minimal 1 sekolah penerima, nama PIC, dan nomor kontak PIC.');
      return;
    }
    const baseSlug = regUnitName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const slug = baseSlug || `sppg-${Date.now()}`;
    const sppgId = allUnits.some((u) => u.sppgId === slug)
      ? `${slug}-${Math.floor(100 + Math.random() * 900)}`
      : slug;

    const newUnit: SppgUnit = {
      sppgId,
      slug: sppgId,
      name: regUnitName.trim(),
      schoolName: parsedSchools[0],
      servedSchools: parsedSchools,
      district: regDistrict.trim() || undefined,
      address: regAddress.trim() || undefined,
      verificationStatus: 'pending',
      picName: regPicName.trim(),
      picContact: regPicContact.trim(),
      requireClassPin: true,
      schoolAccessCode: `MBG${Math.floor(100 + Math.random() * 900)}`,
      blacklistWords: ['kasar', 'hoax'],
    };

    onLocalCreateUnit?.(newUnit);
    setRegSuccessMsg(
      `Pengajuan akun ${newUnit.name} (${parsedSchools.length} sekolah) berhasil dikirim. Status saat ini: Menunggu Verifikasi Admin Kab. Banjarnegara.`,
    );
    setRegUnitName('');
    setRegSchoolsText('');
    setRegAddress('');
    setRegPicName('');
    setRegPicContact('');
    setShowRegisterSppg(false);
  };

  const handleVerifyUnitStatus = (unit: SppgUnit, nextStatus: SppgVerificationStatus) => {
    const updatedUnit: SppgUnit = {
      ...unit,
      verificationStatus: nextStatus,
      verifiedBy: nextStatus === 'verified' ? user?.email || 'Admin Kab. Banjarnegara' : unit.verifiedBy,
      verifiedAt: nextStatus === 'verified' ? new Date().toISOString() : unit.verifiedAt,
    };
    onLocalUpdateUnit(updatedUnit);
    if (nextStatus === 'verified') {
      showToast(`Akun ${unit.name} telah diverifikasi & diaktifkan.`);
    } else if (nextStatus === 'suspended') {
      showToast(`Akses akun ${unit.name} ditangguhkan.`);
    }
  };

  const handleEnterRoleAdmin = () => {
    setAuthError('');
    onChangeRole('admin');
    setSelectedUnitDetailId(null);
    setActiveTab('beranda');
  };

  const DUMMY_ACCOUNTS = [
    {
      id: 'admin',
      label: 'Admin Kabupaten',
      badge: 'Admin',
      identity: 'admin@simbg.id',
      password: 'admin123',
      hint: 'Pantau semua unit SPPG, verifikasi akun dapur, & moderasi nasional',
    },
    {
      id: 'sppg',
      label: 'Petugas Dapur SPPG',
      badge: 'SPPG',
      identity: 'sppg@simbg.id',
      password: 'sppg123',
      hint: 'Kelola menu harian, unggah foto makanan, balas komentar & tiket',
    },
    {
      id: 'viewer',
      label: 'Siswa / Orang Tua',
      badge: 'Viewers',
      identity: 'siswa@simbg.id',
      password: 'siswa123',
      hint: 'Masuk sebagai pelapor terverifikasi untuk komentar & lapor kendala',
    },
  ] as const;

  const authenticateWithCredentials = (rawIdentity: string, rawPassword: string, sppgIdOverride?: string) => {
    setAuthError('');
    const identity = rawIdentity.trim().toLowerCase();
    const password = rawPassword.trim();

    if (!identity || !password) {
      setAuthError('Masukkan email atau username dan kata sandi terlebih dahulu.');
      return;
    }

    if ((identity === 'admin@simbg.id' || identity === 'admin') && password === 'admin123') {
      handleEnterRoleAdmin();
      return;
    }

    if ((identity === 'siswa@simbg.id' || identity === 'siswa') && password === 'siswa123') {
      const targetUnit = allUnits.find((u) => u.sppgId === (sppgIdOverride || selectedDummySppgId)) || sppgUnit;
      const profile: VerifiedUserProfile = {
        name: 'Raka Pratama',
        role: 'Siswa',
        sppgId: targetUnit.sppgId,
        sppgName: targetUnit.name,
        schoolName: targetUnit.schoolName,
        schoolOrClass: `${targetUnit.schoolName} · XI PPLG 1`,
        contact: 'siswa@simbg.id',
        pinVerified: true,
        verifiedAt: new Date().toISOString(),
      };
      if (onLoginAsViewer) {
        onLoginAsViewer(profile);
      } else {
        onExitToViewers();
      }
      return;
    }

    const matchedUnit = allUnits.find(
      (u) =>
        u.sppgId.toLowerCase() === identity ||
        u.slug.toLowerCase() === identity ||
        `sppg.${u.slug.toLowerCase()}@simbg.id` === identity,
    );

    if (
      (identity === 'sppg@simbg.id' || identity === 'sppg' || matchedUnit) &&
      password === 'sppg123'
    ) {
      const targetId = matchedUnit?.sppgId || sppgIdOverride || selectedDummySppgId || sppgUnit.sppgId;
      handleEnterRoleSppg(targetId);
      return;
    }

    setAuthError(
      'Email/username atau kata sandi tidak cocok. Gunakan salah satu akun dummy di bawah untuk uji coba.',
    );
  };

  const handleLoginFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    authenticateWithCredentials(loginIdentity, loginPassword);
  };

  const handleDummyQuickLogin = (accountId: 'admin' | 'sppg' | 'viewer') => {
    const account = DUMMY_ACCOUNTS.find((a) => a.id === accountId);
    if (!account) return;
    setLoginIdentity(account.identity);
    setLoginPassword(account.password);
    authenticateWithCredentials(account.identity, account.password, selectedDummySppgId);
  };

  const handleSeedInitial = async () => {
    setSeeding(true);
    setAuthError('');
    try {
      await seedInitialSppgAndMenus(sppgUnit);
      await onDataChanged();
      await loadAdminQueues();
      showToast('Data unit SPPG dan 4 menu contoh berhasil diterbitkan ke Firestore.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal menerbitkan data awal.');
    } finally {
      setSeeding(false);
    }
  };

  const resetMenuForm = () => {
    setEditingMenu(null);
    setMenuDate(getTodayDateStr());
    setMenuTitle('');
    setMenuComponentsText('');
    setMenuCalories('');
    setMenuProtein('');
    setLargeServingNotes('');
    setSmallCalories('');
    setSmallProtein('');
    setSmallServingNotes('');
    setMenuAllergensText('');
    setMenuNotes('');
    setMenuPhotoEntries([]);
    setShowMenuEditor(false);
    setShowAdvancedMenuFields(false);
  };

  const loadMenuIntoEditor = (m: MenuItem, asTemplate = false) => {
    if (asTemplate) {
      setEditingMenu(null);
      setMenuDate(getTodayDateStr());
      setMenuPhotoEntries([]);
    } else {
      setEditingMenu(m);
      setMenuDate(m.date);
      const fallbackTs =
        m.photoUploadedAt ||
        (typeof m.updatedAt === 'string' ? m.updatedAt : '') ||
        new Date().toISOString();
      setMenuPhotoEntries(
        (m.photoUrls || []).map((url, idx) => ({
          url,
          uploadedAt: m.photoTimestamps?.[idx] || fallbackTs,
        })),
      );
    }
    setMenuTitle(m.title);
    setMenuComponentsText(m.components.join(', '));
    const largeCal = m.portions?.large?.calories ?? m.calories;
    const largePro = m.portions?.large?.proteinGrams ?? m.proteinGrams;
    setMenuCalories(largeCal ? String(largeCal) : '');
    setMenuProtein(largePro ? String(largePro) : '');
    setLargeServingNotes(m.portions?.large?.servingNotes || '');
    setSmallCalories(m.portions?.small?.calories ? String(m.portions.small.calories) : '');
    setSmallProtein(m.portions?.small?.proteinGrams ? String(m.portions.small.proteinGrams) : '');
    setSmallServingNotes(m.portions?.small?.servingNotes || '');
    setMenuAllergensText((m.allergens || []).join(', '));
    setMenuNotes(m.notes || '');
    setShowMenuEditor(true);
    setShowAdvancedMenuFields(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUploadMenuPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const remainingSlots = 3 - menuPhotoEntries.length;
    if (remainingSlots <= 0) {
      showToast('Maksimal 3 foto per menu.');
      return;
    }

    setUploadingMenuPhoto(true);
    try {
      const uploaded: { url: string; uploadedAt: string }[] = [];
      for (const file of files.slice(0, remainingSlots)) {
        const res = await compressAndUploadImage(file);
        uploaded.push({ url: res.url, uploadedAt: res.uploadedAt });
      }
      setMenuPhotoEntries((prev) => [...prev, ...uploaded].slice(0, 3));
      const latestLabel = formatUploadTimestamp(uploaded[uploaded.length - 1]?.uploadedAt);
      showToast(
        `${uploaded.length} foto terkompresi (${latestLabel || 'tercatat'}) dan siap disimpan.`,
      );
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal mengunggah foto.');
    } finally {
      setUploadingMenuPhoto(false);
      e.target.value = '';
    }
  };

  const handleSaveMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const components = menuComponentsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (components.length === 0) {
      setAuthError('Masukkan minimal 1 komponen lauk (pisahkan dengan koma).');
      return;
    }
    const allergens = menuAllergensText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setSavingMenu(true);
    try {
      if (isCloudMode) {
        if (!hasPersistedUnit) {
          await saveSppgUnitSettings(sppgUnit);
        }
        await upsertMenu({
          sppgId: sppgUnit.sppgId,
          date: menuDate,
          title: menuTitle,
          components,
          calories: menuCalories ? Number(menuCalories) : undefined,
          proteinGrams: menuProtein ? Number(menuProtein) : undefined,
          allergens,
          photoUrls: menuPhotos,
          notes: menuNotes,
          existingMenu: editingMenu,
        });
        await onDataChanged();
      } else {
        const menuId = editingMenu?.id || `${sppgUnit.sppgId}_${menuDate}`;
        const largeCalNum = menuCalories ? Number(menuCalories) : undefined;
        const largeProNum = menuProtein ? Number(menuProtein) : undefined;
        const smallCalNum = smallCalories
          ? Number(smallCalories)
          : largeCalNum
            ? Math.round(largeCalNum * 0.68)
            : undefined;
        const smallProNum = smallProtein
          ? Number(smallProtein)
          : largeProNum
            ? Math.round(largeProNum * 0.68)
            : undefined;

        const photoTimestamps = menuPhotoEntries.map((p) => p.uploadedAt);
        const photoUploadedAt =
          photoTimestamps.length > 0 ? photoTimestamps[photoTimestamps.length - 1] : undefined;

        const localItem: MenuItem = {
          id: menuId,
          sppgId: sppgUnit.sppgId,
          date: menuDate,
          title: menuTitle.trim(),
          components,
          calories: largeCalNum,
          proteinGrams: largeProNum,
          portions: {
            large: {
              calories: largeCalNum,
              proteinGrams: largeProNum,
              targetLabel: 'SMP / SMA / SMK & SD Kls 4–6',
              servingNotes: largeServingNotes.trim() || undefined,
            },
            small: {
              calories: smallCalNum,
              proteinGrams: smallProNum,
              targetLabel: 'PAUD / TK & SD Kls 1–3',
              servingNotes: smallServingNotes.trim() || undefined,
            },
          },
          allergens,
          stage: menuPhotos.length > 0 ? 'photo_ready' : 'scheduled',
          photoUrls: menuPhotos,
          photoUploadedAt,
          photoTimestamps: photoTimestamps.length > 0 ? photoTimestamps : undefined,
          notes: menuNotes.trim() || undefined,
          reactionCounts: editingMenu?.reactionCounts || {
            gasabar: 0,
            enak: 0,
            porsi_pas: 0,
            kurang_pas: 0,
          },
          createdAt: editingMenu?.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        onLocalUpsertMenu(localItem);
      }

      resetMenuForm();
      showToast(
        menuPhotos.length > 0
          ? 'Menu disimpan dengan status Foto Asli Tersedia.'
          : 'Jadwal menu (Tahap 1) berhasil diterbitkan.',
      );
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal menyimpan menu.');
    } finally {
      setSavingMenu(false);
    }
  };

  const handleDeleteMenu = async (menuId: string) => {
    try {
      if (isCloudMode) {
        await deleteMenu(menuId);
        await onDataChanged();
      } else {
        onLocalDeleteMenu(menuId);
      }
      showToast('Menu dihapus.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal menghapus menu.');
    }
  };

  const handleReplyComment = async (commentId: string) => {
    const text = (replyDrafts[commentId] || '').trim();
    if (!text) return;
    try {
      if (isCloudMode) {
        await replyCommentAsSppg(commentId, text);
        await loadAdminQueues();
      } else {
        onLocalReplyComment(commentId, text);
      }
      setReplyDrafts((prev) => ({ ...prev, [commentId]: '' }));
      showToast('Balasan resmi SPPG ditambahkan.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal mengirim balasan.');
    }
  };

  const handleToggleCommentVisibility = async (c: CommentItem) => {
    const next = c.status === 'visible' ? 'hidden' : 'visible';
    try {
      if (isCloudMode) {
        await setCommentVisibility(c.id, next);
        await loadAdminQueues();
      } else {
        onLocalToggleComment(c.id, next);
      }
      showToast(next === 'hidden' ? 'Komentar disembunyikan.' : 'Komentar ditampilkan kembali.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal mengubah status komentar.');
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      if (isCloudMode) {
        await removeComment(commentId);
        await loadAdminQueues();
      } else {
        onLocalDeleteComment(commentId);
      }
      showToast('Komentar dihapus.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal menghapus komentar.');
    }
  };

  const handleSaveTicket = async (ticketCode: string) => {
    setSavingTicketId(ticketCode);
    const nextStatus = ticketStatuses[ticketCode] || 'Sedang Dicek';
    const nextNote = ticketNotes[ticketCode] || '';
    try {
      if (isCloudMode) {
        await updateIncidentTicket(ticketCode, nextStatus, nextNote);
        await loadAdminQueues();
      } else {
        onLocalUpdateTicket(ticketCode, nextStatus, nextNote);
      }
      showToast(`Tiket ${ticketCode} diperbarui.`);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal memperbarui tiket.');
    } finally {
      setSavingTicketId(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setAuthError('');
    try {
      let pinHash = sppgUnit.classPinHash;
      let nextAccessCode = sppgUnit.schoolAccessCode;
      if (requirePin && newClassPin.trim()) {
        const cleanPin = newClassPin.trim().toUpperCase();
        pinHash = await hashClassPin(sppgUnit.sppgId, cleanPin);
        nextAccessCode = cleanPin;
      }
      if (requirePin && !pinHash && !nextAccessCode) {
        setAuthError('Isi Kode Sekolah / PIN Kelas baru sebelum mengaktifkan fitur PIN.');
        setSavingSettings(false);
        return;
      }

      const parsedSchools = servedSchoolsText
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (parsedSchools.length === 0) {
        setAuthError('Masukkan minimal 1 nama sekolah yang dilayani unit SPPG ini.');
        setSavingSettings(false);
        return;
      }

      const blacklistWords = blacklistText
        .split(',')
        .map((w) => w.trim().toLowerCase())
        .filter(Boolean)
        .slice(0, 50);

      const updatedUnit: SppgUnit = {
        ...sppgUnit,
        sppgId: sppgUnit.sppgId,
        slug: unitSlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-'),
        name: unitName,
        schoolName: parsedSchools[0],
        servedSchools: parsedSchools,
        address: unitAddress,
        requireClassPin: requirePin,
        classPinHash: requirePin ? pinHash : undefined,
        schoolAccessCode: requirePin ? nextAccessCode : undefined,
        blacklistWords,
      };

      if (isCloudMode) {
        await saveSppgUnitSettings(updatedUnit);
        await onDataChanged();
      } else {
        onLocalUpdateUnit(updatedUnit);
      }
      setNewClassPin('');
      showToast('Pengaturan unit SPPG berhasil disimpan.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSavingSettings(false);
    }
  };

  if (!authReady) {
    return (
      <div className="max-w-md mx-auto py-8 space-y-3" aria-live="polite" aria-label="Memeriksa sesi admin">
        <div className="h-5 w-1/2 flat-shimmer" />
        <div className="h-4 w-3/4 flat-shimmer" />
      </div>
    );
  }

  if (role === 'viewers' && !user) {
    const verifiedUnits = allUnits.filter((u) => u.verificationStatus === 'verified');
    return (
      <div className="max-w-lg mx-auto space-y-6 flat-slide-up">
        <div className="flat-card p-5 sm:p-7 space-y-5">
          <div className="text-center space-y-2 pb-4 border-b border-[#E4ECF3]">
            <img
              src={
                theme === 'dark'
                  ? '/assets/aistudio/SiMBG_Dark_Mode_Logo__1__00511e4c.png'
                  : '/assets/aistudio/SiMBG_Rounded_Blue_Wordmark__1__048a3e25.png'
              }
              alt="SiMBG"
              width={140}
              height={47}
              className="h-10 w-auto object-contain mx-auto"
            />
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#1B4965] font-display text-balance">
                Masuk ke Portal SiMBG
              </h1>
              <p className="text-xs sm:text-sm text-[#4B677B] mt-1">
                Login pengelola Admin, Petugas Dapur SPPG, atau Siswa/Orang Tua Banjarnegara.
              </p>
            </div>
          </div>

          <form onSubmit={handleLoginFormSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-identity" className="block text-xs font-bold text-[#1B4965] mb-1.5">
                Email atau Username
              </label>
              <input
                id="login-identity"
                type="text"
                autoComplete="username"
                value={loginIdentity}
                onChange={(e) => {
                  setLoginIdentity(e.target.value);
                  setAuthError('');
                }}
                placeholder="Contoh: admin@simbg.id atau sppg@simbg.id"
                className="w-full min-h-[44px] px-3.5 py-2 flat-input text-sm"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-bold text-[#1B4965] mb-1.5">
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => {
                    setLoginPassword(e.target.value);
                    setAuthError('');
                  }}
                  placeholder="Masukkan kata sandi"
                  className="w-full min-h-[44px] pl-3.5 pr-11 py-2 flat-input text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[38px] min-w-[38px] bg-transparent border-0 text-[#4B677B] hover:text-[#1B4965] flex items-center justify-center"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {authError && (
              <p role="alert" className="text-xs text-[#9E1C1C] bg-[#FDECEC] border border-[#F5B7B1] rounded-[2px] px-3 py-2 font-semibold">
                {authError}
              </p>
            )}

            <button
              type="submit"
              className="w-full min-h-[44px] px-5 py-2.5 flat-btn-primary text-sm inline-flex items-center justify-center gap-2 active:scale-95 transition-transform duration-150"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>Masuk</span>
            </button>
          </form>

          <div className="pt-4 border-t border-[#E4ECF3] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#2D7DA8]">
                Akun Dummy (Uji Coba Cepat)
              </p>
              <span className="text-[11px] text-[#4B677B]">Klik untuk isi atau langsung masuk</span>
            </div>

            {verifiedUnits.length > 1 && (
              <div className="space-y-1">
                <label htmlFor="dummy-sppg-select" className="block text-[11px] font-semibold text-[#4B677B]">
                  Unit SPPG untuk Login Dummy SPPG:
                </label>
                <select
                  id="dummy-sppg-select"
                  value={selectedDummySppgId}
                  onChange={(e) => setSelectedDummySppgId(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-1.5 flat-input text-xs font-medium"
                >
                  {verifiedUnits.map((u) => (
                    <option key={u.sppgId} value={u.sppgId}>
                      {u.name} ({u.district || 'Banjarnegara'})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-2">
              {DUMMY_ACCOUNTS.map((acc) => (
                <div
                  key={acc.id}
                  className="p-3 bg-[#F5F8FB] border border-[#D5E1EB] rounded-[2px] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-[#1B4965]">{acc.label}</span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] bg-[#E6EFF6] border border-[#D5E1EB] text-[#1B4965]">
                        {acc.badge}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-[#4B677B] truncate">
                      {acc.identity} · sandi: <strong className="text-[#1B4965]">{acc.password}</strong>
                    </p>
                    <p className="text-[11px] text-[#4B677B] line-clamp-1">{acc.hint}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setLoginIdentity(acc.identity);
                        setLoginPassword(acc.password);
                        setAuthError('');
                      }}
                      className="min-h-[38px] px-2.5 flat-btn-outline text-[11px]"
                    >
                      Isi
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDummyQuickLogin(acc.id)}
                      className="min-h-[38px] px-3 flat-btn-primary text-[11px] inline-flex items-center gap-1"
                    >
                      <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Masuk</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[#E4ECF3] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <button
              type="button"
              disabled={signingIn}
              onClick={handleLoginCloud}
              className="min-h-[44px] px-4 py-2 flat-btn-outline text-xs inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4 text-[#2D7DA8]" aria-hidden="true" />
              <span>{signingIn ? 'Menghubungkan...' : 'Login Google Admin'}</span>
            </button>

            <button
              type="button"
              onClick={onExitToViewers}
              className="min-h-[44px] px-3 py-2 bg-transparent border-0 text-xs font-semibold text-[#4B677B] hover:text-[#1B4965] underline underline-offset-4"
            >
              Kembali ke Menu Hari Ini
            </button>
          </div>
        </div>

        <div className="flat-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-[#1B4965]">Belum punya akun Dapur SPPG?</p>
              <p className="text-[11px] text-[#4B677B]">
                Ajukan verifikasi unit baru atau cek status unit terdaftar ({allUnits.length} unit).
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowRegisterSppg((prev) => !prev);
                  setAuthError('');
                  setRegSuccessMsg('');
                }}
                className="min-h-[40px] px-3 py-1.5 flat-btn-outline text-xs inline-flex items-center gap-1.5"
              >
                <UserPlus className="w-3.5 h-3.5 text-[#2D7DA8]" aria-hidden="true" />
                <span>{showRegisterSppg ? 'Tutup Form' : 'Daftar SPPG'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowSppgDirectory((prev) => !prev)}
                className="min-h-[40px] px-3 py-1.5 bg-transparent border-0 text-xs font-semibold text-[#1B4965] hover:text-[#2D7DA8] underline underline-offset-4"
              >
                {showSppgDirectory ? 'Tutup Daftar' : 'Lihat Unit'}
              </button>
            </div>
          </div>

          {regSuccessMsg && (
            <div
              role="status"
              className="border border-[#B7E4C7] bg-[#E7F6EC] text-[#166534] text-xs font-semibold px-3.5 py-2.5 flex items-start gap-2 rounded-[2px]"
            >
              <Clock className="w-4 h-4 text-[#166534] shrink-0 mt-0.5" aria-hidden="true" />
              <span>{regSuccessMsg}</span>
            </div>
          )}

          {showRegisterSppg && (
            <form
              onSubmit={handleRegisterSppgSubmit}
              className="border border-[#D5E1EB] bg-[#F5F8FB] p-4 space-y-4 rounded-[2px]"
            >
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-[#1B4965] font-display">
                  Pendaftaran Akun Dapur SPPG (Menunggu Verifikasi Admin)
                </p>
                <p className="text-xs text-[#4B677B]">
                  Data unit dan PIC akan diperiksa oleh Admin Kab. Banjarnegara sebelum akun aktif.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1B4965]">Nama Unit SPPG *</span>
                  <input
                    type="text"
                    required
                    value={regUnitName}
                    onChange={(e) => setRegUnitName(e.target.value)}
                    placeholder="Contoh: SPPG Karangkobar 02"
                    className="w-full min-h-[44px] px-3 py-2 flat-input text-xs"
                  />
                </label>

                <label className="block space-y-1 sm:col-span-2">
                  <span className="text-xs font-semibold text-[#1B4965]">
                    Daftar Sekolah Dilayani *
                  </span>
                  <textarea
                    rows={2}
                    required
                    value={regSchoolsText}
                    onChange={(e) => setRegSchoolsText(e.target.value)}
                    placeholder={'SMA Negeri 1 Karangkobar\nSMP Negeri 1 Karangkobar'}
                    className="w-full px-3 py-2 flat-input text-xs"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1B4965]">Kecamatan</span>
                  <input
                    type="text"
                    value={regDistrict}
                    onChange={(e) => setRegDistrict(e.target.value)}
                    placeholder="Contoh: Kec. Karangkobar"
                    className="w-full min-h-[44px] px-3 py-2 flat-input text-xs"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1B4965]">Alamat Dapur SPPG</span>
                  <input
                    type="text"
                    value={regAddress}
                    onChange={(e) => setRegAddress(e.target.value)}
                    placeholder="Jl. Raya Karangkobar Km. 2"
                    className="w-full min-h-[44px] px-3 py-2 flat-input text-xs"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1B4965]">Nama PIC / Kepala Dapur *</span>
                  <input
                    type="text"
                    required
                    value={regPicName}
                    onChange={(e) => setRegPicName(e.target.value)}
                    placeholder="Nama lengkap penanggung jawab"
                    className="w-full min-h-[44px] px-3 py-2 flat-input text-xs"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1B4965]">No. HP / WhatsApp PIC *</span>
                  <input
                    type="tel"
                    required
                    value={regPicContact}
                    onChange={(e) => setRegPicContact(e.target.value)}
                    placeholder="08xx-xxxx-xxxx"
                    className="w-full min-h-[44px] px-3 py-2 flat-input text-xs"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRegisterSppg(false)}
                  className="min-h-[44px] px-4 py-2 flat-btn-outline text-xs"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-4 py-2 flat-btn-primary text-xs inline-flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Kirim untuk Verifikasi Admin</span>
                </button>
              </div>
            </form>
          )}

          {showSppgDirectory && (
            <div className="divide-y divide-[#E4ECF3] border-t border-[#E4ECF3] pt-2">
              {allUnits.map((unit) => {
                const isVerified = unit.verificationStatus === 'verified';
                const isSuspended = unit.verificationStatus === 'suspended';

                return (
                  <div
                    key={unit.sppgId}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-[#4B677B]">
                        <Building2 className="w-3.5 h-3.5 text-[#1B4965]" aria-hidden="true" />
                        <span>{unit.sppgId}</span>
                        {isVerified ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] bg-[#E7F6EC] border border-[#B7E4C7] font-sans font-bold text-[#166534]">
                            <BadgeCheck className="w-3 h-3 text-[#166534]" aria-hidden="true" />
                            <span>Terverifikasi</span>
                          </span>
                        ) : isSuspended ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] bg-[#FDECEC] border border-[#F5B7B1] font-sans font-bold text-[#9E1C1C]">
                            <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                            <span>Ditangguhkan</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] bg-[#FEF5E7] border border-[#F5D0A9] font-sans font-bold text-[#9A4B00]">
                            <Clock className="w-3 h-3 text-[#D97706]" aria-hidden="true" />
                            <span>Menunggu Verifikasi</span>
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-bold text-[#1B4965]">{unit.name}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleEnterRoleSppg(unit.sppgId)}
                      className={`min-h-[38px] px-3 py-1.5 text-[11px] whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5 ${
                        isVerified
                          ? 'flat-btn-outline'
                          : 'border border-[#D5E1EB] bg-[#F5F8FB] text-[#4B677B] rounded-[2px]'
                      }`}
                    >
                      {isVerified ? (
                        <>
                          <LogIn className="w-3.5 h-3.5 text-[#1B4965]" aria-hidden="true" />
                          <span>Masuk</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3.5 h-3.5 text-[#9A4B00]" aria-hidden="true" />
                          <span>{isSuspended ? 'Ditangguhkan' : 'Menunggu'}</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  const openUnitDetailPage = (targetSppgId: string, subTab: UnitSubTab = 'menu') => {
    onSelectAdminUnit(targetSppgId);
    setSelectedUnitDetailId(targetSppgId);
    setUnitSubTab(subTab);
    setActiveTab('unit');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openReportsForUnit = (targetSppgId: string) => {
    setReportUnitFilter(targetSppgId);
    setReportFilter('all');
    setReportStatusFilter('all');
    setActiveTab('laporan');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scopedComments = role === 'admin' && activeTab === 'unit' ? localComments : activeComments;
  const flaggedCount = scopedComments.filter((c) => c.flagCount > 0 || c.status === 'hidden').length;
  const openTicketsCount = activeReports.filter((r) => r.status !== 'Selesai Ditindaklanjuti').length;

  const filteredComments = scopedComments.filter((c) => {
    if (commentFilter === 'private') return c.visibility === 'sppg_only';
    if (commentFilter === 'flagged') return c.flagCount > 0;
    if (commentFilter === 'hidden') return c.status === 'hidden';
    return true;
  });

  const isGlobalLaporanView = role === 'admin' && activeTab === 'laporan';
  const baseReportsForView = isGlobalLaporanView
    ? activeReports
    : role === 'admin' && activeTab === 'unit'
      ? localReports
      : activeReports;

  const unitScopedReports = isGlobalLaporanView
    ? baseReportsForView.filter((r) =>
        reportUnitFilter === 'all' ? true : r.sppgId === reportUnitFilter,
      )
    : baseReportsForView;

  const priorityReportsCount = unitScopedReports.filter(
    (r) => getEffectiveIncidentPriority(r) === 'prioritas',
  ).length;
  const evaluasiReportsCount = unitScopedReports.filter(
    (r) => getEffectiveIncidentPriority(r) === 'evaluasi',
  ).length;
  const waitingReportsCount = unitScopedReports.filter((r) => r.status === 'Menunggu Dicek').length;
  const checkingReportsCount = unitScopedReports.filter((r) => r.status === 'Sedang Dicek').length;
  const resolvedReportsCount = unitScopedReports.filter(
    (r) => r.status === 'Selesai Ditindaklanjuti',
  ).length;

  const filteredReports = [...unitScopedReports]
    .filter((r) => {
      if (reportFilter !== 'all' && getEffectiveIncidentPriority(r) !== reportFilter) return false;
      if (isGlobalLaporanView && reportStatusFilter !== 'all' && r.status !== reportStatusFilter) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      const pA = getEffectiveIncidentPriority(a) === 'prioritas' ? 0 : 1;
      const pB = getEffectiveIncidentPriority(b) === 'prioritas' ? 0 : 1;
      if (pA !== pB) return pA - pB;
      const statusOrder: Record<IncidentStatus, number> = {
        'Menunggu Dicek': 0,
        'Sedang Dicek': 1,
        'Selesai Ditindaklanjuti': 2,
      };
      return statusOrder[a.status] - statusOrder[b.status];
    });

  const pendingUnitsCount = allUnits.filter((u) => u.verificationStatus === 'pending').length;
  const verifiedUnitsCount = allUnits.filter((u) => u.verificationStatus === 'verified').length;
  const suspendedUnitsCount = allUnits.filter((u) => u.verificationStatus === 'suspended').length;

  const sortedAdminUnits = [...allUnits]
    .filter((u) => {
      if (unitStatusFilter !== 'all' && u.verificationStatus !== unitStatusFilter) return false;
      const q = unitSearchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        (u.district || '').toLowerCase().includes(q) ||
        getUnitServedSchools(u).some((s) => s.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => {
      const rank = (s?: SppgVerificationStatus) =>
        s === 'pending' ? 0 : s === 'suspended' ? 1 : 2;
      return rank(a.verificationStatus) - rank(b.verificationStatus);
    });

  const unitsMap = allUnits.reduce<Record<string, SppgUnit>>((acc, u) => {
    acc[u.sppgId] = u;
    return acc;
  }, {});

  const navItems: { id: AdminTab; label: string; icon: React.ReactNode; count?: number }[] =
    role === 'admin'
      ? [
          {
            id: 'beranda',
            label: 'Beranda Hari Ini',
            icon: <Home className="w-4 h-4" aria-hidden="true" />,
            count: allUnits.length,
          },
          {
            id: 'laporan',
            label: 'Laporan Kendala',
            icon: <Flag className="w-4 h-4" aria-hidden="true" />,
            count: openTicketsCount || undefined,
          },
          {
            id: 'unit',
            label: 'SPPG Per Unit',
            icon: <Building2 className="w-4 h-4" aria-hidden="true" />,
            count: pendingUnitsCount > 0 ? pendingUnitsCount : allUnits.length,
          },
          {
            id: 'statistik',
            label: 'Statistik',
            icon: <BarChart3 className="w-4 h-4" aria-hidden="true" />,
          },
        ]
      : [
          {
            id: 'menu',
            label: 'Kelola Menu',
            icon: <Utensils className="w-4 h-4" aria-hidden="true" />,
            count: menus.length,
          },
          {
            id: 'komentar',
            label: 'Moderasi Komentar',
            icon: <MessageSquare className="w-4 h-4" aria-hidden="true" />,
            count: flaggedCount || undefined,
          },
          {
            id: 'laporan',
            label: 'Tiket Laporan',
            icon: <Flag className="w-4 h-4" aria-hidden="true" />,
            count: openTicketsCount || undefined,
          },
          {
            id: 'pengaturan',
            label: 'Pengaturan & QR',
            icon: <Settings className="w-4 h-4" aria-hidden="true" />,
          },
        ];

  const activeStatsMenu = menus[0] || null;
  const showMenuSection =
    (role === 'sppg' && activeTab === 'menu') ||
    (role === 'admin' && activeTab === 'unit' && Boolean(selectedUnitDetailId) && unitSubTab === 'menu');
  const showCommentSection =
    (role === 'sppg' && activeTab === 'komentar') ||
    (role === 'admin' &&
      activeTab === 'unit' &&
      Boolean(selectedUnitDetailId) &&
      unitSubTab === 'komentar');
  const showReportSection =
    activeTab === 'laporan' ||
    (role === 'admin' &&
      activeTab === 'unit' &&
      Boolean(selectedUnitDetailId) &&
      unitSubTab === 'laporan');
  const showSettingsSection =
    (role === 'sppg' && activeTab === 'pengaturan') ||
    (role === 'admin' &&
      activeTab === 'unit' &&
      Boolean(selectedUnitDetailId) &&
      unitSubTab === 'pengaturan');

  return (
    <div className="space-y-8">
      <div className="pb-6 border-b border-[#D5E1EB] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#4B677B]">
            <span className="px-2 py-0.5 bg-[#E6EFF6] border border-[#D5E1EB] font-bold text-[#1B4965] rounded-[2px]">
              {role === 'admin'
                ? isCloudMode
                  ? 'Peran: Admin Cloud'
                  : 'Peran: Admin Kab. Banjarnegara'
                : 'Peran: SPPG'}
            </span>
            {role === 'sppg' && sppgUnit.verificationStatus === 'verified' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#E7F6EC] border border-[#B7E4C7] text-[#166534] font-bold rounded-[2px]">
                <BadgeCheck className="w-3.5 h-3.5 text-[#166534]" aria-hidden="true" />
                <span>Terverifikasi Admin</span>
              </span>
            )}
            <span className="font-mono">
              {role === 'admin' ? `${allUnits.length} Unit SPPG` : sppgUnit.sppgId}
            </span>
            {user?.email && (
              <>
                <span aria-hidden="true">·</span>
                <span>{user.email}</span>
              </>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#1B4965] font-display">
            {role === 'admin'
              ? 'Portal Admin Kab. Banjarnegara · Monitoring MBG'
              : `${sppgUnit.name} · ${getUnitServedSchools(sppgUnit).length} Sekolah Dilayani`}
          </h1>
        </div>

        {role === 'sppg' && (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="flex items-center gap-2">
              <label htmlFor="admin-unit-switcher" className="sr-only">
                Pilih Unit SPPG
              </label>
              <select
                id="admin-unit-switcher"
                value={sppgUnit.sppgId}
                onChange={(e) => onSelectAdminUnit(e.target.value)}
                className="min-h-[44px] px-3 py-2 flat-input text-xs font-semibold"
              >
                {allUnits.map((u) => (
                  <option key={u.sppgId} value={u.sppgId}>
                    Unit: {u.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {isCloudMode && menus.length === 0 && (
        <div className="bg-[#F5F8FB] border border-[#D5E1EB] p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-[2px]">
          <div className="space-y-1">
            <p className="text-sm font-bold text-[#1B4965]">Database Cloud Unit Masih Kosong</p>
            <p className="text-xs text-[#4B677B]">
              Terbitkan unit SPPG dan 4 menu contoh ke Firestore agar dapat dikelola secara cloud.
            </p>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeedInitial}
            className="min-h-[44px] px-5 py-2 flat-btn-primary text-xs inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <PlusCircle className="w-4 h-4" aria-hidden="true" />
            <span>{seeding ? 'Menerbitkan...' : 'Publikasikan 4 Menu Contoh'}</span>
          </button>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-[500] bg-[#1B4965] text-[#FFFFFF] border border-[#D5E1EB] text-xs sm:text-sm font-semibold px-4 py-3 flex items-center gap-2 rounded-[2px]"
        >
          <CheckCircle2 className="w-4 h-4 text-[#86EFAC] shrink-0" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}

      {authError && (
        <div role="alert" className="rounded-[2px] border border-[#F5B7B1] bg-[#FDECEC] text-[#9E1C1C] text-xs font-semibold px-4 py-3">
          {authError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        <aside aria-label="Menu Admin SPPG" className="lg:col-span-3 -mx-4 px-4 lg:mx-0 lg:px-0 pb-3 border-b border-[#E4ECF3] lg:pb-0 lg:border-b-0 lg:pr-5 lg:border-r lg:border-[#E4ECF3] flex lg:flex-col gap-1.5 overflow-x-auto">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => {
                  if (item.id === 'unit') {
                    setSelectedUnitDetailId(null);
                  }
                  setActiveTab(item.id);
                }}
                className={`min-h-[44px] px-3.5 py-2.5 text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 transition-colors whitespace-nowrap shrink-0 rounded-[2px] ${
                  active
                    ? 'bg-[#1B4965] text-[#FFFFFF]'
                    : 'text-[#1B4965] hover:bg-[#F5F8FB]'
                }`}
              >
                <span className="flex items-center gap-2">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {typeof item.count === 'number' && (
                  <span
                    className={`font-mono tabular-nums text-xs px-2 py-0.5 rounded-[2px] ${
                      active
                        ? 'bg-[#FFFFFF]/15 text-[#FFFFFF]'
                        : 'bg-[#F5F8FB] border border-[#E4ECF3] text-[#1B4965]'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </aside>

        <div className="lg:col-span-9 space-y-8 min-w-0">
          {activeTab === 'beranda' && role === 'admin' && (
            <AdminBerandaView
              units={allUnits}
              menus={allMenus}
              comments={allComments}
              reports={allReports}
              onOpenUnitPage={(id) => openUnitDetailPage(id, 'menu')}
              onOpenReportsForUnit={openReportsForUnit}
            />
          )}

          {activeTab === 'statistik' && role === 'admin' && (
            <AdminStatsView
              units={allUnits}
              menus={allMenus}
              comments={allComments}
              reports={allReports}
              onOpenUnitPage={(id) => openUnitDetailPage(id, 'menu')}
            />
          )}

          {activeTab === 'unit' && role === 'admin' && !selectedUnitDetailId && (
            <div className="space-y-5 flat-slide-up">
              <div className="pb-4 border-b border-[#D5E1EB] space-y-3">
                <div>
                  <h2 className="text-lg font-bold text-[#1B4965] font-display">
                    Halaman SPPG Per Unit · Kab. Banjarnegara
                  </h2>
                  <p className="text-xs text-[#4B677B]">
                    Pilih salah satu unit untuk membuka halaman khusus unit (menu, komentar, laporan, &amp; QR) atau kelola status verifikasi akun.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="relative flex-1 max-w-sm">
                    <Search
                      className="w-4 h-4 text-[#2D7DA8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={unitSearchQuery}
                      onChange={(e) => setUnitSearchQuery(e.target.value)}
                      placeholder="Cari unit SPPG, kecamatan, atau sekolah..."
                      className="w-full min-h-[40px] pl-9 pr-3 py-1.5 flat-input text-xs"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1 p-1 flat-surface-muted w-fit">
                    {(
                      [
                        { id: 'all', label: `Semua (${allUnits.length})` },
                        { id: 'verified', label: `Terverifikasi (${verifiedUnitsCount})` },
                        { id: 'pending', label: `Menunggu (${pendingUnitsCount})` },
                        ...(suspendedUnitsCount > 0
                          ? [{ id: 'suspended' as const, label: `Ditangguhkan (${suspendedUnitsCount})` }]
                          : []),
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        aria-pressed={unitStatusFilter === f.id}
                        onClick={() => setUnitStatusFilter(f.id)}
                        className={`min-h-[36px] px-2.5 py-1 rounded-[2px] text-xs font-semibold transition-colors ${
                          unitStatusFilter === f.id
                            ? 'bg-[#1B4965] text-[#FFFFFF]'
                            : 'text-[#4B677B] hover:text-[#1B4965]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {sortedAdminUnits.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#4B677B] flat-surface-muted border border-dashed border-[#D5E1EB]">
                  Tidak ada unit SPPG yang cocok dengan pencarian.
                </p>
              ) : (
                <div className="divide-y divide-[#E4ECF3]">
                  {sortedAdminUnits.map((unit) => {
                    const unitMenus = allMenus.filter((m) => m.sppgId === unit.sppgId);
                    const unitPhotos = unitMenus.filter(
                      (m) => m.stage === 'photo_ready' && m.photoUrls.length > 0,
                    ).length;
                    const unitReactions = unitMenus.reduce(
                      (s, m) =>
                        s +
                        (m.reactionCounts?.enak || 0) +
                        (m.reactionCounts?.porsi_pas || 0) +
                        (m.reactionCounts?.kurang_pas || 0) +
                        (m.reactionCounts?.gasabar || 0),
                      0,
                    );
                    const unitOpenTickets = allReports.filter(
                      (r) => r.sppgId === unit.sppgId && r.status !== 'Selesai Ditindaklanjuti',
                    ).length;
                    const todayStr = getTodayDateStr();
                    const todayUnitMenu = unitMenus.find((m) => m.date === todayStr);
                    const todayUnitState = !todayUnitMenu
                      ? 'Belum Upload'
                      : todayUnitMenu.stage === 'photo_ready' &&
                          todayUnitMenu.photoUrls.length > 0
                        ? 'Foto Asli'
                        : 'Jadwal';
                    const isVerified = unit.verificationStatus === 'verified';
                    const isSuspended = unit.verificationStatus === 'suspended';

                    return (
                      <div
                        key={unit.sppgId}
                        className={`py-4 first:pt-0 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                          unit.verificationStatus === 'pending' ? 'bg-[#FEF5E7]/65 px-3 -mx-3 rounded-[2px]' : ''
                        }`}
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#4B677B]">
                            <span className="font-bold text-[#1B4965]">{unit.name}</span>
                            {isVerified ? (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] bg-[#E7F6EC] border border-[#B7E4C7] font-bold text-[#166534]">
                                <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Terverifikasi</span>
                              </span>
                            ) : isSuspended ? (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] bg-[#FDECEC] border border-[#F5B7B1] font-bold text-[#9E1C1C]">
                                <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Ditangguhkan</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] bg-[#FEF5E7] border border-[#F5D0A9] font-bold text-[#9A4B00]">
                                <Clock className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
                                <span>Menunggu Verifikasi</span>
                              </span>
                            )}
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] border font-bold ${
                                todayUnitState === 'Foto Asli'
                                  ? 'bg-[#E7F6EC] border-[#B7E4C7] text-[#166534]'
                                  : todayUnitState === 'Jadwal'
                                    ? 'bg-[#FEF5E7] border-[#F5D0A9] text-[#9A4B00]'
                                    : 'bg-[#F5F8FB] border-[#D5E1EB] text-[#4B677B]'
                              }`}
                            >
                              <span>Hari Ini: {todayUnitState}</span>
                            </span>
                            {unit.district && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{unit.district}</span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{unitMenus.length} menu</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{unitPhotos} foto asli</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{unitReactions} vote</span>
                            {unitOpenTickets > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-bold text-[#9E1C1C]">
                                  {unitOpenTickets} tiket aktif
                                </span>
                              </>
                            )}
                          </div>
                          <p className="text-xs font-semibold text-[#1B4965]">
                            {getUnitServedSchools(unit).length} Sekolah Dilayani:{' '}
                            <span className="font-normal text-[#4B677B]">
                              {getUnitServedSchools(unit).join(', ')}
                            </span>
                          </p>
                          {(unit.picName || unit.picContact || unit.verifiedBy) && (
                            <p className="text-xs text-[#4B677B]">
                              {unit.picName ? `PIC: ${unit.picName}` : ''}
                              {unit.picContact ? ` (${unit.picContact})` : ''}
                              {isVerified && unit.verifiedBy ? ` · Disetujui oleh ${unit.verifiedBy}` : ''}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {!isVerified ? (
                            <button
                              type="button"
                              onClick={() => handleVerifyUnitStatus(unit, 'verified')}
                              className="min-h-[40px] px-3.5 py-1.5 flat-btn-primary text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <BadgeCheck className="w-4 h-4" aria-hidden="true" />
                              <span>Verifikasi</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleVerifyUnitStatus(unit, 'suspended')}
                              className="min-h-[40px] px-3 py-1.5 border border-[#D5E1EB] text-xs font-semibold text-[#9A4B00] hover:bg-[#FEF5E7] rounded-[2px] whitespace-nowrap"
                            >
                              Tangguhkan
                            </button>
                          )}
                          {!isVerified && !isSuspended && (
                            <button
                              type="button"
                              onClick={() => handleVerifyUnitStatus(unit, 'suspended')}
                              className="min-h-[40px] px-3 py-1.5 border border-[#F5B7B1] text-xs font-semibold text-[#9E1C1C] hover:bg-[#FDECEC] rounded-[2px] whitespace-nowrap"
                            >
                              Tolak
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openUnitDetailPage(unit.sppgId, 'menu')}
                            className="min-h-[40px] px-4 py-1.5 flat-btn-outline text-xs whitespace-nowrap"
                          >
                            Buka Halaman Unit
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'unit' && role === 'admin' && selectedUnitDetailId && (
            <div className="space-y-6 flat-slide-up">
              <div className="flat-card p-4 sm:p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E4ECF3]">
                  <button
                    type="button"
                    onClick={() => setSelectedUnitDetailId(null)}
                    className="min-h-[40px] px-3 py-1.5 flat-btn-outline text-xs inline-flex items-center gap-1.5 w-fit"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Semua Unit SPPG</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <label htmlFor="admin-per-unit-switcher" className="text-xs font-semibold text-[#4B677B]">
                      Ganti Unit:
                    </label>
                    <select
                      id="admin-per-unit-switcher"
                      value={sppgUnit.sppgId}
                      onChange={(e) => openUnitDetailPage(e.target.value, unitSubTab)}
                      className="min-h-[40px] px-3 py-1.5 flat-input text-xs font-semibold"
                    >
                      {allUnits.map((u) => (
                        <option key={u.sppgId} value={u.sppgId}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold text-[#1B4965] font-display">
                        {sppgUnit.name}
                      </h2>
                      {sppgUnit.verificationStatus === 'verified' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] bg-[#E7F6EC] border border-[#B7E4C7] text-xs font-bold text-[#166534]">
                          <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Terverifikasi</span>
                        </span>
                      ) : sppgUnit.verificationStatus === 'suspended' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] bg-[#FDECEC] border border-[#F5B7B1] text-xs font-bold text-[#9E1C1C]">
                          <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Ditangguhkan</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] bg-[#FEF5E7] border border-[#F5D0A9] text-xs font-bold text-[#9A4B00]">
                          <Clock className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
                          <span>Menunggu Verifikasi</span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#4B677B]">
                      {sppgUnit.district || 'Kab. Banjarnegara'} ·{' '}
                      {sppgUnit.address || 'Alamat dapur tercatat'}
                      {sppgUnit.picName ? ` · PIC: ${sppgUnit.picName}` : ''}
                    </p>
                    <p className="text-xs text-[#1B4965]">
                      <strong>{getUnitServedSchools(sppgUnit).length} Sekolah:</strong>{' '}
                      <span className="text-[#4B677B]">
                        {getUnitServedSchools(sppgUnit).join(', ')}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {sppgUnit.verificationStatus !== 'verified' ? (
                      <button
                        type="button"
                        onClick={() => handleVerifyUnitStatus(sppgUnit, 'verified')}
                        className="min-h-[40px] px-3.5 py-1.5 flat-btn-primary text-xs inline-flex items-center gap-1.5"
                      >
                        <BadgeCheck className="w-4 h-4" aria-hidden="true" />
                        <span>Verifikasi &amp; Aktifkan</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleVerifyUnitStatus(sppgUnit, 'suspended')}
                        className="min-h-[40px] px-3.5 py-1.5 border border-[#D5E1EB] text-xs font-semibold text-[#9A4B00] hover:bg-[#FEF5E7] rounded-[2px]"
                      >
                        Tangguhkan Unit
                      </button>
                    )}
                  </div>
                </div>

                <HeroOverviewCard
                  menus={menus}
                  activeMenu={activeStatsMenu}
                  scopeTitle={`Ringkasan Papan Menu · ${sppgUnit.name}`}
                />

                <div className="flex flex-wrap items-center gap-1 p-1 flat-surface-muted w-fit">
                  {(
                    [
                      { id: 'menu', label: `Menu Unit (${menus.length})` },
                      { id: 'komentar', label: `Komentar (${localComments.length})` },
                      { id: 'laporan', label: `Laporan (${localReports.length})` },
                      { id: 'pengaturan', label: 'Info & QR' },
                    ] as const
                  ).map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      aria-pressed={unitSubTab === sub.id}
                      onClick={() => setUnitSubTab(sub.id)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-[2px] text-xs font-semibold transition-colors ${
                        unitSubTab === sub.id
                          ? 'bg-[#1B4965] text-[#FFFFFF]'
                          : 'text-[#4B677B] hover:text-[#1B4965]'
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {showMenuSection && (
            <div className="space-y-8">
              {role === 'admin' ? (() => {
                const todayStr = getTodayDateStr();
                const todayMenu = menus.find((m) => m.date === todayStr);
                const todayPhotoReady =
                  todayMenu?.stage === 'photo_ready' &&
                  todayMenu.photoUrls.length > 0;
                return (
                  <div
                    className={`p-4 rounded-[2px] border flex items-start gap-3 ${
                      todayPhotoReady
                        ? 'bg-[#E7F6EC] border-[#B7E4C7]'
                        : 'bg-[#FEF5E7] border-[#F5D0A9]'
                    }`}
                  >
                    {todayPhotoReady ? (
                      <CheckCircle2 className="w-5 h-5 text-[#166534] shrink-0 mt-0.5" aria-hidden="true" />
                    ) : (
                      <Clock
                        className="w-5 h-5 shrink-0 mt-0.5 text-[#D97706]"
                        aria-hidden="true"
                      />
                    )}
                    <div className="space-y-0.5 text-xs">
                      <p className={`font-bold ${todayPhotoReady ? 'text-[#166534]' : 'text-[#9A4B00]'}`}>
                        {todayPhotoReady
                          ? `Hari Ini (${todayStr}): Sudah Mengunggah Jadwal & Foto Asli`
                          : todayMenu
                            ? `Hari Ini (${todayStr}): Baru Unggah Jadwal Menu (Foto Asli Belum Diunggah)`
                            : `Hari Ini (${todayStr}): Unit Belum Mengunggah Menu`}
                      </p>
                      <p className="text-[#4B677B]">
                        Mode Admin Kabupaten hanya untuk pemantauan. Pengunggahan menu dan foto dilakukan langsung oleh petugas dapur {sppgUnit.name}.
                      </p>
                    </div>
                  </div>
                );
              })() : (
              <div className="space-y-5">
                {(() => {
                  const todayStr = getTodayDateStr();
                  const todayMenu = menus.find((m) => m.date === todayStr);
                  const todayPhotoReady =
                    todayMenu?.stage === 'photo_ready' && todayMenu.photoUrls.length > 0;
                  return (
                    <div
                      className={`p-4 rounded-[2px] border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        todayPhotoReady
                          ? 'bg-[#E7F6EC] border-[#B7E4C7]'
                          : 'bg-[#F5F8FB] border-[#D5E1EB]'
                      }`}
                    >
                      <div className="space-y-0.5 min-w-0">
                        <p className={`text-xs font-bold ${todayPhotoReady ? 'text-[#166534]' : 'text-[#1B4965]'}`}>
                          {todayPhotoReady
                            ? 'Menu Hari Ini Sudah Lengkap (Foto Asli Terbit)'
                            : todayMenu
                              ? 'Jadwal Hari Ini Sudah Ada — Tinggal Unggah Foto Asli'
                              : 'Belum Ada Menu Hari Ini'}
                        </p>
                        <p className="text-xs text-[#4B677B] truncate">
                          {todayMenu
                            ? `${todayMenu.title} · ${menus.length} menu tersimpan`
                            : `Buat jadwal menu hari ini (${todayStr}) dalam kurang dari 1 menit.`}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {todayMenu && !todayPhotoReady && (
                          <button
                            type="button"
                            onClick={() => loadMenuIntoEditor(todayMenu, false)}
                            className="min-h-[42px] px-4 py-2 flat-btn-primary text-xs inline-flex items-center gap-1.5"
                          >
                            <Camera className="w-4 h-4" aria-hidden="true" />
                            <span>Unggah Foto Hari Ini</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            if (showMenuEditor && !editingMenu) {
                              setShowMenuEditor(false);
                            } else {
                              resetMenuForm();
                              setShowMenuEditor(true);
                            }
                          }}
                          className={`min-h-[42px] px-4 py-2 text-xs inline-flex items-center gap-1.5 ${
                            todayMenu && !todayPhotoReady
                              ? 'flat-btn-outline text-[#1B4965]'
                              : 'flat-btn-primary'
                          }`}
                        >
                          {showMenuEditor && !editingMenu ? (
                            <>
                              <X className="w-4 h-4" aria-hidden="true" />
                              <span>Tutup Form</span>
                            </>
                          ) : (
                            <>
                              <Plus className="w-4 h-4" aria-hidden="true" />
                              <span>Buat Menu Baru</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })()}

                {showMenuEditor && (
              <form
                onSubmit={handleSaveMenu}
                className="p-4 sm:p-5 bg-[#FFFFFF] border border-[#D5E1EB] rounded-[2px] space-y-4 flat-slide-up"
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-[#E4ECF3]">
                  <div>
                    <h2 className="text-base font-bold text-[#1B4965] font-display">
                      {editingMenu ? `Edit & Unggah Foto (${editingMenu.date})` : 'Buat Menu Baru'}
                    </h2>
                    <p className="text-xs text-[#4B677B]">
                      Isi menu &amp; foto asli makanan (foto bisa menyusul kapan saja).
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {menus.length > 0 && !editingMenu && (
                      <>
                        <label htmlFor="admin-template-select" className="sr-only">
                          Salin dari menu sebelumnya
                        </label>
                        <select
                          id="admin-template-select"
                          value=""
                          onChange={(e) => {
                            const found = menus.find((m) => m.id === e.target.value);
                            if (found) loadMenuIntoEditor(found, true);
                          }}
                          className="min-h-[40px] px-3 py-1.5 flat-input text-xs font-semibold"
                        >
                          <option value="">Salin Menu Lama...</option>
                          {menus.slice(0, 10).map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.date} · {m.title}
                            </option>
                          ))}
                        </select>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={resetMenuForm}
                      className="min-h-[40px] px-3.5 flat-btn-outline text-xs text-[#1B4965]"
                    >
                      Batal
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label htmlFor="admin-menu-date" className="block text-xs font-bold text-[#1B4965] mb-1">
                      Tanggal *
                    </label>
                    <input
                      id="admin-menu-date"
                      type="date"
                      required
                      value={menuDate}
                      disabled={Boolean(editingMenu)}
                      onChange={(e) => setMenuDate(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 flat-input font-mono text-sm disabled:bg-[#F5F8FB]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="admin-menu-title" className="block text-xs font-bold text-[#1B4965] mb-1">
                      Nama Paket Menu *
                    </label>
                    <input
                      id="admin-menu-title"
                      type="text"
                      required
                      maxLength={120}
                      placeholder="Contoh: Paket Ayam Teriyaki & Tumis Buncis"
                      value={menuTitle}
                      onChange={(e) => setMenuTitle(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 flat-input text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="admin-menu-components" className="block text-xs font-bold text-[#1B4965] mb-1">
                    Isi Lauk &amp; Sayur * (pisahkan koma)
                  </label>
                  <input
                    id="admin-menu-components"
                    type="text"
                    required
                    placeholder="Nasi Putih, Ayam Teriyaki, Tumis Buncis Wortel, Pisang Ambon"
                    value={menuComponentsText}
                    onChange={(e) => setMenuComponentsText(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 flat-input text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="admin-menu-calories" className="block text-xs font-bold text-[#1B4965] mb-1">
                      Kalori (kkal)
                    </label>
                    <input
                      id="admin-menu-calories"
                      type="number"
                      min={0}
                      max={3000}
                      placeholder="640"
                      value={menuCalories}
                      onChange={(e) => setMenuCalories(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 flat-input text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="admin-menu-protein" className="block text-xs font-bold text-[#1B4965] mb-1">
                      Protein (gram)
                    </label>
                    <input
                      id="admin-menu-protein"
                      type="number"
                      min={0}
                      max={300}
                      placeholder="29"
                      value={menuProtein}
                      onChange={(e) => setMenuProtein(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 flat-input text-sm font-mono tabular-nums"
                    />
                  </div>
                </div>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setShowAdvancedMenuFields((prev) => !prev)}
                    className="text-xs font-bold text-[#1B4965] hover:text-[#2D7DA8] inline-flex items-center gap-1"
                  >
                    <span>{showAdvancedMenuFields ? '▾' : '▸'}</span>
                    <span>Alergen, Porsi Kecil (PAUD/SD), &amp; Catatan (Opsional)</span>
                  </button>

                  {showAdvancedMenuFields && (
                    <div className="mt-3 p-3.5 bg-[#F5F8FB] border border-[#E4ECF3] rounded-[2px] space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="admin-menu-allergens" className="block text-[11px] font-bold text-[#1B4965] mb-1">
                            Alergen (pisahkan koma)
                          </label>
                          <input
                            id="admin-menu-allergens"
                            type="text"
                            placeholder="Kedelai, Telur, Kacang"
                            value={menuAllergensText}
                            onChange={(e) => setMenuAllergensText(e.target.value)}
                            className="w-full min-h-[40px] px-3 py-1.5 flat-input text-xs"
                          />
                        </div>
                        <div>
                          <label htmlFor="admin-menu-notes" className="block text-[11px] font-bold text-[#1B4965] mb-1">
                            Catatan Dapur
                          </label>
                          <input
                            id="admin-menu-notes"
                            type="text"
                            maxLength={300}
                            placeholder="Contoh: Disajikan hangat pukul 10.00 WIB"
                            value={menuNotes}
                            onChange={(e) => setMenuNotes(e.target.value)}
                            className="w-full min-h-[40px] px-3 py-1.5 flat-input text-xs"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-[#E4ECF3]">
                        <div>
                          <label htmlFor="admin-small-calories" className="block text-[11px] font-bold text-[#4B677B] mb-1">
                            Kalori Porsi Kecil (PAUD/SD 1–3)
                          </label>
                          <input
                            id="admin-small-calories"
                            type="number"
                            min={0}
                            max={3000}
                            placeholder="435"
                            value={smallCalories}
                            onChange={(e) => setSmallCalories(e.target.value)}
                            className="w-full min-h-[40px] px-3 py-1.5 flat-input text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label htmlFor="admin-small-protein" className="block text-[11px] font-bold text-[#4B677B] mb-1">
                            Protein Porsi Kecil (g)
                          </label>
                          <input
                            id="admin-small-protein"
                            type="number"
                            min={0}
                            max={300}
                            placeholder="20"
                            value={smallProtein}
                            onChange={(e) => setSmallProtein(e.target.value)}
                            className="w-full min-h-[40px] px-3 py-1.5 flat-input text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label htmlFor="admin-large-serving" className="block text-[11px] font-bold text-[#4B677B] mb-1">
                            Takaran Porsi
                          </label>
                          <input
                            id="admin-large-serving"
                            type="text"
                            maxLength={140}
                            placeholder="Nasi 150 g, Ayam 80 g"
                            value={largeServingNotes}
                            onChange={(e) => setLargeServingNotes(e.target.value)}
                            className="w-full min-h-[40px] px-3 py-1.5 flat-input text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-2.5 pt-3 border-t border-[#E4ECF3]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#1B4965]">
                      Foto Asli Makanan (Maks. 3 foto)
                    </span>
                    <span className="text-xs font-mono tabular-nums text-[#4B677B]">
                      {menuPhotos.length}/3 foto
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {menuPhotoEntries.map((entry, idx) => (
                      <div
                        key={`${entry.url.slice(0, 24)}-${idx}`}
                        className="rounded-[2px] overflow-hidden border border-[#D5E1EB] bg-[#F5F8FB] flex flex-col"
                      >
                        <div className="relative aspect-[4/3]">
                          <img
                            src={entry.url}
                            alt={`Foto menu ${idx + 1}`}
                            width={320}
                            height={240}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setMenuPhotoEntries((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label={`Hapus foto ${idx + 1}`}
                            className="absolute top-1.5 right-1.5 min-h-[44px] min-w-[44px] flat-btn-outline flex items-center justify-center"
                          >
                            <X className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                        <div className="px-2 py-1 border-t border-[#E4ECF3] bg-[#FFFFFF] flex items-center gap-1 text-[10px] font-mono text-[#4B677B]">
                          <Clock className="w-3 h-3 text-[#2D7DA8] shrink-0" aria-hidden="true" />
                          <span className="truncate">
                            {formatUploadTimestamp(entry.uploadedAt) || 'Tercatat'}
                          </span>
                        </div>
                      </div>
                    ))}

                    {menuPhotos.length < 3 && (
                      <div className="aspect-[4/3] grid grid-rows-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setCameraOpen(true)}
                          disabled={uploadingMenuPhoto}
                          className="rounded-[2px] border border-dashed border-[#C5D6E4] bg-[#F5F8FB] hover:bg-[#E6EFF6] transition-colors flex items-center justify-center gap-1.5 px-2 text-center"
                        >
                          <Camera className="w-4 h-4 text-[#2D7DA8] shrink-0" aria-hidden="true" />
                          <span className="text-xs font-bold text-[#1B4965]">Ambil Foto</span>
                        </button>

                        <label
                          htmlFor="admin-menu-photo-upload"
                          className="rounded-[2px] border border-dashed border-[#C5D6E4] bg-[#F5F8FB] hover:bg-[#E6EFF6] transition-colors flex items-center justify-center gap-1.5 cursor-pointer px-2 text-center"
                        >
                          <input
                            id="admin-menu-photo-upload"
                            type="file"
                            accept="image/*"
                            multiple
                            onChange={handleUploadMenuPhotos}
                            className="hidden"
                          />
                          <Upload className="w-4 h-4 text-[#1B4965] shrink-0" aria-hidden="true" />
                          <span className="text-xs font-bold text-[#1B4965]">
                            {uploadingMenuPhoto ? 'Mengompres...' : 'Unggah Galeri'}
                          </span>
                        </label>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={resetMenuForm}
                    className="min-h-[44px] px-4 py-2 flat-btn-outline text-xs text-[#1B4965]"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={savingMenu || uploadingMenuPhoto}
                    className="min-h-[44px] px-6 py-2.5 flat-btn-primary text-sm inline-flex items-center gap-2"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {savingMenu
                        ? 'Menyimpan...'
                        : editingMenu
                          ? 'Simpan Perubahan'
                          : menuPhotos.length > 0
                            ? 'Terbitkan Menu & Foto'
                            : 'Terbitkan Jadwal Menu'}
                    </span>
                  </button>
                </div>
              </form>
                )}
              </div>
              )}

              <div className="space-y-3">
                <div className="pb-3 border-b border-[#D5E1EB] flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#1B4965] font-display">Daftar Menu {sppgUnit.name}</h3>
                  <span className="text-xs text-[#4B677B] font-mono tabular-nums">{menus.length} menu</span>
                </div>
                {menus.length === 0 ? (
                  <p className="py-8 text-center text-sm text-[#4B677B]">Belum ada menu terpublikasi.</p>
                ) : (
                  <div className="divide-y divide-[#E4ECF3]">
                    {menus.map((m) => (
                      <div
                        key={m.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F5F8FB] transition-colors"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-16 h-12 rounded-[2px] overflow-hidden bg-[#F5F8FB] border border-[#D5E1EB] shrink-0 flex items-center justify-center">
                            {m.photoUrls.length > 0 ? (
                              <img
                                src={m.photoUrls[0]}
                                alt={m.title}
                                width={64}
                                height={48}
                                loading="lazy"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Camera className="w-4 h-4 text-[#2D7DA8]" aria-hidden="true" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#4B677B]">
                              <span className="font-mono font-bold text-[#1B4965]">{m.date}</span>
                              <span aria-hidden="true">·</span>
                              <span className={m.stage === 'photo_ready' ? 'text-[#166534] font-bold' : 'text-[#9A4B00] font-bold'}>
                                {m.stage === 'photo_ready' ? `Foto Asli (${m.photoUrls.length})` : 'Tahap 1: Jadwal'}
                              </span>
                              {m.stage === 'photo_ready' &&
                                Boolean(
                                  formatUploadTimestamp(
                                    m.photoUploadedAt || m.photoTimestamps?.[0] || m.updatedAt,
                                  ),
                                ) && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#4B677B]">
                                      <Clock className="w-3 h-3 text-[#2D7DA8] shrink-0" aria-hidden="true" />
                                      <span>
                                        Diunggah:{' '}
                                        {formatUploadTimestamp(
                                          m.photoUploadedAt || m.photoTimestamps?.[0] || m.updatedAt,
                                        )}
                                      </span>
                                    </span>
                                  </>
                                )}
                            </div>
                            <p className="text-sm font-bold text-[#1B4965] truncate">{m.title}</p>
                            {role === 'admin' && (
                              <p className="text-[11px] text-[#4B677B] truncate mt-0.5">
                                {m.components.join(', ')}
                              </p>
                            )}
                          </div>
                        </div>

                        {role === 'sppg' ? (
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => loadMenuIntoEditor(m, false)}
                              className="min-h-[44px] px-4 py-2 flat-btn-outline text-xs text-[#1B4965] inline-flex items-center gap-1.5"
                            >
                              <Upload className="w-3.5 h-3.5 text-[#2D7DA8]" aria-hidden="true" />
                              <span>{m.stage === 'scheduled' ? 'Unggah Foto Asli' : 'Edit'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteMenu(m.id)}
                              aria-label={`Hapus menu ${m.title}`}
                              className="min-h-[44px] min-w-[44px] flat-btn-outline text-[#1B4965] hover:border-[#C92A2A] hover:text-[#9E1C1C] flex items-center justify-center"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-[#4B677B] shrink-0">
                            <span>
                              ♥ {m.likeCount ?? (m.reactionCounts?.enak || 0) + (m.reactionCounts?.porsi_pas || 0)}
                            </span>
                            <span>
                              {(m.reactionCounts?.enak || 0) +
                                (m.reactionCounts?.porsi_pas || 0) +
                                (m.reactionCounts?.kurang_pas || 0) +
                                (m.reactionCounts?.gasabar || 0)}{' '}
                              vote
                            </span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {showCommentSection && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-[#D5E1EB]">
                <div>
                  <h2 className="text-base font-bold text-[#1B4965] font-display">Moderasi Komentar · {sppgUnit.name}</h2>
                  <p className="text-xs text-[#4B677B]">
                    Komentar dengan 3 laporan atau lebih otomatis disembunyikan hingga ditinjau petugas.
                  </p>
                </div>
                <div className="flex items-center gap-1 p-1 flat-surface-muted self-start">
                  {(
                    [
                      { id: 'all', label: 'Semua' },
                      { id: 'private', label: 'Privat SPPG' },
                      { id: 'flagged', label: 'Ditandai' },
                      { id: 'hidden', label: 'Tersembunyi' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={commentFilter === f.id}
                      onClick={() => setCommentFilter(f.id)}
                      className={`min-h-[40px] px-3.5 py-1.5 rounded-[2px] text-xs font-semibold transition-colors ${
                        commentFilter === f.id
                          ? 'bg-[#1B4965] text-[#FFFFFF]'
                          : 'text-[#4B677B] hover:text-[#1B4965]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {loadingAdminData ? (
                <div className="space-y-3" aria-live="polite">
                  <div className="h-16 flat-shimmer" />
                  <div className="h-16 flat-shimmer" />
                </div>
              ) : filteredComments.length === 0 ? (
                <p className="text-sm text-[#4B677B] py-8 text-center flat-surface-muted border-dashed">
                  Tidak ada komentar pada filter ini.
                </p>
              ) : (
                <div className="divide-y divide-[#E4ECF3]">
                  {filteredComments.map((c) => (
                    <div
                      key={c.id}
                      className={`py-4 first:pt-0 last:pb-0 space-y-3 ${
                        c.status === 'hidden' ? 'bg-[#FEF5E7] px-4 rounded-[2px] my-2 border border-[#F5D0A9]' : ''
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold text-[#1B4965]">{c.nickname}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#4B677B]">{c.className}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#4B677B] font-mono">{formatTimestamp(c.createdAt)}</span>
                          {c.flagCount > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-bold text-[#9E1C1C] font-mono tabular-nums">
                                {c.flagCount} laporan
                              </span>
                            </>
                          )}
                          {c.visibility === 'sppg_only' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="px-1.5 py-0.5 bg-[#F5F8FB] border border-[#D5E1EB] font-bold text-[#1B4965] rounded-[2px]">
                                Privat SPPG
                              </span>
                            </>
                          )}
                          {c.status === 'hidden' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-bold text-[#9A4B00]">Tersembunyi</span>
                            </>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleCommentVisibility(c)}
                            className="min-h-[44px] px-4 flat-btn-outline text-xs text-[#1B4965] inline-flex items-center gap-1.5"
                          >
                            {c.status === 'visible' ? (
                              <>
                                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Sembunyikan</span>
                              </>
                            ) : (
                              <>
                                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Tampilkan</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteComment(c.id)}
                            className="min-h-[44px] px-4 flat-btn-outline text-[#1B4965] hover:border-[#C92A2A] hover:text-[#9E1C1C] text-xs inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </div>

                      <p className="text-sm text-[#1B4965] max-w-[72ch]">{c.content}</p>

                      {c.photoUrl && (
                        <div className="space-y-1">
                          <a
                            href={c.photoUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-block rounded-[2px] overflow-hidden border border-[#D5E1EB] bg-[#F5F8FB]"
                          >
                            <img
                              src={c.photoUrl}
                              alt={`Lampiran foto komentar ${c.nickname}`}
                              width={120}
                              height={120}
                              loading="lazy"
                              className="w-28 h-28 object-cover"
                            />
                          </a>
                          {Boolean(formatUploadTimestamp(c.photoUploadedAt || c.createdAt)) && (
                            <p className="inline-flex items-center gap-1 text-[11px] font-mono text-[#4B677B]">
                              <Clock className="w-3 h-3 text-[#2D7DA8] shrink-0" aria-hidden="true" />
                              <span>
                                Diunggah: {formatUploadTimestamp(c.photoUploadedAt || c.createdAt)}
                              </span>
                            </p>
                          )}
                        </div>
                      )}

                      {c.adminReplyText && (
                        <div className="p-3.5 rounded-[2px] bg-[#E7F6EC] border border-[#B7E4C7] text-xs text-[#166534]">
                          <strong className="text-[#166534]">Balasan {sppgUnit.name}:</strong> {c.adminReplyText}
                        </div>
                      )}

                      {role === 'sppg' && (
                        <div className="flex gap-2">
                          <label htmlFor={`reply-${c.id}`} className="sr-only">
                            Balasan resmi SPPG untuk {c.nickname}
                          </label>
                          <input
                            id={`reply-${c.id}`}
                            type="text"
                            placeholder={`Tulis balasan resmi sebagai ${sppgUnit.name}...`}
                            value={replyDrafts[c.id] || ''}
                            onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))}
                            className="flex-1 min-h-[44px] px-3 py-2 flat-input text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => handleReplyComment(c.id)}
                            className="min-h-[44px] px-5 flat-btn-primary text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                          >
                            <Send className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Balas</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {showReportSection && (
            <div className="space-y-5 flat-slide-up">
              <div className="flex flex-col gap-3 pb-4 border-b border-[#D5E1EB]">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                  <div>
                    <h2 className="text-base sm:text-lg font-bold text-[#1B4965] font-display">
                      {isGlobalLaporanView
                        ? 'Halaman Laporan Kendala · Semua Unit SPPG'
                        : `Antrean Tiket Kendala · ${sppgUnit.name}`}
                    </h2>
                    <p className="text-xs text-[#4B677B]">
                      Laporan dipisahkan antara Kendala Prioritas dan Bahan Evaluasi. Pembaruan langsung terlihat di Lacak Tiket.
                    </p>
                  </div>

                  {isGlobalLaporanView && (
                    <div className="flex flex-wrap items-center gap-2">
                      <label htmlFor="report-unit-filter" className="sr-only">
                        Filter unit SPPG laporan
                      </label>
                      <select
                        id="report-unit-filter"
                        value={reportUnitFilter}
                        onChange={(e) => setReportUnitFilter(e.target.value)}
                        className="min-h-[40px] px-3 py-1.5 flat-input text-xs font-semibold"
                      >
                        <option value="all">Semua Unit SPPG ({allUnits.length})</option>
                        {allUnits.map((u) => (
                          <option key={u.sppgId} value={u.sppgId}>
                            {u.name}
                          </option>
                        ))}
                      </select>

                      <label htmlFor="report-status-filter" className="sr-only">
                        Filter status laporan
                      </label>
                      <select
                        id="report-status-filter"
                        value={reportStatusFilter}
                        onChange={(e) =>
                          setReportStatusFilter(e.target.value as 'all' | IncidentStatus)
                        }
                        className="min-h-[40px] px-3 py-1.5 flat-input text-xs font-semibold"
                      >
                        <option value="all">Semua Status ({unitScopedReports.length})</option>
                        <option value="Menunggu Dicek">
                          Menunggu Dicek ({waitingReportsCount})
                        </option>
                        <option value="Sedang Dicek">
                          Sedang Dicek ({checkingReportsCount})
                        </option>
                        <option value="Selesai Ditindaklanjuti">
                          Selesai ({resolvedReportsCount})
                        </option>
                      </select>
                    </div>
                  )}
                </div>

                {isGlobalLaporanView && (
                  <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="p-3 bg-[#F5F8FB] border border-[#D5E1EB] rounded-[2px]">
                      <dt className="text-[11px] text-[#4B677B]">Total Laporan</dt>
                      <dd className="text-lg font-bold font-mono text-[#1B4965]">
                        {unitScopedReports.length}
                      </dd>
                    </div>
                    <div className="p-3 bg-[#FDECEC] border border-[#F5B7B1] rounded-[2px]">
                      <dt className="text-[11px] text-[#9E1C1C]">Menunggu Dicek</dt>
                      <dd className="text-lg font-bold font-mono text-[#9E1C1C]">
                        {waitingReportsCount}
                      </dd>
                    </div>
                    <div className="p-3 bg-[#FEF5E7] border border-[#F5D0A9] rounded-[2px]">
                      <dt className="text-[11px] text-[#9A4B00]">Sedang Dicek</dt>
                      <dd className="text-lg font-bold font-mono text-[#9A4B00]">
                        {checkingReportsCount}
                      </dd>
                    </div>
                    <div className="p-3 bg-[#E7F6EC] border border-[#B7E4C7] rounded-[2px]">
                      <dt className="text-[11px] text-[#166534]">Selesai</dt>
                      <dd className="text-lg font-bold font-mono text-[#166534]">
                        {resolvedReportsCount}
                      </dd>
                    </div>
                  </dl>
                )}

                <div className="flex flex-wrap items-center gap-1 p-1 flat-surface-muted self-start">
                  {(
                    [
                      { id: 'all', label: `Semua (${unitScopedReports.length})` },
                      { id: 'prioritas', label: `Prioritas (${priorityReportsCount})` },
                      { id: 'evaluasi', label: `Bahan Evaluasi (${evaluasiReportsCount})` },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={reportFilter === f.id}
                      onClick={() => setReportFilter(f.id)}
                      className={`min-h-[40px] px-3 py-1.5 rounded-[2px] text-xs font-semibold transition-colors whitespace-nowrap ${
                        reportFilter === f.id
                          ? 'bg-[#1B4965] text-[#FFFFFF]'
                          : 'text-[#4B677B] hover:text-[#1B4965]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {loadingAdminData ? (
                <div className="space-y-3" aria-live="polite">
                  <div className="h-24 flat-shimmer" />
                  <div className="h-24 flat-shimmer" />
                </div>
              ) : filteredReports.length === 0 ? (
                <p className="text-sm text-[#4B677B] py-8 text-center flat-surface-muted border-dashed">
                  {unitScopedReports.length === 0
                    ? 'Belum ada laporan kendala makanan masuk.'
                    : 'Tidak ada laporan pada filter ini.'}
                </p>
              ) : (
                <div className="divide-y divide-[#E4ECF3]">
                  {filteredReports.map((r) => {
                    const effectivePriority = getEffectiveIncidentPriority(r);
                    const reportUnit = unitsMap[r.sppgId];
                    return (
                      <div key={r.ticketCode} className="py-5 first:pt-0 last:pb-0 space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span
                              className={`font-bold px-2 py-0.5 rounded-[2px] border ${
                                effectivePriority === 'prioritas'
                                  ? 'bg-[#FDECEC] border-[#F5B7B1] text-[#9E1C1C]'
                                  : 'bg-[#FEF5E7] border-[#F5D0A9] text-[#9A4B00]'
                              }`}
                            >
                              {effectivePriority === 'prioritas'
                                ? 'Kendala Prioritas'
                                : 'Bahan Evaluasi'}
                            </span>
                            {isGlobalLaporanView && reportUnit && (
                              <button
                                type="button"
                                onClick={() => openUnitDetailPage(reportUnit.sppgId, 'laporan')}
                                className="px-2 py-0.5 rounded-[2px] bg-[#F5F8FB] border border-[#D5E1EB] font-bold text-[#1B4965] hover:border-[#1B4965] inline-flex items-center gap-1"
                              >
                                <Building2 className="w-3 h-3 text-[#2D7DA8]" aria-hidden="true" />
                                <span>{reportUnit.name}</span>
                              </button>
                            )}
                            <span className="font-mono font-bold text-[#1B4965]">{r.ticketCode}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-bold text-[#2D7DA8]">{r.category}</span>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#4B677B]">
                              {r.nickname} ({r.className})
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#4B677B] font-mono">{formatTimestamp(r.createdAt)}</span>
                          </div>
                          <span
                            className={`text-xs font-semibold px-2.5 py-1 rounded-[2px] border self-start sm:self-auto ${
                              r.status === 'Selesai Ditindaklanjuti'
                                ? 'bg-[#E7F6EC] border-[#B7E4C7] text-[#166534]'
                                : r.status === 'Sedang Dicek'
                                  ? 'bg-[#FEF5E7] border-[#F5D0A9] text-[#9A4B00]'
                                  : 'bg-[#FDECEC] border-[#F5B7B1] text-[#9E1C1C]'
                            }`}
                          >
                            {r.status}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div className="md:col-span-2 space-y-2">
                            <p className="text-xs text-[#4B677B]">
                              Menu: <strong className="text-[#1B4965]">{r.menuTitle}</strong> ({r.menuDate})
                            </p>
                            <p className="text-sm text-[#1B4965] leading-relaxed max-w-[72ch]">{r.description}</p>
                          </div>
                          {r.photoUrl && (
                            <div className="space-y-1">
                              <a
                                href={r.photoUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="block rounded-[2px] overflow-hidden border border-[#D5E1EB] bg-[#F5F8FB]"
                              >
                                <img
                                  src={r.photoUrl}
                                  alt={`Bukti ${r.ticketCode}`}
                                  width={320}
                                  height={180}
                                  loading="lazy"
                                  className="w-full h-32 object-cover"
                                />
                              </a>
                              {Boolean(formatUploadTimestamp(r.photoUploadedAt || r.createdAt)) && (
                                <p className="inline-flex items-center gap-1 text-[11px] font-mono text-[#4B677B]">
                                  <Clock className="w-3 h-3 text-[#2D7DA8] shrink-0" aria-hidden="true" />
                                  <span>
                                    Diunggah: {formatUploadTimestamp(r.photoUploadedAt || r.createdAt)}
                                  </span>
                                </p>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 items-start">
                          <div>
                            <label
                              htmlFor={`status-${r.ticketCode}`}
                              className="block text-xs font-bold text-[#1B4965] mb-1"
                            >
                              Status Penanganan
                            </label>
                            <select
                              id={`status-${r.ticketCode}`}
                              value={ticketStatuses[r.ticketCode] || r.status}
                              onChange={(e) =>
                                setTicketStatuses((prev) => ({
                                  ...prev,
                                  [r.ticketCode]: e.target.value as IncidentStatus,
                                }))
                              }
                              className="w-full min-h-[44px] px-3 py-2 flat-input text-xs font-semibold"
                            >
                              <option value="Menunggu Dicek">Menunggu Dicek</option>
                              <option value="Sedang Dicek">Sedang Dicek</option>
                              <option value="Selesai Ditindaklanjuti">Selesai Ditindaklanjuti</option>
                            </select>
                          </div>
                          <div className="sm:col-span-2">
                            <label
                              htmlFor={`note-${r.ticketCode}`}
                              className="block text-xs font-bold text-[#1B4965] mb-1"
                            >
                              Catatan Tindak Lanjut SPPG
                            </label>
                            <textarea
                              id={`note-${r.ticketCode}`}
                              rows={2}
                              placeholder="Tulis tindakan perbaikan atau penggantian yang dilakukan tim SPPG..."
                              value={ticketNotes[r.ticketCode] ?? ''}
                              onChange={(e) =>
                                setTicketNotes((prev) => ({ ...prev, [r.ticketCode]: e.target.value }))
                              }
                              className="w-full px-3 py-2 flat-input text-xs"
                            />
                          </div>
                        </div>

                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={savingTicketId === r.ticketCode}
                            onClick={() => handleSaveTicket(r.ticketCode)}
                            className="min-h-[44px] px-5 py-2 flat-btn-primary text-xs"
                          >
                            {savingTicketId === r.ticketCode ? 'Menyimpan...' : 'Simpan Status Tiket'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {showSettingsSection && (
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
              {role === 'admin' ? (
                <div className="xl:col-span-2 space-y-4">
                  <h2 className="text-base font-bold text-[#1B4965] font-display pb-3 border-b border-[#D5E1EB]">
                    Informasi Unit &amp; Sekolah · {sppgUnit.name}
                  </h2>

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3.5 bg-[#F5F8FB] border border-[#D5E1EB] rounded-[2px]">
                      <dt className="text-[#4B677B]">Nama Unit SPPG</dt>
                      <dd className="font-bold text-[#1B4965] mt-0.5">{sppgUnit.name}</dd>
                    </div>
                    <div className="p-3.5 bg-[#F5F8FB] border border-[#D5E1EB] rounded-[2px]">
                      <dt className="text-[#4B677B]">Kecamatan &amp; Slug URL</dt>
                      <dd className="font-bold text-[#1B4965] mt-0.5">
                        {sppgUnit.district || 'Kab. Banjarnegara'} ·{' '}
                        <span className="font-mono">{sppgUnit.slug}</span>
                      </dd>
                    </div>
                    <div className="p-3.5 bg-[#F5F8FB] border border-[#D5E1EB] rounded-[2px]">
                      <dt className="text-[#4B677B]">Penanggung Jawab (PIC)</dt>
                      <dd className="font-bold text-[#1B4965] mt-0.5">
                        {sppgUnit.picName || 'Terdaftar'}
                        {sppgUnit.picContact ? ` (${sppgUnit.picContact})` : ''}
                      </dd>
                    </div>
                    <div className="p-3.5 bg-[#F5F8FB] border border-[#D5E1EB] rounded-[2px]">
                      <dt className="text-[#4B677B]">Kode Sekolah / PIN Kelas</dt>
                      <dd className="font-bold text-[#1B4965] mt-0.5 flex items-center gap-2">
                        {sppgUnit.requireClassPin ? (
                          <>
                            <span className="font-mono px-1.5 py-0.5 bg-[#E7F6EC] border border-[#B7E4C7] text-[#166534] rounded-[2px]">
                              {sppgUnit.schoolAccessCode || 'PIN Aktif (Ter-hash)'}
                            </span>
                            <span className="text-[11px] font-medium text-[#4B677B]">Wajib</span>
                          </>
                        ) : (
                          'Terbuka (Tanpa PIN)'
                        )}
                      </dd>
                    </div>
                  </dl>

                  {sppgUnit.address && (
                    <div className="p-3.5 bg-[#F5F8FB] border border-[#D5E1EB] rounded-[2px] text-xs">
                      <p className="text-[#4B677B]">Alamat Dapur</p>
                      <p className="font-semibold text-[#1B4965] mt-0.5">{sppgUnit.address}</p>
                    </div>
                  )}

                  <div className="p-4 bg-[#F5F8FB] border border-[#D5E1EB] rounded-[2px] space-y-2">
                    <p className="text-xs font-bold text-[#1B4965]">
                      Sekolah Dilayani ({getUnitServedSchools(sppgUnit).length})
                    </p>
                    <ul className="space-y-1 text-xs text-[#4B677B] list-disc list-inside">
                      {getUnitServedSchools(sppgUnit).map((school) => (
                        <li key={school} className="text-[#1B4965] font-medium">
                          {school}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : (
              <form
                onSubmit={handleSaveSettings}
                className="xl:col-span-2 space-y-4"
              >
                <h2 className="text-base font-bold text-[#1B4965] font-display pb-3 border-b border-[#D5E1EB]">
                  Pengaturan Profil & Keamanan {sppgUnit.name}
                </h2>

                <div className="space-y-4">
                  <div>
                    <label htmlFor="sppg-unit-name" className="block text-xs font-bold text-[#1B4965] mb-1">
                      Nama Unit SPPG *
                    </label>
                    <input
                      id="sppg-unit-name"
                      type="text"
                      required
                      value={unitName}
                      onChange={(e) => setUnitName(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 flat-input text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="sppg-school-name" className="block text-xs font-bold text-[#1B4965] mb-1">
                      Daftar Sekolah Dilayani * (1 sekolah per baris atau pisahkan koma)
                    </label>
                    <textarea
                      id="sppg-school-name"
                      rows={3}
                      required
                      value={servedSchoolsText}
                      onChange={(e) => setServedSchoolsText(e.target.value)}
                      placeholder={'SMK Negeri 1 Bawang Banjarnegara\nSMP Negeri 2 Bawang\nSD Negeri 1 Pucang'}
                      className="w-full px-3 py-2 flat-input text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="sppg-slug" className="block text-xs font-bold text-[#1B4965] mb-1">
                      Slug URL Sekolah *
                    </label>
                    <input
                      id="sppg-slug"
                      type="text"
                      required
                      value={unitSlug}
                      onChange={(e) => setUnitSlug(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 flat-input text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label htmlFor="sppg-address" className="block text-xs font-bold text-[#1B4965] mb-1">
                      Alamat Sekolah / Dapur
                    </label>
                    <input
                      id="sppg-address"
                      type="text"
                      value={unitAddress}
                      onChange={(e) => setUnitAddress(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 flat-input text-sm"
                    />
                  </div>
                </div>

                <div className="py-4 px-4 flat-surface-muted space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <label htmlFor="sppg-require-pin" className="text-sm font-bold text-[#1B4965] flex items-center gap-1.5">
                        <Lock className="w-4 h-4 text-[#2D7DA8]" aria-hidden="true" />
                        <span>Wajibkan Kode Sekolah / PIN Kelas</span>
                      </label>
                      <p className="text-xs text-[#4B677B]">
                        Membatasi vote, like, komentar, dan laporan kendala hanya untuk siswa/wali dengan kode resmi sekolah ini.
                      </p>
                    </div>
                    <input
                      id="sppg-require-pin"
                      type="checkbox"
                      checked={requirePin}
                      onChange={(e) => setRequirePin(e.target.checked)}
                      className="w-5 h-5 accent-[#1B4965]"
                    />
                  </div>
                  {requirePin && (
                    <div className="space-y-2">
                      {(sppgUnit.schoolAccessCode || sppgUnit.classPinHash) && (
                        <div className="p-2.5 bg-[#FFFFFF] border border-[#D5E1EB] rounded-[2px] flex items-center justify-between gap-2 text-xs">
                          <span className="text-[#4B677B]">Kode Aktif Saat Ini:</span>
                          <span className="font-mono font-bold text-[#166534] px-2 py-0.5 bg-[#E7F6EC] border border-[#B7E4C7] rounded-[2px]">
                            {sppgUnit.schoolAccessCode || 'PIN Ter-hash'}
                          </span>
                        </div>
                      )}
                      <div>
                        <label htmlFor="sppg-new-pin" className="block text-xs font-bold text-[#1B4965] mb-1">
                          {sppgUnit.classPinHash || sppgUnit.schoolAccessCode
                            ? 'Ganti Kode Sekolah / PIN (kosongkan jika tetap)'
                            : 'Atur Kode Sekolah / PIN Baru *'}
                        </label>
                        <input
                          id="sppg-new-pin"
                          type="text"
                          maxLength={20}
                          placeholder="Masukkan kode baru (mis. BWG01)"
                          value={newClassPin}
                          onChange={(e) => setNewClassPin(e.target.value)}
                          className="w-full min-h-[44px] px-3 py-2 flat-input text-sm font-mono uppercase"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label htmlFor="sppg-blacklist" className="block text-xs font-bold text-[#1B4965] mb-1">
                    Daftar Kata Terlarang (Blacklist, pisahkan dengan koma)
                  </label>
                  <textarea
                    id="sppg-blacklist"
                    rows={3}
                    value={blacklistText}
                    onChange={(e) => setBlacklistText(e.target.value)}
                    placeholder="kata1, kata2, kata3"
                    className="w-full px-3 py-2 flat-input text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingSettings}
                  className="min-h-[44px] px-6 py-2.5 flat-btn-primary text-sm"
                >
                  {savingSettings ? 'Menyimpan...' : 'Simpan Pengaturan Unit'}
                </button>
              </form>
              )}

              <div className="pt-6 border-t border-[#E4ECF3] xl:pt-0 xl:border-t-0 xl:pl-6 xl:border-l xl:border-[#E4ECF3] flex flex-col items-center text-center space-y-4">
                <div className="flex items-center gap-1.5 text-sm font-bold text-[#1B4965] font-display">
                  <QrCode className="w-4 h-4 text-[#2D7DA8]" aria-hidden="true" />
                  <span>QR Code Papan Menu Sekolah</span>
                </div>
                <p className="text-xs text-[#4B677B]">
                  Cetak dan tempel QR ini di ruang makan atau meja distribusi agar siswa langsung melihat menu hari ini.
                </p>

                {qrDataUrl ? (
                  <div className="p-3 bg-white border border-[#D5E1EB] rounded-[2px]">
                    <img
                      src={qrDataUrl}
                      alt={`QR Code SiMBG ${sppgUnit.schoolName}`}
                      width={192}
                      height={192}
                      className="w-48 h-48"
                    />
                  </div>
                ) : (
                  <div className="w-48 h-48 flat-shimmer" aria-label="Membuat QR Code" />
                )}

                <div className="w-full space-y-2.5">
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(schoolShareUrl);
                      setCopiedLink(true);
                      setTimeout(() => setCopiedLink(false), 2000);
                    }}
                    className="w-full min-h-[44px] px-4 py-2 flat-btn-outline text-xs text-[#1B4965] inline-flex items-center justify-center gap-1.5"
                  >
                    {copiedLink ? <Check className="w-4 h-4 text-[#166534]" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
                    <span>{copiedLink ? 'Tautan Tersalin' : 'Salin Tautan Sekolah'}</span>
                  </button>

                  {qrDataUrl && (
                    <a
                      href={qrDataUrl}
                      download={`qr-simbg-${sppgUnit.slug}.png`}
                      className="w-full min-h-[44px] px-4 py-2 flat-btn-sky text-xs inline-flex items-center justify-center gap-1.5"
                    >
                      <Download className="w-4 h-4" aria-hidden="true" />
                      <span>Unduh Gambar QR (PNG)</span>
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <CameraCaptureModal
        open={cameraOpen}
        title="Ambil Foto Makanan Asli"
        onClose={() => setCameraOpen(false)}
        onCapture={(res) => {
          setMenuPhotoEntries((prev) =>
            [...prev, { url: res.url, uploadedAt: res.uploadedAt }].slice(0, 3),
          );
          showToast(
            `Foto hasil kamera diunggah (${formatUploadTimestamp(res.uploadedAt)}) dan siap disimpan.`,
          );
        }}
      />
    </div>
  );
};
