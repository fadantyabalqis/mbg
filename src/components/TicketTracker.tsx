import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Search, ShieldCheck, Wrench } from 'lucide-react';
import type { IncidentReport, IncidentStatus } from '../types/simbg';
import { fetchIncidentReportByTicket } from '../lib/simbgService';
import {
  formatTimestamp,
  formatUploadTimestamp,
  getEffectiveIncidentPriority,
  getSavedTickets,
} from '../lib/utils';

interface TicketTrackerProps {
  initialTicketCode?: string;
  demoReports?: IncidentReport[];
}

const STEPS: IncidentStatus[] = [
  'Menunggu Dicek',
  'Sedang Dicek',
  'Selesai Ditindaklanjuti',
];

export const TicketTracker: React.FC<TicketTrackerProps> = ({
  initialTicketCode,
  demoReports = [],
}) => {
  const [queryCode, setQueryCode] = useState(initialTicketCode || '');
  const [savedTickets, setSavedTickets] = useState<string[]>(getSavedTickets());
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<IncidentReport | null>(null);
  const [searched, setSearched] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const lookupTicket = async (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setErrorMsg('');
    setSearched(true);
    try {
      const localMatch = demoReports.find((r) => r.ticketCode.toUpperCase() === clean) || null;
      if (localMatch) {
        setReport(localMatch);
        return;
      }

      let res: IncidentReport | null = null;
      if (typeof window !== 'undefined') {
        try {
          const raw = window.localStorage.getItem('simbg_demo_reports');
          const parsed = raw ? (JSON.parse(raw) as Record<string, IncidentReport>) : {};
          res = parsed[clean] || null;
        } catch {
          // Ignore malformed localStorage
        }
      }

      if (!res) {
        res = await fetchIncidentReportByTicket(clean);
      }

      setReport(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memeriksa kode tiket.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setSavedTickets(getSavedTickets());
    if (initialTicketCode) {
      setQueryCode(initialTicketCode);
      void lookupTicket(initialTicketCode);
    }
  }, [initialTicketCode, demoReports]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void lookupTicket(queryCode);
  };

  const quickTicketCodes = Array.from(
    new Set([
      ...savedTickets,
      ...demoReports.slice(0, 4).map((r) => r.ticketCode),
    ]),
  );

  const currentStepIndex = report ? STEPS.indexOf(report.status) : -1;
  const effectivePriority = report ? getEffectiveIncidentPriority(report) : null;

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div className="pb-6 border-b border-[#D5E1EB] space-y-4">
        <div>
          <span className="flat-tag uppercase tracking-wider mb-2">Pelacakan Tiket</span>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#1B4965] font-display tracking-tight text-balance">
            Lacak Status Tiket Laporan
          </h1>
          <p className="text-sm text-[#4B677B] mt-1 max-w-[65ch]">
            Masukkan Kode Tiket yang kamu peroleh setelah mengirim laporan kendala untuk memantau tindak lanjut SPPG.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="ticket-code-input" className="block text-xs font-bold text-[#1B4965] mb-1.5">
              Kode Tiket Laporan
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="ticket-code-input"
                type="text"
                value={queryCode}
                onChange={(e) => setQueryCode(e.target.value.toUpperCase())}
                placeholder="Contoh: MBG-PUC201"
                className="flex-1 min-h-[44px] px-4 py-2 flat-input font-mono text-sm uppercase tracking-wider"
              />
              <button
                type="submit"
                disabled={loading || !queryCode.trim()}
                className="min-h-[44px] px-6 py-2 flat-btn-primary text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
              >
                <Search className="w-4 h-4" aria-hidden="true" />
                <span>{loading ? 'Mencari...' : 'Cek Tiket'}</span>
              </button>
            </div>
          </div>
        </form>

        {quickTicketCodes.length > 0 && (
          <div className="pt-2 space-y-2">
            <p className="text-xs font-semibold text-[#4B677B]">
              Tiket tersimpan & contoh aktif:
            </p>
            <div className="flex flex-wrap gap-2">
              {quickTicketCodes.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    setQueryCode(code);
                    void lookupTicket(code);
                  }}
                  className="min-h-[40px] px-3.5 py-1.5 flat-btn-outline text-xs font-mono font-bold text-[#1B4965]"
                >
                  {code}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {errorMsg && (
        <div role="alert" className="rounded-[2px] bg-[#FDECEC] border border-[#F5B7B1] p-4 text-sm text-[#9E1C1C] font-semibold">
          {errorMsg}
        </div>
      )}

      {searched && !loading && !report && !errorMsg && (
        <div className="py-10 text-center">
          <Search className="w-7 h-7 text-[#2D7DA8] mx-auto mb-2" aria-hidden="true" />
          <p className="text-base font-bold text-[#1B4965]">Tiket tidak ditemukan</p>
          <p className="text-xs text-[#4B677B] mt-1">
            Pastikan format Kode Tiket benar (contoh: <span className="font-mono">MBG-PUC201</span>).
          </p>
        </div>
      )}

      {report && (
        <div className="space-y-6 flat-slide-up">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-[#E4ECF3]">
            <div className="space-y-1">
              <span className="text-xs text-[#4B677B] block">Kode Tiket</span>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold font-mono tabular-nums text-[#1B4965]">
                  {report.ticketCode}
                </h2>
                {effectivePriority && (
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-[2px] border ${
                      effectivePriority === 'prioritas'
                        ? 'bg-[#FDECEC] border-[#F5B7B1] text-[#9E1C1C]'
                        : 'bg-[#FEF5E7] border-[#F5D0A9] text-[#9A4B00]'
                    }`}
                  >
                    {effectivePriority === 'prioritas'
                      ? 'Kendala Prioritas'
                      : 'Bahan Evaluasi'}
                  </span>
                )}
              </div>
            </div>
            <div className="text-xs font-mono text-[#4B677B]">
              Dikirim: {formatTimestamp(report.createdAt)} · {report.className}
            </div>
          </div>

          <ol className="divide-y divide-[#E4ECF3]">
            {STEPS.map((step, idx) => {
              const reached = idx <= currentStepIndex;
              const isCurrent = idx === currentStepIndex;
              const isFinalResolved = isCurrent && idx === STEPS.length - 1;
              return (
                <li
                  key={step}
                  className={`py-3 px-3 flex items-center justify-between gap-3 ${
                    isFinalResolved
                      ? 'bg-[#E7F6EC] border border-[#B7E4C7] text-[#166534] font-bold'
                      : isCurrent
                        ? 'bg-[#1B4965] text-[#FFFFFF] font-bold'
                        : reached
                          ? 'bg-[#E7F6EC] text-[#166534] font-semibold'
                          : 'bg-[#F5F8FB] text-[#4B677B]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono tabular-nums text-xs w-5">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    {idx === 0 && <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />}
                    {idx === 1 && <Wrench className="w-4 h-4 shrink-0" aria-hidden="true" />}
                    {idx === 2 && <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />}
                    <span className="text-sm">{step}</span>
                  </div>
                  <span className="text-xs font-mono">
                    {isCurrent ? 'Status Aktif' : reached ? 'Terlewati' : 'Menunggu'}
                  </span>
                </li>
              );
            })}
          </ol>

          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-3.5 px-4 flat-surface-muted border border-[#E4ECF3] text-xs">
              <div>
                <span className="text-[#4B677B] block">Menu Terkait</span>
                <span className="font-bold text-[#1B4965]">{report.menuTitle} ({report.menuDate})</span>
              </div>
              <div>
                <span className="text-[#4B677B] block">Kategori Kendala</span>
                <span className="font-bold text-[#1B4965]">{report.category}</span>
              </div>
              <div>
                <span className="text-[#4B677B] block">Klasifikasi Penanganan</span>
                <span className="font-bold text-[#1B4965]">
                  {effectivePriority === 'prioritas'
                    ? 'Kendala Prioritas (Segera Dicek)'
                    : 'Bahan Evaluasi (Perbaikan Ringan)'}
                </span>
              </div>
            </div>

            <div>
              <p className="text-xs font-bold text-[#4B677B] mb-1">Deskripsi Laporan</p>
              <p className="text-sm text-[#1B4965] leading-relaxed max-w-[72ch]">{report.description}</p>
            </div>

            {report.photoUrl && (
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#4B677B]">Foto Bukti</p>
                  {Boolean(formatUploadTimestamp(report.photoUploadedAt || report.createdAt)) && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#4B677B]">
                      <Clock className="w-3 h-3 text-[#2D7DA8] shrink-0" aria-hidden="true" />
                      <span>
                        Diunggah: {formatUploadTimestamp(report.photoUploadedAt || report.createdAt)}
                      </span>
                    </span>
                  )}
                </div>
                <img
                  src={report.photoUrl}
                  alt="Foto bukti laporan"
                  width={640}
                  height={360}
                  referrerPolicy="no-referrer"
                  className="w-full max-h-64 object-cover rounded-[2px]"
                />
              </div>
            )}

            <div className="p-4 rounded-[2px] bg-[#E7F6EC] border border-[#B7E4C7] space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#166534]">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>Catatan Tindak Lanjut SPPG</span>
              </div>
              <p className="text-sm text-[#1B4965] max-w-[72ch]">
                {report.adminNote || 'Laporan sedang dalam antrean peninjauan petugas SPPG.'}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
