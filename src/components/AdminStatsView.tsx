import React, { useMemo } from 'react';
import {
  BadgeCheck,
  BarChart3,
  Building2,
  Camera,
  CheckCircle2,
  Flag,
  Heart,
  MessageSquare,
  ShieldAlert,
  Utensils,
} from 'lucide-react';
import type { CommentItem, IncidentReport, MenuItem, SppgUnit } from '../types/simbg';
import { getEffectiveIncidentPriority, getTodayDateStr, getUnitServedSchools } from '../lib/utils';

interface AdminStatsViewProps {
  units: SppgUnit[];
  menus: MenuItem[];
  comments: CommentItem[];
  reports: IncidentReport[];
  onOpenUnitPage: (sppgId: string) => void;
}

export const AdminStatsView: React.FC<AdminStatsViewProps> = ({
  units,
  menus,
  comments,
  reports,
  onOpenUnitPage,
}) => {
  const todayStr = getTodayDateStr();

  const summary = useMemo(() => {
    const verifiedUnits = units.filter((u) => u.verificationStatus === 'verified');
    const pendingUnits = units.filter((u) => u.verificationStatus === 'pending');
    const suspendedUnits = units.filter((u) => u.verificationStatus === 'suspended');

    const uniqueSchools = new Set<string>();
    units.forEach((u) => {
      getUnitServedSchools(u).forEach((s) => uniqueSchools.add(s.toLowerCase()));
    });

    const photoReadyMenus = menus.filter(
      (m) => m.stage === 'photo_ready' && (m.photoUrls?.length || 0) > 0,
    );
    const scheduledMenus = menus.filter(
      (m) => m.stage !== 'photo_ready' || (m.photoUrls?.length || 0) === 0,
    );

    const todayPhotoUnitIds = new Set(
      photoReadyMenus.filter((m) => m.date === todayStr).map((m) => m.sppgId),
    );
    const todayUploadedUnitIds = new Set(
      menus.filter((m) => m.date === todayStr).map((m) => m.sppgId),
    );

    const complianceDenom = verifiedUnits.length || units.length || 1;
    const todayPhotoCompliancePct = Math.round((todayPhotoUnitIds.size / complianceDenom) * 100);

    let enak = 0;
    let porsiPas = 0;
    let kurangPas = 0;
    let gasabar = 0;
    let totalLikes = 0;

    menus.forEach((m) => {
      enak += m.reactionCounts?.enak || 0;
      porsiPas += m.reactionCounts?.porsi_pas || 0;
      kurangPas += m.reactionCounts?.kurang_pas || 0;
      gasabar += m.reactionCounts?.gasabar || 0;
      totalLikes +=
        m.likeCount ?? (m.reactionCounts?.enak || 0) + (m.reactionCounts?.porsi_pas || 0);
    });

    const totalVotes = enak + porsiPas + kurangPas + gasabar;
    const tasteVotes = enak + porsiPas + kurangPas;
    const positiveTastePct =
      tasteVotes > 0 ? Math.round(((enak + porsiPas) / tasteVotes) * 100) : 0;

    const visibleComments = comments.filter((c) => c.status === 'visible').length;
    const privateComments = comments.filter((c) => c.visibility === 'sppg_only').length;
    const flaggedComments = comments.filter((c) => c.flagCount > 0 || c.status === 'hidden').length;

    const totalReports = reports.length;
    const waitingReports = reports.filter((r) => r.status === 'Menunggu Dicek').length;
    const checkingReports = reports.filter((r) => r.status === 'Sedang Dicek').length;
    const resolvedReports = reports.filter((r) => r.status === 'Selesai Ditindaklanjuti').length;
    const priorityReports = reports.filter(
      (r) => getEffectiveIncidentPriority(r) === 'prioritas',
    ).length;
    const evaluasiReports = reports.filter(
      (r) => getEffectiveIncidentPriority(r) === 'evaluasi',
    ).length;
    const resolutionRatePct =
      totalReports > 0 ? Math.round((resolvedReports / totalReports) * 100) : 100;

    const categoryMap: Record<string, number> = {};
    reports.forEach((r) => {
      categoryMap[r.category] = (categoryMap[r.category] || 0) + 1;
    });
    const categoryStats = Object.entries(categoryMap)
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count);

    return {
      verifiedCount: verifiedUnits.length,
      pendingCount: pendingUnits.length,
      suspendedCount: suspendedUnits.length,
      totalSchools: uniqueSchools.size,
      totalMenus: menus.length,
      photoReadyCount: photoReadyMenus.length,
      scheduledCount: scheduledMenus.length,
      todayUploadedUnits: todayUploadedUnitIds.size,
      todayPhotoUnits: todayPhotoUnitIds.size,
      todayPhotoCompliancePct,
      enak,
      porsiPas,
      kurangPas,
      gasabar,
      totalVotes,
      positiveTastePct,
      totalLikes,
      totalComments: comments.length,
      visibleComments,
      privateComments,
      flaggedComments,
      totalReports,
      waitingReports,
      checkingReports,
      resolvedReports,
      priorityReports,
      evaluasiReports,
      resolutionRatePct,
      categoryStats,
    };
  }, [units, menus, comments, reports, todayStr]);

  const perUnitRows = useMemo(() => {
    return units
      .map((unit) => {
        const unitMenus = menus.filter((m) => m.sppgId === unit.sppgId);
        const unitPhotos = unitMenus.filter(
          (m) => m.stage === 'photo_ready' && (m.photoUrls?.length || 0) > 0,
        );
        const photoPct =
          unitMenus.length > 0 ? Math.round((unitPhotos.length / unitMenus.length) * 100) : 0;

        const todayMenu = unitMenus.find((m) => m.date === todayStr);
        const todayState = !todayMenu
          ? 'Belum Upload'
          : todayMenu.stage === 'photo_ready' && (todayMenu.photoUrls?.length || 0) > 0
            ? 'Foto Asli'
            : 'Jadwal';

        const unitLikes = unitMenus.reduce(
          (s, m) =>
            s + (m.likeCount ?? (m.reactionCounts?.enak || 0) + (m.reactionCounts?.porsi_pas || 0)),
          0,
        );
        const unitPositiveVotes = unitMenus.reduce(
          (s, m) => s + (m.reactionCounts?.enak || 0) + (m.reactionCounts?.porsi_pas || 0),
          0,
        );
        const unitTotalVotes = unitMenus.reduce(
          (s, m) =>
            s +
            (m.reactionCounts?.enak || 0) +
            (m.reactionCounts?.porsi_pas || 0) +
            (m.reactionCounts?.kurang_pas || 0) +
            (m.reactionCounts?.gasabar || 0),
          0,
        );
        const unitComments = comments.filter((c) => c.sppgId === unit.sppgId).length;
        const unitReports = reports.filter((r) => r.sppgId === unit.sppgId);
        const unitOpenReports = unitReports.filter(
          (r) => r.status !== 'Selesai Ditindaklanjuti',
        ).length;

        return {
          unit,
          totalMenus: unitMenus.length,
          photoCount: unitPhotos.length,
          photoPct,
          todayState,
          unitLikes,
          unitPositiveVotes,
          unitTotalVotes,
          unitComments,
          unitTotalReports: unitReports.length,
          unitOpenReports,
        };
      })
      .sort((a, b) => b.unitTotalVotes + b.unitLikes - (a.unitTotalVotes + a.unitLikes));
  }, [units, menus, comments, reports, todayStr]);

  const voteRows = [
    { key: 'enak', emoji: '😋', label: 'Enak', count: summary.enak, barClass: 'bg-[#166534]' },
    { key: 'porsi_pas', emoji: '🍱', label: 'Porsi Pas', count: summary.porsiPas, barClass: 'bg-[#2D7DA8]' },
    { key: 'kurang_pas', emoji: '🌶️', label: 'Kurang Pas', count: summary.kurangPas, barClass: 'bg-[#D97706]' },
    { key: 'gasabar', emoji: '🔥', label: 'Gasabar', count: summary.gasabar, barClass: 'bg-[#5CA4C4]' },
  ];

  const reportStatusRows = [
    {
      label: 'Menunggu Dicek',
      count: summary.waitingReports,
      pillClass: 'bg-[#FDECEC] border border-[#F5B7B1] text-[#9E1C1C]',
      barClass: 'bg-[#C92A2A]',
    },
    {
      label: 'Sedang Dicek',
      count: summary.checkingReports,
      pillClass: 'bg-[#FEF5E7] border border-[#F5D0A9] text-[#9A4B00]',
      barClass: 'bg-[#D97706]',
    },
    {
      label: 'Selesai Ditindaklanjuti',
      count: summary.resolvedReports,
      pillClass: 'bg-[#E7F6EC] border border-[#B7E4C7] text-[#166534]',
      barClass: 'bg-[#166534]',
    },
  ];

  return (
    <div className="space-y-6 flat-slide-up">
      <div className="pb-4 border-b border-[#D5E1EB] space-y-1">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#2D7DA8]">
          <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Statistik &amp; Analitik Kabupaten</span>
        </div>
        <h2 className="text-lg sm:text-xl font-bold text-[#1B4965] font-display">
          Rekap Performa Program MBG Kab. Banjarnegara
        </h2>
        <p className="text-xs text-[#4B677B]">
          Ringkasan kepatuhan unggah menu harian, indeks kepuasan rasa siswa, serta efektivitas tindak lanjut laporan.
        </p>
      </div>

      <dl className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="flat-card p-4 space-y-1">
          <dt className="text-xs font-semibold text-[#4B677B] flex items-center justify-between gap-2">
            <span>Unit SPPG &amp; Sekolah</span>
            <Building2 className="w-4 h-4 text-[#2D7DA8]" aria-hidden="true" />
          </dt>
          <dd className="text-2xl font-bold font-mono tabular-nums text-[#1B4965]">
            {summary.verifiedCount}{' '}
            <span className="text-xs font-normal text-[#4B677B]">/ {units.length} unit</span>
          </dd>
          <p className="text-[11px] text-[#4B677B]">
            Melayani <strong className="text-[#1B4965]">{summary.totalSchools}</strong> sekolah ·{' '}
            {summary.pendingCount} pending
          </p>
        </div>

        <div className="flat-card p-4 space-y-1">
          <dt className="text-xs font-semibold text-[#4B677B] flex items-center justify-between gap-2">
            <span>Kepatuhan Foto Hari Ini</span>
            <Camera className="w-4 h-4 text-[#166534]" aria-hidden="true" />
          </dt>
          <dd className="text-2xl font-bold font-mono tabular-nums text-[#166534]">
            {summary.todayPhotoCompliancePct}%
          </dd>
          <p className="text-[11px] text-[#4B677B]">
            <strong className="text-[#1B4965]">{summary.todayPhotoUnits}</strong> foto asli ·{' '}
            <strong className="text-[#1B4965]">{summary.todayUploadedUnits}</strong> unggah menu hari ini
          </p>
        </div>

        <div className="flat-card p-4 space-y-1">
          <dt className="text-xs font-semibold text-[#4B677B] flex items-center justify-between gap-2">
            <span>Kepuasan Rasa &amp; Porsi</span>
            <Heart className="w-4 h-4 text-[#C92A2A]" aria-hidden="true" />
          </dt>
          <dd className="text-2xl font-bold font-mono tabular-nums text-[#1B4965]">
            {summary.positiveTastePct}%
          </dd>
          <p className="text-[11px] text-[#4B677B]">
            <strong className="text-[#1B4965]">{summary.totalLikes}</strong> suka ·{' '}
            <strong className="text-[#1B4965]">{summary.totalVotes}</strong> suara voting
          </p>
        </div>

        <div className="flat-card p-4 space-y-1">
          <dt className="text-xs font-semibold text-[#4B677B] flex items-center justify-between gap-2">
            <span>Penyelesaian Laporan</span>
            <Flag className="w-4 h-4 text-[#C92A2A]" aria-hidden="true" />
          </dt>
          <dd className="text-2xl font-bold font-mono tabular-nums text-[#1B4965]">
            {summary.resolutionRatePct}%
          </dd>
          <p className="text-[11px] text-[#4B677B]">
            <strong className="text-[#1B4965]">{summary.resolvedReports}</strong> selesai dari{' '}
            <strong className="text-[#1B4965]">{summary.totalReports}</strong> tiket masuk
          </p>
        </div>
      </dl>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="flat-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E4ECF3]">
            <div>
              <h3 className="text-sm font-bold text-[#1B4965] font-display">
                Distribusi Voting Penilaian Siswa
              </h3>
              <p className="text-[11px] text-[#4B677B]">
                Akumulasi suara seluruh menu di Kab. Banjarnegara
              </p>
            </div>
            <span className="font-mono text-xs font-bold px-2 py-0.5 bg-[#F5F8FB] border border-[#E4ECF3] text-[#1B4965] rounded-[2px]">
              {summary.totalVotes} suara
            </span>
          </div>

          <div className="space-y-2.5">
            {voteRows.map((row) => {
              const pct = summary.totalVotes > 0 ? Math.round((row.count / summary.totalVotes) * 100) : 0;
              return (
                <div key={row.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#1B4965] inline-flex items-center gap-1.5">
                      <span aria-hidden="true">{row.emoji}</span>
                      <span>{row.label}</span>
                    </span>
                    <span className="font-mono tabular-nums text-[#4B677B]">
                      <strong className="text-[#1B4965]">{pct}%</strong> ({row.count})
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-[#F5F8FB] border border-[#E4ECF3] rounded-[2px] overflow-hidden">
                    <div
                      style={{ width: `${pct}%` }}
                      className={`h-full transition-all duration-300 ${row.barClass}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-[#E4ECF3] grid grid-cols-3 gap-2 text-center">
            <div className="p-2 bg-[#F5F8FB] border border-[#E4ECF3] rounded-[2px]">
              <p className="text-[11px] text-[#4B677B]">Total Menu</p>
              <p className="text-sm font-bold font-mono text-[#1B4965]">{summary.totalMenus}</p>
            </div>
            <div className="p-2 bg-[#F5F8FB] border border-[#E4ECF3] rounded-[2px]">
              <p className="text-[11px] text-[#4B677B]">Total Suka</p>
              <p className="text-sm font-bold font-mono text-[#1B4965]">{summary.totalLikes}</p>
            </div>
            <div className="p-2 bg-[#F5F8FB] border border-[#E4ECF3] rounded-[2px]">
              <p className="text-[11px] text-[#4B677B]">Komentar</p>
              <p className="text-sm font-bold font-mono text-[#1B4965]">{summary.visibleComments}</p>
            </div>
          </div>
        </section>

        <section className="flat-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E4ECF3]">
            <div>
              <h3 className="text-sm font-bold text-[#1B4965] font-display">
                Statistik Laporan Kendala &amp; Kategori
              </h3>
              <p className="text-[11px] text-[#4B677B]">
                {summary.priorityReports} kendala prioritas · {summary.evaluasiReports} bahan evaluasi
              </p>
            </div>
            <span className="font-mono text-xs font-bold px-2 py-0.5 bg-[#FDECEC] border border-[#F5B7B1] text-[#9E1C1C] rounded-[2px]">
              {summary.totalReports} tiket
            </span>
          </div>

          <div className="space-y-2.5">
            {reportStatusRows.map((row) => {
              const pct =
                summary.totalReports > 0 ? Math.round((row.count / summary.totalReports) * 100) : 0;
              return (
                <div key={row.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className={`px-2 py-0.5 rounded-[2px] font-bold ${row.pillClass}`}>
                      {row.label}
                    </span>
                    <span className="font-mono tabular-nums text-[#4B677B]">
                      <strong className="text-[#1B4965]">{pct}%</strong> ({row.count} tiket)
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-[#F5F8FB] border border-[#E4ECF3] rounded-[2px] overflow-hidden">
                    <div
                      style={{ width: `${pct}%` }}
                      className={`h-full transition-all duration-300 ${row.barClass}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-[#E4ECF3] space-y-2">
            <p className="text-xs font-bold text-[#1B4965]">Kategori Laporan Terbanyak</p>
            {summary.categoryStats.length === 0 ? (
              <p className="text-xs text-[#4B677B]">Belum ada laporan kendala masuk.</p>
            ) : (
              <div className="space-y-1.5">
                {summary.categoryStats.slice(0, 4).map((cat) => (
                  <div
                    key={cat.category}
                    className="flex items-center justify-between text-xs py-1 border-b border-[#E4ECF3] last:border-b-0"
                  >
                    <span className="text-[#1B4965] font-medium truncate pr-2">{cat.category}</span>
                    <span className="font-mono font-bold text-[#1B4965] shrink-0">
                      {cat.count} kasus
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      <section className="flat-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#D5E1EB]">
          <div>
            <h3 className="text-sm font-bold text-[#1B4965] font-display">
              Perbandingan Kinerja Per Unit SPPG
            </h3>
            <p className="text-[11px] text-[#4B677B]">
              Klik salah satu unit untuk membuka halaman detail SPPG tersebut.
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-[#4B677B]">
            <span className="inline-flex items-center gap-1">
              <MessageSquare className="w-3.5 h-3.5 text-[#2D7DA8]" aria-hidden="true" />
              <span>{summary.flaggedComments} komentar ditandai</span>
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#D5E1EB] text-[11px] uppercase tracking-wider text-[#4B677B]">
                <th className="py-2.5 pr-3 font-bold">Unit SPPG</th>
                <th className="py-2.5 px-3 font-bold">Hari Ini</th>
                <th className="py-2.5 px-3 font-bold text-right">Menu / Foto</th>
                <th className="py-2.5 px-3 font-bold text-right">Suka &amp; Vote</th>
                <th className="py-2.5 px-3 font-bold text-right">Komentar</th>
                <th className="py-2.5 px-3 font-bold text-right">Laporan</th>
                <th className="py-2.5 pl-3 font-bold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4ECF3]">
              {perUnitRows.map((row) => (
                <tr key={row.unit.sppgId} className="hover:bg-[#F5F8FB] transition-colors">
                  <td className="py-3 pr-3">
                    <div className="font-bold text-[#1B4965] inline-flex items-center gap-1">
                      <span>{row.unit.name}</span>
                      {row.unit.verificationStatus === 'verified' ? (
                        <BadgeCheck className="w-3.5 h-3.5 text-[#166534] shrink-0" aria-hidden="true" />
                      ) : row.unit.verificationStatus === 'suspended' ? (
                        <ShieldAlert className="w-3.5 h-3.5 text-[#9E1C1C] shrink-0" aria-hidden="true" />
                      ) : null}
                    </div>
                    <p className="text-[11px] text-[#4B677B]">
                      {row.unit.district || 'Banjarnegara'} · {getUnitServedSchools(row.unit).length} sekolah
                    </p>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] text-[11px] font-bold ${
                        row.todayState === 'Foto Asli'
                          ? 'bg-[#E7F6EC] border border-[#B7E4C7] text-[#166534]'
                          : row.todayState === 'Jadwal'
                            ? 'bg-[#FEF5E7] border border-[#F5D0A9] text-[#9A4B00]'
                            : 'bg-[#FDECEC] border border-[#F5B7B1] text-[#9E1C1C]'
                      }`}
                    >
                      {row.todayState === 'Foto Asli' && (
                        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                      )}
                      {row.todayState === 'Jadwal' && (
                        <Utensils className="w-3 h-3 text-[#D97706]" aria-hidden="true" />
                      )}
                      <span>{row.todayState}</span>
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap text-[#1B4965]">
                    {row.photoCount}/{row.totalMenus}{' '}
                    <span className="text-[#4B677B]">({row.photoPct}%)</span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap text-[#1B4965]">
                    {row.unitLikes} ♥ · {row.unitTotalVotes} vote
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap text-[#1B4965]">
                    {row.unitComments}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                    {row.unitOpenReports > 0 ? (
                      <span className="font-bold text-[#9E1C1C]">
                        {row.unitOpenReports} aktif / {row.unitTotalReports}
                      </span>
                    ) : (
                      <span className="text-[#166534] font-semibold">{row.unitTotalReports} selesai</span>
                    )}
                  </td>
                  <td className="py-3 pl-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onOpenUnitPage(row.unit.sppgId)}
                      className="min-h-[34px] px-2.5 py-1 flat-btn-outline text-[11px]"
                    >
                      Buka Unit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
