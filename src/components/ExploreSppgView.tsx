import React, { useMemo, useState } from 'react';
import { BadgeCheck, BookmarkCheck, Building2, Camera, Clock, MapPin, Phone, Plus, Search, ShieldAlert } from 'lucide-react';
import type { MenuItem, SppgUnit } from '../types/simbg';
import { getTodayDateStr, getUnitServedSchools } from '../lib/utils';

interface ExploreSppgViewProps {
  units: SppgUnit[];
  menus: MenuItem[];
  followedIds: string[];
  onToggleFollow: (sppgId: string) => void;
  onOpenFollowedFeed: () => void;
}

export const ExploreSppgView: React.FC<ExploreSppgViewProps> = ({
  units,
  menus,
  followedIds,
  onToggleFollow,
  onOpenFollowedFeed,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState<string>('Semua');
  const today = getTodayDateStr();

  const followedUnits = useMemo(
    () => units.filter((u) => followedIds.includes(u.sppgId)),
    [units, followedIds],
  );
  const primaryUnit = followedUnits[0] || units[0];

  const districts = useMemo(() => {
    const set = new Set<string>();
    units.forEach((u) => {
      if (u.district) set.add(u.district);
    });
    return ['Semua', ...Array.from(set)];
  }, [units]);

  const filteredUnits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return units.filter((u) => {
      const matchesDistrict = selectedDistrict === 'Semua' || u.district === selectedDistrict;
      if (!matchesDistrict) return false;
      if (!q) return true;
      const schools = getUnitServedSchools(u);
      return (
        u.name.toLowerCase().includes(q) ||
        schools.some((s) => s.toLowerCase().includes(q)) ||
        (u.district || '').toLowerCase().includes(q) ||
        (u.address || '').toLowerCase().includes(q)
      );
    });
  }, [units, searchQuery, selectedDistrict]);

  const primarySchools = primaryUnit ? getUnitServedSchools(primaryUnit) : [];

  return (
    <div className="max-w-3xl mx-auto w-full space-y-6 flat-slide-up">
      <div className="pb-6 border-b border-[#D5E1EB] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#4B677B]">
              Portal MBG Kabupaten Banjarnegara · Profil & Multi-SPPG
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#1B4965] font-display tracking-tight text-balance">
              {followedUnits.length === 1 && primaryUnit
                ? primaryUnit.name
                : followedUnits.length > 1
                  ? `${followedUnits.length} Unit SPPG Banjarnegara Diikuti`
                  : 'Profil & Direktori SPPG Banjarnegara'}
            </h1>
            <p className="text-sm text-[#4B677B] max-w-[70ch]">
              {followedUnits.length === 1 && primaryUnit
                ? `${primarySchools.length} sekolah dilayani · ${primaryUnit.address || 'Kab. Banjarnegara'}`
                : followedUnits.length > 1
                  ? `Menampilkan jadwal menu dari: ${followedUnits.map((u) => u.name).join(', ')}.`
                  : 'Tandai unit SPPG sekolah di Kabupaten Banjarnegara agar menu hariannya tampil di halaman Menu Hari Ini.'}
            </p>
          </div>
          <div className="text-left sm:text-right shrink-0">
            <p className="text-xs font-medium text-[#4B677B]">Kelola SPPG ({units.length})</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-[#1B4965]">
              {followedIds.length} / {units.length} diikuti
            </p>
          </div>
        </div>

        {followedUnits.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {followedUnits.map((u) => (
              <span
                key={u.sppgId}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#E7F6EC] border border-[#B7E4C7] text-xs font-semibold text-[#166534]"
              >
                <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{u.name}</span>
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#4B677B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="explore-sppg-search" className="sr-only">
              Cari nama SPPG, sekolah, atau kecamatan di Banjarnegara
            </label>
            <input
              id="explore-sppg-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari sekolah, dapur SPPG, atau kecamatan (mis. Bawang, Wanayasa)..."
              className="w-full min-h-[44px] pl-10 pr-4 py-2 flat-input text-sm"
            />
          </div>
          {followedIds.length > 0 && (
            <button
              type="button"
              onClick={onOpenFollowedFeed}
              className="min-h-[44px] px-5 py-2 flat-btn-primary text-xs sm:text-sm whitespace-nowrap shrink-0"
            >
              Lihat Menu Hari Ini
            </button>
          )}
        </div>

        <div className="flex overflow-x-auto sm:flex-wrap items-center gap-1.5 sm:gap-2 pt-1 -mx-4 px-4 sm:mx-0 sm:px-0 pb-1" role="group" aria-label="Filter kecamatan Banjarnegara">
          {districts.map((dist) => {
            const active = selectedDistrict === dist;
            return (
              <button
                key={dist}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedDistrict(dist)}
                className={`min-h-[44px] sm:min-h-[40px] px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#1B4965] text-[#FFFFFF]'
                    : 'bg-[#F5F8FB] text-[#1B4965] hover:bg-[#E6EFF6]'
                }`}
              >
                {dist === 'Semua' ? 'Semua Kecamatan' : dist}
              </button>
            );
          })}
        </div>
      </div>

      {filteredUnits.length === 0 ? (
        <div className="py-12 text-center space-y-2">
          <Building2 className="w-8 h-8 text-[#2D7DA8] mx-auto" aria-hidden="true" />
          <p className="text-base font-bold text-[#1B4965]">Unit SPPG tidak ditemukan</p>
          <p className="text-xs text-[#4B677B]">
            Coba kata kunci lain atau pilih filter Semua Kecamatan.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#E4ECF3]">
          {filteredUnits.map((unit) => {
            const isFollowed = followedIds.includes(unit.sppgId);
            const schools = getUnitServedSchools(unit);
            const unitMenus = menus.filter((m) => m.sppgId === unit.sppgId);
            const todayMenu = unitMenus.find((m) => m.date === today) || unitMenus[0];
            const isPhotoReady = todayMenu?.stage === 'photo_ready' && todayMenu.photoUrls.length > 0;

            return (
              <article
                key={unit.sppgId}
                className="py-5 px-2 sm:px-3 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#F5F8FB] transition-colors"
              >
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#4B677B]">
                    {unit.district && (
                      <span className="font-bold text-[#1B4965]">{unit.district}</span>
                    )}
                    {unit.verificationStatus === 'verified' ? (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] bg-[#E7F6EC] border border-[#B7E4C7] text-[11px] font-bold text-[#166534]">
                        <BadgeCheck className="w-3.5 h-3.5 text-[#166534]" aria-hidden="true" />
                        <span>Terverifikasi</span>
                      </span>
                    ) : unit.verificationStatus === 'suspended' ? (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] bg-[#FDECEC] border border-[#F5B7B1] text-[11px] font-bold text-[#9E1C1C]">
                        <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Ditangguhkan</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] bg-[#FEF5E7] border border-[#F5D0A9] text-[11px] font-bold text-[#9A4B00]">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Menunggu Verifikasi</span>
                      </span>
                    )}
                    {isFollowed && (
                      <span className="font-bold text-[#1B4965] bg-[#E6EFF6] border border-[#D5E1EB] px-2 py-0.5 rounded-[2px]">
                        Diikuti
                      </span>
                    )}
                  </div>

                  <h2 className="text-lg font-bold text-[#1B4965] font-display leading-snug">
                    {unit.name}
                  </h2>

                  {schools.length > 0 && (
                    <p className="text-xs text-[#1B4965] flex items-start gap-1.5 leading-relaxed">
                      <Building2 className="w-3.5 h-3.5 text-[#2D7DA8] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        <strong className="font-semibold">Melayani {schools.length} sekolah:</strong>{' '}
                        <span className="text-[#4B677B]">{schools.join(', ')}</span>
                      </span>
                    </p>
                  )}

                  {(unit.address || unit.picContact) && (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4B677B]">
                      {unit.address && (
                        <span className="inline-flex items-start gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#2D7DA8] shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{unit.address}</span>
                        </span>
                      )}
                      {(unit.picName || unit.picContact) && (
                        <span className="inline-flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-[#2D7DA8] shrink-0" aria-hidden="true" />
                          <span>
                            {unit.picName || 'PIC'}{' '}
                            {unit.picContact && (
                              <span className="font-mono font-semibold text-[#1B4965]">
                                ({unit.picContact})
                              </span>
                            )}
                          </span>
                        </span>
                      )}
                    </div>
                  )}

                  {todayMenu && (
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5 text-xs">
                      <span className="inline-flex items-center gap-1 font-semibold">
                        {isPhotoReady ? (
                          <span className="inline-flex items-center gap-1 text-[#166534]">
                            <Camera className="w-3.5 h-3.5 text-[#166534]" aria-hidden="true" />
                            <span>Foto Asli:</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[#9A4B00]">
                            <Clock className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
                            <span>Jadwal:</span>
                          </span>
                        )}
                      </span>
                      <span className="font-medium text-[#1B4965] truncate max-w-full">
                        {todayMenu.title}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end shrink-0">
                  <button
                    type="button"
                    aria-pressed={isFollowed}
                    onClick={() => onToggleFollow(unit.sppgId)}
                    className={`w-full sm:w-auto min-h-[44px] px-4 py-2 text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 active:scale-95 transition-transform duration-150 ${
                      isFollowed ? 'flat-btn-primary' : 'flat-btn-outline'
                    }`}
                  >
                    {isFollowed ? (
                      <>
                        <BookmarkCheck className="w-4 h-4 text-[#86EFAC]" aria-hidden="true" />
                        <span>Ditandai</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4" aria-hidden="true" />
                        <span>Ikuti SPPG</span>
                      </>
                    )}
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
