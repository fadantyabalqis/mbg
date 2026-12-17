import React, { useEffect, useMemo, useState } from 'react';
import { Lock, ShieldCheck, UserCheck, X } from 'lucide-react';
import type { SppgUnit, UserRole, VerifiedUserProfile } from '../types/simbg';
import {
  findBlacklistedWord,
  getUnitServedSchools,
  saveVerifiedUser,
  verifyUnitSchoolPin,
} from '../lib/utils';

interface UserVerificationModalProps {
  open: boolean;
  actionLabel: string;
  units: SppgUnit[];
  defaultSppgId?: string;
  initialProfile?: VerifiedUserProfile | null;
  onClose: () => void;
  onVerified: (profile: VerifiedUserProfile) => void;
}

export const UserVerificationModal: React.FC<UserVerificationModalProps> = ({
  open,
  actionLabel,
  units,
  defaultSppgId,
  initialProfile,
  onClose,
  onVerified,
}) => {
  const [name, setName] = useState(initialProfile?.name || '');
  const [role, setRole] = useState<UserRole>(initialProfile?.role || 'Siswa');
  const [selectedSppgId, setSelectedSppgId] = useState<string>(
    initialProfile?.sppgId || defaultSppgId || units[0]?.sppgId || '',
  );
  const [selectedSchool, setSelectedSchool] = useState<string>(initialProfile?.schoolName || '');
  const [classDetail, setClassDetail] = useState<string>('');
  const [contact, setContact] = useState(initialProfile?.contact || '');
  const [schoolPin, setSchoolPin] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const selectedUnit = useMemo(
    () => units.find((u) => u.sppgId === selectedSppgId) || units[0],
    [units, selectedSppgId],
  );

  const servedSchools = useMemo(
    () => (selectedUnit ? getUnitServedSchools(selectedUnit) : []),
    [selectedUnit],
  );

  useEffect(() => {
    if (!open) return;
    const initSppgId = initialProfile?.sppgId || defaultSppgId || units[0]?.sppgId || '';
    const initUnit = units.find((u) => u.sppgId === initSppgId) || units[0];
    const initSchools = initUnit ? getUnitServedSchools(initUnit) : [];

    setName(initialProfile?.name || '');
    setRole(initialProfile?.role || 'Siswa');
    setSelectedSppgId(initUnit?.sppgId || '');
    setSelectedSchool(
      initialProfile?.schoolName && initSchools.includes(initialProfile.schoolName)
        ? initialProfile.schoolName
        : initSchools[0] || '',
    );

    const existingParts = (initialProfile?.schoolOrClass || '').split(' · ');
    setClassDetail(
      existingParts.length > 1
        ? existingParts.slice(1).join(' · ')
        : initialProfile?.schoolOrClass || '',
    );
    setContact(initialProfile?.contact || '');
    setSchoolPin('');
    setErrorMsg('');
  }, [open, initialProfile, defaultSppgId, units]);

  useEffect(() => {
    if (!selectedUnit) return;
    const list = getUnitServedSchools(selectedUnit);
    if (!list.includes(selectedSchool)) {
      setSelectedSchool(list[0] || selectedUnit.schoolName);
    }
  }, [selectedUnit, selectedSchool]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isSameBoundSppg =
    Boolean(initialProfile?.pinVerified) && initialProfile?.sppgId === selectedUnit?.sppgId;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!selectedUnit) {
      setErrorMsg('Pilih sekolah dan unit SPPG terlebih dahulu.');
      return;
    }

    const cleanName = name.trim();
    const cleanClassDetail = classDetail.trim();
    const cleanContact = contact.trim();
    const chosenSchool = selectedSchool || selectedUnit.schoolName;

    if (cleanName.length < 2 || cleanName.length > 40) {
      setErrorMsg('Nama harus diisi minimal 2 sampai 40 karakter.');
      return;
    }
    if (findBlacklistedWord(cleanName, selectedUnit.blacklistWords || [])) {
      setErrorMsg('Nama mengandung kata yang tidak diizinkan.');
      return;
    }
    if (cleanClassDetail.length < 1 || cleanClassDetail.length > 40) {
      setErrorMsg('Isi kelas atau keterangan wali (contoh: XI PPLG 1 atau Wali 8A).');
      return;
    }

    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanContact);
    const digitsOnly = cleanContact.replace(/[\s-]/g, '');
    const isPhone = /^(\+62|62|0)[0-9]{8,13}$/.test(digitsOnly);
    if (!isEmail && !isPhone) {
      setErrorMsg('Masukkan Email yang valid atau No. HP aktif (contoh: 081234567890).');
      return;
    }

    if (selectedUnit.requireClassPin && (!isSameBoundSppg || schoolPin.trim().length > 0)) {
      if (!schoolPin.trim()) {
        setErrorMsg(
          `Masukkan Kode Sekolah / PIN Kelas resmi untuk ${selectedUnit.name} (minta ke wali kelas atau petugas SPPG sekolah Anda).`,
        );
        return;
      }
      setVerifying(true);
      try {
        const pinValid = await verifyUnitSchoolPin(selectedUnit, schoolPin);
        if (!pinValid) {
          setErrorMsg(
            `Kode Sekolah / PIN Kelas salah untuk ${chosenSchool} (${selectedUnit.name}). Pastikan Anda menggunakan kode resmi dari sekolah Anda.`,
          );
          setVerifying(false);
          return;
        }
      } catch {
        setErrorMsg('Gagal memverifikasi kode sekolah. Silakan coba lagi.');
        setVerifying(false);
        return;
      }
      setVerifying(false);
    }

    const profile: VerifiedUserProfile = {
      name: cleanName,
      role,
      sppgId: selectedUnit.sppgId,
      sppgName: selectedUnit.name,
      schoolName: chosenSchool,
      schoolOrClass: `${chosenSchool} · ${cleanClassDetail}`,
      contact: cleanContact,
      pinVerified: true,
      verifiedAt: new Date().toISOString(),
    };
    saveVerifiedUser(profile);
    onVerified(profile);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="verify-modal-title"
      className="fixed inset-0 z-[300] bg-[#1B4965]/75 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md flat-card p-5 sm:p-6 max-h-[90dvh] overflow-y-auto pb-safe space-y-4 flat-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1B4965] mb-1">
              <ShieldCheck className="w-4 h-4 text-[#2D7DA8]" aria-hidden="true" />
              <span>Verifikasi Sekolah &amp; PIN Kelas</span>
            </div>
            <h3 id="verify-modal-title" className="text-base font-bold text-[#1B4965] font-display">
              Verifikasi Sebelum {actionLabel}
            </h3>
            <p className="text-xs text-[#4B677B] mt-0.5 leading-relaxed">
              Akun dikunci ke 1 sekolah &amp; SPPG tujuan agar pihak luar tidak dapat menyalahgunakan vote, komentar, maupun laporan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal verifikasi"
            className="min-h-[44px] min-w-[44px] flat-btn-outline flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="verify-sppg" className="block text-xs font-bold text-[#1B4965] mb-1">
              Unit SPPG Pengelola *
            </label>
            <select
              id="verify-sppg"
              value={selectedUnit?.sppgId || ''}
              onChange={(e) => {
                setSelectedSppgId(e.target.value);
                setSchoolPin('');
                setErrorMsg('');
              }}
              className="w-full min-h-[44px] px-3 py-2 flat-input text-sm"
            >
              {units.map((u) => (
                <option key={u.sppgId} value={u.sppgId}>
                  {u.name} ({u.district || 'Kab. Banjarnegara'})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="verify-school" className="block text-xs font-bold text-[#1B4965] mb-1">
                Sekolah Anda *
              </label>
              <select
                id="verify-school"
                value={selectedSchool}
                onChange={(e) => setSelectedSchool(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 flat-input text-sm"
              >
                {servedSchools.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="verify-class-detail" className="block text-xs font-bold text-[#1B4965] mb-1">
                Kelas / Keterangan *
              </label>
              <input
                id="verify-class-detail"
                type="text"
                required
                maxLength={40}
                placeholder={role === 'Siswa' ? 'Contoh: XI PPLG 1' : 'Contoh: Wali Kelas 8A'}
                value={classDetail}
                onChange={(e) => setClassDetail(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 flat-input text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="verify-name" className="block text-xs font-bold text-[#1B4965] mb-1">
              Nama Lengkap / Panggilan *
            </label>
            <input
              id="verify-name"
              type="text"
              required
              maxLength={40}
              placeholder="Contoh: Raka Pratama"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 flat-input text-sm"
            />
          </div>

          <div>
            <span className="block text-xs font-bold text-[#1B4965] mb-1">Peran *</span>
            <div className="grid grid-cols-2 gap-2">
              {(['Siswa', 'Orang Tua/Wali'] as const).map((r) => {
                const selected = role === r;
                return (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setRole(r)}
                    className={`min-h-[44px] px-3 py-2 text-xs font-bold border transition-colors rounded-[2px] ${
                      selected
                        ? 'bg-[#1B4965] border-[#1B4965] text-[#FFFFFF]'
                        : 'bg-[#FFFFFF] border-[#D5E1EB] text-[#1B4965] hover:bg-[#F5F8FB]'
                    }`}
                  >
                    {r}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="verify-contact" className="block text-xs font-bold text-[#1B4965] mb-1">
              Email atau No. HP Aktif *
            </label>
            <input
              id="verify-contact"
              type="text"
              required
              maxLength={80}
              placeholder="Contoh: 081234567890 atau nama@email.com"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 flat-input text-sm"
            />
          </div>

          {selectedUnit?.requireClassPin && (
            <div className="p-3 flat-surface-muted border border-[#D5E1EB] rounded-[2px] space-y-1.5">
              <label
                htmlFor="verify-school-pin"
                className="text-xs font-bold text-[#1B4965] flex items-center gap-1.5"
              >
                <Lock className="w-3.5 h-3.5 text-[#2D7DA8]" aria-hidden="true" />
                <span>
                  Kode Sekolah / PIN Kelas {isSameBoundSppg ? '(Kosongkan jika tetap)' : '*'}
                </span>
              </label>
              <input
                id="verify-school-pin"
                type="password"
                required={!isSameBoundSppg}
                maxLength={20}
                placeholder="Masukkan kode dari wali kelas / SPPG sekolah"
                value={schoolPin}
                onChange={(e) => setSchoolPin(e.target.value)}
                className="w-full min-h-[42px] px-3 py-1.5 flat-input text-sm font-mono uppercase"
              />
              <p className="text-[11px] text-[#4B677B] leading-snug">
                Minta kode resmi ini ke wali kelas atau koordinator SPPG sekolah Anda untuk mencegah vote &amp; laporan palsu dari pihak luar.
              </p>
            </div>
          )}

          {errorMsg && (
            <p role="alert" className="text-xs text-[#9E1C1C] bg-[#FDECEC] border border-[#F5B7B1] rounded-[2px] px-3 py-2 font-semibold">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={verifying}
            className="w-full min-h-[44px] px-5 py-2.5 flat-btn-primary text-sm inline-flex items-center justify-center gap-2 active:scale-95 transition-transform duration-150"
          >
            <UserCheck className="w-4 h-4" aria-hidden="true" />
            <span>{verifying ? 'Memverifikasi Kode...' : 'Verifikasi & Kunci ke Sekolah Ini'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
