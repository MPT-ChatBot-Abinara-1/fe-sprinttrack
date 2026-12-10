'use client';

import { useEffect, useState } from 'react';
import type { ActivityLog, Task, TaskStatus, UserRole } from '@/types/sprinttrack';
import { formatDeadline } from '@/lib/utils';
import { fetcher } from '@/lib/api';
import { getUser } from '@/lib/auth';
import { X, Send, CheckCircle, AlertTriangle, AlertOctagon, Lock } from 'lucide-react';

interface TaskDetailModalProps {
  task: Task | null;
  onClose: () => void;
  onStatusChange?: (
    taskId: string,
    newStatus: TaskStatus,
    revisionNote?: string,
    updatedTask?: Task
  ) => void;
  onLogAdded?: (taskId: string, log: ActivityLog) => void;
  onReportBlocker?: (task: Task) => void;
}

export function TaskDetailModal({
  task,
  onClose,
  onStatusChange,
  onLogAdded,
  onReportBlocker,
}: TaskDetailModalProps) {
  const [logInput, setLogInput] = useState('');
  const [isSubmittingLog, setIsSubmittingLog] = useState(false);
  const [logError, setLogError] = useState('');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [statusError, setStatusError] = useState('');
  const [revisionNote, setRevisionNote] = useState('');
  const [isRejecting, setIsRejecting] = useState(false);
  const [decision, setDecision] = useState<'APPROVED' | 'REJECTED' | null>(null);
  const [isReviewing, setIsReviewing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!task) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [task, onClose]);

  useEffect(() => {
    setLogInput('');
    setLogError('');
    setStatusError('');
    setRevisionNote('');
    setIsRejecting(false);
    setErrorMessage('');
  }, [task?.id]);

  if (!task) return null;

  const currentUser: { id?: string; name?: string; role?: UserRole } | null = getUser();
  const isManager = currentUser?.role === 'STAFF_AHLI' || currentUser?.role === 'GM';
  const isAssignee = Boolean(currentUser?.id && task.assigneeId === currentUser.id);
  const canReview = isManager;
  const canChangeStatus = isManager || (currentUser?.role === 'STAFF' && isAssignee);
  const canAddLog = isManager || (currentUser?.role === 'STAFF' && isAssignee);

  const allowedStatuses: TaskStatus[] = isManager
    ? ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE']
    : ['TODO', 'IN_PROGRESS', 'REVIEW'];

  const handleUpdateStatus = async (status: TaskStatus) => {
    if (!canChangeStatus || isUpdatingStatus || task.status === status) return;

    setIsUpdatingStatus(true);
    setStatusError('');

    try {
      const response = await fetcher<{ data?: Task }>(
        `/tasks/${encodeURIComponent(task.id)}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        }
      );

      onStatusChange?.(task.id, response?.data?.status ?? status, undefined, response?.data);
    } catch (error) {
      setStatusError(
        error instanceof Error ? error.message : 'Gagal memperbarui status tugas.'
      );
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleAddLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAddLog) return;
    const trimmed = logInput.trim();
    if (trimmed.length < 3) {
      setLogError('Pesan log minimal 3 karakter.');
      return;
    }
    if (isSubmittingLog) return;

    setIsSubmittingLog(true);
    setLogError('');

    try {
      const response = await fetcher<{ data?: ActivityLog }>(
        `/tasks/${encodeURIComponent(task.id)}/logs`,
        {
          method: 'POST',
          body: JSON.stringify({ message: trimmed }),
        }
      );
      if (response?.data) {
        onLogAdded?.(task.id, response.data);
      }
      setLogInput('');
    } catch (error) {
      setLogError(
        error instanceof Error ? error.message : 'Gagal menyimpan log aktivitas.'
      );
    } finally {
      setIsSubmittingLog(false);
    }
  };

  const handleApprove = async () => {
    if (!canReview) return;
    const confirmed = window.confirm(
      'Apakah kamu yakin ingin menyetujui tugas ini? Tugas akan dipindahkan ke Done.'
    );
    if (!confirmed) return;

    setDecision('APPROVED');
    setIsReviewing(true);
    setErrorMessage('');

    try {
      const response = await fetcher<{ data?: Task }>(
        `/tasks/${encodeURIComponent(task.id)}/review`,
        {
          method: 'POST',
          body: JSON.stringify({ decision: 'APPROVED' }),
        }
      );

      onStatusChange?.(task.id, 'DONE', undefined, response?.data);
      onClose();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Gagal menyetujui tugas.'
      );
    } finally {
      setIsReviewing(false);
      setDecision(null);
    }
  };

  const handleReject = async () => {
    if (!canReview) return;
    const trimmedNote = revisionNote.trim();
    if (trimmedNote.length < 10) {
      setErrorMessage('Catatan revisi minimal 10 karakter.');
      return;
    }

    setDecision('REJECTED');
    setIsReviewing(true);
    setErrorMessage('');

    try {
      const response = await fetcher<{ data?: Task }>(
        `/tasks/${encodeURIComponent(task.id)}/review`,
        {
          method: 'POST',
          body: JSON.stringify({
            decision: 'REJECTED',
            revisionNote: trimmedNote,
          }),
        }
      );

      onStatusChange?.(task.id, 'IN_PROGRESS', trimmedNote, response?.data);
      onClose();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Gagal mengirim revisi.'
      );
    } finally {
      setIsReviewing(false);
      setDecision(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-detail-title"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#12121A] border border-white/[0.1] rounded-[18px] w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 p-5 border-b border-white/[0.06]">
          <div className="min-w-0">
            <span className="text-[11px] font-medium uppercase tracking-wide px-2 py-0.5 rounded-[6px] bg-white/[0.05] border border-white/[0.08] text-white/70">
              {task.division}
            </span>
            <h2
              id="task-detail-title"
              className="text-[18px] font-medium text-white mt-2 leading-snug"
            >
              {task.title}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onReportBlocker && canAddLog && (
              <button
                type="button"
                onClick={() => onReportBlocker(task)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] text-[12px] font-medium border border-[#F0615E]/30 bg-[#F0615E]/15 text-[#FCA5A5] hover:bg-[#F0615E]/25 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6F7]"
              >
                <AlertOctagon className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                Lapor Blocker
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup detail tugas"
              className="h-8 w-8 rounded-[10px] text-white/55 hover:text-white hover:bg-white/[0.06] flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6F7]"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5 overflow-y-auto flex-1 text-[13px] text-white/75">
          <div className="grid grid-cols-2 gap-4 p-3.5 rounded-[12px] bg-[#0E0E15] border border-white/[0.06]">
            <div>
              <p className="text-[11px] text-white/50">Penanggung Jawab</p>
              <p className="font-medium text-white mt-0.5">
                {task.assignee?.name || '-'}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-white/50">Deadline</p>
              <p className="font-medium text-white mt-0.5">
                {formatDeadline(task.deadline)}
              </p>
            </div>
          </div>

          <div>
            <h4 className="text-[12px] font-medium uppercase tracking-wide text-white/45 mb-1.5">
              Deskripsi &amp; Spesifikasi Teknis
            </h4>
            <p className="text-white/75 whitespace-pre-wrap leading-relaxed">
              {task.description || 'Tidak ada deskripsi'}
            </p>
          </div>

          {/* Ubah Status (RBAC Enforced) */}
          <div className="p-4 rounded-[14px] bg-[#0E0E15] border border-white/[0.06] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-[12px] font-medium text-white">Status Tugas</h4>
              <span className="text-[11px] text-white/50">Saat ini: {task.status}</span>
            </div>

            {canChangeStatus ? (
              <>
                <div className="flex flex-wrap gap-2">
                  {allowedStatuses.map((status) => {
                    const invalidJump =
                      task.status === 'TODO' && (status === 'REVIEW' || status === 'DONE');
                    return (
                      <button
                        key={status}
                        type="button"
                        disabled={isUpdatingStatus || invalidJump || task.status === status}
                        onClick={() => handleUpdateStatus(status)}
                        title={
                          invalidJump
                            ? 'Harus melalui IN_PROGRESS terlebih dahulu'
                            : undefined
                        }
                        className={`px-3 py-1.5 rounded-[10px] text-[12px] font-medium border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6F7] ${
                          task.status === status
                            ? 'bg-[#B9A6F7] text-[#14102A] border-[#B9A6F7] cursor-default'
                            : invalidJump
                              ? 'bg-white/[0.02] text-white/30 border-white/[0.05] cursor-not-allowed'
                              : 'bg-white/[0.03] text-white/75 border-white/[0.08] hover:bg-[#171722] hover:text-white cursor-pointer disabled:opacity-50'
                        }`}
                      >
                        {status}
                      </button>
                    );
                  })}
                </div>
                {!isManager && (
                  <p className="text-[11px] text-white/50">
                    Staff hanya dapat memperbarui tugas milik sendiri hingga tahap REVIEW. Persetujuan DONE dilakukan oleh Staff Ahli / GM.
                  </p>
                )}
              </>
            ) : (
              <div className="flex items-center gap-2 text-[12px] text-white/55">
                <Lock className="w-3.5 h-3.5 text-white/45 shrink-0" strokeWidth={1.5} />
                <span>
                  Mode baca saja — hanya penanggung jawab tugas, Staff Ahli, atau GM yang dapat mengubah status tugas ini.
                </span>
              </div>
            )}

            {statusError && (
              <p role="alert" className="text-[12px] text-[#FCA5A5]">
                {statusError}
              </p>
            )}
          </div>

          {/* Panel Review */}
          {task.status === 'REVIEW' && (
            <div className="p-4 rounded-[14px] bg-[#F59E42]/10 border border-[#F59E42]/25 space-y-3">
              <h4 className="text-[13px] font-medium text-[#FCD34D] flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-[#F59E42]" strokeWidth={1.5} />
                Tindakan Review
              </h4>

              {canReview ? (
                <>
                  <p className="text-[12px] text-white/70">
                    Periksa tugas sebelum memberikan keputusan review.
                  </p>

                  {!isRejecting ? (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleApprove}
                        disabled={isReviewing}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] text-[12px] font-medium bg-[#34D058]/20 text-[#4ADE80] border border-[#34D058]/35 hover:bg-[#34D058]/30 disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6F7]"
                      >
                        <CheckCircle className="w-3.5 h-3.5" strokeWidth={1.5} />
                        Setujui Tugas (Approve)
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsRejecting(true)}
                        disabled={isReviewing}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] text-[12px] font-medium bg-[#F0615E]/15 text-[#FCA5A5] border border-[#F0615E]/35 hover:bg-[#F0615E]/25 disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6F7]"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" strokeWidth={1.5} />
                        Tolak &amp; Minta Revisi
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <label
                        htmlFor="revision-note"
                        className="block text-[12px] font-medium text-[#FCA5A5]"
                      >
                        Catatan Revisi Teknis (Wajib diisi)
                      </label>

                      <textarea
                        id="revision-note"
                        value={revisionNote}
                        onChange={(e) => setRevisionNote(e.target.value)}
                        placeholder="Jelaskan bagian yang harus diperbaiki..."
                        rows={3}
                        aria-describedby="revision-counter"
                        className="w-full p-3 rounded-[10px] bg-[#0E0E15] border border-white/[0.1] text-[12px] text-white placeholder:text-white/45 focus:outline-none focus:border-[#B9A6F7] focus:ring-[3px] focus:ring-[#B9A6F7]/15"
                      />

                      <p id="revision-counter" className="text-[11px] text-white/55">
                        {revisionNote.trim().length}/10 karakter minimum
                      </p>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handleReject}
                          disabled={isReviewing || revisionNote.trim().length < 10}
                          className="px-3.5 py-2 rounded-[10px] bg-[#F0615E] text-[#14102A] text-[12px] font-semibold hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6F7]"
                        >
                          {isReviewing && decision === 'REJECTED'
                            ? 'Mengirim...'
                            : 'Kirim Penolakan'}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setIsRejecting(false);
                            setRevisionNote('');
                            setErrorMessage('');
                          }}
                          disabled={isReviewing}
                          className="px-3.5 py-2 rounded-[10px] border border-white/[0.1] text-[12px] text-white/75 hover:bg-white/[0.04] cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  )}
                </>
              ) : currentUser?.role === 'STAFF' ? (
                <p className="text-[12px] text-white/75">
                  Tugas ini sedang menunggu peninjauan dari Staff Ahli
                </p>
              ) : (
                <p className="text-[12px] text-white/75">
                  Informasi review hanya tersedia untuk pengguna yang memiliki akses.
                </p>
              )}

              {errorMessage && (
                <p role="alert" className="text-[12px] text-[#FCA5A5]">
                  {errorMessage}
                </p>
              )}
            </div>
          )}

          {/* Log Aktivitas */}
          <div className="space-y-3">
            <h4 className="text-[12px] font-medium uppercase tracking-wide text-white/45">
              Log Aktivitas
            </h4>

            {canAddLog ? (
              <form onSubmit={handleAddLog} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Catat progres pengerjaan hari ini..."
                  value={logInput}
                  onChange={(e) => setLogInput(e.target.value)}
                  disabled={isSubmittingLog}
                  className="flex-1 h-9 px-3 rounded-[10px] bg-[#0E0E15] border border-white/[0.08] text-[12px] text-white placeholder:text-white/45 focus:outline-none focus:border-[#B9A6F7] focus:ring-[3px] focus:ring-[#B9A6F7]/15"
                />

                <button
                  type="submit"
                  disabled={isSubmittingLog || !logInput.trim()}
                  className="h-9 px-3.5 rounded-[10px] bg-[#B9A6F7] text-[#14102A] text-[12px] font-medium hover:brightness-105 disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6F7]"
                >
                  <Send className="w-3.5 h-3.5" strokeWidth={1.75} />
                  {isSubmittingLog ? 'Menyimpan...' : 'Kirim'}
                </button>
              </form>
            ) : (
              <p className="text-[12px] text-white/50">
                Hanya penanggung jawab tugas, Staff Ahli, atau GM yang dapat menambahkan log aktivitas.
              </p>
            )}

            {logError && (
              <p role="alert" className="text-[12px] text-[#FCA5A5]">
                {logError}
              </p>
            )}

            {task.logs && task.logs.length > 0 && (
              <ul className="space-y-2">
                {task.logs.map((entry) => {
                  const isBlockerLog = /\[BLOCKER\]/i.test(entry.message);
                  return (
                    <li
                      key={entry.id}
                      className={`text-[12px] rounded-[10px] px-3 py-2 border ${
                        isBlockerLog
                          ? 'bg-[#F0615E]/10 border-[#F0615E]/30 text-[#FCA5A5]'
                          : 'bg-[#0E0E15] border-white/[0.06] text-white/75'
                      }`}
                    >
                      <p className="font-medium break-words">{entry.message}</p>
                      <p className="text-[11px] text-white/45 mt-0.5">
                        {new Date(entry.createdAt).toLocaleString('id-ID')}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
