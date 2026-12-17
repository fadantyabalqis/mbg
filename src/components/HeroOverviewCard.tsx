import React from 'react';
import { Camera, CheckCircle2, Clock } from 'lucide-react';
import type { MenuItem } from '../types/simbg';
import { formatUploadTimestamp } from '../lib/utils';

interface HeroOverviewCardProps {
  menus: MenuItem[];
  activeMenu: MenuItem | null;
  scopeTitle?: string;
}

export const HeroOverviewCard: React.FC<HeroOverviewCardProps> = ({
  menus,
  activeMenu,
  scopeTitle = 'Status Papan Menu',
}) => {
  const totalMenus = menus.length;
  const photoReadyCount = menus.filter(
    (m) => m.stage === 'photo_ready' && m.photoUrls.length > 0,
  ).length;
  const totalReactions = menus.reduce(
    (sum, m) =>
      sum +
      (m.reactionCounts?.enak || 0) +
      (m.reactionCounts?.porsi_pas || 0) +
      (m.reactionCounts?.kurang_pas || 0) +
      (m.reactionCounts?.gasabar || 0),
    0,
  );

  const isActivePhoto =
    activeMenu?.stage === 'photo_ready' && (activeMenu.photoUrls?.length || 0) > 0;

  return (
    <section
      aria-label={scopeTitle}
      className="bg-[#F5F8FB] border border-[#D5E1EB] p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center"
    >
      <div className="lg:col-span-7 space-y-3 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#4B677B]">
            {scopeTitle}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] text-xs font-semibold ${
              isActivePhoto
                ? 'bg-[#E7F6EC] border border-[#B7E4C7] text-[#166534]'
                : 'bg-[#FEF5E7] border border-[#F5D0A9] text-[#9A4B00]'
            }`}
          >
            {isActivePhoto ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#166534]" aria-hidden="true" />
                <span>Tahap 2: Foto Asli Tersedia</span>
              </>
            ) : (
              <>
                <Clock className="w-3.5 h-3.5 shrink-0 text-[#D97706]" aria-hidden="true" />
                <span>Tahap 1: Jadwal Menu</span>
              </>
            )}
          </span>
        </div>

        <div className="flex items-start gap-3">
          <div className="w-9 h-9 bg-[#1B4965] text-[#FFFFFF] flex items-center justify-center shrink-0">
            <Camera className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#1B4965] truncate">
              {activeMenu ? activeMenu.title : 'Siap Menerima Jadwal SPPG'}
            </p>
            <p className="text-xs text-[#4B677B] mt-0.5 leading-relaxed">
              {isActivePhoto
                ? (() => {
                    const ts = formatUploadTimestamp(
                      activeMenu?.photoUploadedAt ||
                        activeMenu?.photoTimestamps?.[0] ||
                        activeMenu?.updatedAt,
                    );
                    return ts
                      ? `Foto asli makanan kemasan tersedia (Diunggah ${ts}).`
                      : 'Foto asli makanan kemasan tersedia untuk dicek siswa & orang tua.';
                  })()
                : 'Jadwal dirilis awal oleh dapur SPPG, foto asli menyusul saat distribusi.'}
            </p>
          </div>
        </div>
      </div>

      <dl className="lg:col-span-5 grid grid-cols-3 divide-x divide-[#D5E1EB] pt-3 border-t border-[#D5E1EB] lg:pt-0 lg:border-t-0 lg:pl-6 lg:border-l lg:border-[#D5E1EB]">
        <div className="pr-3">
          <dt className="text-[11px] font-medium text-[#4B677B]">Menu Terbit</dt>
          <dd className="text-xl font-bold font-mono tabular-nums text-[#1B4965]">{totalMenus}</dd>
        </div>
        <div className="px-3">
          <dt className="text-[11px] font-medium text-[#4B677B]">Foto Asli</dt>
          <dd className="text-xl font-bold font-mono tabular-nums text-[#166534]">{photoReadyCount}</dd>
        </div>
        <div className="pl-3">
          <dt className="text-[11px] font-medium text-[#4B677B]">Reaksi Siswa</dt>
          <dd className="text-xl font-bold font-mono tabular-nums text-[#1B4965]">{totalReactions}</dd>
        </div>
      </dl>
    </section>
  );
};
