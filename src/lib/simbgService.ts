import { handleFirestoreError, OperationType } from './firebase';
import {
  buildSetWrite,
  buildTransformWrite,
  buildUpdateWrite,
  fsCommit,
  fsDeleteDoc,
  fsGetDoc,
  fsRunQuery,
} from './firestoreRest';
import type {
  CommentItem,
  CommentVisibility,
  IncidentCategory,
  IncidentReport,
  IncidentStatus,
  MenuItem,
  ReactionType,
  SppgUnit,
} from '../types/simbg';
import { generateTicketCode, shiftDateStr, getTodayDateStr } from './utils';

export const DEFAULT_SPPG_ID = 'smkn-1-bawang';

export const DEMO_SPPG_UNITS: SppgUnit[] = [
  {
    sppgId: 'smkn-1-bawang',
    slug: 'smkn-1-bawang',
    name: 'SPPG Pucang 2',
    schoolName: 'SMK Negeri 1 Bawang Banjarnegara',
    servedSchools: [
      'SMK Negeri 1 Bawang Banjarnegara',
      'SMP Negeri 2 Bawang',
      'SD Negeri 1 Pucang',
      'SD Negeri 2 Pucang',
    ],
    district: 'Kec. Bawang',
    address: 'Jl. Raya Pucang No. 132, Kec. Bawang, Kab. Banjarnegara',
    verificationStatus: 'verified',
    picName: 'Budi Hartono',
    picContact: '0812-2654-1102',
    verifiedBy: 'Admin Kab. Banjarnegara',
    verifiedAt: '2026-02-01T08:00:00.000Z',
    requireClassPin: true,
    schoolAccessCode: 'BWG01',
    blacklistWords: ['kasar', 'basi bohong', 'hoax'],
  },
  {
    sppgId: 'smpn-1-banjarnegara',
    slug: 'smpn-1-banjarnegara',
    name: 'SPPG Kutabanjarnegara 01',
    schoolName: 'SMP Negeri 1 Banjarnegara',
    servedSchools: [
      'SMP Negeri 1 Banjarnegara',
      'SD Negeri 1 Kutabanjarnegara',
      'SD Negeri 4 Kutabanjarnegara',
    ],
    district: 'Kec. Banjarnegara',
    address: 'Jl. Dipayuda No. 9, Kel. Kutabanjarnegara, Kec. Banjarnegara, Kab. Banjarnegara',
    verificationStatus: 'verified',
    picName: 'Siti Rahmawati',
    picContact: '0813-9120-3341',
    verifiedBy: 'Admin Kab. Banjarnegara',
    verifiedAt: '2026-02-01T08:15:00.000Z',
    requireClassPin: true,
    schoolAccessCode: 'KTB01',
    blacklistWords: ['kasar', 'hoax', 'spam'],
  },
  {
    sppgId: 'sman-1-bawang',
    slug: 'sman-1-bawang',
    name: 'SPPG Mantrianom 03',
    schoolName: 'SMA Negeri 1 Bawang',
    servedSchools: [
      'SMA Negeri 1 Bawang',
      'SMP Negeri 1 Bawang',
      'SD Negeri 1 Mantrianom',
    ],
    district: 'Kec. Bawang',
    address: 'Jl. Raya Mantrianom Km. 5, Kec. Bawang, Kab. Banjarnegara',
    verificationStatus: 'verified',
    picName: 'Agus Prasetyo',
    picContact: '0852-2701-4490',
    verifiedBy: 'Admin Kab. Banjarnegara',
    verifiedAt: '2026-02-02T09:00:00.000Z',
    requireClassPin: true,
    schoolAccessCode: 'MTR03',
    blacklistWords: ['kasar', 'hoax'],
  },
  {
    sppgId: 'sman-1-banjarnegara',
    slug: 'sman-1-banjarnegara',
    name: 'SPPG Semampir 02',
    schoolName: 'SMA Negeri 1 Banjarnegara',
    servedSchools: [
      'SMA Negeri 1 Banjarnegara',
      'SMP Negeri 2 Banjarnegara',
      'SD Negeri 2 Semampir',
    ],
    district: 'Kec. Banjarnegara',
    address: 'Jl. Letjend Suprapto No. 93A, Kel. Semampir, Kec. Banjarnegara, Kab. Banjarnegara',
    verificationStatus: 'verified',
    picName: 'Dewi Lestari',
    picContact: '0812-8840-2190',
    verifiedBy: 'Admin Kab. Banjarnegara',
    verifiedAt: '2026-02-02T09:30:00.000Z',
    requireClassPin: true,
    schoolAccessCode: 'SMP02',
    blacklistWords: ['kasar', 'hoax', 'spam'],
  },
  {
    sppgId: 'smpn-1-purwareja-klampok',
    slug: 'smpn-1-purwareja-klampok',
    name: 'SPPG Klampok 01',
    schoolName: 'SMP Negeri 1 Purwareja Klampok',
    servedSchools: [
      'SMP Negeri 1 Purwareja Klampok',
      'SD Negeri 1 Klampok',
      'SD Negeri 2 Kalilandak',
    ],
    district: 'Kec. Purwareja Klampok',
    address: 'Jl. Raya Klampok No. 48, Kec. Purwareja Klampok, Kab. Banjarnegara',
    verificationStatus: 'verified',
    picName: 'Hendra Wijaya',
    picContact: '0856-4712-9032',
    verifiedBy: 'Admin Kab. Banjarnegara',
    verifiedAt: '2026-02-03T07:45:00.000Z',
    requireClassPin: true,
    schoolAccessCode: 'KLP01',
    blacklistWords: ['kasar', 'hoax'],
  },
  {
    sppgId: 'sman-1-purwareja-klampok',
    slug: 'sman-1-purwareja-klampok',
    name: 'SPPG Purwareja 02',
    schoolName: 'SMA Negeri 1 Purwareja Klampok',
    servedSchools: [
      'SMA Negeri 1 Purwareja Klampok',
      'SMP Negeri 2 Purwareja Klampok',
      'SD Negeri 1 Purwareja',
    ],
    district: 'Kec. Purwareja Klampok',
    address: 'Jl. Raya Purwareja No. 112, Kec. Purwareja Klampok, Kab. Banjarnegara',
    verificationStatus: 'verified',
    picName: 'Rina Kusumawati',
    picContact: '0857-2614-7721',
    verifiedBy: 'Admin Kab. Banjarnegara',
    verifiedAt: '2026-02-03T08:30:00.000Z',
    requireClassPin: true,
    schoolAccessCode: 'PRW02',
    blacklistWords: ['kasar', 'hoax'],
  },
  {
    sppgId: 'smkn-1-wanayasa',
    slug: 'smkn-1-wanayasa',
    name: 'SPPG Wanayasa 01',
    schoolName: 'SMK Negeri 1 Wanayasa',
    servedSchools: [
      'SMK Negeri 1 Wanayasa',
      'SMP Negeri 1 Wanayasa',
      'SD Negeri 1 Wanayasa',
    ],
    district: 'Kec. Wanayasa',
    address: 'Jl. Raya Wanayasa-Karangkobar Km. 1, Kec. Wanayasa, Kab. Banjarnegara',
    verificationStatus: 'pending',
    picName: 'Dwi Santoso',
    picContact: '0813-2745-8810',
    requireClassPin: true,
    schoolAccessCode: 'WNY01',
    blacklistWords: ['kasar', 'hoax'],
  },
  {
    sppgId: 'smpn-1-mandiraja',
    slug: 'smpn-1-mandiraja',
    name: 'SPPG Mandiraja Kulon 01',
    schoolName: 'SMP Negeri 1 Mandiraja',
    servedSchools: [
      'SMP Negeri 1 Mandiraja',
      'SD Negeri 1 Mandiraja Kulon',
      'SD Negeri 2 Mandiraja Wetan',
      'SD Negeri 1 Purwasaba',
    ],
    district: 'Kec. Mandiraja',
    address: 'Jl. Raya Mandiraja No. 28, Kec. Mandiraja, Kab. Banjarnegara',
    verificationStatus: 'verified',
    picName: 'Slamet Riyadi',
    picContact: '0813-2845-1904',
    verifiedBy: 'Admin Kab. Banjarnegara',
    verifiedAt: '2026-02-04T08:00:00.000Z',
    requireClassPin: true,
    schoolAccessCode: 'MDR01',
    blacklistWords: ['kasar', 'hoax'],
  },
  {
    sppgId: 'smpn-1-purwanegara',
    slug: 'smpn-1-purwanegara',
    name: 'SPPG Purwanegara 01',
    schoolName: 'SMP Negeri 1 Purwanegara',
    servedSchools: [
      'SMP Negeri 1 Purwanegara',
      'SMA Negeri 1 Purwanegara',
      'SD Negeri 1 Purwanegara',
    ],
    district: 'Kec. Purwanegara',
    address: 'Jl. Raya Purwanegara Km. 12, Kec. Purwanegara, Kab. Banjarnegara',
    verificationStatus: 'verified',
    picName: 'Teguh Santosa',
    picContact: '0812-2790-4412',
    verifiedBy: 'Admin Kab. Banjarnegara',
    verifiedAt: '2026-02-04T09:10:00.000Z',
    requireClassPin: true,
    schoolAccessCode: 'PWG01',
    blacklistWords: ['kasar', 'hoax'],
  },
  {
    sppgId: 'smpn-1-sigaluh',
    slug: 'smpn-1-sigaluh',
    name: 'SPPG Sigaluh 01',
    schoolName: 'SMP Negeri 1 Sigaluh',
    servedSchools: [
      'SMP Negeri 1 Sigaluh',
      'SMA Negeri 1 Sigaluh',
      'SD Negeri 1 Sigaluh',
    ],
    district: 'Kec. Sigaluh',
    address: 'Jl. Raya Sigaluh Km. 8, Kec. Sigaluh, Kab. Banjarnegara',
    verificationStatus: 'verified',
    picName: 'Nurul Hidayah',
    picContact: '0852-9104-6635',
    verifiedBy: 'Admin Kab. Banjarnegara',
    verifiedAt: '2026-02-05T08:20:00.000Z',
    requireClassPin: true,
    schoolAccessCode: 'SGL01',
    blacklistWords: ['kasar', 'hoax'],
  },
  {
    sppgId: 'sman-1-karangkobar',
    slug: 'sman-1-karangkobar',
    name: 'SPPG Karangkobar 01',
    schoolName: 'SMA Negeri 1 Karangkobar',
    servedSchools: [
      'SMA Negeri 1 Karangkobar',
      'SMP Negeri 1 Karangkobar',
      'SD Negeri 1 Leksana',
    ],
    district: 'Kec. Karangkobar',
    address: 'Jl. Raya Karangkobar No. 45, Kec. Karangkobar, Kab. Banjarnegara',
    verificationStatus: 'verified',
    picName: 'Ahmad Fauzan',
    picContact: '0813-9034-5581',
    verifiedBy: 'Admin Kab. Banjarnegara',
    verifiedAt: '2026-02-05T09:00:00.000Z',
    requireClassPin: true,
    schoolAccessCode: 'KRK01',
    blacklistWords: ['kasar', 'hoax'],
  },
  {
    sppgId: 'smkn-1-punggelan',
    slug: 'smkn-1-punggelan',
    name: 'SPPG Punggelan 01',
    schoolName: 'SMK Negeri 1 Punggelan',
    servedSchools: [
      'SMK Negeri 1 Punggelan',
      'SMP Negeri 1 Punggelan',
      'SD Negeri 1 Punggelan',
    ],
    district: 'Kec. Punggelan',
    address: 'Jl. Pasar Punggelan No. 17, Kec. Punggelan, Kab. Banjarnegara',
    verificationStatus: 'verified',
    picName: 'Wahyudi',
    picContact: '0856-4088-2319',
    verifiedBy: 'Admin Kab. Banjarnegara',
    verifiedAt: '2026-02-06T08:00:00.000Z',
    requireClassPin: true,
    schoolAccessCode: 'PGL01',
    blacklistWords: ['kasar', 'hoax'],
  },
  {
    sppgId: 'smpn-1-rakit',
    slug: 'smpn-1-rakit',
    name: 'SPPG Rakit 01',
    schoolName: 'SMP Negeri 1 Rakit',
    servedSchools: [
      'SMP Negeri 1 Rakit',
      'SD Negeri 1 Rakit',
      'SD Negeri 2 Adipasir',
    ],
    district: 'Kec. Rakit',
    address: 'Jl. Raya Rakit No. 34, Kec. Rakit, Kab. Banjarnegara',
    verificationStatus: 'verified',
    picName: 'Endang Sulistiyowati',
    picContact: '0812-2589-7103',
    verifiedBy: 'Admin Kab. Banjarnegara',
    verifiedAt: '2026-02-06T08:45:00.000Z',
    requireClassPin: true,
    schoolAccessCode: 'RKT01',
    blacklistWords: ['kasar', 'hoax'],
  },
  {
    sppgId: 'smpn-1-banjarmangu',
    slug: 'smpn-1-banjarmangu',
    name: 'SPPG Banjarmangu 01',
    schoolName: 'SMP Negeri 1 Banjarmangu',
    servedSchools: [
      'SMP Negeri 1 Banjarmangu',
      'SD Negeri 1 Banjarmangu',
      'SD Negeri 1 Kalilunjar',
    ],
    district: 'Kec. Banjarmangu',
    address: 'Jl. Raya Banjarmangu Km. 6, Kec. Banjarmangu, Kab. Banjarnegara',
    verificationStatus: 'verified',
    picName: 'Yusuf Kurniawan',
    picContact: '0853-2711-8840',
    verifiedBy: 'Admin Kab. Banjarnegara',
    verifiedAt: '2026-02-07T08:15:00.000Z',
    requireClassPin: true,
    schoolAccessCode: 'BJM01',
    blacklistWords: ['kasar', 'hoax'],
  },
  {
    sppgId: 'smpn-1-madukara',
    slug: 'smpn-1-madukara',
    name: 'SPPG Madukara 01',
    schoolName: 'SMP Negeri 1 Madukara',
    servedSchools: [
      'SMP Negeri 1 Madukara',
      'SD Negeri 1 Madukara',
      'SD Negeri 1 Kutayasa',
    ],
    district: 'Kec. Madukara',
    address: 'Jl. Raya Madukara No. 21, Kec. Madukara, Kab. Banjarnegara',
    verificationStatus: 'verified',
    picName: 'Ratna Dewi',
    picContact: '0819-0345-6128',
    verifiedBy: 'Admin Kab. Banjarnegara',
    verifiedAt: '2026-02-07T09:00:00.000Z',
    requireClassPin: true,
    schoolAccessCode: 'MDK01',
    blacklistWords: ['kasar', 'hoax'],
  },
  {
    sppgId: 'sman-1-batur',
    slug: 'sman-1-batur',
    name: 'SPPG Batur 01',
    schoolName: 'SMA Negeri 1 Batur',
    servedSchools: [
      'SMA Negeri 1 Batur',
      'SMP Negeri 1 Batur',
      'SD Negeri 1 Batur',
    ],
    district: 'Kec. Batur',
    address: 'Jl. Raya Batur No. 64, Kec. Batur, Kab. Banjarnegara',
    verificationStatus: 'pending',
    picName: 'Eko Purnomo',
    picContact: '0852-2678-9045',
    requireClassPin: true,
    schoolAccessCode: 'BTR01',
    blacklistWords: ['kasar', 'hoax'],
  },
  {
    sppgId: 'smpn-1-susukan',
    slug: 'smpn-1-susukan',
    name: 'SPPG Susukan 01',
    schoolName: 'SMP Negeri 1 Susukan',
    servedSchools: [
      'SMP Negeri 1 Susukan',
      'SD Negeri 1 Susukan',
      'SD Negeri 1 Kemranggon',
    ],
    district: 'Kec. Susukan',
    address: 'Jl. Raya Susukan No. 19, Kec. Susukan, Kab. Banjarnegara',
    verificationStatus: 'verified',
    picName: 'Lilis Suryani',
    picContact: '0813-2901-7452',
    verifiedBy: 'Admin Kab. Banjarnegara',
    verifiedAt: '2026-02-08T08:00:00.000Z',
    requireClassPin: true,
    schoolAccessCode: 'SSK01',
    blacklistWords: ['kasar', 'hoax'],
  },
  {
    sppgId: 'smpn-1-pagentan',
    slug: 'smpn-1-pagentan',
    name: 'SPPG Pagentan 01',
    schoolName: 'SMP Negeri 1 Pagentan',
    servedSchools: [
      'SMP Negeri 1 Pagentan',
      'SD Negeri 1 Pagentan',
      'SD Negeri 1 Kasmaran',
    ],
    district: 'Kec. Pagentan',
    address: 'Jl. Raya Pagentan Km. 3, Kec. Pagentan, Kab. Banjarnegara',
    verificationStatus: 'verified',
    picName: 'Heri Susanto',
    picContact: '0857-4209-3186',
    verifiedBy: 'Admin Kab. Banjarnegara',
    verifiedAt: '2026-02-08T08:40:00.000Z',
    requireClassPin: true,
    schoolAccessCode: 'PGT01',
    blacklistWords: ['kasar', 'hoax'],
  },
];

export const FALLBACK_SPPG_UNIT: SppgUnit = DEMO_SPPG_UNITS[0];

function toEpochMs(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'string' || typeof ts === 'number') {
    const ms = new Date(ts).getTime();
    return Number.isNaN(ms) ? 0 : ms;
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return Number((ts as { seconds: number }).seconds) * 1000;
  }
  return 0;
}

export function buildDemoStarterMenus(sppgId: string): Omit<MenuItem, 'createdAt' | 'updatedAt'>[] {
  const today = getTodayDateStr();
  const yesterday = shiftDateStr(today, -1);
  const twoDaysAgo = shiftDateStr(today, -2);
  const tomorrow = shiftDateStr(today, 1);
  const tsToday0935 = `${today}T02:35:00.000Z`;
  const tsToday0945 = `${today}T02:45:00.000Z`;
  const tsToday0950 = `${today}T02:50:00.000Z`;
  const tsYesterday0940 = `${yesterday}T02:40:00.000Z`;
  const tsTwoDaysAgo0930 = `${twoDaysAgo}T02:30:00.000Z`;

  if (sppgId === 'smpn-1-banjarnegara') {
    return [
      {
        id: `${sppgId}_${today}`,
        sppgId,
        date: today,
        title: 'Paket Telur Balado Ringan & Sayur Sop',
        components: ['Nasi Putih', 'Telur Balado Tidak Pedas', 'Sayur Sop Segar', 'Tahu Goreng', 'Jeruk Kupas'],
        calories: 590,
        proteinGrams: 24,
        allergens: ['Telur', 'Kedelai'],
        stage: 'photo_ready',
        photoUrls: ['/src/assets/images/menu_telur_balado_1797052236330.jpg'],
        photoUploadedAt: tsToday0935,
        photoTimestamps: [tsToday0935],
        notes: 'Sambal balado diolah dengan tomat segar tanpa cabai rawit untuk siswa SMP di Banjarnegara.',
        reactionCounts: { gasabar: 14, enak: 31, porsi_pas: 25, kurang_pas: 2 },
      },
      {
        id: `${sppgId}_${tomorrow}`,
        sppgId,
        date: tomorrow,
        title: 'Paket Ayam Panggang Madu & Capcay Segar',
        components: ['Nasi Putih', 'Ayam Panggang Madu', 'Capcay Wortel Brokoli', 'Tempe Mendoan Hangat', 'Pisang Raja'],
        calories: 635,
        proteinGrams: 28,
        allergens: ['Kedelai'],
        stage: 'scheduled',
        photoUrls: [],
        notes: 'Jadwal dirilis awal oleh SPPG Kutabanjarnegara 01. Foto asli menyusul saat pengemasan.',
        reactionCounts: { gasabar: 19, enak: 0, porsi_pas: 0, kurang_pas: 0 },
      },
    ];
  }

  if (sppgId === 'sman-1-bawang') {
    return [
      {
        id: `${sppgId}_${today}`,
        sppgId,
        date: today,
        title: 'Paket Bola Daging Saus Tomat & Sup Jagung',
        components: ['Nasi Putih', 'Bola Daging Sapi', 'Sup Jagung Wortel', 'Tempe Bacem', 'Jeruk Manis'],
        calories: 665,
        proteinGrams: 31,
        allergens: ['Kedelai', 'Gandum'],
        stage: 'scheduled',
        photoUrls: [],
        notes: 'Sedang proses pemasakan di dapur SPPG Mantrianom 03. Foto asli diunggah pukul 10.00 WIB.',
        reactionCounts: { gasabar: 26, enak: 0, porsi_pas: 0, kurang_pas: 0 },
      },
      {
        id: `${sppgId}_${yesterday}`,
        sppgId,
        date: yesterday,
        title: 'Paket Ikan Fillet Bumbu Kuning & Bayam',
        components: ['Nasi Putih', 'Ikan Fillet Bumbu Kuning', 'Tumis Bayam Jagung', 'Tempe Goreng', 'Pepaya Potong'],
        calories: 615,
        proteinGrams: 28,
        allergens: ['Ikan', 'Kedelai'],
        stage: 'photo_ready',
        photoUrls: ['/src/assets/images/menu_ikan_kuning_1797052235304.jpg'],
        photoUploadedAt: tsYesterday0940,
        photoTimestamps: [tsYesterday0940],
        notes: 'Ikan tanpa duri dan bumbu kunyit tidak pedas.',
        reactionCounts: { gasabar: 12, enak: 35, porsi_pas: 22, kurang_pas: 4 },
      },
    ];
  }

  if (sppgId === 'sman-1-banjarnegara') {
    return [
      {
        id: `${sppgId}_${today}`,
        sppgId,
        date: today,
        title: 'Paket Ikan Fillet Bumbu Kuning & Tumis Bayam',
        components: ['Nasi Putih', 'Ikan Fillet Bumbu Kuning', 'Tumis Bayam Jagung', 'Tempe Goreng', 'Pepaya Potong'],
        calories: 620,
        proteinGrams: 28,
        allergens: ['Ikan', 'Kedelai'],
        stage: 'photo_ready',
        photoUrls: ['/src/assets/images/menu_ikan_kuning_1797052235304.jpg'],
        photoUploadedAt: tsToday0945,
        photoTimestamps: [tsToday0945],
        notes: 'Distribusi SPPG Semampir 02 untuk kelas X–XII SMAN 1 Banjarnegara selesai pukul 09.45 WIB.',
        reactionCounts: { gasabar: 16, enak: 38, porsi_pas: 29, kurang_pas: 2 },
      },
      {
        id: `${sppgId}_${tomorrow}`,
        sppgId,
        date: tomorrow,
        title: 'Paket Ayam Teriyaki & Capcay Brokoli',
        components: ['Nasi Putih', 'Ayam Teriyaki', 'Capcay Brokoli Wortel', 'Tahu Kukus', 'Pisang Ambon'],
        calories: 645,
        proteinGrams: 30,
        allergens: ['Kedelai', 'Wijen'],
        stage: 'scheduled',
        photoUrls: [],
        notes: 'Jadwal dirilis SPPG Semampir 02. Foto ompreng asli menyusul saat distribusi.',
        reactionCounts: { gasabar: 21, enak: 0, porsi_pas: 0, kurang_pas: 0 },
      },
    ];
  }

  if (sppgId === 'smpn-1-purwareja-klampok') {
    return [
      {
        id: `${sppgId}_${today}`,
        sppgId,
        date: today,
        title: 'Paket Ayam Teriyaki & Tempe Mendoan',
        components: ['Nasi Putih', 'Ayam Teriyaki Wijen', 'Tumis Buncis Wortel', 'Tempe Mendoan', 'Pisang Ambon'],
        calories: 635,
        proteinGrams: 28,
        allergens: ['Kedelai', 'Wijen'],
        stage: 'photo_ready',
        photoUrls: ['/src/assets/images/menu_ayam_teriyaki_1797052233456.jpg'],
        photoUploadedAt: tsToday0945,
        photoTimestamps: [tsToday0945],
        notes: 'Sayuran segar dipasok petani lokal Purwareja Klampok, disajikan hangat dalam ompreng 4 sekat.',
        reactionCounts: { gasabar: 11, enak: 27, porsi_pas: 24, kurang_pas: 1 },
      },
      {
        id: `${sppgId}_${yesterday}`,
        sppgId,
        date: yesterday,
        title: 'Paket Telur Balado Tomat & Sayur Sop',
        components: ['Nasi Putih', 'Telur Balado Tomat', 'Sayur Sop Wortel Kentang', 'Tahu Goreng', 'Jeruk Manis'],
        calories: 585,
        proteinGrams: 23,
        allergens: ['Telur', 'Kedelai'],
        stage: 'photo_ready',
        photoUrls: ['/src/assets/images/menu_telur_balado_1797052236330.jpg'],
        photoUploadedAt: tsYesterday0940,
        photoTimestamps: [tsYesterday0940],
        notes: 'Porsi disesuaikan standar kecukupan gizi siswa SMP Banjarnegara.',
        reactionCounts: { gasabar: 8, enak: 22, porsi_pas: 19, kurang_pas: 2 },
      },
    ];
  }

  if (sppgId === 'smkn-1-wanayasa') {
    return [
      {
        id: `${sppgId}_${today}`,
        sppgId,
        date: today,
        title: 'Paket Sup Ayam Sayuran Dataran Tinggi & Perkedel Kentang',
        components: ['Nasi Putih', 'Ayam Suwir Bumbu Gurih', 'Sup Wortel Kentang Wanayasa', 'Tempe Bacem', 'Pisang Ambon'],
        calories: 650,
        proteinGrams: 27,
        allergens: ['Kedelai', 'Telur'],
        stage: 'scheduled',
        photoUrls: [],
        notes: 'Sayuran wortel & kentang segar dari petani Wanayasa. Foto asli diunggah pukul 10.15 WIB.',
        reactionCounts: { gasabar: 23, enak: 0, porsi_pas: 0, kurang_pas: 0 },
      },
      {
        id: `${sppgId}_${yesterday}`,
        sppgId,
        date: yesterday,
        title: 'Paket Telur Balado Ringan & Sayur Sop Hangat',
        components: ['Nasi Putih', 'Telur Balado Ringan', 'Sayur Sop Hangat', 'Tahu Goreng', 'Jeruk Kupas'],
        calories: 605,
        proteinGrams: 24,
        allergens: ['Telur', 'Kedelai'],
        stage: 'photo_ready',
        photoUrls: ['/src/assets/images/menu_telur_balado_1797052236330.jpg'],
        photoUploadedAt: tsYesterday0940,
        photoTimestamps: [tsYesterday0940],
        notes: 'Dikirim menggunakan kotak termal agar tetap hangat di kawasan pegunungan Wanayasa.',
        reactionCounts: { gasabar: 10, enak: 29, porsi_pas: 21, kurang_pas: 1 },
      },
    ];
  }

  const extraUnitMenuConfigs: Record<
    string,
    {
      todayMode: 'photo_ready' | 'scheduled' | 'missing';
      todayTitle: string;
      todayComponents: string[];
      todayCalories: number;
      todayProtein: number;
      todayAllergens: string[];
      todayPhoto?: string;
      todayNotes: string;
      todayReactions: { gasabar: number; enak: number; porsi_pas: number; kurang_pas: number };
      yesterdayTitle: string;
      yesterdayPhoto: string;
      yesterdayNotes: string;
    }
  > = {
    'sman-1-purwareja-klampok': {
      todayMode: 'photo_ready',
      todayTitle: 'Paket Ayam Teriyaki & Oseng Buncis Wortel',
      todayComponents: ['Nasi Putih', 'Ayam Teriyaki Wijen', 'Oseng Buncis Wortel', 'Tahu Kukus', 'Pisang Raja'],
      todayCalories: 645,
      todayProtein: 30,
      todayAllergens: ['Kedelai', 'Wijen'],
      todayPhoto: '/src/assets/images/menu_ayam_teriyaki_detail_1797052232933.jpg',
      todayNotes: 'Distribusi SPPG Purwareja 02 tiba di SMAN 1 & SMPN 2 Purwareja Klampok pukul 09.35 WIB.',
      todayReactions: { gasabar: 15, enak: 33, porsi_pas: 26, kurang_pas: 2 },
      yesterdayTitle: 'Paket Ikan Fillet Bumbu Kuning & Sayur Bayam',
      yesterdayPhoto: '/src/assets/images/menu_ikan_kuning_1797052235304.jpg',
      yesterdayNotes: 'Menu ikan tanpa duri yang disiapkan dapur SPPG Purwareja 02.',
    },
    'smpn-1-mandiraja': {
      todayMode: 'photo_ready',
      todayTitle: 'Paket Ikan Fillet Bumbu Kuning & Tumis Kangkung',
      todayComponents: ['Nasi Putih', 'Ikan Fillet Bumbu Kuning', 'Tumis Kangkung Jagung', 'Tempe Goreng', 'Jeruk Manis'],
      todayCalories: 615,
      todayProtein: 28,
      todayAllergens: ['Ikan', 'Kedelai'],
      todayPhoto: '/src/assets/images/menu_ikan_kuning_1797052235304.jpg',
      todayNotes: 'Dipasok segar oleh SPPG Mandiraja Kulon 01 untuk 4 sekolah di wilayah Mandiraja.',
      todayReactions: { gasabar: 17, enak: 36, porsi_pas: 28, kurang_pas: 1 },
      yesterdayTitle: 'Paket Ayam Teriyaki & Tumis Buncis',
      yesterdayPhoto: '/src/assets/images/menu_ayam_teriyaki_1797052233456.jpg',
      yesterdayNotes: 'Disajikan dengan standar ompreng 4 sekat SPPG Mandiraja Kulon 01.',
    },
    'smpn-1-purwanegara': {
      todayMode: 'scheduled',
      todayTitle: 'Paket Ayam Kecap Mentega & Sayur Capcay',
      todayComponents: ['Nasi Putih', 'Ayam Kecap Mentega', 'Capcay Sawi Wortel', 'Tempe Mendoan', 'Pepaya Potong'],
      todayCalories: 640,
      todayProtein: 29,
      todayAllergens: ['Kedelai'],
      todayNotes: 'Sedang tahap pengemasan di dapur SPPG Purwanegara 01. Foto ompreng menyusul pukul 10.00 WIB.',
      todayReactions: { gasabar: 20, enak: 0, porsi_pas: 0, kurang_pas: 0 },
      yesterdayTitle: 'Paket Telur Balado Tomat & Sayur Sop',
      yesterdayPhoto: '/src/assets/images/menu_telur_balado_1797052236330.jpg',
      yesterdayNotes: 'Arsip menu SPPG Purwanegara 01 untuk siswa SD, SMP, dan SMA.',
    },
    'smpn-1-sigaluh': {
      todayMode: 'photo_ready',
      todayTitle: 'Paket Telur Balado Tomat & Sayur Sop Segar',
      todayComponents: ['Nasi Putih', 'Telur Balado Tomat', 'Sayur Sop Wortel Buncis', 'Tahu Goreng', 'Pisang Ambon'],
      todayCalories: 595,
      todayProtein: 24,
      todayAllergens: ['Telur', 'Kedelai'],
      todayPhoto: '/src/assets/images/menu_telur_balado_1797052236330.jpg',
      todayNotes: 'SPPG Sigaluh 01 mengantar tepat waktu ke SMPN 1 Sigaluh, SMAN 1 Sigaluh, dan SDN 1 Sigaluh.',
      todayReactions: { gasabar: 12, enak: 28, porsi_pas: 23, kurang_pas: 2 },
      yesterdayTitle: 'Paket Ayam Teriyaki & Oseng Buncis',
      yesterdayPhoto: '/src/assets/images/menu_ayam_teriyaki_1797052233456.jpg',
      yesterdayNotes: 'Disajikan hangat oleh dapur SPPG Sigaluh 01.',
    },
    'sman-1-karangkobar': {
      todayMode: 'scheduled',
      todayTitle: 'Paket Ayam Teriyaki Hangat & Sup Kentang Wortel',
      todayComponents: ['Nasi Putih', 'Ayam Teriyaki', 'Sup Kentang Wortel', 'Tempe Bacem', 'Jeruk Kupas'],
      todayCalories: 660,
      todayProtein: 30,
      todayAllergens: ['Kedelai', 'Wijen'],
      todayNotes: 'Kentang dan sayuran segar dari dataran tinggi Karangkobar. Foto asli menyusul saat pengantaran.',
      todayReactions: { gasabar: 24, enak: 0, porsi_pas: 0, kurang_pas: 0 },
      yesterdayTitle: 'Paket Ikan Fillet Bumbu Kuning & Bayam',
      yesterdayPhoto: '/src/assets/images/menu_ikan_kuning_1797052235304.jpg',
      yesterdayNotes: 'Dikirim dalam kotak termal agar tetap hangat untuk wilayah Karangkobar.',
    },
    'smkn-1-punggelan': {
      todayMode: 'missing',
      todayTitle: '',
      todayComponents: [],
      todayCalories: 0,
      todayProtein: 0,
      todayAllergens: [],
      todayNotes: '',
      todayReactions: { gasabar: 0, enak: 0, porsi_pas: 0, kurang_pas: 0 },
      yesterdayTitle: 'Paket Ayam Teriyaki & Tumis Buncis',
      yesterdayPhoto: '/src/assets/images/menu_ayam_teriyaki_1797052233456.jpg',
      yesterdayNotes: 'Menu kemarin dari dapur SPPG Punggelan 01 untuk SMK, SMP, dan SD di Punggelan.',
    },
    'smpn-1-rakit': {
      todayMode: 'photo_ready',
      todayTitle: 'Paket Ayam Teriyaki & Tumis Buncis Jagung',
      todayComponents: ['Nasi Putih', 'Ayam Teriyaki Wijen', 'Tumis Buncis Jagung', 'Tempe Goreng', 'Pisang Raja'],
      todayCalories: 635,
      todayProtein: 28,
      todayAllergens: ['Kedelai', 'Wijen'],
      todayPhoto: '/src/assets/images/menu_ayam_teriyaki_1797052233456.jpg',
      todayNotes: 'Distribusi SPPG Rakit 01 berjalan lancar pukul 09.30 WIB ke 3 sekolah binaan.',
      todayReactions: { gasabar: 13, enak: 30, porsi_pas: 25, kurang_pas: 1 },
      yesterdayTitle: 'Paket Telur Balado Tomat & Sayur Sop',
      yesterdayPhoto: '/src/assets/images/menu_telur_balado_1797052236330.jpg',
      yesterdayNotes: 'Telur balado tidak pedas sesuai standar menu pelajar.',
    },
    'smpn-1-banjarmangu': {
      todayMode: 'photo_ready',
      todayTitle: 'Paket Ikan Fillet Bumbu Kuning & Oseng Labu Siam',
      todayComponents: ['Nasi Putih', 'Ikan Fillet Bumbu Kuning', 'Oseng Labu Siam Wortel', 'Tahu Kukus', 'Pepaya Potong'],
      todayCalories: 610,
      todayProtein: 27,
      todayAllergens: ['Ikan', 'Kedelai'],
      todayPhoto: '/src/assets/images/menu_ikan_kuning_1797052235304.jpg',
      todayNotes: 'Ikan tanpa duri diolah segar oleh tim dapur SPPG Banjarmangu 01.',
      todayReactions: { gasabar: 11, enak: 25, porsi_pas: 21, kurang_pas: 2 },
      yesterdayTitle: 'Paket Ayam Teriyaki & Sayur Buncis',
      yesterdayPhoto: '/src/assets/images/menu_ayam_teriyaki_detail_1797052232933.jpg',
      yesterdayNotes: 'Menu kemarin diantar pukul 09.40 WIB.',
    },
    'smpn-1-madukara': {
      todayMode: 'missing',
      todayTitle: '',
      todayComponents: [],
      todayCalories: 0,
      todayProtein: 0,
      todayAllergens: [],
      todayNotes: '',
      todayReactions: { gasabar: 0, enak: 0, porsi_pas: 0, kurang_pas: 0 },
      yesterdayTitle: 'Paket Telur Balado Ringan & Sayur Sop',
      yesterdayPhoto: '/src/assets/images/menu_telur_balado_1797052236330.jpg',
      yesterdayNotes: 'Arsip menu kemarin dari dapur SPPG Madukara 01.',
    },
    'sman-1-batur': {
      todayMode: 'scheduled',
      todayTitle: 'Paket Bola Daging Hangat & Sup Sayuran Dieng',
      todayComponents: ['Nasi Putih', 'Bola Daging Sapi', 'Sup Wortel Kentang Batur', 'Tempe Goreng', 'Jeruk Manis'],
      todayCalories: 670,
      todayProtein: 31,
      todayAllergens: ['Kedelai', 'Gandum'],
      todayNotes: 'Dapur SPPG Batur 01 menggunakan bahan kentang dan wortel lokal Batur. Foto diunggah pukul 10.15 WIB.',
      todayReactions: { gasabar: 22, enak: 0, porsi_pas: 0, kurang_pas: 0 },
      yesterdayTitle: 'Paket Ikan Bumbu Kuning & Tumis Bayam',
      yesterdayPhoto: '/src/assets/images/menu_ikan_kuning_1797052235304.jpg',
      yesterdayNotes: 'Dikemas dengan box termal khusus dataran tinggi Batur.',
    },
    'smpn-1-susukan': {
      todayMode: 'photo_ready',
      todayTitle: 'Paket Telur Balado Tidak Pedas & Capcay Segar',
      todayComponents: ['Nasi Putih', 'Telur Balado Tomat', 'Capcay Brokoli Wortel', 'Tempe Mendoan', 'Pisang Ambon'],
      todayCalories: 600,
      todayProtein: 25,
      todayAllergens: ['Telur', 'Kedelai'],
      todayPhoto: '/src/assets/images/menu_telur_balado_1797052236330.jpg',
      todayNotes: 'Menu SPPG Susukan 01 diantar ke SMPN 1 Susukan, SDN 1 Susukan, dan SDN 1 Kemranggon.',
      todayReactions: { gasabar: 14, enak: 29, porsi_pas: 24, kurang_pas: 1 },
      yesterdayTitle: 'Paket Ayam Teriyaki & Tumis Buncis',
      yesterdayPhoto: '/src/assets/images/menu_ayam_teriyaki_1797052233456.jpg',
      yesterdayNotes: 'Menu favorit siswa kemarin dengan potongan ayam tanpa tulang.',
    },
    'smpn-1-pagentan': {
      todayMode: 'photo_ready',
      todayTitle: 'Paket Ayam Teriyaki & Sup Wortel Kentang',
      todayComponents: ['Nasi Putih', 'Ayam Teriyaki Wijen', 'Sup Wortel Kentang', 'Tahu Goreng', 'Jeruk Kupas'],
      todayCalories: 645,
      todayProtein: 29,
      todayAllergens: ['Kedelai', 'Wijen'],
      todayPhoto: '/src/assets/images/menu_ayam_teriyaki_detail_1797052232933.jpg',
      todayNotes: 'Dapur SPPG Pagentan 01 menyajikan menu hangat dengan sayuran lokal wilayah timur Banjarnegara.',
      todayReactions: { gasabar: 15, enak: 32, porsi_pas: 26, kurang_pas: 2 },
      yesterdayTitle: 'Paket Ikan Fillet Bumbu Kuning & Bayam',
      yesterdayPhoto: '/src/assets/images/menu_ikan_kuning_1797052235304.jpg',
      yesterdayNotes: 'Menu ikan kaya omega-3 dari SPPG Pagentan 01.',
    },
  };

  const extraConfig = extraUnitMenuConfigs[sppgId];
  if (extraConfig) {
    const items: Omit<MenuItem, 'createdAt' | 'updatedAt'>[] = [];
    if (extraConfig.todayMode !== 'missing') {
      const isPhotoReady = extraConfig.todayMode === 'photo_ready' && Boolean(extraConfig.todayPhoto);
      items.push({
        id: `${sppgId}_${today}`,
        sppgId,
        date: today,
        title: extraConfig.todayTitle,
        components: extraConfig.todayComponents,
        calories: extraConfig.todayCalories,
        proteinGrams: extraConfig.todayProtein,
        allergens: extraConfig.todayAllergens,
        stage: isPhotoReady ? 'photo_ready' : 'scheduled',
        photoUrls: isPhotoReady && extraConfig.todayPhoto ? [extraConfig.todayPhoto] : [],
        ...(isPhotoReady
          ? { photoUploadedAt: tsToday0945, photoTimestamps: [tsToday0945] }
          : {}),
        notes: extraConfig.todayNotes,
        reactionCounts: extraConfig.todayReactions,
      });
    }
    items.push({
      id: `${sppgId}_${yesterday}`,
      sppgId,
      date: yesterday,
      title: extraConfig.yesterdayTitle,
      components: ['Nasi Putih', 'Lauk Utama Gizi Seimbang', 'Sayur Segar', 'Tempe/Tahu', 'Buah Potong'],
      calories: 615,
      proteinGrams: 27,
      allergens: ['Kedelai'],
      stage: 'photo_ready',
      photoUrls: [extraConfig.yesterdayPhoto],
      photoUploadedAt: tsYesterday0940,
      photoTimestamps: [tsYesterday0940],
      notes: extraConfig.yesterdayNotes,
      reactionCounts: { gasabar: 9, enak: 26, porsi_pas: 20, kurang_pas: 2 },
    });
    return items;
  }

  return [
    {
      id: `${sppgId}_${today}`,
      sppgId,
      date: today,
      title: 'Paket Ayam Teriyaki & Tumis Buncis',
      components: ['Nasi Putih', 'Ayam Teriyaki Wijen', 'Tumis Buncis Wortel', 'Pisang Ambon'],
      calories: 640,
      proteinGrams: 29,
      portions: {
        large: {
          calories: 640,
          proteinGrams: 29,
          targetLabel: 'SMP / SMA / SMK & SD Kls 4–6',
          servingNotes: 'Nasi 150 g, Ayam Teriyaki 80 g, Sayur 65 g, Pisang 1 buah.',
        },
        small: {
          calories: 435,
          proteinGrams: 20,
          targetLabel: 'PAUD / TK & SD Kls 1–3',
          servingNotes: 'Nasi 100 g, Ayam Teriyaki 55 g, Sayur 45 g, Pisang 1 buah.',
        },
      },
      allergens: ['Kedelai', 'Wijen'],
      stage: 'photo_ready',
      photoUrls: [
        '/src/assets/images/menu_ayam_teriyaki_1797052233456.jpg',
        '/src/assets/images/menu_ayam_teriyaki_detail_1797052232933.jpg',
      ],
      photoUploadedAt: tsToday0950,
      photoTimestamps: [tsToday0945, tsToday0950],
      notes: 'Disajikan hangat oleh dapur SPPG Pucang 2 menggunakan ompreng stainless 4 sekat sebelum jam istirahat ke-2.',
      reactionCounts: { gasabar: 18, enak: 42, porsi_pas: 27, kurang_pas: 3 },
    },
    {
      id: `${sppgId}_${tomorrow}`,
      sppgId,
      date: tomorrow,
      title: 'Paket Bola Daging Saus Tomat & Sup Jagung',
      components: ['Nasi Putih', 'Bola Daging Sapi', 'Sup Jagung Wortel', 'Tempe Bacem', 'Jeruk Manis'],
      calories: 665,
      proteinGrams: 31,
      portions: {
        large: {
          calories: 665,
          proteinGrams: 31,
          targetLabel: 'SMP / SMA / SMK & SD Kls 4–6',
          servingNotes: 'Nasi 150 g, Bola Daging 85 g, Sup Jagung 100 ml, Tempe 1 ptg.',
        },
        small: {
          calories: 450,
          proteinGrams: 21,
          targetLabel: 'PAUD / TK & SD Kls 1–3',
          servingNotes: 'Nasi 100 g, Bola Daging 55 g, Sup Jagung 75 ml, Tempe 1 ptg.',
        },
      },
      allergens: ['Kedelai', 'Gandum'],
      stage: 'scheduled',
      photoUrls: [],
      notes: 'Foto asli makanan kemasan akan diunggah dapur SPPG Pucang 2 pukul 09.30 WIB saat pengemasan selesai.',
      reactionCounts: { gasabar: 24, enak: 0, porsi_pas: 0, kurang_pas: 0 },
    },
    {
      id: `${sppgId}_${yesterday}`,
      sppgId,
      date: yesterday,
      title: 'Paket Ikan Bumbu Kuning & Bayam Jagung',
      components: ['Nasi Putih', 'Ikan Fillet Bumbu Kuning', 'Tumis Bayam Jagung', 'Tempe Goreng', 'Pepaya Potong'],
      calories: 615,
      proteinGrams: 28,
      allergens: ['Ikan', 'Kedelai'],
      stage: 'photo_ready',
      photoUrls: ['/src/assets/images/menu_ikan_kuning_1797052235304.jpg'],
      photoUploadedAt: tsYesterday0940,
      photoTimestamps: [tsYesterday0940],
      notes: 'Ikan tanpa duri dan bumbu kunyit tidak pedas agar ramah pencernaan siswa.',
      reactionCounts: { gasabar: 12, enak: 35, porsi_pas: 22, kurang_pas: 4 },
    },
    {
      id: `${sppgId}_${twoDaysAgo}`,
      sppgId,
      date: twoDaysAgo,
      title: 'Paket Telur Balado Ringan & Sayur Sop',
      components: ['Nasi Putih', 'Telur Balado Tidak Pedas', 'Sayur Sop Segar', 'Tahu Goreng', 'Jeruk Kupas'],
      calories: 590,
      proteinGrams: 24,
      allergens: ['Telur', 'Kedelai'],
      stage: 'photo_ready',
      photoUrls: ['/src/assets/images/menu_telur_balado_1797052236330.jpg'],
      photoUploadedAt: tsTwoDaysAgo0930,
      photoTimestamps: [tsTwoDaysAgo0930],
      notes: 'Sambal balado diolah dengan tomat segar tanpa cabai rawit.',
      reactionCounts: { gasabar: 9, enak: 31, porsi_pas: 25, kurang_pas: 2 },
    },
  ];
}

export function buildDemoStarterMenusForAllUnits(): MenuItem[] {
  return DEMO_SPPG_UNITS.flatMap((u) => buildDemoStarterMenus(u.sppgId));
}

export function buildDemoStarterIncidentReports(): IncidentReport[] {
  const today = getTodayDateStr();
  const now = Date.now();
  return [
    {
      id: 'MBG-PUC201',
      ticketCode: 'MBG-PUC201',
      sppgId: 'smkn-1-bawang',
      menuId: `smkn-1-bawang_${today}`,
      menuDate: today,
      menuTitle: 'Paket Ayam Teriyaki & Tumis Buncis',
      nickname: 'Bagas (Siswa)',
      className: 'XI TO 2',
      priorityLevel: 'evaluasi',
      category: 'Kemasan Rusak',
      description: 'Tutup ompreng di kotak meja belakang sedikit penyok sehingga kuah tumis buncis agak merembes.',
      photoUrl: '/src/assets/images/menu_ayam_teriyaki_detail_1797052232933.jpg',
      photoUploadedAt: new Date(now - 45 * 60 * 1000).toISOString(),
      status: 'Sedang Dicek',
      adminNote: 'Tim distribusi SPPG Pucang 2 sudah memeriksa ompreng di ruang kelas XI TO 2, mengganti 2 tutup yang penyok, dan mencatat evaluasi pengepakan.',
      createdAt: new Date(now - 45 * 60 * 1000).toISOString(),
    },
    {
      id: 'MBG-PUC205',
      ticketCode: 'MBG-PUC205',
      sppgId: 'smkn-1-bawang',
      menuId: `smkn-1-bawang_${today}`,
      menuDate: today,
      menuTitle: 'Paket Ayam Teriyaki & Tumis Buncis',
      nickname: 'Ibu Sari (Orang Tua/Wali)',
      className: 'X AKL 1',
      priorityLevel: 'prioritas',
      category: 'Salah Menu',
      description: 'Paket makan siswa yang memiliki alergi wijen tertukar dengan porsi bertabur wijen. Mohon segera ditukar sebelum jam makan siang.',
      photoUrl: '/src/assets/images/menu_ayam_teriyaki_1797052233456.jpg',
      photoUploadedAt: new Date(now - 12 * 60 * 1000).toISOString(),
      status: 'Menunggu Dicek',
      createdAt: new Date(now - 12 * 60 * 1000).toISOString(),
    },
    {
      id: 'MBG-KUT104',
      ticketCode: 'MBG-KUT104',
      sppgId: 'smpn-1-banjarnegara',
      menuId: `smpn-1-banjarnegara_${today}`,
      menuDate: today,
      menuTitle: 'Paket Telur Balado Ringan & Sayur Sop',
      nickname: 'Ibu Ratna (Orang Tua/Wali)',
      className: 'Wali Kelas 8C',
      priorityLevel: 'evaluasi',
      category: 'Porsi Kurang',
      description: 'Salah satu paket yang diterima anak kami tidak mendapatkan buah jeruk.',
      photoUrl: '/src/assets/images/menu_telur_balado_1797052236330.jpg',
      photoUploadedAt: new Date(now - 20 * 60 * 1000).toISOString(),
      status: 'Menunggu Dicek',
      createdAt: new Date(now - 20 * 60 * 1000).toISOString(),
    },
    {
      id: 'MBG-KLP302',
      ticketCode: 'MBG-KLP302',
      sppgId: 'smpn-1-purwareja-klampok',
      menuId: `smpn-1-purwareja-klampok_${today}`,
      menuDate: today,
      menuTitle: 'Paket Ayam Teriyaki & Tempe Mendoan',
      nickname: 'Naufal (Siswa)',
      className: 'Kelas 9B',
      priorityLevel: 'evaluasi',
      category: 'Lainnya',
      description: 'Sendok di paket baris depan kurang 2 buah saat pembagian di kelas 9B.',
      photoUrl: '/src/assets/images/menu_ayam_teriyaki_1797052233456.jpg',
      photoUploadedAt: new Date(now - 110 * 60 * 1000).toISOString(),
      status: 'Selesai Ditindaklanjuti',
      adminNote: 'Petugas SPPG Klampok 01 telah mengirim tambahan 5 set sendok bersih ke ruang 9B.',
      createdAt: new Date(now - 110 * 60 * 1000).toISOString(),
    },
    {
      id: 'MBG-MDR408',
      ticketCode: 'MBG-MDR408',
      sppgId: 'smpn-1-mandiraja',
      menuId: `smpn-1-mandiraja_${today}`,
      menuDate: today,
      menuTitle: 'Paket Ikan Fillet Bumbu Kuning & Tumis Kangkung',
      nickname: 'Ibu Lestari (Guru)',
      className: 'SDN 1 Mandiraja Kulon',
      priorityLevel: 'evaluasi',
      category: 'Lainnya',
      description: 'Pengiriman untuk kelas 4–6 tiba 10 menit lebih lambat dari jadwal istirahat pertama.',
      photoUrl: '/src/assets/images/menu_ikan_kuning_1797052235304.jpg',
      photoUploadedAt: new Date(now - 75 * 60 * 1000).toISOString(),
      status: 'Sedang Dicek',
      adminNote: 'SPPG Mandiraja Kulon 01 sedang mengatur ulang rute mobil boks agar SDN 1 Mandiraja Kulon menjadi titik antar pertama.',
      createdAt: new Date(now - 75 * 60 * 1000).toISOString(),
    },
    {
      id: 'MBG-RKT511',
      ticketCode: 'MBG-RKT511',
      sppgId: 'smpn-1-rakit',
      menuId: `smpn-1-rakit_${today}`,
      menuDate: today,
      menuTitle: 'Paket Ayam Teriyaki & Tumis Buncis Jagung',
      nickname: 'Ilham (Siswa)',
      className: 'Kelas 8D',
      priorityLevel: 'evaluasi',
      category: 'Porsi Kurang',
      description: 'Satu ompreng di meja kelompok 3 belum berisi potongan buah pisang raja.',
      photoUrl: '/src/assets/images/menu_ayam_teriyaki_1797052233456.jpg',
      photoUploadedAt: new Date(now - 150 * 60 * 1000).toISOString(),
      status: 'Selesai Ditindaklanjuti',
      adminNote: 'Petugas distribusi SPPG Rakit 01 sudah menambahkan 3 buah pisang cadangan ke kelas 8D.',
      createdAt: new Date(now - 150 * 60 * 1000).toISOString(),
    },
  ];
}

export function buildDemoStarterComments(sppgId: string, menuId: string): CommentItem[] {
  const now = Date.now();
  if (sppgId === 'smpn-1-banjarnegara') {
    return [
      {
        id: `demo_cmt_1_${menuId}`,
        sppgId,
        menuId,
        nickname: 'Alya Putri (Siswa)',
        className: 'Kelas 8A',
        content: 'Telur baladonya tidak pedas jadi cocok buat makan siang, sayur sopnya juga masih hangat.',
        adminReplyText: 'Terima kasih Alya! Tim SPPG Kutabanjarnegara 01 selalu menyesuaikan tingkat pedas untuk siswa SMP.',
        flagCount: 0,
        flaggedByDevices: [],
        status: 'visible',
        createdAt: new Date(now - 30 * 60 * 1000).toISOString(),
      },
    ];
  }
  if (sppgId === 'sman-1-bawang') {
    return [
      {
        id: `demo_cmt_1_${menuId}`,
        sppgId,
        menuId,
        nickname: 'Fajar (Siswa)',
        className: 'XI MIPA 3',
        content: 'Ditunggu foto aslinya jam 10 nanti, bola daging sama sup jagungnya kelihatan mantap!',
        flagCount: 0,
        flaggedByDevices: [],
        status: 'visible',
        createdAt: new Date(now - 18 * 60 * 1000).toISOString(),
      },
    ];
  }
  if (sppgId === 'sman-1-banjarnegara') {
    return [
      {
        id: `demo_cmt_1_${menuId}`,
        sppgId,
        menuId,
        nickname: 'Nadia Kusuma (Siswa)',
        className: 'XII IPA 1',
        content: 'Ikannya lembut tanpa duri, sayur bayamnya juga segar dan tidak terlalu asin.',
        adminReplyText: 'Terima kasih Nadia! SPPG Semampir 02 menjaga jadwal masak agar sayur tetap segar.',
        flagCount: 0,
        flaggedByDevices: [],
        status: 'visible',
        createdAt: new Date(now - 22 * 60 * 1000).toISOString(),
      },
    ];
  }
  if (sppgId === 'smpn-1-purwareja-klampok') {
    return [
      {
        id: `demo_cmt_1_${menuId}`,
        sppgId,
        menuId,
        nickname: 'Bapak Hendro (Orang Tua/Wali)',
        className: 'Wali 7D',
        content: 'Senang sekali melihat foto asli menu dan info alergen untuk anak-anak di Purwareja Klampok.',
        flagCount: 0,
        flaggedByDevices: [],
        status: 'visible',
        createdAt: new Date(now - 40 * 60 * 1000).toISOString(),
      },
    ];
  }
  if (sppgId === 'smkn-1-wanayasa') {
    return [
      {
        id: `demo_cmt_1_${menuId}`,
        sppgId,
        menuId,
        nickname: 'Arif Hidayat (Siswa)',
        className: 'XI ATPH 1',
        content: 'Udara di Wanayasa dingin, pas banget kalau menunya ada sup hangat pakai kentang lokal.',
        flagCount: 0,
        flaggedByDevices: [],
        status: 'visible',
        createdAt: new Date(now - 28 * 60 * 1000).toISOString(),
      },
    ];
  }

  const extraCommentMap: Record<string, { nickname: string; className: string; content: string; reply?: string }> = {
    'sman-1-purwareja-klampok': {
      nickname: 'Galih Permana (Siswa)',
      className: 'XI IPS 2',
      content: 'Ayam teriyaki dan buncisnya pas porsinya buat anak SMA di Purwareja Klampok.',
    },
    'smpn-1-mandiraja': {
      nickname: 'Salsaabila (Siswa)',
      className: 'Kelas 8B',
      content: 'Ikan bumbu kuningnya gurih dan tidak amis, kangkungnya juga masih segar.',
      reply: 'Terima kasih Salsaabila! Tim SPPG Mandiraja Kulon 01 senang menu hari ini disukai.',
    },
    'smpn-1-purwanegara': {
      nickname: 'Ibu Ningsih (Orang Tua/Wali)',
      className: 'Wali 7A',
      content: 'Ditunggu foto omprengnya pukul 10 nanti agar orang tua di Purwanegara bisa ikut memantau.',
    },
    'smpn-1-sigaluh': {
      nickname: 'Bayu Saputra (Siswa)',
      className: 'Kelas 9A',
      content: 'Sayur sopnya masih hangat waktu sampai Sigaluh, cocok sama telur baladonya.',
    },
    'sman-1-karangkobar': {
      nickname: 'Dina Larasati (Siswa)',
      className: 'X MIPA 1',
      content: 'Cocok banget sup hangat di Karangkobar, ditunggu foto aslinya saat istirahat kedua!',
    },
    'smkn-1-punggelan': {
      nickname: 'Rizky Ramadhan (Siswa)',
      className: 'XI TKJ 1',
      content: 'Menu kemarin porsinya mengenyangkan, semoga jadwal hari ini segera diunggah.',
    },
    'smpn-1-rakit': {
      nickname: 'Putri Ayu (Siswa)',
      className: 'Kelas 7C',
      content: 'Buncis jagungnya manis dan tempe gorengnya renyah, mantap SPPG Rakit 01!',
    },
    'smpn-1-banjarmangu': {
      nickname: 'Andi Setiawan (Siswa)',
      className: 'Kelas 8C',
      content: 'Ikannya tidak ada duri jadi aman buat adik-adik SD di Banjarmangu juga.',
    },
    'smpn-1-madukara': {
      nickname: 'Ibu Kartini (Orang Tua/Wali)',
      className: 'Wali 9A',
      content: 'Mohon tim SPPG Madukara 01 segera unggah menu hari ini supaya siswa bisa cek alergen.',
    },
    'sman-1-batur': {
      nickname: 'Yoga Pratama (Siswa)',
      className: 'XI IPS 1',
      content: 'Pakai kentang lokal Batur pasti enak supnya, ditunggu foto saat pengantaran!',
    },
    'smpn-1-susukan': {
      nickname: 'Nabila Azka (Siswa)',
      className: 'Kelas 8E',
      content: 'Telur balado tomatnya tidak pedas dan mendoannya masih hangat saat dibuka.',
    },
    'smpn-1-pagentan': {
      nickname: 'Wahyu Nugroho (Siswa)',
      className: 'Kelas 9C',
      content: 'Ayam teriyaki dan sup wortel kentang cocok banget buat cuaca sejuk di Pagentan.',
    },
  };

  const extraComment = extraCommentMap[sppgId];
  if (extraComment) {
    return [
      {
        id: `demo_cmt_1_${menuId}`,
        sppgId,
        menuId,
        nickname: extraComment.nickname,
        className: extraComment.className,
        content: extraComment.content,
        ...(extraComment.reply ? { adminReplyText: extraComment.reply } : {}),
        flagCount: 0,
        flaggedByDevices: [],
        status: 'visible',
        createdAt: new Date(now - 32 * 60 * 1000).toISOString(),
      },
    ];
  }

  return [
    {
      id: `demo_cmt_1_${menuId}`,
      sppgId,
      menuId,
      nickname: 'Raka Pratama (Siswa)',
      className: 'XI PPLG 1',
      content: 'Ayam teriyakinya empuk dan porsinya pas buat istirahat siang. Buncis wortelnya juga masih renyah.',
      photoUrl: '/src/assets/images/menu_ayam_teriyaki_detail_1797052232933.jpg',
      photoUploadedAt: new Date(now - 25 * 60 * 1000).toISOString(),
      visibility: 'public',
      adminReplyText: 'Terima kasih masukannya, Raka! Tim dapur SPPG Pucang 2 akan terus menjaga standar kesegaran sayur.',
      flagCount: 0,
      flaggedByDevices: [],
      status: 'visible',
      createdAt: new Date(now - 25 * 60 * 1000).toISOString(),
    },
    {
      id: `demo_cmt_2_${menuId}`,
      sppgId,
      menuId,
      nickname: 'Ibu Dewi (Orang Tua/Wali)',
      className: 'Wali X AKL 2',
      content: 'Info alergen wijen dan kedelai di kartu menu sangat membantu orang tua memantau alergi anak.',
      flagCount: 0,
      flaggedByDevices: [],
      status: 'visible',
      createdAt: new Date(now - 52 * 60 * 1000).toISOString(),
    },
    {
      id: `demo_cmt_3_${menuId}`,
      sppgId,
      menuId,
      nickname: 'Dimas Wijaya (Siswa)',
      className: 'XII TJKT 2',
      content: 'Pengantaran ke kelas hari ini tepat waktu pukul 10.00 WIB dan ompreng masih hangat.',
      flagCount: 0,
      flaggedByDevices: [],
      status: 'visible',
      createdAt: new Date(now - 95 * 60 * 1000).toISOString(),
    },
  ];
}

export async function fetchSppgUnits(): Promise<SppgUnit[]> {
  const path = 'sppg_units';
  try {
    return await fsRunQuery<SppgUnit>({ collectionId: path, limit: 20 });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchSppgUnitByIdOrSlug(idOrSlug: string): Promise<SppgUnit | null> {
  const path = 'sppg_units';
  try {
    const direct = await fsGetDoc<SppgUnit>(path, idOrSlug);
    if (direct) return direct;
    const matches = await fsRunQuery<SppgUnit>({
      collectionId: path,
      whereField: 'slug',
      whereStringValue: idOrSlug,
      limit: 1,
    });
    return matches[0] || null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${path}/${idOrSlug}`);
  }
}

export async function fetchMenusForSppg(sppgId: string): Promise<MenuItem[]> {
  const path = 'menus';
  try {
    const items = await fsRunQuery<Omit<MenuItem, 'id'>>({
      collectionId: path,
      whereField: 'sppgId',
      whereStringValue: sppgId,
      limit: 60,
    });
    return items.sort((a, b) => b.date.localeCompare(a.date));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitMenuReaction(
  sppgId: string,
  menuId: string,
  deviceId: string,
  reactionType: ReactionType,
): Promise<void> {
  const reactionId = `${menuId}_${deviceId}`;
  try {
    await fsCommit([
      buildSetWrite(
        'menu_reactions',
        reactionId,
        {
          sppgId,
          menuId,
          deviceId,
          reactionType,
        },
        ['createdAt'],
        false,
      ),
      buildTransformWrite('menus', menuId, [
        {
          fieldPath: `reactionCounts.${reactionType}`,
          increment: { integerValue: '1' },
        },
        {
          fieldPath: 'updatedAt',
          setToServerValue: 'REQUEST_TIME',
        },
      ]),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `menu_reactions/${reactionId}`);
  }
}

export async function fetchCommentsForMenu(menuId: string, includeHidden = false): Promise<CommentItem[]> {
  const path = 'comments';
  try {
    const rows = await fsRunQuery<Omit<CommentItem, 'id'>>({
      collectionId: path,
      whereField: 'menuId',
      whereStringValue: menuId,
      limit: 100,
    });
    const list = includeHidden ? rows : rows.filter((c) => c.status === 'visible');
    return list.sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchCommentsForSppg(sppgId: string): Promise<CommentItem[]> {
  const path = 'comments';
  try {
    const list = await fsRunQuery<Omit<CommentItem, 'id'>>({
      collectionId: path,
      whereField: 'sppgId',
      whereStringValue: sppgId,
      limit: 100,
    });
    return list.sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createComment(input: {
  sppgId: string;
  menuId: string;
  nickname: string;
  className: string;
  content: string;
  photoUrl?: string;
  visibility?: CommentVisibility;
  authorDeviceId?: string;
}): Promise<string> {
  const path = 'comments';
  const commentId = `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  try {
    await fsCommit([
      buildSetWrite(
        path,
        commentId,
        {
          sppgId: input.sppgId,
          menuId: input.menuId,
          nickname: input.nickname.trim(),
          className: input.className.trim(),
          content: input.content.trim(),
          ...(input.photoUrl ? { photoUrl: input.photoUrl } : {}),
          visibility: input.visibility || 'public',
          ...(input.authorDeviceId ? { authorDeviceId: input.authorDeviceId } : {}),
          flagCount: 0,
          flaggedByDevices: [],
          status: 'visible',
        },
        ['createdAt', 'updatedAt'],
        false,
      ),
    ]);
    return commentId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${path}/${commentId}`);
  }
}

export async function flagComment(comment: CommentItem, deviceId: string): Promise<void> {
  if (comment.flaggedByDevices.includes(deviceId)) return;
  const path = `comments/${comment.id}`;
  const nextFlagCount = comment.flagCount + 1;
  const nextDevices = [...comment.flaggedByDevices, deviceId];
  const nextStatus = nextFlagCount >= 3 ? 'hidden' : comment.status;
  try {
    await fsCommit([
      buildUpdateWrite(
        'comments',
        comment.id,
        {
          flagCount: nextFlagCount,
          flaggedByDevices: nextDevices,
          status: nextStatus,
        },
        ['flagCount', 'flaggedByDevices', 'status'],
        ['updatedAt'],
      ),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function replyCommentAsSppg(commentId: string, replyText: string): Promise<void> {
  const path = `comments/${commentId}`;
  try {
    await fsCommit([
      buildUpdateWrite(
        'comments',
        commentId,
        {
          adminReplyText: replyText.trim(),
        },
        ['adminReplyText'],
        ['adminReplyAt', 'updatedAt'],
      ),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setCommentVisibility(commentId: string, status: 'visible' | 'hidden'): Promise<void> {
  const path = `comments/${commentId}`;
  try {
    await fsCommit([
      buildUpdateWrite('comments', commentId, { status }, ['status'], ['updatedAt']),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeComment(commentId: string): Promise<void> {
  const path = `comments/${commentId}`;
  try {
    await fsDeleteDoc('comments', commentId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createIncidentReport(input: {
  sppgId: string;
  menuId: string;
  menuDate: string;
  menuTitle: string;
  nickname: string;
  className: string;
  category: IncidentCategory;
  description: string;
  photoUrl?: string;
}): Promise<string> {
  const ticketCode = generateTicketCode();
  const path = `incident_reports/${ticketCode}`;
  try {
    const payload: Record<string, unknown> = {
      ticketCode,
      sppgId: input.sppgId,
      menuId: input.menuId,
      menuDate: input.menuDate,
      menuTitle: input.menuTitle,
      nickname: input.nickname.trim(),
      className: input.className.trim(),
      category: input.category,
      description: input.description.trim(),
      status: 'Menunggu Dicek',
    };
    if (input.photoUrl) {
      payload.photoUrl = input.photoUrl;
    }
    await fsCommit([
      buildSetWrite('incident_reports', ticketCode, payload, ['createdAt', 'updatedAt'], false),
    ]);
    return ticketCode;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchIncidentReportByTicket(ticketCode: string): Promise<IncidentReport | null> {
  const cleanCode = ticketCode.trim().toUpperCase();
  if (!/^MBG-[A-Z0-9]{6,12}$/.test(cleanCode)) {
    return null;
  }
  const path = `incident_reports/${cleanCode}`;
  try {
    return await fsGetDoc<Omit<IncidentReport, 'id'>>('incident_reports', cleanCode);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchIncidentReportsForSppg(sppgId: string): Promise<IncidentReport[]> {
  const path = 'incident_reports';
  try {
    const list = await fsRunQuery<Omit<IncidentReport, 'id'>>({
      collectionId: path,
      whereField: 'sppgId',
      whereStringValue: sppgId,
      limit: 100,
    });
    const priority: Record<IncidentStatus, number> = {
      'Menunggu Dicek': 0,
      'Sedang Dicek': 1,
      'Selesai Ditindaklanjuti': 2,
    };
    return list.sort((a, b) => {
      const pDiff = priority[a.status] - priority[b.status];
      if (pDiff !== 0) return pDiff;
      return toEpochMs(b.createdAt) - toEpochMs(a.createdAt);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateIncidentTicket(
  ticketCode: string,
  status: IncidentStatus,
  adminNote: string,
): Promise<void> {
  const path = `incident_reports/${ticketCode}`;
  try {
    const payload: Record<string, unknown> = { status };
    if (adminNote.trim()) {
      payload.adminNote = adminNote.trim();
    }
    await fsCommit([
      buildUpdateWrite('incident_reports', ticketCode, payload, ['status', 'adminNote'], ['updatedAt']),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveSppgUnitSettings(unit: SppgUnit): Promise<void> {
  const path = `sppg_units/${unit.sppgId}`;
  try {
    const payload: Record<string, unknown> = {
      sppgId: unit.sppgId,
      slug: unit.slug.trim().toLowerCase(),
      name: unit.name.trim(),
      schoolName: unit.schoolName.trim(),
      requireClassPin: unit.requireClassPin,
      blacklistWords: (unit.blacklistWords || []).slice(0, 50),
    };
    if (unit.address?.trim()) payload.address = unit.address.trim();
    if (unit.classPinHash) payload.classPinHash = unit.classPinHash;
    await fsCommit([buildSetWrite('sppg_units', unit.sppgId, payload, ['updatedAt'])]);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertMenu(input: {
  sppgId: string;
  date: string;
  title: string;
  components: string[];
  calories?: number;
  proteinGrams?: number;
  allergens: string[];
  photoUrls: string[];
  notes?: string;
  existingMenu?: MenuItem | null;
}): Promise<string> {
  const menuId = input.existingMenu?.id || `${input.sppgId}_${input.date}`;
  const path = `menus/${menuId}`;
  const stage = input.photoUrls.length > 0 ? 'photo_ready' : 'scheduled';
  try {
    if (input.existingMenu) {
      const payload: Record<string, unknown> = {
        date: input.date,
        title: input.title.trim(),
        components: input.components,
        allergens: input.allergens,
        stage,
        photoUrls: input.photoUrls.slice(0, 3),
      };
      if (typeof input.calories === 'number' && !Number.isNaN(input.calories)) payload.calories = input.calories;
      if (typeof input.proteinGrams === 'number' && !Number.isNaN(input.proteinGrams)) payload.proteinGrams = input.proteinGrams;
      if (input.notes?.trim()) payload.notes = input.notes.trim();
      await fsCommit([
        buildUpdateWrite(
          'menus',
          menuId,
          payload,
          ['date', 'title', 'components', 'calories', 'proteinGrams', 'allergens', 'stage', 'photoUrls', 'notes'],
          ['updatedAt'],
        ),
      ]);
    } else {
      const payload: Record<string, unknown> = {
        sppgId: input.sppgId,
        date: input.date,
        title: input.title.trim(),
        components: input.components,
        allergens: input.allergens,
        stage,
        photoUrls: input.photoUrls.slice(0, 3),
        reactionCounts: { gasabar: 0, enak: 0, porsi_pas: 0, kurang_pas: 0 },
      };
      if (typeof input.calories === 'number' && !Number.isNaN(input.calories)) payload.calories = input.calories;
      if (typeof input.proteinGrams === 'number' && !Number.isNaN(input.proteinGrams)) payload.proteinGrams = input.proteinGrams;
      if (input.notes?.trim()) payload.notes = input.notes.trim();
      await fsCommit([buildSetWrite('menus', menuId, payload, ['createdAt', 'updatedAt'])]);
    }
    return menuId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteMenu(menuId: string): Promise<void> {
  const path = `menus/${menuId}`;
  try {
    await fsDeleteDoc('menus', menuId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedInitialSppgAndMenus(sppgUnit: SppgUnit): Promise<void> {
  try {
    await saveSppgUnitSettings(sppgUnit);
    const demoMenus = buildDemoStarterMenus(sppgUnit.sppgId);
    const writes = demoMenus.map((m) =>
      buildSetWrite(
        'menus',
        m.id,
        {
          sppgId: m.sppgId,
          date: m.date,
          title: m.title,
          components: m.components,
          calories: m.calories,
          proteinGrams: m.proteinGrams,
          allergens: m.allergens,
          stage: m.stage,
          photoUrls: m.photoUrls,
          notes: m.notes,
          reactionCounts: m.reactionCounts,
        },
        ['createdAt', 'updatedAt'],
      ),
    );
    await fsCommit(writes);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seed_initial_data');
  }
}
