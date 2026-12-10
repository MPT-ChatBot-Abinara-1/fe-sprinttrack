'use client';

import { useEffect, useState } from 'react';
import type { ActivityLog, Task, TaskStatus, UserRole } from '@/types/sprinttrack';
import { formatDeadline } from '@/lib/utils';
import { fetcher } from '@/lib/api';
import { X, Send, CheckCircle, AlertTriangle, AlertOctagon } from 'lucide-react';

interface TaskDetailModalProps {
  task: Task | null;
  onClose: () => void;
  onStatusChange?: (
    taskId: string,
    newStatus: TaskStatus,
    revisionNote?: string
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
  const [revisionNote, setRevisionNote] = useState('');
  const [isRejecting, setIsRejecting] = useState(false);
  const [decision, setDecision] = useState<'APPROVED' | 'REJECTED' | null>(null);
  const [isReviewing, setIsReviewing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!task) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [task, onClose]);

  useEffect(() => {
    setLogInput('');
    setLogError('');
    setRevisionNote('');
    setIsRejecting(false);
    setErrorMessage('');
  }, [task?.id]);

  if (!task) return null;

  let currentUser: { id?: string; name?: string; role?: UserRole } | null = null;

  try {
    const storedUser = localStorage.getItem('user');
    currentUser = storedUser ? JSON.parse(storedUser) : null;
  } catch {
    currentUser = null;
  }

  const canReview =
    currentUser?.role === 'STAFF_AHLI' || currentUser?.role === 'GM';

  const handleUpdateStatus = (status: TaskStatus) => {
    onStatusChange?.(task.id, status);
  };

  const handleAddLog = async (e: React.FormEvent) => {
    e.preventDefault();

    const trimmed = logInput.trim();
    if (!trimmed) return;

    setIsSubmittingLog(true);
    setLogError('');

    const fallbackLog: ActivityLog = {
      id: `local-${Date.now()}`,
      taskId: task.id,
      userId: currentUser?.id || 'local-user',
      user: currentUser?.name
        ? {
            id: currentUser.id || 'local-user',
            name: currentUser.name,
            email: '',
            phone: '',
            role: currentUser.role || 'STAFF',
            division: task.division,
          }
        : undefined,
      message: trimmed,
      createdAt: new Date().toISOString(),
    };

    try {
      const response = await fetcher<{ data?: ActivityLog; id?: string }>(
        `/tasks/${task.id}/logs`,
        {
          method: 'POST',
          body: JSON.stringify({ message: trimmed }),
        }
      );

      const savedLog = response?.data ?? fallbackLog;
      onLogAdded?.(task.id, savedLog);
      setLogInput('');
    } catch (error) {
      onLogAdded?.(task.id, fallbackLog);
      setLogInput('');
      setLogError(
        error instanceof Error
          ? `${error.message} (catatan ditambahkan secara lokal).`
          : 'Gagal mengirim log ke server; catatan ditambahkan secara lokal.'
      );
    } finally {
      setIsSubmittingLog(false);
    }
  };

  const handleApprove = async () => {
    const confirmed = window.confirm(
      'Apakah kamu yakin ingin menyetujui tugas ini? Tugas akan dipindahkan ke Done.'
    );

    if (!confirmed) return;

    setDecision('APPROVED');
    setIsReviewing(true);
    setErrorMessage('');

    try {
      await fetcher(`/tasks/${task.id}/review`, {
        method: 'POST',
        body: JSON.stringify({ decision: 'APPROVED' }),
      });

      onStatusChange?.(task.id, 'DONE');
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
    const trimmedNote = revisionNote.trim();

    if (trimmedNote.length < 10) {
      setErrorMessage('Catatan revisi minimal 10 karakter.');
      return;
    }

    setDecision('REJECTED');
    setIsReviewing(true);
    setErrorMessage('');

    try {
      await fetcher(`/tasks/${task.id}/review`, {
        method: 'POST',
        body: JSON.stringify({
          decision: 'REJECTED',
          revisionNote: trimmedNote,
        }),
      });

      onStatusChange?.(task.id, 'IN_PROGRESS', trimmedNote);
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

  const logs = task.logs ?? [];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-detail-title"
    >
      <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-start justify-between gap-3 p-4 border-b border-gray-200">
          <div>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-gray-100 text-gray-800">
              {task.division}
            </span>
            <h2
              id="task-detail-title"
              className="text-lg font-bold text-gray-900 mt-1"
            >
              {task.title}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onReportBlocker && (
              <button
                type="button"
                onClick={() => onReportBlocker(task)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-red-300 bg-[#fee2e2] text-[#991b1b] hover:bg-red-200 cursor-pointer transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
              >
                <AlertOctagon className="w-3.5 h-3.5" aria-hidden="true" />
                Lapor Blocker
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup detail tugas"
              className="p-1.5 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6 overflow-y-auto flex-1 text-sm text-gray-700">
          <div className="grid grid-cols-2 gap-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
            <div>
              <p className="text-xs text-gray-600">Penanggung Jawab</p>
              <p className="font-semibold text-gray-900">
                {task.assignee?.name || '-'}
              </p>
            </div>

            <div>
              <p className="text-xs text-gray-600">Deadline</p>
              <p className="font-semibold text-gray-900">
                {formatDeadline(task.deadline)}
              </p>
            </div>
          </div>

          <div>
            <h4 className="font-semibold text-gray-900 mb-1">
              Deskripsi & Spesifikasi Teknis
            </h4>
            <p className="text-gray-700 whitespace-pre-wrap">
              {task.description || 'Tidak ada deskripsi'}
            </p>
          </div>

          <div className="p-4 border border-gray-200 rounded-lg space-y-2">
            <h4 className="font-semibold text-gray-900">Ubah Status Tugas</h4>

            <div className="flex flex-wrap gap-2">
              {(['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'] as TaskStatus[]).map(
                (status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => handleUpdateStatus(status)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                      task.status === status
                        ? 'bg-blue-700 text-white border-blue-700'
                        : 'bg-white text-gray-800 border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    {status}
                  </button>
                )
              )}
            </div>
          </div>

          {task.status === 'REVIEW' && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg space-y-3">
              <h4 className="font-semibold text-amber-900 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-700" aria-hidden="true" />
                Tindakan Review
              </h4>

              {canReview ? (
                <>
                  <p className="text-xs text-amber-900">
                    Periksa tugas sebelum memberikan keputusan review.
                  </p>

                  {!isRejecting ? (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleApprove}
                        disabled={isReviewing}
                        className="flex items-center gap-1 px-3 py-2 bg-green-700 text-white rounded-lg text-xs font-semibold hover:bg-green-800 disabled:opacity-50 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700"
                      >
                        <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        Setujui Tugas (Approve)
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsRejecting(true)}
                        disabled={isReviewing}
                        className="flex items-center gap-1 px-3 py-2 bg-red-700 text-white rounded-lg text-xs font-semibold hover:bg-red-800 disabled:opacity-50 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        Tolak & Minta Revisi
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <label
                        htmlFor="revision-note"
                        className="block text-xs font-semibold text-gray-800"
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
                        className="w-full p-3 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />

                      <p
                        id="revision-counter"
                        className="text-xs text-gray-600"
                      >
                        {revisionNote.trim().length}/10 karakter minimum
                      </p>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handleReject}
                          disabled={
                            isReviewing || revisionNote.trim().length < 10
                          }
                          className="px-3 py-2 bg-red-700 text-white rounded-lg text-xs font-semibold hover:bg-red-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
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
                          className="px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-800 hover:bg-gray-50 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  )}
                </>
              ) : currentUser?.role === 'STAFF' ? (
                <p className="text-xs text-amber-900">
                  Tugas ini sedang menunggu peninjauan dari Staff Ahli
                </p>
              ) : (
                <p className="text-xs text-amber-900">
                  Informasi review hanya tersedia untuk pengguna yang memiliki
                  akses.
                </p>
              )}

              {errorMessage && (
                <p role="alert" className="text-xs text-red-700 font-medium">
                  {errorMessage}
                </p>
              )}
            </div>
          )}

          <div className="space-y-3">
            <h4 className="font-semibold text-gray-900">Log Aktivitas</h4>

            <form onSubmit={handleAddLog} className="flex gap-2">
              <label htmlFor="task-log-input" className="sr-only">
                Catat progres atau kendala
              </label>
              <input
                id="task-log-input"
                type="text"
                placeholder="Catat progres atau kendala..."
                value={logInput}
                onChange={(e) => setLogInput(e.target.value)}
                disabled={isSubmittingLog}
                className="flex-1 px-3 py-1.5 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />

              <button
                type="submit"
                disabled={isSubmittingLog || !logInput.trim()}
                className="px-3 py-1.5 bg-blue-700 text-white rounded-lg text-xs font-semibold hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                {isSubmittingLog ? 'Menyimpan...' : 'Catat'}
              </button>
            </form>

            {logError && (
              <p role="status" className="text-xs text-amber-900 bg-amber-50 border border-amber-300 rounded-md px-3 py-2">
                {logError}
              </p>
            )}

            {logs.length === 0 ? (
              <p className="text-xs text-gray-600 italic">
                Belum ada log aktivitas untuk tugas ini.
              </p>
            ) : (
              <ul className="space-y-2">
                {logs.map((log) => {
                  const isBlockerLog = /\[BLOCKER\]/i.test(log.message);
                  return (
                    <li
                      key={log.id}
                      className={`p-2.5 rounded-lg border text-xs ${
                        isBlockerLog
                          ? 'bg-[#fee2e2] border-red-300 text-[#991b1b]'
                          : 'bg-gray-50 border-gray-200 text-gray-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-semibold">
                          {log.user?.name || 'Anggota Tim'}
                        </span>
                        <span className="text-[11px] opacity-80">
                          {formatDeadline(log.createdAt)}
                        </span>
                      </div>
                      <p>{log.message}</p>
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
