import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  Flag,
  Globe,
  ImagePlus,
  Lock,
  MessageSquare,
  Send,
  ShieldCheck,
  Smile,
  UserCheck,
  X,
  ZoomIn,
} from 'lucide-react';
import type {
  CommentItem,
  CommentVisibility,
  ReactionCounts,
  ReactionType,
  SppgUnit,
  VerifiedUserProfile,
} from '../types/simbg';
import { CameraCaptureModal } from './CameraCaptureModal';
import {
  checkCommentRateLimit,
  compressAndUploadImage,
  findBlacklistedWord,
  formatTimestamp,
  formatUploadTimestamp,
  getStoredStudentIdentity,
  recordCommentSubmitted,
  saveStudentIdentity,
} from '../lib/utils';

interface CommentsPanelProps {
  menuId: string;
  menuTitle: string;
  sppgUnit: SppgUnit;
  comments: CommentItem[];
  loading: boolean;
  error?: string;
  deviceId: string;
  verifiedUser?: VerifiedUserProfile | null;
  onRequestVerification?: () => void;
  modalOpen: boolean;
  onCloseModal: () => void;
  variant?: 'modal' | 'inline';
  idSuffix?: string;
  isPhotoReady?: boolean;
  reactionCounts?: ReactionCounts;
  userReaction?: ReactionType | null;
  onReact?: (reaction: ReactionType) => void;
  onSubmitComment: (input: {
    nickname: string;
    className: string;
    content: string;
    photoUrl?: string;
    photoUploadedAt?: string;
    visibility: CommentVisibility;
  }) => Promise<void>;
  onFlagComment: (comment: CommentItem) => Promise<void>;
  onRetryLoad?: () => void;
}

export const CommentsPanel: React.FC<CommentsPanelProps> = ({
  menuId,
  menuTitle,
  sppgUnit,
  comments,
  loading,
  error,
  deviceId,
  verifiedUser,
  onRequestVerification,
  modalOpen,
  onCloseModal,
  variant = 'modal',
  idSuffix,
  isPhotoReady = true,
  reactionCounts,
  userReaction,
  onReact,
  onSubmitComment,
  onFlagComment,
  onRetryLoad,
}) => {
  const saved = getStoredStudentIdentity();
  const [nickname, setNickname] = useState(
    verifiedUser ? `${verifiedUser.name} (${verifiedUser.role})` : saved?.nickname || '',
  );
  const [className, setClassName] = useState(
    verifiedUser ? verifiedUser.schoolOrClass : saved?.className || '',
  );
  const [content, setContent] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoUploadedAt, setPhotoUploadedAt] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [visibility, setVisibility] = useState<CommentVisibility>('public');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [flaggingId, setFlaggingId] = useState<string | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<{ url: string; uploadedAt?: unknown } | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const QUICK_EMOJIS = [
    '😋', '🍱', '👍', '❤️', '🔥', '😊', '🙏', '🌶️',
    '👌', '✨', '😅', '🤔', '👏', '💯', '😢', '🥗',
  ];

  useEffect(() => {
    if (verifiedUser) {
      setNickname(`${verifiedUser.name} (${verifiedUser.role})`);
      setClassName(verifiedUser.schoolOrClass);
    }
  }, [verifiedUser]);

  useEffect(() => {
    if (!modalOpen) {
      setEmojiOpen(false);
      setCameraOpen(false);
      setErrorMsg('');
    }
  }, [modalOpen]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 108)}px`;
  }, [content, modalOpen]);

  const isBoundToThisUnit = Boolean(
    verifiedUser?.pinVerified && verifiedUser.sppgId === sppgUnit.sppgId,
  );
  const isBoundElsewhere = Boolean(
    verifiedUser?.pinVerified && verifiedUser.sppgId !== sppgUnit.sppgId,
  );

  const visibleComments = comments.filter(
    (c) =>
      c.status === 'visible' &&
      (c.visibility !== 'sppg_only' || c.authorDeviceId === deviceId),
  );

  useEffect(() => {
    if ((!modalOpen && !previewPhoto) || cameraOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (previewPhoto) setPreviewPhoto(null);
        else onCloseModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen, previewPhoto, cameraOpen, onCloseModal]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setUploadingPhoto(true);
    try {
      const res = await compressAndUploadImage(file);
      setPhotoUrl(res.url);
      setPhotoUploadedAt(res.uploadedAt);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengunggah foto komentar.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleInsertEmoji = (emoji: string) => {
    const el = textareaRef.current;
    if (!el) {
      setContent((prev) => `${prev}${emoji}`);
      return;
    }
    const start = el.selectionStart ?? content.length;
    const end = el.selectionEnd ?? content.length;
    const nextValue = `${content.slice(0, start)}${emoji}${content.slice(end)}`;
    setContent(nextValue);
    window.requestAnimationFrame(() => {
      el.focus();
      const pos = start + emoji.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setErrorMsg('');

    if ((!verifiedUser || !verifiedUser.pinVerified) && onRequestVerification) {
      onRequestVerification();
      return;
    }

    if (isBoundElsewhere && verifiedUser) {
      setErrorMsg(
        `Akun Anda terkunci ke ${verifiedUser.schoolName} (${verifiedUser.sppgName}). Komentar hanya dibuka untuk siswa/wali binaan ${sppgUnit.name}.`,
      );
      return;
    }

    const cleanName = (verifiedUser ? `${verifiedUser.name} (${verifiedUser.role})` : nickname).trim();
    const cleanClass = (verifiedUser ? verifiedUser.schoolOrClass : className).trim();
    const rawContent = content.trim();
    const cleanContent = rawContent || (photoUrl ? '📷 Foto menu' : '');

    if (cleanName.length < 2 || cleanName.length > 60) {
      setErrorMsg('Nama harus 2 sampai 60 karakter.');
      return;
    }
    if (cleanClass.length < 1 || cleanClass.length > 120) {
      setErrorMsg('Isi sekolah atau kelas kamu (contoh: X RPL 1).');
      return;
    }
    if (!photoUrl && (cleanContent.length < 2 || cleanContent.length > 500)) {
      setErrorMsg('Komentar harus 2 sampai 500 karakter.');
      return;
    }
    if (cleanContent.length > 500) {
      setErrorMsg('Komentar maksimal 500 karakter.');
      return;
    }

    const badWord = findBlacklistedWord(
      `${cleanName} ${cleanContent}`,
      sppgUnit.blacklistWords || [],
    );
    if (badWord) {
      setErrorMsg(
        'Komentar ditolak filter anti-spam/kata kasar. Mohon gunakan bahasa yang sopan dan membangun.',
      );
      return;
    }

    const rateCheck = checkCommentRateLimit(cleanContent);
    if (!rateCheck.allowed) {
      setErrorMsg(rateCheck.reason || 'Mohon tunggu jeda 30 detik sebelum mengirim komentar lagi.');
      return;
    }

    setSubmitting(true);
    try {
      saveStudentIdentity({ nickname: cleanName, className: cleanClass });
      await onSubmitComment({
        nickname: cleanName,
        className: cleanClass,
        content: cleanContent,
        photoUrl: photoUrl || undefined,
        photoUploadedAt: photoUrl ? photoUploadedAt || new Date().toISOString() : undefined,
        visibility,
      });
      recordCommentSubmitted(cleanContent);
      setContent('');
      setPhotoUrl('');
      setPhotoUploadedAt('');
      setVisibility('public');
      setEmojiOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim komentar.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFlag = async (c: CommentItem) => {
    if (c.flaggedByDevices.includes(deviceId) || flaggingId) return;
    setFlaggingId(c.id);
    try {
      await onFlagComment(c);
    } finally {
      setFlaggingId(null);
    }
  };

  const isInline = variant === 'inline';
  if (!isInline && !modalOpen && !previewPhoto) return null;

  const uniqueKey = `${menuId}-${idSuffix || variant}`;
  const photoInputId = `comment-photo-upload-${uniqueKey}`;
  const contentInputId = `comment-content-${uniqueKey}`;

  const commentsBody = (
    <div className={`flex-1 overflow-y-auto ${isInline ? 'px-4 py-3 space-y-3.5' : 'px-4 sm:px-5 py-4 space-y-4'}`}>
              {onReact && (() => {
                const allVoteOptions: { key: ReactionType; emoji: string; label: string; count: number }[] = [
                  { key: 'enak', emoji: '😋', label: 'Enak', count: reactionCounts?.enak || 0 },
                  { key: 'porsi_pas', emoji: '🍱', label: 'Porsi Pas', count: reactionCounts?.porsi_pas || 0 },
                  { key: 'kurang_pas', emoji: '🌶️', label: 'Kurang Pas', count: reactionCounts?.kurang_pas || 0 },
                  { key: 'gasabar', emoji: '🔥', label: 'Gasabar', count: reactionCounts?.gasabar || 0 },
                ];
                const visibleOptions = isPhotoReady
                  ? allVoteOptions
                  : allVoteOptions.filter((opt) => opt.key === 'gasabar');
                const totalVotes = visibleOptions.reduce((sum, opt) => sum + opt.count, 0);
                const statusText = !isPhotoReady
                  ? userReaction === 'gasabar'
                    ? `${totalVotes} suara · Sudah dipilih`
                    : `${totalVotes} suara`
                  : userReaction === 'gasabar'
                    ? `${totalVotes} suara · Nilai rasa & porsi`
                    : userReaction
                      ? `${totalVotes} suara · Sudah memilih`
                      : `${totalVotes} suara · Pilih 1`;

                return (
                  <div className="p-3.5 bg-[#F5F8FB] border border-[#D5E1EB] rounded-xl space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#1B4965]">
                        {isPhotoReady ? 'Voting Penilaian Menu' : 'Antusiasme Menu'}
                      </span>
                      <span className="font-mono tabular-nums text-[11px] text-[#4B677B]">
                        {statusText}
                      </span>
                    </div>
                    {!isPhotoReady && (
                      <p className="text-[11px] text-[#4B677B] leading-snug">
                        Penilaian rasa &amp; porsi akan muncul setelah foto asli makanan diunggah SPPG.
                      </p>
                    )}
                    {isBoundElsewhere && verifiedUser && (
                      <p className="text-[11px] text-[#9A4B00] bg-[#FEF5E7] border border-[#F5D0A9] px-2.5 py-1.5 rounded-[4px] leading-snug">
                        Vote terkunci: akun Anda terikat ke <strong>{verifiedUser.schoolName}</strong> ({verifiedUser.sppgName}).
                      </p>
                    )}
                    {!isBoundToThisUnit && !isBoundElsewhere && (
                      <p className="text-[11px] text-[#4B677B] leading-snug">
                        Klik salah satu pilihan untuk verifikasi sekolah &amp; PIN kelas terlebih dahulu.
                      </p>
                    )}
                    <div className="space-y-1.5">
                      {visibleOptions.map((opt) => {
                        const pct = totalVotes > 0 ? Math.round((opt.count / totalVotes) * 100) : 0;
                        const selected = userReaction === opt.key;
                        const isTasteVote = opt.key !== 'gasabar';
                        const isDisabled =
                          isBoundElsewhere ||
                          (Boolean(userReaction) &&
                            !(isPhotoReady && userReaction === 'gasabar' && isTasteVote));

                        return (
                          <button
                            key={opt.key}
                            type="button"
                            disabled={isDisabled}
                            aria-pressed={selected}
                            onClick={() => onReact(opt.key)}
                            className={`relative w-full min-h-[40px] px-3 py-1.5 rounded-lg border text-left overflow-hidden flex items-center justify-between gap-2 transition-colors ${
                              selected
                                ? 'border-[#1B4965] bg-[#FFFFFF] font-bold text-[#1B4965]'
                                : isDisabled
                                  ? 'border-[#E4ECF3] bg-[#FFFFFF] text-[#4B677B] opacity-75'
                                  : 'border-[#D5E1EB] bg-[#FFFFFF] hover:border-[#1B4965] text-[#1B4965]'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              style={{ width: `${pct}%` }}
                              className={`absolute inset-y-0 left-0 transition-all duration-300 ${
                                selected ? 'bg-[#E7F6EC]' : 'bg-[#E6EFF6]'
                              }`}
                            />
                            <span className="relative z-10 inline-flex items-center gap-1.5 text-xs">
                              <span aria-hidden="true">{opt.emoji}</span>
                              <span>{opt.label}</span>
                              {selected && (
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#166534] shrink-0" aria-hidden="true" />
                              )}
                            </span>
                            <span className="relative z-10 font-mono tabular-nums text-[11px] font-bold text-[#1B4965] shrink-0">
                              {isPhotoReady ? (
                                <>
                                  {pct}% <span className="font-normal text-[#4B677B]">({opt.count})</span>
                                </>
                              ) : (
                                <span>{opt.count} suara</span>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {loading ? (
                <div className="space-y-3" aria-live="polite">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="py-3 border-b border-[#E4ECF3] last:border-b-0 space-y-2">
                      <div className="h-3.5 w-1/3 flat-shimmer" />
                      <div className="h-3.5 w-5/6 flat-shimmer" />
                    </div>
                  ))}
                </div>
              ) : error ? (
                <div className="p-4 bg-[#FDECEC] border border-[#F5B7B1] space-y-2 rounded-[2px]">
                  <p className="text-xs text-[#9E1C1C] font-semibold">{error}</p>
                  {onRetryLoad && (
                    <button
                      type="button"
                      onClick={onRetryLoad}
                      className="min-h-[44px] px-4 py-1.5 flat-btn-outline text-xs font-semibold text-[#1B4965]"
                    >
                      Muat Ulang Komentar
                    </button>
                  )}
                </div>
              ) : visibleComments.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <MessageSquare className="w-7 h-7 text-[#2D7DA8] mx-auto" aria-hidden="true" />
                  <p className="text-sm font-bold text-[#1B4965]">Belum ada komentar</p>
                  <p className="text-xs text-[#4B677B]">
                    Jadilah yang pertama berbagi pendapat atau foto menu hari ini.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#E4ECF3]">
                  {visibleComments.map((c) => {
                    const alreadyFlagged = c.flaggedByDevices.includes(deviceId);
                    const isPrivate = c.visibility === 'sppg_only';
                    return (
                      <div key={c.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                            <span className="font-bold text-[#1B4965]">{c.nickname}</span>
                            <span aria-hidden="true" className="text-[#4B677B]">·</span>
                            <span className="text-[#4B677B]">{c.className}</span>
                            <span aria-hidden="true" className="text-[#4B677B]">·</span>
                            <span className="text-[#4B677B] font-mono text-[11px]">
                              {formatTimestamp(c.createdAt)}
                            </span>
                            {isPrivate && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#F5F8FB] border border-[#D5E1EB] text-[11px] font-semibold text-[#1B4965] rounded-[2px]">
                                <Lock className="w-3 h-3" aria-hidden="true" />
                                <span>Privat ke SPPG</span>
                              </span>
                            )}
                          </div>
                          {!isPrivate && (
                            <button
                              type="button"
                              disabled={alreadyFlagged || flaggingId === c.id}
                              onClick={() => handleFlag(c)}
                              aria-label={
                                alreadyFlagged
                                  ? 'Komentar sudah dilaporkan'
                                  : `Laporkan komentar dari ${c.nickname}`
                              }
                              className={`min-h-[36px] min-w-[36px] px-2 text-xs inline-flex items-center justify-center gap-1 transition-colors shrink-0 rounded-[2px] ${
                                alreadyFlagged
                                  ? 'text-[#9E1C1C] bg-[#FDECEC]'
                                  : 'text-[#4B677B] hover:text-[#1B4965] hover:bg-[#F5F8FB]'
                              }`}
                            >
                              <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                              {c.flagCount > 0 && (
                                <span className="font-mono tabular-nums">{c.flagCount}</span>
                              )}
                            </button>
                          )}
                        </div>

                        <p className="text-sm text-[#1B4965] leading-relaxed break-words">
                          {c.content}
                        </p>

                        {c.photoUrl && (
                          <div className="space-y-1">
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewPhoto({
                                  url: c.photoUrl || '',
                                  uploadedAt: c.photoUploadedAt || c.createdAt,
                                })
                              }
                              aria-label={`Lihat foto komentar dari ${c.nickname}`}
                              className="group relative w-28 h-28 rounded-[2px] overflow-hidden border border-[#D5E1EB] bg-[#F5F8FB] block"
                            >
                              <img
                                src={c.photoUrl}
                                alt={`Foto komentar ${c.nickname}`}
                                width={112}
                                height={112}
                                loading="lazy"
                                className="w-full h-full object-cover"
                              />
                              <span className="absolute bottom-1.5 right-1.5 text-[#FFFFFF] drop-shadow-[0_1px_3px_rgba(15,44,61,0.95)]">
                                <ZoomIn className="w-4 h-4" aria-hidden="true" />
                              </span>
                            </button>
                            {Boolean(formatUploadTimestamp(c.photoUploadedAt || c.createdAt)) && (
                              <p className="inline-flex items-center gap-1 text-[11px] font-mono text-[#4B677B]">
                                <Clock className="w-3 h-3 text-[#2D7DA8] shrink-0" aria-hidden="true" />
                                <span>Diunggah: {formatUploadTimestamp(c.photoUploadedAt || c.createdAt)}</span>
                              </p>
                            )}
                          </div>
                        )}

                        {c.adminReplyText && (
                          <div className="mt-2 p-3 bg-[#E7F6EC] border border-[#B7E4C7] rounded-[2px] space-y-1">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-[#166534]">
                              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Balasan Resmi {sppgUnit.name}</span>
                            </div>
                            <p className="text-xs text-[#166534] leading-relaxed">{c.adminReplyText}</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
    </div>
  );

  const commentForm = isBoundElsewhere && verifiedUser ? (
    <div
      className={`${isInline ? 'px-3 py-3' : 'px-3 sm:px-4 py-3 pb-safe'} border-t border-[#D5E1EB] bg-[#F5F8FB] shrink-0 space-y-2`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2 text-xs text-[#1B4965]">
          <Lock className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="font-bold">Komentar Terkunci untuk Sekolah Binaan {sppgUnit.name}</p>
            <p className="text-[11px] text-[#4B677B] leading-snug">
              Akun Anda terverifikasi di <strong>{verifiedUser.schoolName}</strong> ({verifiedUser.sppgName}). Untuk mencegah sabotase antar-SPPG, komentar hanya dibuka untuk sekolah binaan unit ini.
            </p>
          </div>
        </div>
        {onRequestVerification && (
          <button
            type="button"
            onClick={onRequestVerification}
            className="min-h-[36px] px-2.5 py-1 flat-btn-outline text-[11px] whitespace-nowrap shrink-0"
          >
            Pindah Sekolah
          </button>
        )}
      </div>
    </div>
  ) : (
    <form
      onSubmit={handleSubmit}
      className={`${isInline ? 'px-3 py-2.5' : 'px-3 sm:px-4 py-2.5 pb-safe'} border-t border-[#D5E1EB] bg-[#FFFFFF] shrink-0 space-y-2`}
    >
              <div className="flex items-center justify-between gap-2 text-[11px] px-1">
                {verifiedUser ? (
                  <div className="flex items-center gap-1.5 min-w-0 text-[#4B677B]">
                    <UserCheck className="w-3.5 h-3.5 text-[#166534] shrink-0" aria-hidden="true" />
                    <span className="font-semibold text-[#1B4965] truncate">
                      {verifiedUser.name} · {verifiedUser.schoolOrClass}
                    </span>
                    {onRequestVerification && (
                      <button
                        type="button"
                        onClick={onRequestVerification}
                        className="text-[#2D7DA8] hover:text-[#1B4965] font-semibold underline shrink-0"
                      >
                        Ubah
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onRequestVerification?.()}
                    className="inline-flex items-center gap-1 text-[#1B4965] hover:text-[#2D7DA8] font-semibold underline underline-offset-2"
                  >
                    <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Verifikasi Sekolah &amp; PIN Kelas</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    setVisibility((prev) => (prev === 'public' ? 'sppg_only' : 'public'))
                  }
                  aria-label="Ubah visibilitas komentar"
                  className="inline-flex items-center gap-1 text-[#4B677B] hover:text-[#1B4965] font-semibold shrink-0"
                >
                  {visibility === 'public' ? (
                    <>
                      <Globe className="w-3.5 h-3.5 text-[#2D7DA8]" aria-hidden="true" />
                      <span>Publik</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5 text-[#1B4965]" aria-hidden="true" />
                      <span>Hanya SPPG</span>
                    </>
                  )}
                </button>
              </div>

              {emojiOpen && (
                <div
                  role="region"
                  aria-label="Pilih emoji"
                  className="p-2 bg-[#F5F8FB] border border-[#D5E1EB] rounded-xl flex flex-wrap items-center gap-1"
                >
                  {QUICK_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => handleInsertEmoji(em)}
                      className="w-9 h-9 rounded-lg hover:bg-[#E6EFF6] active:scale-95 transition-transform flex items-center justify-center text-lg"
                      aria-label={`Sisipkan emoji ${em}`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              )}

              {(photoUrl || uploadingPhoto) && (
                <div className="flex items-center gap-2.5 p-2 bg-[#F5F8FB] border border-[#D5E1EB] rounded-xl">
                  {photoUrl ? (
                    <img
                      src={photoUrl}
                      alt="Pratinjau foto komentar"
                      width={44}
                      height={44}
                      className="w-11 h-11 rounded-lg object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-lg bg-[#E6EFF6] flex items-center justify-center shrink-0">
                      <ImagePlus className="w-4 h-4 text-[#1B4965]" aria-hidden="true" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-[#1B4965] truncate">
                      {uploadingPhoto ? 'Mengompres & mengunggah foto...' : 'Foto siap dikirim'}
                    </p>
                    {photoUploadedAt && !uploadingPhoto && (
                      <p className="inline-flex items-center gap-1 text-[11px] font-mono text-[#4B677B]">
                        <Clock className="w-3 h-3 text-[#2D7DA8] shrink-0" aria-hidden="true" />
                        <span>Diunggah: {formatUploadTimestamp(photoUploadedAt)}</span>
                      </p>
                    )}
                  </div>
                  {photoUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoUrl('');
                        setPhotoUploadedAt('');
                      }}
                      aria-label="Hapus foto lampiran"
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#9E1C1C] hover:opacity-75 shrink-0"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              )}

              {errorMsg && (
                <p role="alert" className="text-xs text-[#9E1C1C] bg-[#FDECEC] border border-[#F5B7B1] px-3 py-1.5 rounded-lg font-semibold">
                  {errorMsg}
                </p>
              )}

              <div className="flex items-end gap-2">
                <div className="flex-1 flex items-end gap-1 px-2 py-1 rounded-2xl border border-[#D5E1EB] bg-[#F5F8FB] focus-within:border-[#1B4965] transition-colors">
                  <button
                    type="button"
                    onClick={() => setEmojiOpen((prev) => !prev)}
                    aria-label={emojiOpen ? 'Tutup pilihan emoji' : 'Buka pilihan emoji'}
                    aria-expanded={emojiOpen}
                    className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-full transition-colors shrink-0 ${
                      emojiOpen
                        ? 'text-[#1B4965] bg-[#E6EFF6]'
                        : 'text-[#4B677B] hover:text-[#1B4965]'
                    }`}
                  >
                    <Smile className="w-5 h-5" aria-hidden="true" />
                  </button>

                  <label htmlFor={contentInputId} className="sr-only">
                    Tulis komentar
                  </label>
                  <textarea
                    ref={textareaRef}
                    id={contentInputId}
                    rows={1}
                    maxLength={500}
                    placeholder="Tulis komentar..."
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void handleSubmit();
                      }
                    }}
                    className="flex-1 min-h-[38px] max-h-[108px] py-2 px-1 bg-transparent border-0 text-sm text-[#1B4965] placeholder:text-[#4B677B] focus:outline-none resize-none leading-snug"
                  />

                  <label
                    htmlFor={photoInputId}
                    title="Lampirkan foto dari galeri"
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center text-[#4B677B] hover:text-[#1B4965] rounded-full cursor-pointer shrink-0"
                  >
                    <input
                      id={photoInputId}
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      disabled={uploadingPhoto}
                      className="hidden"
                    />
                    <ImagePlus className="w-5 h-5" aria-hidden="true" />
                  </label>

                  <button
                    type="button"
                    onClick={() => setCameraOpen(true)}
                    disabled={uploadingPhoto}
                    aria-label="Ambil foto dengan kamera"
                    title="Ambil foto"
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center text-[#4B677B] hover:text-[#1B4965] rounded-full shrink-0 disabled:opacity-45"
                  >
                    <Camera className="w-5 h-5" aria-hidden="true" />
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={submitting || uploadingPhoto || (!content.trim() && !photoUrl)}
                  aria-label="Kirim komentar"
                  className="min-h-[44px] min-w-[44px] rounded-full bg-[#1B4965] text-[#FFFFFF] hover:bg-[#14374D] disabled:opacity-40 flex items-center justify-center shrink-0 active:scale-95 transition-all"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
    </form>
  );

  return (
    <>
      {isInline ? (
        <div className="flex flex-col flex-1 min-h-0">
          {commentsBody}
          {commentForm}
        </div>
      ) : (
        modalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="comments-drawer-title"
            className="fixed inset-0 z-[300] bg-[#1B4965]/75 flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={onCloseModal}
          >
            <div
              className="w-full sm:max-w-xl flat-card flex flex-col max-h-[88dvh] flat-slide-up overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-4 border-b border-[#E4ECF3] flex items-center justify-between gap-3 bg-[#FFFFFF] shrink-0">
                <div className="min-w-0">
                  <h2
                    id="comments-drawer-title"
                    className="text-base font-bold text-[#1B4965] font-display truncate"
                  >
                    Komentar ({visibleComments.length}) · {menuTitle}
                  </h2>
                  <p className="text-xs text-[#4B677B] truncate">
                    {sppgUnit.name} · Mendukung lampiran foto & opsi privat
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onCloseModal}
                  aria-label="Tutup diskusi komentar"
                  className="min-h-[44px] min-w-[44px] flat-btn-outline flex items-center justify-center shrink-0"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
              {commentsBody}
              {commentForm}
            </div>
          </div>
        )
      )}

      {previewPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau foto komentar"
          className="fixed inset-0 z-[350] bg-[#1B4965]/85 flex flex-col items-center justify-center p-4"
          onClick={() => setPreviewPhoto(null)}
        >
          <div className="w-full max-w-2xl flex items-center justify-between text-[#FFFFFF] mb-3 gap-3">
            <div className="min-w-0">
              <span className="text-sm font-semibold block">Foto Tanggapan Siswa</span>
              {Boolean(formatUploadTimestamp(previewPhoto.uploadedAt)) && (
                <span className="text-xs font-mono text-[#E4ECF3] inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#86EFAC]" aria-hidden="true" />
                  <span>Diunggah: {formatUploadTimestamp(previewPhoto.uploadedAt)}</span>
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setPreviewPhoto(null)}
              aria-label="Tutup foto komentar"
              className="min-h-[44px] min-w-[44px] bg-transparent border-0 text-[#FFFFFF] hover:scale-110 active:scale-95 transition-transform flex items-center justify-center shrink-0"
            >
              <X className="w-6 h-6" aria-hidden="true" />
            </button>
          </div>
          <img
            src={previewPhoto.url}
            alt="Foto komentar ukuran penuh"
            width={1000}
            height={1000}
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[80vh] w-auto max-w-full object-contain border border-[#FFFFFF]"
          />
        </div>
      )}

      <CameraCaptureModal
        open={cameraOpen}
        title="Ambil Foto Komentar"
        onClose={() => setCameraOpen(false)}
        onCapture={(res) => {
          setErrorMsg('');
          setPhotoUrl(res.url);
          setPhotoUploadedAt(res.uploadedAt);
        }}
      />
    </>
  );
};
