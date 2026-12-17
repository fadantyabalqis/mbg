import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Building2,
  CalendarDays,
  Camera,
  CheckCircle2,
  Clock,
  Flag,
  Heart,
  MessageSquare,
  ShieldAlert,
  Utensils,
} from 'lucide-react';
import type { CommentItem, IncidentReport, MenuItem, SppgUnit } from '../types/simbg';
import {
  formatIndoDate,
  formatUploadTimestamp,
  getTodayDateStr,
  getUnitServedSchools,
} from '../lib/utils';

interface AdminBerandaViewProps {
  units: SppgUnit[];
  menus: MenuItem[];
  comments: CommentItem[];
  reports: IncidentReport[];
  onOpenUnitPage: (sppgId: string) => void;
  onOpenReportsForUnit: (sppgId: string) => void;
}

type BerandaFilter = 'all' | 'photo_ready' | 'scheduled' | 'missing';

export const AdminBerandaView: React.FC<AdminBerandaViewProps> = ({
  units,
  menus,
  comments,
  reports,
  onOpenUnitPage,
  onOpenReportsForUnit,
}) => {
  const todayStr = getTodayDateStr();
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [statusFilter, setStatusFilter] = useState<BerandaFilter>('all');

  const commentsByMenuId = useMemo(() => {
    const map: Record<string, CommentItem[]> = {};
    comments.forEach((c) => {
      if (c.status !== 'visible') return;
      if (!map[c.menuId]) map[c.menuId] = [];
      map[c.menuId].push(c);
    });
    return map;
  }, [comments]);

  const unitFeedRows = useMemo(() => {
    return units
      .map((unit) => {
        const unitMenusOnDate = menus.filter(
          (m) => m.sppgId === unit.sppgId && m.date === selectedDate,
        );
        const primaryMenu = unitMenusOnDate[0] || null;
        const hasPhoto =
          Boolean(primaryMenu) &&
          primaryMenu.stage === 'photo_ready' &&
          (primaryMenu.photoUrls?.length || 0) > 0;
        const status: 'photo_ready' | 'scheduled' | 'missing' = !primaryMenu
          ? 'missing'
          : hasPhoto
            ? 'photo_ready'
            : 'scheduled';

        const openTickets = reports.filter(
          (r) => r.sppgId === unit.sppgId && r.status !== 'Selesai Ditindaklanjuti',
        );
        const dateTickets = reports.filter(
          (r) => r.sppgId === unit.sppgId && r.menuDate === selectedDate,
        );

        const totalVotes = primaryMenu
          ? (primaryMenu.reactionCounts?.enak || 0) +
            (primaryMenu.reactionCounts?.porsi_pas || 0) +
            (primaryMenu.reactionCounts?.kurang_pas || 0) +
            (primaryMenu.reactionCounts?.gasabar || 0)
          : 0;
        const totalLikes = primaryMenu
          ? (primaryMenu.likeCount ??
            (primaryMenu.reactionCounts?.enak || 0) +
              (primaryMenu.reactionCounts?.porsi_pas || 0))
          : 0;
        const commentCount = primaryMenu ? (commentsByMenuId[primaryMenu.id]?.length || 0) : 0;

        return {
          unit,
          menu: primaryMenu,
          status,
          openTicketsCount: openTickets.length,
          dateTicketsCount: dateTickets.length,
          totalVotes,
          totalLikes,
          commentCount,
        };
      })
      .sort((a, b) => {
        const order = { photo_ready: 0, scheduled: 1, missing: 2 };
        if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
        return b.openTicketsCount - a.openTicketsCount;
      });
  }, [units, menus, reports, commentsByMenuId, selectedDate]);

  const counts = useMemo(() => {
    const photoReady = unitFeedRows.filter((r) => r.status === 'photo_ready').length;
    const scheduled = unitFeedRows.filter((r) => r.status === 'scheduled').length;
    const missing = unitFeedRows.filter((r) => r.status === 'missing').length;
    const uploaded = photoReady + scheduled;
    const interactions = unitFeedRows.reduce(
      (sum, r) => sum + r.totalLikes + r.totalVotes + r.commentCount,
      0,
    );
    const activeReports = reports.filter((r) => r.status !== 'Selesai Ditindaklanjuti').length;
    return { photoReady, scheduled, missing, uploaded, interactions, activeReports };
  }, [unitFeedRows, reports]);

  const visibleRows = unitFeedRows.filter((row) => {
    if (statusFilter === 'all') return true;
    return row.status === statusFilter;
  });

  const isToday = selectedDate === todayStr;

  return (
    <div className="space-y-6 flat-slide-up">
      <div className="pb-4 border-b border-[#D5E1EB] flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#2D7DA8]">
            <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isToday ? 'Pantauan Beranda Hari Ini' : 'Pantauan Beranda Harian'}</span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-[#1B4965] font-display">
            Menu Semua Unit SPPG · {formatIndoDate(selectedDate)}
          </h2>
          <p className="text-xs text-[#4B677B]">
            Pantau unggahan jadwal, foto asli makanan, partisipasi siswa, dan laporan aktif seluruh SPPG dalam satu beranda.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isToday && (
            <button
              type="button"
              onClick={() => setSelectedDate(todayStr)}
              className="min-h-[40px] px-3 py-1.5 flat-btn-outline text-xs"
            >
              Kembali ke Hari Ini
            </button>
          )}
          <label htmlFor="admin-beranda-date" className="sr-only">
            Pilih tanggal pantauan beranda
          </label>
          <input
            id="admin-beranda-date"
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value || todayStr)}
            className="min-h-[40px] px-3 py-1.5 flat-input font-mono text-xs font-semibold"
          />
        </div>
      </div>

      <dl className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 bg-[#F5F8FB] border border-[#D5E1EB] rounded-[2px]">
          <dt className="text-[11px] font-medium text-[#4B677B]">Sudah Upload</dt>
          <dd className="text-xl font-bold font-mono tabular-nums text-[#1B4965] mt-0.5">
            {counts.uploaded} <span className="text-xs font-normal text-[#4B677B]">/ {units.length} unit</span>
          </dd>
        </div>
        <div className="p-3.5 bg-[#E7F6EC] border border-[#B7E4C7] rounded-[2px]">
          <dt className="text-[11px] font-medium text-[#166534]">Foto Asli Tersedia</dt>
          <dd className="text-xl font-bold font-mono tabular-nums text-[#166534] mt-0.5">
            {counts.photoReady} <span className="text-xs font-normal text-[#166534]">unit</span>
          </dd>
        </div>
        <button
          type="button"
          onClick={() => setStatusFilter(counts.missing > 0 ? 'missing' : 'all')}
          className={`text-left p-3.5 rounded-[2px] border transition-colors ${
            counts.missing > 0
              ? 'bg-[#FEF5E7] border-[#F5D0A9] hover:border-[#9A4B00]'
              : 'bg-[#F5F8FB] border-[#D5E1EB]'
          }`}
        >
          <dt className={`text-[11px] font-medium ${counts.missing > 0 ? 'text-[#9A4B00]' : 'text-[#4B677B]'}`}>
            Belum Upload
          </dt>
          <dd className={`text-xl font-bold font-mono tabular-nums mt-0.5 ${counts.missing > 0 ? 'text-[#9A4B00]' : 'text-[#1B4965]'}`}>
            {counts.missing} <span className="text-xs font-normal">unit</span>
          </dd>
        </button>
        <div className="p-3.5 bg-[#FDECEC] border border-[#F5B7B1] rounded-[2px]">
          <dt className="text-[11px] font-medium text-[#9E1C1C]">Tiket Laporan Aktif</dt>
          <dd className="text-xl font-bold font-mono tabular-nums text-[#9E1C1C] mt-0.5">
            {counts.activeReports}
          </dd>
        </div>
      </dl>

      {counts.missing > 0 && (
        <div className="p-3.5 bg-[#FEF5E7] border border-[#F5D0A9] rounded-[2px] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-bold text-[#9A4B00]">
                {counts.missing} Unit SPPG Belum Mengunggah Menu ({isToday ? 'Hari Ini' : selectedDate})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {unitFeedRows
                  .filter((r) => r.status === 'missing')
                  .map((r) => (
                    <button
                      key={r.unit.sppgId}
                      type="button"
                      onClick={() => onOpenUnitPage(r.unit.sppgId)}
                      className="px-2 py-0.5 bg-[#FFFFFF] border border-[#F5D0A9] rounded-[2px] text-[11px] font-semibold text-[#1B4965] hover:border-[#1B4965]"
                    >
                      {r.unit.name}
                    </button>
                  ))}
              </div>
            </div>
          </div>
          {statusFilter !== 'missing' && (
            <button
              type="button"
              onClick={() => setStatusFilter('missing')}
              className="min-h-[36px] px-3 py-1.5 flat-btn-outline text-xs whitespace-nowrap shrink-0"
            >
              Tampilkan Belum Upload
            </button>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5 p-1 flat-surface-muted border border-[#E4ECF3] w-fit">
        {(
          [
            { id: 'all', label: `Semua (${unitFeedRows.length})` },
            { id: 'photo_ready', label: `Foto Asli (${counts.photoReady})` },
            { id: 'scheduled', label: `Baru Jadwal (${counts.scheduled})` },
            { id: 'missing', label: `Belum Upload (${counts.missing})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-pressed={statusFilter === tab.id}
            onClick={() => setStatusFilter(tab.id)}
            className={`min-h-[38px] px-3 py-1.5 rounded-[2px] text-xs font-semibold transition-colors ${
              statusFilter === tab.id
                ? 'bg-[#1B4965] text-[#FFFFFF]'
                : 'text-[#4B677B] hover:text-[#1B4965]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {visibleRows.length === 0 ? (
        <div className="py-10 text-center flat-surface-muted border border-dashed border-[#D5E1EB] space-y-1.5">
          <Utensils className="w-7 h-7 text-[#2D7DA8] mx-auto" aria-hidden="true" />
          <p className="text-sm font-bold text-[#1B4965]">Tidak ada unit SPPG pada filter ini</p>
          <p className="text-xs text-[#4B677B]">Coba pilih filter status lain atau ubah tanggal pantauan.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {visibleRows.map(({ unit, menu, status, openTicketsCount, totalLikes, totalVotes, commentCount }) => {
            const photoUrl = menu?.photoUrls?.[0];
            const uploadTime = menu
              ? formatUploadTimestamp(menu.photoUploadedAt || menu.photoTimestamps?.[0] || menu.updatedAt)
              : '';
            const isVerified = unit.verificationStatus === 'verified';
            const isSuspended = unit.verificationStatus === 'suspended';

            return (
              <article
                key={unit.sppgId}
                className="flat-card p-4 flex flex-col justify-between gap-3.5"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-sm font-bold text-[#1B4965] font-display truncate">
                          {unit.name}
                        </h3>
                        {isVerified ? (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[2px] bg-[#E7F6EC] border border-[#B7E4C7] text-[10px] font-bold text-[#166534]">
                            <BadgeCheck className="w-3 h-3" aria-hidden="true" />
                            <span>Terverifikasi</span>
                          </span>
                        ) : isSuspended ? (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[2px] bg-[#FDECEC] border border-[#F5B7B1] text-[10px] font-bold text-[#9E1C1C]">
                            <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                            <span>Ditangguhkan</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[2px] bg-[#FEF5E7] border border-[#F5D0A9] text-[10px] font-bold text-[#9A4B00]">
                            <Clock className="w-3 h-3" aria-hidden="true" />
                            <span>Pending</span>
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#4B677B] truncate">
                        {unit.district || 'Kab. Banjarnegara'} · {getUnitServedSchools(unit).length} sekolah dilayani
                      </p>
                    </div>

                    {status === 'photo_ready' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] bg-[#E7F6EC] border border-[#B7E4C7] text-[11px] font-bold text-[#166534] shrink-0">
                        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                        <span>Foto Asli</span>
                      </span>
                    ) : status === 'scheduled' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] bg-[#FEF5E7] border border-[#F5D0A9] text-[11px] font-bold text-[#9A4B00] shrink-0">
                        <Clock className="w-3 h-3 text-[#D97706]" aria-hidden="true" />
                        <span>Tahap 1: Jadwal</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] bg-[#FDECEC] border border-[#F5B7B1] text-[11px] font-bold text-[#9E1C1C] shrink-0">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        <span>Belum Upload</span>
                      </span>
                    )}
                  </div>

                  {menu ? (
                    <div className="flex gap-3 items-start">
                      <div className="w-24 h-20 rounded-[2px] overflow-hidden bg-[#F5F8FB] border border-[#E4ECF3] shrink-0 flex items-center justify-center">
                        {status === 'photo_ready' && photoUrl ? (
                          <img
                            src={photoUrl}
                            alt={menu.title}
                            width={96}
                            height={80}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Camera className="w-5 h-5 text-[#2D7DA8]" aria-hidden="true" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-sm font-bold text-[#1B4965] line-clamp-1">{menu.title}</p>
                        <p className="text-xs text-[#4B677B] line-clamp-2">
                          {menu.components.join(', ')}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[#4B677B]">
                          {typeof menu.calories === 'number' && menu.calories > 0 && (
                            <span className="font-mono font-semibold text-[#1B4965]">
                              ~{menu.calories} kkal
                            </span>
                          )}
                          {typeof menu.proteinGrams === 'number' && menu.proteinGrams > 0 && (
                            <span className="font-mono">Protein {menu.proteinGrams}g</span>
                          )}
                          {status === 'photo_ready' && uploadTime && (
                            <span className="inline-flex items-center gap-1 font-mono">
                              <Clock className="w-3 h-3 text-[#2D7DA8]" aria-hidden="true" />
                              <span>{uploadTime}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 bg-[#F5F8FB] border border-[#E4ECF3] rounded-[2px] text-xs text-[#4B677B]">
                      Unit ini belum mengunggah menu untuk tanggal <strong className="font-mono text-[#1B4965]">{selectedDate}</strong>.
                    </div>
                  )}
                </div>

                <div className="pt-2.5 border-t border-[#E4ECF3] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3 text-xs text-[#4B677B] font-mono tabular-nums">
                    <span className="inline-flex items-center gap-1" title="Suka">
                      <Heart className="w-3.5 h-3.5 text-[#C92A2A]" aria-hidden="true" />
                      <span>{totalLikes}</span>
                    </span>
                    <span className="inline-flex items-center gap-1" title="Komentar">
                      <MessageSquare className="w-3.5 h-3.5 text-[#2D7DA8]" aria-hidden="true" />
                      <span>{commentCount}</span>
                    </span>
                    <span title="Total Voting Penilaian">
                      Vote: <strong className="text-[#1B4965]">{totalVotes}</strong>
                    </span>
                    {openTicketsCount > 0 && (
                      <button
                        type="button"
                        onClick={() => onOpenReportsForUnit(unit.sppgId)}
                        className="inline-flex items-center gap-1 font-sans font-bold text-[#9E1C1C] hover:underline"
                      >
                        <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{openTicketsCount} laporan</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenUnitPage(unit.sppgId)}
                    className="min-h-[38px] px-3 py-1.5 flat-btn-outline text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Building2 className="w-3.5 h-3.5 text-[#2D7DA8]" aria-hidden="true" />
                    <span>Pantau Unit</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
