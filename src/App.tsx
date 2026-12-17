import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  CalendarDays,
  ChevronRight,
  Compass,
  LogIn,
  LogOut,
  Menu,
  Moon,
  RotateCcw,
  Search,
  Sun,
  User,
  UserCheck,
  Utensils,
  X,
} from 'lucide-react';
import { signOut } from 'firebase/auth';
import { auth } from './lib/firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SplashScreen } from './components/SplashScreen';
import { MenuCard } from './components/MenuCard';
import { CalendarArchive } from './components/CalendarArchive';
import { CommentsPanel } from './components/CommentsPanel';
import { IncidentReportModal } from './components/IncidentReportModal';
import { TicketTracker } from './components/TicketTracker';
import { AdminDashboard } from './components/AdminDashboard';
import { ExploreSppgView } from './components/ExploreSppgView';
import { UserVerificationModal } from './components/UserVerificationModal';
import {
  buildDemoStarterComments,
  buildDemoStarterIncidentReports,
  buildDemoStarterMenusForAllUnits,
  createComment,
  createIncidentReport,
  DEFAULT_SPPG_ID,
  DEMO_SPPG_UNITS,
  FALLBACK_SPPG_UNIT,
  fetchMenusForSppg,
  fetchSppgUnitByIdOrSlug,
} from './lib/simbgService';
import type {
  AppRole,
  CommentItem,
  CommentVisibility,
  IncidentCategory,
  IncidentPriority,
  IncidentReport,
  IncidentStatus,
  MenuItem,
  ReactionType,
  SppgUnit,
  VerifiedUserProfile,
} from './types/simbg';
import {
  clearVerifiedUser,
  generateTicketCode,
  getFavoriteMenus,
  getFollowedSppgIds,
  getLikedMenus,
  getLocalReactions,
  getOrCreateDeviceId,
  getSavedTickets,
  getTodayDateStr,
  getVerifiedUser,
  saveFavoriteMenu,
  saveFollowedSppgIds,
  saveLikedMenu,
  saveLocalReaction,
  saveVerifiedUser,
} from './lib/utils';

type AppView = 'menu' | 'jelajah' | 'kalender' | 'lacak' | 'profil' | 'admin';

const LS_DEMO_UNITS = 'simbg_demo_units';
const LS_DEMO_MENUS = 'simbg_demo_menus';
const LS_DEMO_COMMENTS = 'simbg_demo_comments';
const LS_DEMO_REPORTS = 'simbg_demo_reports';
const LS_THEME = 'simbg_theme';

type ThemeMode = 'light' | 'dark';

function resolveInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem(LS_THEME);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage read errors
  }
  return 'light';
}

function detectMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const isPhoneViewport = window.matchMedia('(max-width: 480px)').matches;
  const isBelowMd = window.matchMedia('(max-width: 767px)').matches;
  if (!isBelowMd) return false;
  const nav = navigator as Navigator & { userAgentData?: { mobile?: boolean } };
  const isMobileUa =
    nav.userAgentData?.mobile === true ||
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  const isTouchOnly = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  return isPhoneViewport || isMobileUa || isTouchOnly;
}

function readJsonStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function resolveInitialRoute(): { view: AppView; sppgSlug: string } {
  if (typeof window === 'undefined') return { view: 'menu', sppgSlug: DEFAULT_SPPG_ID };
  const params = new URLSearchParams(window.location.search);
  const path = window.location.pathname.toLowerCase();
  const sppgParam = params.get('sppg');

  let view: AppView = 'menu';
  if (path.startsWith('/jelajah')) view = 'jelajah';
  else if (path.startsWith('/kalender')) view = 'kalender';
  else if (path.startsWith('/lacak') || path.startsWith('/tiket')) view = 'lacak';
  else if (path.startsWith('/profil')) view = 'profil';
  else if (path.startsWith('/admin') || path.startsWith('/login') || path.startsWith('/masuk')) view = 'admin';

  const slugMatch = path.match(/^\/([a-z0-9-]+)$/);
  const reserved = ['jelajah', 'kalender', 'lacak', 'tiket', 'profil', 'admin', 'login', 'masuk', 'lapor'];
  const sppgSlug =
    sppgParam || (slugMatch && !reserved.includes(slugMatch[1]) ? slugMatch[1] : DEFAULT_SPPG_ID);

  return { view, sppgSlug };
}

function buildInitialUnits(): SppgUnit[] {
  const existing = readJsonStorage<SppgUnit[]>(LS_DEMO_UNITS, []);
  if (existing.length === 0) return DEMO_SPPG_UNITS;
  const byId = new Map<string, SppgUnit>();
  existing.forEach((u) => byId.set(u.sppgId, u));
  DEMO_SPPG_UNITS.forEach((demo) => {
    const prev = byId.get(demo.sppgId);
    if (!prev) {
      byId.set(demo.sppgId, demo);
    } else {
      byId.set(demo.sppgId, {
        ...prev,
        district: prev.district ?? demo.district,
        servedSchools:
          prev.servedSchools && prev.servedSchools.length > 0
            ? prev.servedSchools
            : demo.servedSchools,
        verificationStatus: prev.verificationStatus ?? demo.verificationStatus,
        picName: prev.picName ?? demo.picName,
        picContact: prev.picContact ?? demo.picContact,
        verifiedBy: prev.verifiedBy ?? demo.verifiedBy,
        verifiedAt: prev.verifiedAt ?? demo.verifiedAt,
        requireClassPin: prev.classPinHash ? prev.requireClassPin : demo.requireClassPin,
        schoolAccessCode: prev.schoolAccessCode ?? demo.schoolAccessCode,
      });
    }
  });
  return Array.from(byId.values());
}

function buildInitialMenus(): MenuItem[] {
  const starter = buildDemoStarterMenusForAllUnits();
  const starterById = new Map(starter.map((m) => [m.id, m]));
  const existing = readJsonStorage<MenuItem[]>(LS_DEMO_MENUS, []);
  if (existing.length === 0) return starter;
  const seen = new Set(existing.map((m) => m.id));
  const merged = existing.map((m) => {
    const seeded = starterById.get(m.id);
    if (!seeded) return m;
    return {
      ...m,
      ...(seeded.portions && !m.portions ? { portions: seeded.portions } : {}),
      ...(seeded.photoUploadedAt && !m.photoUploadedAt
        ? { photoUploadedAt: seeded.photoUploadedAt }
        : {}),
      ...(seeded.photoTimestamps && !m.photoTimestamps
        ? { photoTimestamps: seeded.photoTimestamps }
        : {}),
    };
  });
  starter.forEach((m) => {
    if (!seen.has(m.id)) merged.push(m);
  });
  return merged;
}

function buildInitialReportsMap(): Record<string, IncidentReport> {
  const existing = readJsonStorage<Record<string, IncidentReport>>(LS_DEMO_REPORTS, {});
  const seeded = buildDemoStarterIncidentReports();
  const map: Record<string, IncidentReport> = { ...existing };
  seeded.forEach((r) => {
    if (!map[r.ticketCode]) {
      map[r.ticketCode] = r;
    } else if (!map[r.ticketCode].priorityLevel && r.priorityLevel) {
      map[r.ticketCode] = { ...map[r.ticketCode], priorityLevel: r.priorityLevel };
    }
  });
  return map;
}

function buildInitialCommentsMap(menus: MenuItem[]): Record<string, CommentItem[]> {
  const existing = readJsonStorage<Record<string, CommentItem[]>>(LS_DEMO_COMMENTS, {});
  const map: Record<string, CommentItem[]> = { ...existing };
  menus.forEach((m) => {
    const starter = buildDemoStarterComments(m.sppgId, m.id);
    if (!map[m.id]) {
      map[m.id] = starter;
    } else if (m.sppgId === 'smkn-1-bawang') {
      const starterPhoto = starter[0]?.photoUrl;
      if (starterPhoto) {
        map[m.id] = map[m.id].map((c) =>
          c.id === `demo_cmt_1_${m.id}` && !c.photoUrl ? { ...c, photoUrl: starterPhoto } : c,
        );
      }
    }
  });
  return map;
}

function SiMBGApp() {
  const initial = resolveInitialRoute();
  const [view, setView] = useState<AppView>(initial.view);
  const [role, setRole] = useState<AppRole>('viewers');
  const [theme, setTheme] = useState<ThemeMode>(resolveInitialTheme);
  const [isMobileDevice, setIsMobileDevice] = useState<boolean>(detectMobileDevice);
  const [webMenuOpen, setWebMenuOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const updateMobileState = () => {
      const next = detectMobileDevice();
      setIsMobileDevice(next);
      if (next) setWebMenuOpen(false);
    };
    const phoneMq = window.matchMedia('(max-width: 480px)');
    const widthMq = window.matchMedia('(max-width: 767px)');
    const pointerMq = window.matchMedia('(hover: none) and (pointer: coarse)');
    phoneMq.addEventListener?.('change', updateMobileState);
    widthMq.addEventListener?.('change', updateMobileState);
    pointerMq.addEventListener?.('change', updateMobileState);
    window.addEventListener('resize', updateMobileState);
    return () => {
      phoneMq.removeEventListener?.('change', updateMobileState);
      widthMq.removeEventListener?.('change', updateMobileState);
      pointerMq.removeEventListener?.('change', updateMobileState);
      window.removeEventListener('resize', updateMobileState);
    };
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.style.colorScheme = theme;
    try {
      window.localStorage.setItem(LS_THEME, theme);
    } catch {
      // Ignore storage write errors
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };
  const [sppgSlug] = useState<string>(initial.sppgSlug);

  const [allUnits, setAllUnits] = useState<SppgUnit[]>(() => buildInitialUnits());
  const [followedIds, setFollowedIds] = useState<string[]>(() =>
    getFollowedSppgIds([initial.sppgSlug || DEFAULT_SPPG_ID]),
  );

  const [adminSppgId, setAdminSppgId] = useState<string>(
    initial.sppgSlug || DEFAULT_SPPG_ID,
  );
  const [hasPersistedUnit, setHasPersistedUnit] = useState(false);
  const [cloudMenus, setCloudMenus] = useState<MenuItem[]>([]);

  const [demoMenus, setDemoMenus] = useState<MenuItem[]>(() => buildInitialMenus());
  const [demoCommentsByMenu, setDemoCommentsByMenu] = useState<Record<string, CommentItem[]>>(() =>
    buildInitialCommentsMap(buildInitialMenus()),
  );
  const [demoReportsMap, setDemoReportsMap] = useState<Record<string, IncidentReport>>(() =>
    buildInitialReportsMap(),
  );

  const [loadingMenus, setLoadingMenus] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateStr());
  const [deviceId] = useState<string>(() => getOrCreateDeviceId());
  const [localReactions, setLocalReactions] = useState<Record<string, string>>(() =>
    getLocalReactions(),
  );
  const [likedMenus, setLikedMenus] = useState<Record<string, boolean>>(() => getLikedMenus());
  const [favoriteMenus, setFavoriteMenus] = useState<Record<string, boolean>>(() =>
    getFavoriteMenus(),
  );

  const [verifiedUser, setVerifiedUser] = useState<VerifiedUserProfile | null>(() =>
    getVerifiedUser(),
  );
  const [verificationOpen, setVerificationOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<{
    type: 'comment' | 'report' | 'like' | 'react';
    menu: MenuItem;
    reaction?: ReactionType;
  } | null>(null);
  const [interactionNotice, setInteractionNotice] = useState('');

  const [activeCommentMenuId, setActiveCommentMenuId] = useState<string | null>(null);
  const [activeReportMenu, setActiveReportMenu] = useState<MenuItem | null>(null);
  const [trackerTicketCode, setTrackerTicketCode] = useState<string | undefined>(undefined);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  useEffect(() => {
    if (!interactionNotice) return;
    const t = window.setTimeout(() => setInteractionNotice(''), 4500);
    return () => window.clearTimeout(t);
  }, [interactionNotice]);

  const handleConfirmLogout = () => {
    if (auth.currentUser) {
      void signOut(auth).catch(() => {});
    }
    setLogoutConfirmOpen(false);
    setRole('viewers');
    navigate('menu');
  };

  useEffect(() => {
    writeJsonStorage(LS_DEMO_UNITS, allUnits);
  }, [allUnits]);

  useEffect(() => {
    writeJsonStorage(LS_DEMO_MENUS, demoMenus);
  }, [demoMenus]);

  useEffect(() => {
    writeJsonStorage(LS_DEMO_COMMENTS, demoCommentsByMenu);
  }, [demoCommentsByMenu]);

  useEffect(() => {
    writeJsonStorage(LS_DEMO_REPORTS, demoReportsMap);
  }, [demoReportsMap]);

  const navigate = (nextView: AppView, ticketCode?: string) => {
    setView(nextView);
    setWebMenuOpen(false);
    if (ticketCode) setTrackerTicketCode(ticketCode);
    const pathMap: Record<AppView, string> = {
      menu: '/',
      jelajah: '/jelajah',
      kalender: '/kalender',
      lacak: '/lacak',
      profil: '/profil',
      admin: '/admin',
    };
    try {
      const qs = sppgSlug !== DEFAULT_SPPG_ID ? `?sppg=${sppgSlug}` : '';
      window.history.pushState({}, '', `${pathMap[nextView]}${qs}`);
    } catch {
      // History API may be restricted in sandboxed embeds
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const loadCloudData = useCallback(async () => {
    setLoadingMenus(true);
    setLoadError('');
    const minSkeletonDelay = new Promise((resolve) => window.setTimeout(resolve, 420));
    try {
      const [unit] = await Promise.all([fetchSppgUnitByIdOrSlug(adminSppgId), minSkeletonDelay]);
      setHasPersistedUnit(Boolean(unit));
      if (unit) {
        const fetchedMenus = await fetchMenusForSppg(unit.sppgId);
        setCloudMenus(fetchedMenus);
      } else {
        setCloudMenus([]);
      }
    } catch {
      setCloudMenus([]);
    } finally {
      setLoadingMenus(false);
    }
  }, [adminSppgId]);

  useEffect(() => {
    void loadCloudData();
  }, [loadCloudData]);

  const unitsById = useMemo(() => {
    const map: Record<string, SppgUnit> = {};
    allUnits.forEach((u) => {
      map[u.sppgId] = u;
    });
    return map;
  }, [allUnits]);

  const followedUnits = useMemo(
    () => allUnits.filter((u) => followedIds.includes(u.sppgId)),
    [allUnits, followedIds],
  );

  const primaryUnit = followedUnits[0] || allUnits[0] || FALLBACK_SPPG_UNIT;

  const followedMenus = useMemo(
    () =>
      demoMenus
        .filter((m) => followedIds.includes(m.sppgId))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [demoMenus, followedIds],
  );

  const menusForSelectedDate = useMemo(
    () => followedMenus.filter((m) => m.date === selectedDate),
    [followedMenus, selectedDate],
  );

  const toggleFollowSppg = (sppgId: string) => {
    setFollowedIds((prev) => {
      const next = prev.includes(sppgId)
        ? prev.filter((id) => id !== sppgId)
        : [...prev, sppgId];
      saveFollowedSppgIds(next);
      return next;
    });
  };

  const getCommentsForMenu = useCallback(
    (menu: MenuItem): CommentItem[] => {
      return demoCommentsByMenu[menu.id] ?? buildDemoStarterComments(menu.sppgId, menu.id);
    },
    [demoCommentsByMenu],
  );

  const applyReaction = (menu: MenuItem, reaction: ReactionType) => {
    const isPhotoReady = menu.stage === 'photo_ready' && (menu.photoUrls?.length || 0) > 0;
    if (!isPhotoReady && reaction !== 'gasabar') return;
    const prevReaction = localReactions[menu.id];
    const canUpgradeGasabarToTaste =
      isPhotoReady && prevReaction === 'gasabar' && reaction !== 'gasabar';
    if (prevReaction && !canUpgradeGasabarToTaste) return;
    saveLocalReaction(menu.id, reaction);
    setLocalReactions((prev) => ({ ...prev, [menu.id]: reaction }));
    setDemoMenus((prev) =>
      prev.map((m) =>
        m.id === menu.id
          ? {
              ...m,
              reactionCounts: {
                ...m.reactionCounts,
                [reaction]: (m.reactionCounts[reaction] || 0) + 1,
              },
            }
          : m,
      ),
    );
  };

  const handleReact = (menu: MenuItem, reaction: ReactionType) => {
    if (!verifiedUser || !verifiedUser.pinVerified) {
      setPendingAction({ type: 'react', menu, reaction });
      setActiveCommentMenuId(null);
      setVerificationOpen(true);
      return;
    }
    if (verifiedUser.sppgId !== menu.sppgId) {
      setInteractionNotice(
        `Vote terkunci: akun Anda terikat ke ${verifiedUser.schoolName} (${verifiedUser.sppgName}).`,
      );
      return;
    }
    applyReaction(menu, reaction);
  };

  const applyToggleLike = (menu: MenuItem) => {
    const currentlyLiked = Boolean(likedMenus[menu.id]);
    const nextLiked = !currentlyLiked;
    saveLikedMenu(menu.id, nextLiked);
    setLikedMenus((prev) => ({ ...prev, [menu.id]: nextLiked }));
    setDemoMenus((prev) =>
      prev.map((m) => {
        if (m.id !== menu.id) return m;
        const baseLikes =
          typeof m.likeCount === 'number'
            ? m.likeCount
            : (m.reactionCounts?.enak || 0) + (m.reactionCounts?.porsi_pas || 0);
        return {
          ...m,
          likeCount: Math.max(0, baseLikes + (nextLiked ? 1 : -1)),
        };
      }),
    );
  };

  const handleToggleLike = (menu: MenuItem) => {
    if (!verifiedUser || !verifiedUser.pinVerified) {
      setPendingAction({ type: 'like', menu });
      setVerificationOpen(true);
      return;
    }
    if (verifiedUser.sppgId !== menu.sppgId) {
      setInteractionNotice(
        `Like terkunci: akun Anda terikat ke ${verifiedUser.schoolName} (${verifiedUser.sppgName}).`,
      );
      return;
    }
    applyToggleLike(menu);
  };

  const handleToggleFavorite = (menu: MenuItem) => {
    const nextFavorited = !Boolean(favoriteMenus[menu.id]);
    saveFavoriteMenu(menu.id, nextFavorited);
    setFavoriteMenus((prev) => ({ ...prev, [menu.id]: nextFavorited }));
  };

  const openCommentDrawer = (menu: MenuItem) => {
    setActiveCommentMenuId(menu.id);
  };

  const openProtectedReport = (menu: MenuItem) => {
    if (menu.stage !== 'photo_ready') return;
    if (!verifiedUser || !verifiedUser.pinVerified) {
      setPendingAction({ type: 'report', menu });
      setVerificationOpen(true);
      return;
    }
    if (verifiedUser.sppgId !== menu.sppgId) {
      setInteractionNotice(
        `Laporan kendala hanya untuk sekolah binaan Anda (${verifiedUser.schoolName} · ${verifiedUser.sppgName}), bukan SPPG lain.`,
      );
      return;
    }
    setActiveReportMenu(menu);
  };

  const handleCompleteVerification = (profile: VerifiedUserProfile) => {
    saveVerifiedUser(profile);
    setVerifiedUser(profile);
    setVerificationOpen(false);
    if (pendingAction) {
      if (profile.sppgId !== pendingAction.menu.sppgId) {
        setInteractionNotice(
          `Akun terverifikasi untuk ${profile.schoolName} (${profile.sppgName}). Interaksi hanya dibuka untuk SPPG tersebut.`,
        );
      } else if (pendingAction.type === 'comment') {
        setActiveCommentMenuId(pendingAction.menu.id);
      } else if (pendingAction.type === 'report') {
        setActiveReportMenu(pendingAction.menu);
      } else if (pendingAction.type === 'like') {
        applyToggleLike(pendingAction.menu);
      } else if (pendingAction.type === 'react' && pendingAction.reaction) {
        applyReaction(pendingAction.menu, pendingAction.reaction);
        setActiveCommentMenuId(pendingAction.menu.id);
      }
      setPendingAction(null);
    }
  };

  const handleSubmitComment = async (
    menu: MenuItem,
    input: {
      nickname: string;
      className: string;
      content: string;
      photoUrl?: string;
      photoUploadedAt?: string;
      visibility: CommentVisibility;
    },
  ) => {
    const existing = getCommentsForMenu(menu);
    const nowIso = new Date().toISOString();
    const newItem: CommentItem = {
      id: `demo_cmt_${Date.now()}`,
      sppgId: menu.sppgId,
      menuId: menu.id,
      nickname: input.nickname,
      className: input.className,
      content: input.content,
      photoUrl: input.photoUrl,
      photoUploadedAt: input.photoUrl ? input.photoUploadedAt || nowIso : undefined,
      visibility: input.visibility,
      authorDeviceId: deviceId,
      flagCount: 0,
      flaggedByDevices: [],
      status: 'visible',
      createdAt: nowIso,
    };
    const updated = [newItem, ...existing];
    setDemoCommentsByMenu((prev) => ({ ...prev, [menu.id]: updated }));

    if (hasPersistedUnit) {
      try {
        await createComment({
          sppgId: menu.sppgId,
          menuId: menu.id,
          nickname: input.nickname,
          className: input.className,
          content: input.content,
          photoUrl: input.photoUrl,
          visibility: input.visibility,
          authorDeviceId: deviceId,
        });
      } catch {
        // Local storage state stays updated seamlessly
      }
    }
  };

  const handleFlagComment = async (menu: MenuItem, comment: CommentItem) => {
    const existing = getCommentsForMenu(menu);
    const updated = existing.map((c) => {
      if (c.id !== comment.id || c.flaggedByDevices.includes(deviceId)) return c;
      const nextCount = c.flagCount + 1;
      return {
        ...c,
        flagCount: nextCount,
        flaggedByDevices: [...c.flaggedByDevices, deviceId],
        status: (nextCount >= 3 ? 'hidden' : c.status) as 'visible' | 'hidden',
      };
    });
    setDemoCommentsByMenu((prev) => ({ ...prev, [menu.id]: updated }));
  };

  const handleSubmitReport = async (
    menu: MenuItem,
    input: {
      nickname: string;
      className: string;
      priorityLevel: IncidentPriority;
      category: IncidentCategory;
      description: string;
      photoUrl?: string;
      photoUploadedAt?: string;
    },
  ) => {
    const ticketCode = generateTicketCode();
    const nowIso = new Date().toISOString();
    const newReport: IncidentReport = {
      id: ticketCode,
      ticketCode,
      sppgId: menu.sppgId,
      menuId: menu.id,
      menuDate: menu.date,
      menuTitle: menu.title,
      nickname: input.nickname,
      className: input.className,
      priorityLevel: input.priorityLevel,
      category: input.category,
      description: input.description,
      photoUrl: input.photoUrl,
      photoUploadedAt: input.photoUrl ? input.photoUploadedAt || nowIso : undefined,
      status: 'Menunggu Dicek',
      createdAt: nowIso,
    };
    setDemoReportsMap((prev) => ({ ...prev, [ticketCode]: newReport }));

    if (hasPersistedUnit) {
      try {
        await createIncidentReport({
          sppgId: menu.sppgId,
          menuId: menu.id,
          menuDate: menu.date,
          menuTitle: menu.title,
          nickname: input.nickname,
          className: input.className,
          category: input.category,
          description: input.description,
          photoUrl: input.photoUrl,
        });
      } catch {
        // Local report saved immediately
      }
    }
    return ticketCode;
  };

  // Admin-scoped data
  const adminUnit = unitsById[adminSppgId] || allUnits[0] || FALLBACK_SPPG_UNIT;
  const adminMenus = useMemo(
    () =>
      cloudMenus.length > 0
        ? cloudMenus
        : demoMenus
            .filter((m) => m.sppgId === adminUnit.sppgId)
            .sort((a, b) => b.date.localeCompare(a.date)),
    [cloudMenus, demoMenus, adminUnit.sppgId],
  );
  const adminComments = useMemo(() => {
    const unitMenuIds = demoMenus
      .filter((m) => m.sppgId === adminUnit.sppgId)
      .map((m) => m.id);
    const list: CommentItem[] = [];
    unitMenuIds.forEach((mId) => {
      const items = demoCommentsByMenu[mId] ?? buildDemoStarterComments(adminUnit.sppgId, mId);
      list.push(...items);
    });
    return list;
  }, [demoMenus, demoCommentsByMenu, adminUnit.sppgId]);

  const allCommentsList = useMemo(() => {
    const list: CommentItem[] = [];
    demoMenus.forEach((m) => {
      const items = demoCommentsByMenu[m.id] ?? buildDemoStarterComments(m.sppgId, m.id);
      list.push(...items);
    });
    return list;
  }, [demoMenus, demoCommentsByMenu]);

  const allReportsList = useMemo(
    () =>
      Object.values(demoReportsMap).sort((a, b) =>
        String(b.createdAt || '').localeCompare(String(a.createdAt || '')),
      ),
    [demoReportsMap],
  );

  const adminReports = useMemo(
    () => allReportsList.filter((r) => r.sppgId === adminUnit.sppgId),
    [allReportsList, adminUnit.sppgId],
  );

  return (
    <div
      className={`min-h-[100dvh] w-full overflow-x-clip flex flex-col flat-canvas text-[#1B4965] pt-12 md:pt-16 ${
        isMobileDevice ? 'pb-[80px]' : 'pb-0'
      }`}
    >
      <SplashScreen
        schoolName={primaryUnit.schoolName}
        sppgName={primaryUnit.name}
        servedSchoolCount={primaryUnit.servedSchools?.length || 1}
        theme={theme}
      />

      <header className="fixed top-0 inset-x-0 z-[200] flat-nav shadow-[0_2px_10px_rgba(27,73,101,0.06)]">
        <div className="max-w-[1280px] mx-auto px-3.5 sm:px-6 h-12 md:h-16 flex items-center justify-between gap-2 sm:gap-4">
          <button
            type="button"
            onClick={() => navigate('menu')}
            aria-label="SiMBG Banjarnegara Beranda"
            className="min-h-[44px] px-0.5 flex items-center shrink-0"
          >
            <img
              src={
                theme === 'dark'
                  ? '/assets/aistudio/SiMBG_Dark_Mode_Logo__1__00511e4c.png'
                  : '/assets/aistudio/SiMBG_Rounded_Blue_Wordmark__1__048a3e25.png'
              }
              alt="SiMBG"
              width={160}
              height={54}
              className="h-9 sm:h-11 md:h-12 w-auto object-contain"
            />
          </button>

          <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-1 lg:gap-2 text-sm">
            {(
              [
                { id: 'menu', label: 'Menu Hari Ini' },
                { id: 'jelajah', label: 'Profil SPPG' },
                { id: 'kalender', label: 'Kalender' },
                { id: 'lacak', label: 'Lacak Tiket' },
              ] as const
            ).map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => navigate(item.id)}
                  className={`min-h-[44px] px-3 py-2 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-[#1B4965] text-[#1B4965] font-bold'
                      : 'border-transparent text-[#4B677B] font-medium hover:text-[#1B4965] hover:border-[#D5E1EB]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {verifiedUser && view !== 'admin' && (
              <button
                type="button"
                onClick={() => {
                  setPendingAction(null);
                  setVerificationOpen(true);
                }}
                title="Klik untuk memperbarui identitas pelapor"
                className="hidden sm:inline-flex min-h-[44px] px-3 py-1.5 bg-[#E7F6EC] border border-[#B7E4C7] text-[#166534] text-xs font-semibold items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="max-w-[120px] truncate">{verifiedUser.name}</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
              className="min-h-[44px] min-w-[44px] bg-transparent border-0 text-[#1B4965] hover:text-[#2D7DA8] active:scale-95 transition-all flex items-center justify-center shrink-0"
            >
              {theme === 'dark' ? (
                <Sun className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Moon className="w-5 h-5" aria-hidden="true" />
              )}
            </button>

            {view !== 'admin' ? (
              <button
                type="button"
                onClick={() => navigate('admin')}
                aria-label={
                  role === 'admin'
                    ? 'Masuk Panel Admin'
                    : role === 'sppg'
                      ? 'Masuk Panel SPPG'
                      : 'Masuk Mode Admin / SPPG'
                }
                title={
                  role === 'admin'
                    ? 'Panel Admin'
                    : role === 'sppg'
                      ? 'Panel SPPG'
                      : 'Masuk Admin / SPPG'
                }
                className="min-h-[44px] px-2 bg-transparent border-0 text-[#1B4965] hover:text-[#5FA8D3] active:scale-95 transition-all flex items-center justify-center gap-1.5 shrink-0"
              >
                <LogIn className="w-5 h-5" aria-hidden="true" />
                {(role === 'admin' || role === 'sppg') && (
                  <span className="hidden sm:inline text-xs font-semibold">
                    {role === 'admin' ? 'Panel Admin' : 'Panel SPPG'}
                  </span>
                )}
              </button>
            ) : role === 'viewers' ? (
              <button
                type="button"
                onClick={() => navigate('menu')}
                aria-label="Kembali ke Menu Hari Ini"
                title="Kembali ke Beranda"
                className="min-h-[44px] px-2.5 bg-transparent border-0 text-[#1B4965] hover:text-[#5FA8D3] active:scale-95 transition-all flex items-center justify-center gap-1.5 shrink-0"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                <span className="hidden sm:inline text-xs font-semibold">Kembali</span>
              </button>
            ) : (
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => navigate('menu')}
                  aria-label="Kembali lihat web publik tanpa logout"
                  title="Lihat Web Publik"
                  className="min-h-[44px] px-2.5 bg-transparent border-0 text-[#1B4965] hover:text-[#5FA8D3] active:scale-95 transition-all flex items-center justify-center gap-1.5 shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span className="hidden sm:inline text-xs font-semibold">Web Publik</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLogoutConfirmOpen(true)}
                  aria-label="Logout"
                  title="Logout"
                  className="min-h-[44px] px-2.5 bg-transparent border-0 text-[#9E1C1C] hover:text-[#C92A2A] active:scale-95 transition-all flex items-center justify-center gap-1.5 shrink-0"
                >
                  <LogOut className="w-5 h-5" aria-hidden="true" />
                  <span className="hidden sm:inline text-xs font-semibold">Logout</span>
                </button>
              </div>
            )}

            {!isMobileDevice && (
              <button
                type="button"
                onClick={() => setWebMenuOpen((prev) => !prev)}
                aria-label={webMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
                aria-expanded={webMenuOpen}
                className="md:hidden min-h-[44px] min-w-[44px] bg-transparent border-0 text-[#1B4965] hover:text-[#5FA8D3] active:scale-95 transition-all flex items-center justify-center shrink-0"
              >
                {webMenuOpen ? (
                  <X className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Menu className="w-5 h-5" aria-hidden="true" />
                )}
              </button>
            )}
          </div>
        </div>

        {!isMobileDevice && webMenuOpen && (
          <nav
            aria-label="Navigasi web ringkas"
            className="md:hidden border-t border-[#E4ECF3] bg-[#FFFFFF] px-4 py-2 flex flex-col gap-1"
          >
            {(
              [
                { id: 'menu', label: 'Menu Hari Ini' },
                { id: 'jelajah', label: 'Profil SPPG' },
                { id: 'kalender', label: 'Kalender' },
                { id: 'lacak', label: 'Lacak Tiket' },
              ] as const
            ).map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => navigate(item.id)}
                  className={`min-h-[44px] px-3 py-2 text-left text-sm transition-colors ${
                    active
                      ? 'bg-[#E6EFF6] text-[#1B4965] font-bold'
                      : 'text-[#4B677B] font-medium hover:bg-[#F5F8FB] hover:text-[#1B4965]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        )}
      </header>

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-4 sm:py-8">
        {view === 'menu' && (
          <div className="max-w-[620px] mx-auto w-full space-y-5 sm:space-y-8">
            {loadingMenus ? (
              <div className="space-y-6" aria-live="polite" aria-label="Memuat papan menu">
                <div className="space-y-3 pb-4 border-b border-[#E4ECF3]">
                  <div className="h-5 w-44 flat-shimmer" />
                  <div className="grid grid-cols-7 gap-2">
                    {[1, 2, 3, 4, 5, 6, 7].map((i) => (
                      <div key={i} className="h-14 flat-shimmer" />
                    ))}
                  </div>
                </div>
                <div className="space-y-4">
                  <div className="aspect-[4/3] w-full flat-shimmer" />
                  <div className="space-y-3">
                    <div className="h-7 w-3/4 flat-shimmer" />
                    <div className="h-4 w-5/6 flat-shimmer" />
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="h-9 flat-shimmer" />
                      <div className="h-9 flat-shimmer" />
                      <div className="h-9 flat-shimmer" />
                      <div className="h-9 flat-shimmer" />
                    </div>
                  </div>
                </div>
              </div>
            ) : loadError ? (
              <div role="alert" className="py-10 text-center space-y-4">
                <div className="w-12 h-12 bg-[#FDECEC] text-[#9E1C1C] flex items-center justify-center mx-auto">
                  <AlertTriangle className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="max-w-md mx-auto space-y-1">
                  <h2 className="text-xl font-bold text-[#1B4965] font-display">Gagal Memuat Menu</h2>
                  <p className="text-sm text-[#4B677B]">{loadError}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void loadCloudData()}
                  className="min-h-[44px] px-5 py-2.5 flat-btn-primary text-sm inline-flex items-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Coba Lagi</span>
                </button>
              </div>
            ) : followedUnits.length === 0 ? (
              <div className="py-12 text-center space-y-4 flat-slide-up">
                <Compass className="w-10 h-10 text-[#2D7DA8] mx-auto" aria-hidden="true" />
                <div className="space-y-1 max-w-md mx-auto">
                  <h2 className="text-xl font-bold text-[#1B4965] font-display">
                    Belum Ada SPPG yang Diikuti
                  </h2>
                  <p className="text-sm text-[#4B677B]">
                    Jelajahi daftar SPPG sekolah di Banjarnegara dan tandai minimal 1 unit agar jadwal menu harian tampil otomatis di sini.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('jelajah')}
                  className="min-h-[44px] px-6 py-2.5 flat-btn-primary text-sm inline-flex items-center gap-2"
                >
                  <Compass className="w-4 h-4" aria-hidden="true" />
                  <span>Buka Profil SPPG</span>
                </button>
              </div>
            ) : (
              <div className="space-y-8">
                <CalendarArchive
                  menus={followedMenus}
                  selectedDate={selectedDate}
                  onSelectDate={setSelectedDate}
                  compactStripOnly
                />

                {menusForSelectedDate.length === 0 ? (
                  <div className="py-10 text-center space-y-3 flat-slide-up">
                    <CalendarDays className="w-8 h-8 text-[#2D7DA8] mx-auto" aria-hidden="true" />
                    <p className="text-base font-bold text-[#1B4965]">
                      Belum ada menu untuk tanggal {selectedDate} pada SPPG yang diikuti
                    </p>
                    <p className="text-sm text-[#4B677B]">
                      Pilih tanggal lain di kalender strip di atas atau tambah SPPG lain dari Profil SPPG.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => navigate('kalender')}
                        className="min-h-[44px] px-4 py-2 flat-btn-outline text-xs"
                      >
                        Lihat Arsip Kalender
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('jelajah')}
                        className="min-h-[44px] px-4 py-2 flat-btn-primary text-xs"
                      >
                        Buka Profil SPPG
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-8">
                    <div className="divide-y divide-[#E4ECF3]">
                      {menusForSelectedDate.map((menuItem) => {
                        const unit = unitsById[menuItem.sppgId] || FALLBACK_SPPG_UNIT;
                        const menuComments = getCommentsForMenu(menuItem);
                        const visibleCommentCount = menuComments.filter(
                          (c) =>
                            c.status === 'visible' &&
                            (c.visibility !== 'sppg_only' || c.authorDeviceId === deviceId),
                        ).length;

                        return (
                          <div key={menuItem.id} className="py-8 first:pt-0 last:pb-0">
                            <MenuCard
                              menu={menuItem}
                              sppgUnit={unit}
                              isLiked={Boolean(likedMenus[menuItem.id])}
                              likeCount={menuItem.likeCount}
                              isFavorited={Boolean(favoriteMenus[menuItem.id])}
                              commentCount={visibleCommentCount}
                              onToggleLike={() => handleToggleLike(menuItem)}
                              onToggleFavorite={() => handleToggleFavorite(menuItem)}
                              onOpenCommentModal={() => openCommentDrawer(menuItem)}
                              onOpenReportModal={() => openProtectedReport(menuItem)}
                            />

                            <CommentsPanel
                              menuId={menuItem.id}
                              menuTitle={menuItem.title}
                              sppgUnit={unit}
                              comments={menuComments}
                              loading={false}
                              deviceId={deviceId}
                              verifiedUser={verifiedUser}
                              onRequestVerification={() => {
                                setPendingAction({ type: 'comment', menu: menuItem });
                                setActiveCommentMenuId(null);
                                setVerificationOpen(true);
                              }}
                              modalOpen={activeCommentMenuId === menuItem.id}
                              onCloseModal={() => setActiveCommentMenuId(null)}
                              isPhotoReady={
                                menuItem.stage === 'photo_ready' &&
                                (menuItem.photoUrls?.length || 0) > 0
                              }
                              reactionCounts={menuItem.reactionCounts}
                              userReaction={(localReactions[menuItem.id] as ReactionType) || null}
                              onReact={(reaction) => handleReact(menuItem, reaction)}
                              onSubmitComment={(input) => handleSubmitComment(menuItem, input)}
                              onFlagComment={(comment) => handleFlagComment(menuItem, comment)}
                            />
                          </div>
                        );
                      })}
                    </div>

                    <div className="pt-4 border-t border-[#E4ECF3] flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs sm:text-sm text-[#4B677B]">
                        <strong className="text-[#1B4965]">Sudah mengirim laporan kendala?</strong> Pantau status penanganan SPPG lewat Kode Tiket.
                      </p>
                      <button
                        type="button"
                        onClick={() => navigate('lacak')}
                        className="min-h-[44px] px-4 py-2 flat-btn-outline text-xs inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <span>Lacak Tiket</span>
                        <ChevronRight className="w-4 h-4 text-[#1B4965]" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {view === 'jelajah' && (
          <ExploreSppgView
            units={allUnits}
            menus={demoMenus}
            followedIds={followedIds}
            onToggleFollow={toggleFollowSppg}
            onOpenFollowedFeed={() => navigate('menu')}
          />
        )}

        {view === 'kalender' && (
          <CalendarArchive
            menus={followedMenus.length > 0 ? followedMenus : demoMenus}
            selectedDate={selectedDate}
            onSelectDate={(date) => {
              setSelectedDate(date);
              navigate('menu');
            }}
          />
        )}

        {view === 'lacak' && (
          <TicketTracker
            initialTicketCode={trackerTicketCode}
            demoReports={allReportsList}
          />
        )}

        {view === 'profil' && (
          <div className="max-w-lg mx-auto w-full space-y-5 flat-slide-up">
            <div className="flat-card p-5 sm:p-6 space-y-4">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#E4ECF3]">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 ${
                      verifiedUser
                        ? 'bg-[#E7F6EC] border border-[#B7E4C7] text-[#166534]'
                        : 'bg-[#E6EFF6] text-[#1B4965]'
                    }`}
                  >
                    {verifiedUser ? (
                      <UserCheck className="w-6 h-6" aria-hidden="true" />
                    ) : (
                      <User className="w-6 h-6" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h1 className="text-lg sm:text-xl font-bold text-[#1B4965] font-display truncate">
                      {verifiedUser ? verifiedUser.name : 'Profil Pengguna'}
                    </h1>
                    <p className="text-xs text-[#4B677B] truncate">
                      {verifiedUser
                        ? `${verifiedUser.role} · ${verifiedUser.schoolOrClass}`
                        : 'Identitas pelapor belum dilengkapi di perangkat ini'}
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-[2px] bg-[#F5F8FB] border border-[#E4ECF3] text-[#1B4965] shrink-0">
                  {role === 'admin'
                    ? 'Admin'
                    : role === 'sppg'
                      ? 'SPPG'
                      : verifiedUser
                        ? verifiedUser.role
                        : 'Publik'}
                </span>
              </div>

              {verifiedUser ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div className="p-3 bg-[#F5F8FB] border border-[#E4ECF3] rounded-[2px]">
                      <p className="text-[11px] text-[#4B677B]">Sekolah &amp; SPPG Terkunci (PIN Terverifikasi)</p>
                      <p className="font-bold text-[#1B4965] mt-0.5">{verifiedUser.schoolOrClass}</p>
                      <p className="text-[11px] font-semibold text-[#166534] mt-0.5">
                        Pengelola: {verifiedUser.sppgName}
                      </p>
                    </div>
                    <div className="p-3 bg-[#F5F8FB] border border-[#E4ECF3] rounded-[2px]">
                      <p className="text-[11px] text-[#4B677B]">Kontak Aktif</p>
                      <p className="font-mono font-bold text-[#1B4965] mt-0.5 truncate">
                        {verifiedUser.contact}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPendingAction(null);
                        setVerificationOpen(true);
                      }}
                      className="flex-1 min-h-[44px] px-4 py-2 flat-btn-primary text-xs inline-flex items-center justify-center gap-1.5"
                    >
                      <UserCheck className="w-4 h-4" aria-hidden="true" />
                      <span>Ubah Profil / Pindah Sekolah</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        clearVerifiedUser();
                        setVerifiedUser(null);
                      }}
                      className="min-h-[44px] px-4 py-2 flat-btn-outline text-xs text-[#9E1C1C]"
                    >
                      Reset Profil
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-[#35607A] leading-relaxed">
                    Lengkapi nama, peran (Siswa atau Orang Tua/Wali), serta asal sekolah/kelas agar komentar dan laporan kendala dapat langsung dikirim.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingAction(null);
                      setVerificationOpen(true);
                    }}
                    className="w-full min-h-[44px] px-4 py-2.5 flat-btn-primary text-xs inline-flex items-center justify-center gap-2"
                  >
                    <UserCheck className="w-4 h-4" aria-hidden="true" />
                    <span>Lengkapi Profil Siswa / Orang Tua</span>
                  </button>
                </div>
              )}

              {(role === 'admin' || role === 'sppg') && (
                <div className="pt-3 border-t border-[#E4ECF3] flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs">
                    <p className="font-bold text-[#1B4965]">
                      Sesi aktif: {role === 'admin' ? 'Admin Kab. Banjarnegara' : adminUnit.name}
                    </p>
                    <p className="text-[11px] text-[#4B677B]">Kelola menu, komentar, atau tiket laporan.</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => navigate('admin')}
                      className="min-h-[40px] px-3 py-1.5 flat-btn-outline text-xs"
                    >
                      Buka Panel
                    </button>
                    <button
                      type="button"
                      onClick={() => setLogoutConfirmOpen(true)}
                      className="min-h-[40px] px-3 py-1.5 bg-transparent border-0 text-xs font-semibold text-[#9E1C1C]"
                    >
                      Logout
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="flat-card p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#1B4965] font-display">
                    SPPG yang Diikuti ({followedUnits.length})
                  </h2>
                  <p className="text-[11px] text-[#4B677B]">
                    Menu harian dari unit berikut ditampilkan di halaman utama.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('jelajah')}
                  className="min-h-[40px] px-3 py-1.5 flat-btn-outline text-xs whitespace-nowrap shrink-0"
                >
                  Kelola SPPG
                </button>
              </div>

              {followedUnits.length > 0 ? (
                <div className="divide-y divide-[#E4ECF3]">
                  {followedUnits.map((unit) => (
                    <div key={unit.sppgId} className="py-2.5 first:pt-0 last:pb-0">
                      <p className="text-xs font-bold text-[#1B4965]">{unit.name}</p>
                      <p className="text-[11px] text-[#4B677B] truncate">
                        {unit.district || 'Kab. Banjarnegara'} · {unit.schoolName}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#4B677B]">Belum ada unit SPPG yang diikuti.</p>
              )}

              {getSavedTickets().length > 0 && (
                <div className="pt-3 border-t border-[#E4ECF3] space-y-2">
                  <p className="text-xs font-bold text-[#1B4965]">Tiket Laporan Tersimpan</p>
                  <div className="flex flex-wrap gap-2">
                    {getSavedTickets().map((code) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => navigate('lacak', code)}
                        className="min-h-[38px] px-3 py-1.5 flat-btn-outline font-mono text-xs font-bold"
                      >
                        {code}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {(() => {
              const savedFavoriteMenus = demoMenus.filter((m) => favoriteMenus[m.id]);
              return (
                <div className="flat-card p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-[#1B4965] font-display inline-flex items-center gap-1.5">
                        <Bookmark className="w-4 h-4 text-[#1B4965]" aria-hidden="true" />
                        <span>Menu Favorit Saya ({savedFavoriteMenus.length})</span>
                      </h2>
                      <p className="text-[11px] text-[#4B677B]">
                        Daftar menu yang kamu simpan untuk dilihat kembali.
                      </p>
                    </div>
                  </div>

                  {savedFavoriteMenus.length > 0 ? (
                    <div className="divide-y divide-[#E4ECF3]">
                      {savedFavoriteMenus.map((favMenu) => {
                        const favUnit = unitsById[favMenu.sppgId] || FALLBACK_SPPG_UNIT;
                        return (
                          <div
                            key={favMenu.id}
                            className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                if (!followedIds.includes(favMenu.sppgId)) {
                                  toggleFollowSppg(favMenu.sppgId);
                                }
                                setSelectedDate(favMenu.date);
                                navigate('menu');
                              }}
                              className="flex-1 min-w-0 text-left hover:opacity-80 transition-opacity"
                            >
                              <p className="text-xs font-bold text-[#1B4965] truncate">
                                {favMenu.title}
                              </p>
                              <p className="text-[11px] text-[#4B677B] truncate">
                                {favUnit.name} · <span className="font-mono">{favMenu.date}</span>
                              </p>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleFavorite(favMenu)}
                              aria-label={`Hapus ${favMenu.title} dari favorit`}
                              title="Hapus dari favorit"
                              className="min-h-[40px] min-w-[40px] bg-transparent border-0 text-[#1B4965] hover:text-[#9E1C1C] flex items-center justify-center shrink-0"
                            >
                              <Bookmark className="w-4 h-4 fill-current" aria-hidden="true" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-[#4B677B]">
                      Belum ada menu favorit. Ketuk ikon simpan di bawah postingan menu untuk menambahkannya ke sini.
                    </p>
                  )}
                </div>
              );
            })()}
          </div>
        )}

        {view === 'admin' && (
          <AdminDashboard
            theme={theme}
            role={role}
            onChangeRole={setRole}
            onExitToViewers={() => {
              setRole('viewers');
              navigate('menu');
            }}
            onLoginAsViewer={(profile) => {
              saveVerifiedUser(profile);
              setVerifiedUser(profile);
              setRole('viewers');
              navigate('menu');
            }}
            allUnits={allUnits}
            sppgUnit={adminUnit}
            allMenus={demoMenus}
            menus={adminMenus}
            allComments={allCommentsList}
            localComments={adminComments}
            allReports={allReportsList}
            localReports={adminReports}
            hasPersistedUnit={hasPersistedUnit}
            onSelectAdminUnit={setAdminSppgId}
            onDataChanged={loadCloudData}
            onLocalUpsertMenu={(menu) => {
              setDemoMenus((prev) => {
                const exists = prev.some((m) => m.id === menu.id);
                return exists ? prev.map((m) => (m.id === menu.id ? menu : m)) : [menu, ...prev];
              });
            }}
            onLocalDeleteMenu={(menuId) => {
              setDemoMenus((prev) => prev.filter((m) => m.id !== menuId));
            }}
            onLocalReplyComment={(commentId, replyText) => {
              setDemoCommentsByMenu((prev) => {
                const next = { ...prev };
                Object.keys(next).forEach((mId) => {
                  next[mId] = next[mId].map((c) =>
                    c.id === commentId ? { ...c, adminReplyText: replyText } : c,
                  );
                });
                return next;
              });
            }}
            onLocalToggleComment={(commentId, status) => {
              setDemoCommentsByMenu((prev) => {
                const next = { ...prev };
                Object.keys(next).forEach((mId) => {
                  next[mId] = next[mId].map((c) => (c.id === commentId ? { ...c, status } : c));
                });
                return next;
              });
            }}
            onLocalDeleteComment={(commentId) => {
              setDemoCommentsByMenu((prev) => {
                const next = { ...prev };
                Object.keys(next).forEach((mId) => {
                  next[mId] = next[mId].filter((c) => c.id !== commentId);
                });
                return next;
              });
            }}
            onLocalUpdateTicket={(ticketCode, status: IncidentStatus, adminNote: string) => {
              setDemoReportsMap((prev) => {
                const existing = prev[ticketCode];
                if (!existing) return prev;
                return {
                  ...prev,
                  [ticketCode]: {
                    ...existing,
                    status,
                    adminNote,
                    updatedAt: new Date().toISOString(),
                  },
                };
              });
            }}
            onLocalUpdateUnit={(updatedUnit) => {
              setAllUnits((prev) =>
                prev.map((u) => (u.sppgId === updatedUnit.sppgId ? updatedUnit : u)),
              );
            }}
            onLocalCreateUnit={(newUnit) => {
              setAllUnits((prev) => {
                if (prev.some((u) => u.sppgId === newUnit.sppgId)) return prev;
                return [...prev, newUnit];
              });
            }}
          />
        )}
      </main>

      <footer className="border-t border-[#D5E1EB] bg-[#FFFFFF]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-4 sm:py-5 text-xs text-[#4B677B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center justify-center sm:justify-start gap-2">
            <img
              src={
                theme === 'dark'
                  ? '/assets/aistudio/SiMBG_Dark_Mode_Logo__1__00511e4c.png'
                  : '/assets/aistudio/SiMBG_Rounded_Blue_Wordmark__1__048a3e25.png'
              }
              alt="SiMBG"
              width={100}
              height={34}
              className="h-7 w-auto object-contain"
            />
            <span aria-hidden="true">·</span>
            <span className="text-[#4B677B]">Portal MBG Kab. Banjarnegara</span>
          </div>
          <div className="hidden sm:flex flex-wrap items-center gap-5 font-medium">
            <button type="button" onClick={() => navigate('menu')} className="hover:text-[#1B4965]">
              Menu Hari Ini
            </button>
            <button type="button" onClick={() => navigate('jelajah')} className="hover:text-[#1B4965]">
              Profil SPPG
            </button>
            <button type="button" onClick={() => navigate('kalender')} className="hover:text-[#1B4965]">
              Kalender
            </button>
            <button type="button" onClick={() => navigate('lacak')} className="hover:text-[#1B4965]">
              Lacak Tiket
            </button>
            <button type="button" onClick={() => navigate('admin')} className="hover:text-[#1B4965]">
              Admin / SPPG
            </button>
          </div>
        </div>
      </footer>

      <UserVerificationModal
        open={verificationOpen}
        actionLabel={
          pendingAction?.type === 'report'
            ? 'Melaporkan Kendala Makanan'
            : pendingAction?.type === 'comment'
              ? 'Mengirim Komentar Menu'
              : pendingAction?.type === 'react'
                ? 'Memberi Vote Penilaian Menu'
                : pendingAction?.type === 'like'
                  ? 'Menyukai Menu'
                  : 'Perbarui Identitas & Sekolah'
        }
        units={allUnits}
        defaultSppgId={pendingAction?.menu.sppgId || followedIds[0] || allUnits[0]?.sppgId}
        initialProfile={verifiedUser}
        onClose={() => {
          setVerificationOpen(false);
          setPendingAction(null);
        }}
        onVerified={handleCompleteVerification}
      />

      {interactionNotice && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-[450] max-w-sm bg-[#1B4965] text-[#FFFFFF] border border-[#2D7DA8] text-xs font-semibold px-4 py-3 flex items-start gap-2.5 shadow-[0_8px_24px_rgba(27,73,101,0.2)]"
        >
          <AlertTriangle className="w-4 h-4 text-[#FCD34D] shrink-0 mt-0.5" aria-hidden="true" />
          <span className="flex-1 leading-snug">{interactionNotice}</span>
          <button
            type="button"
            onClick={() => setInteractionNotice('')}
            aria-label="Tutup pemberitahuan"
            className="text-[#E6EFF6] hover:text-[#FFFFFF] shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {activeReportMenu && (
        <IncidentReportModal
          menu={activeReportMenu}
          open={Boolean(activeReportMenu)}
          verifiedUser={verifiedUser}
          onRequestVerification={() => {
            setPendingAction({ type: 'report', menu: activeReportMenu });
            setActiveReportMenu(null);
            setVerificationOpen(true);
          }}
          onClose={() => setActiveReportMenu(null)}
          onSubmitReport={(input) => handleSubmitReport(activeReportMenu, input)}
          onGoToTracker={(code) => navigate('lacak', code)}
        />
      )}

      {logoutConfirmOpen && (
        <div
          className="fixed inset-0 z-[500] bg-[#1B4965]/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-confirm-title"
          onClick={() => setLogoutConfirmOpen(false)}
        >
          <div
            className="w-full max-w-sm flat-card p-5 sm:p-6 space-y-4 flat-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 bg-[#FDECEC] border border-[#F5B7B1] flex items-center justify-center shrink-0">
                  <LogOut className="w-4 h-4 text-[#9E1C1C]" aria-hidden="true" />
                </div>
                <div>
                  <h2 id="logout-confirm-title" className="text-base font-bold text-[#1B4965] font-display">
                    Yakin ingin keluar?
                  </h2>
                  <p className="text-[11px] font-medium text-[#4B677B]">
                    Sesi aktif: {role === 'admin' ? 'Admin Kab. Banjarnegara' : adminUnit.name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLogoutConfirmOpen(false)}
                aria-label="Tutup dialog logout"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#4B677B] hover:text-[#1B4965]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <p className="text-xs text-[#4B677B] leading-relaxed">
              Kalau hanya ingin melihat tampilan siswa/umum tanpa keluar akun, pilih{' '}
              <strong className="text-[#1B4965]">Lihat Web Publik</strong>.
            </p>

            <div className="flex flex-col sm:flex-row sm:justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setLogoutConfirmOpen(false);
                  navigate('menu');
                }}
                className="min-h-[42px] px-3.5 py-2 flat-btn-outline text-xs font-semibold text-[#1B4965]"
              >
                Lihat Web Publik
              </button>
              <button
                type="button"
                onClick={() => setLogoutConfirmOpen(false)}
                className="min-h-[42px] px-3.5 py-2 bg-[#F5F8FB] border border-[#D5E1EB] text-xs font-semibold text-[#1B4965] hover:bg-[#E6EFF6]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmLogout}
                className="min-h-[42px] px-4 py-2 bg-[#C92A2A] hover:bg-[#AD2020] text-[#FFFFFF] text-xs font-semibold transition-colors"
              >
                Ya, Logout
              </button>
            </div>
          </div>
        </div>
      )}

      {isMobileDevice && (
        <nav
          aria-label="Navigasi seluler"
          className="md:hidden fixed bottom-0 inset-x-0 z-[200] pb-safe bg-[#FFFFFF] border-t border-[#D5E1EB] shadow-[0_-4px_14px_rgba(27,73,101,0.08)] grid grid-cols-5 items-stretch"
        >
          {(
            [
              { id: 'menu', label: 'Menu', icon: Utensils },
              { id: 'jelajah', label: 'SPPG', icon: Compass },
              { id: 'kalender', label: 'Kalender', icon: CalendarDays },
              { id: 'lacak', label: 'Tiket', icon: Search },
              { id: 'profil', label: 'Profil', icon: User },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = view === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => navigate(tab.id)}
                className={`h-[58px] min-h-[44px] px-1 flex flex-col items-center justify-center gap-1 transition-colors border-t-2 active:scale-95 ${
                  active
                    ? 'border-[#1B4965] text-[#1B4965] font-bold bg-[#E6EFF6]/60'
                    : 'border-transparent text-[#4B677B] hover:text-[#1B4965]'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span className="text-[11px] leading-none font-medium tracking-tight whitespace-nowrap">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SiMBGApp />
    </ErrorBoundary>
  );
}
