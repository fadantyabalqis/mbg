import React, { useEffect, useMemo, useRef } from 'react';
import {
  AlertCircle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  ThumbsUp,
  Utensils,
} from 'lucide-react';
import type { MenuItem } from '../types/simbg';
import {
  formatIndoDate,
  formatShortDay,
  formatUploadTimestamp,
  getTodayDateStr,
  shiftDateStr,
} from '../lib/utils';

interface CalendarArchiveProps {
  menus: MenuItem[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
  compactStripOnly?: boolean;
}

export const CalendarArchive: React.FC<CalendarArchiveProps> = ({
  menus,
  selectedDate,
  onSelectDate,
  compactStripOnly = false,
}) => {
  const today = getTodayDateStr();
  const menuByDate = new Map<string, MenuItem>(menus.map((m) => [m.date, m]));
  const stripRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const hasMountedScrollRef = useRef(false);

  const stripDates = useMemo(() => {
    const baseDates = Array.from({ length: 29 }, (_, idx) => shiftDateStr(today, idx - 14));
    if (baseDates.includes(selectedDate)) return baseDates;
    return Array.from({ length: 29 }, (_, idx) => shiftDateStr(selectedDate, idx - 14));
  }, [today, selectedDate]);

  useEffect(() => {
    if (!compactStripOnly) return;
    const container = stripRef.current;
    const activeEl = itemRefs.current[selectedDate];
    if (!container || !activeEl) return;

    const targetLeft =
      activeEl.offsetLeft - container.clientWidth / 2 + activeEl.offsetWidth / 2;

    container.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: hasMountedScrollRef.current ? 'smooth' : 'auto',
    });
    hasMountedScrollRef.current = true;
  }, [compactStripOnly, selectedDate, stripDates]);

  if (compactStripOnly) {
    return (
      <div className="pb-3.5 sm:pb-4 border-b border-[#E4ECF3]">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <h1 className="text-lg sm:text-2xl font-bold text-[#1B4965] font-display flex items-center gap-1.5 sm:gap-2 tracking-tight">
            <CalendarDays className="w-4 h-4 sm:w-5 sm:h-5 text-[#2D7DA8] shrink-0" aria-hidden="true" />
            <span>Menu Hari Ini</span>
          </h1>
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onSelectDate(shiftDateStr(selectedDate, -1))}
              aria-label="Tanggal sebelumnya"
              className="min-h-[40px] min-w-[40px] bg-transparent border-0 flex items-center justify-center text-[#1B4965] hover:text-[#2D7DA8] active:scale-95 transition-all"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onSelectDate(today)}
              className={`min-h-[40px] px-2 bg-transparent border-0 text-xs font-bold whitespace-nowrap active:scale-95 transition-all ${
                selectedDate === today
                  ? 'text-[#2D7DA8]'
                  : 'text-[#1B4965] hover:text-[#2D7DA8] underline underline-offset-4 decoration-[#D5E1EB]'
              }`}
            >
              Hari Ini
            </button>
            <button
              type="button"
              onClick={() => onSelectDate(shiftDateStr(selectedDate, 1))}
              aria-label="Tanggal berikutnya"
              className="min-h-[40px] min-w-[40px] bg-transparent border-0 flex items-center justify-center text-[#1B4965] hover:text-[#2D7DA8] active:scale-95 transition-all"
            >
              <ChevronRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          ref={stripRef}
          role="region"
          aria-label="Geser pilih tanggal menu"
          className="flex items-stretch gap-1.5 overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar touch-pan-x"
        >
          {stripDates.map((d) => {
            const { dayName, dayNum } = formatShortDay(d);
            const hasMenu = menuByDate.get(d);
            const isSelected = d === selectedDate;
            const isToday = d === today;
            return (
              <button
                key={d}
                ref={(el) => {
                  itemRefs.current[d] = el;
                }}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectDate(d)}
                className={`shrink-0 snap-center min-w-[50px] sm:min-w-[60px] min-h-[52px] sm:min-h-[58px] px-1.5 rounded-[2px] flex flex-col items-center justify-center gap-0.5 text-xs transition-colors ${
                  isSelected
                    ? 'bg-[#1B4965] text-[#FFFFFF]'
                    : hasMenu
                      ? 'bg-[#F5F8FB] text-[#1B4965] hover:bg-[#E6EFF6]'
                      : 'bg-transparent text-[#4B677B] hover:bg-[#F5F8FB]'
                }`}
              >
                <span className="text-[10px] sm:text-[11px] font-medium leading-none">
                  {isToday ? 'Ini' : dayName}
                </span>
                <span className="text-xs sm:text-sm font-bold font-mono tabular-nums leading-tight">
                  {dayNum}
                </span>
                <span
                  aria-hidden="true"
                  className={`w-3.5 sm:w-4 h-0.5 ${
                    !hasMenu
                      ? 'bg-transparent'
                      : hasMenu.stage === 'photo_ready'
                        ? isSelected
                          ? 'bg-[#86EFAC]'
                          : 'bg-[#166534]'
                        : isSelected
                          ? 'bg-[#FCD34D]'
                          : 'bg-[#D97706]'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const sortedMenus = [...menus].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="max-w-2xl mx-auto w-full space-y-6">
      <div className="pb-5 border-b border-[#D5E1EB] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="flat-tag mb-2">Arsip Sekolah</span>
          <h1 className="text-2xl sm:text-[2.25rem] leading-[1.15] font-bold text-[#1B4965] font-display tracking-tight text-balance">
            Arsip & Kalender Menu
          </h1>
          <p className="text-sm text-[#4B677B] mt-1 max-w-[60ch]">
            Pantau riwayat menu minggu berjalan dan jadwal menu hari berikutnya yang telah dirilis SPPG.
          </p>
        </div>
        <div className="shrink-0">
          <label htmlFor="archive-date-input" className="block text-xs font-medium text-[#1B4965] mb-1.5">
            Cari Tanggal Spesifik
          </label>
          <input
            id="archive-date-input"
            type="date"
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) onSelectDate(e.target.value);
            }}
            className="min-h-[44px] px-3 py-2 flat-input text-sm font-mono"
          />
        </div>
      </div>

      {sortedMenus.length === 0 ? (
        <div className="py-12 text-center">
          <CalendarDays className="w-8 h-8 text-[#2D7DA8] mx-auto mb-2" aria-hidden="true" />
          <p className="text-base font-bold text-[#1B4965]">Belum ada arsip menu tersimpan</p>
          <p className="text-sm text-[#4B677B] mt-1">
            Menu yang dipublikasikan admin SPPG akan muncul di daftar ini.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#E4ECF3]">
          {sortedMenus.map((m) => {
            const isSelected = m.date === selectedDate;
            const isToday = m.date === today;
            const isPhoto = m.stage === 'photo_ready' && m.photoUrls.length > 0;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectDate(m.date)}
                className={`w-full text-left py-4 px-2 sm:px-3 flex gap-4 items-start transition-colors ${
                  isSelected
                    ? 'bg-[#E6EFF6]/60'
                    : 'hover:bg-[#F5F8FB]'
                }`}
              >
                <div className="w-20 h-20 rounded-[2px] overflow-hidden bg-[#F5F8FB] border border-[#E4ECF3] shrink-0 flex items-center justify-center">
                  {isPhoto ? (
                    <img
                      src={m.photoUrls[0]}
                      alt={m.title}
                      width={80}
                      height={80}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Clock className="w-6 h-6 text-[#D97706]" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#4B677B]">
                    <span className="font-bold text-[#1B4965]">
                      {isToday ? 'Hari Ini' : formatIndoDate(m.date)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={isPhoto ? 'text-[#166534] font-semibold' : 'text-[#9A4B00] font-semibold'}>
                      {isPhoto ? 'Foto Asli' : 'Jadwal'}
                    </span>
                    {isPhoto &&
                      Boolean(formatUploadTimestamp(m.photoUploadedAt || m.photoTimestamps?.[0] || m.updatedAt)) && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-[11px] text-[#4B677B]">
                            Diunggah {formatUploadTimestamp(m.photoUploadedAt || m.photoTimestamps?.[0] || m.updatedAt)}
                          </span>
                        </>
                      )}
                  </div>
                  <h2 className="text-base font-bold text-[#1B4965] font-display truncate">{m.title}</h2>
                  <p className="text-xs text-[#4B677B] line-clamp-2">{m.components.join(' · ')}</p>
                  <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-[#4B677B] font-mono tabular-nums">
                    {isPhoto ? (
                      <>
                        <span className="inline-flex items-center gap-1">
                          <ThumbsUp className="w-3.5 h-3.5 text-[#166534]" aria-hidden="true" />
                          {m.reactionCounts?.enak || 0}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Utensils className="w-3.5 h-3.5 text-[#1B4965]" aria-hidden="true" />
                          {m.reactionCounts?.porsi_pas || 0}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5 text-[#9A4B00]" aria-hidden="true" />
                          {m.reactionCounts?.kurang_pas || 0}
                        </span>
                      </>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <Flame className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
                        {m.reactionCounts?.gasabar || 0} Gasabar
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
