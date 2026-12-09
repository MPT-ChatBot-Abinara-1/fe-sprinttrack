
'use client';

import { useState } from 'react';
import { Task, TaskStatus, UserRole } from '@/types/sprinttrack';
import { formatDeadline } from '@/lib/utils';
import { fetcher } from '@/lib/api';
import { X, Send, CheckCircle, AlertTriangle } from 'lucide-react';

interface TaskDetailModalProps {
  task: Task | null;
  onClose: () => void;
  onStatusChange?: (
    taskId: string,
    newStatus: TaskStatus,
    revisionNote?: string
  ) => void;
}

export function TaskDetailModal({
  task,
  onClose,
  onStatusChange,
}: TaskDetailModalProps) {
  const [logInput, setLogInput] = useState('');
  const [revisionNote, setRevisionNote] = useState('');
  const [isRejecting, setIsRejecting] = useState(false);
  const [decision, setDecision] = useState<'APPROVED' | 'REJECTED' | null>(null);
  const [isReviewing, setIsReviewing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  if (!task) return null;

  let currentUser: { role?: UserRole } | null = null;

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

  const handleAddLog = (e: React.FormEvent) => {
    e.preventDefault();

    if (!logInput.trim()) return;

    console.log('Menambahkan log aktivitas:', logInput);
    setLogInput('');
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

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <div>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-gray-100 text-gray-700">
              {task.division}
            </span>
            <h2 className="text-lg font-bold text-gray-900 mt-1">
              {task.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail tugas"
            className="p-1 rounded-lg text-gray-400 hover:text-gray-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 overflow-y-auto flex-1 text-sm text-gray-700">
          <div className="grid grid-cols-2 gap-4 p-3 bg-gray-50 rounded-lg">
            <div>
              <p className="text-xs text-gray-500">Penanggung Jawab</p>
              <p className="font-semibold text-gray-900">
                {task.assignee?.name || '-'}
              </p>
            </div>

            <div>
              <p className="text-xs text-gray-500">Deadline</p>
              <p className="font-semibold text-gray-900">
                {formatDeadline(task.deadline)}
              </p>
            </div>
          </div>

          <div>
            <h4 className="font-semibold text-gray-900 mb-1">
              Deskripsi & Spesifikasi Teknis
            </h4>
            <p className="text-gray-600 whitespace-pre-wrap">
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
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                      task.status === status
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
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
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                Tindakan Review
              </h4>

              {canReview ? (
                <>
                  <p className="text-xs text-amber-700">
                    Periksa tugas sebelum memberikan keputusan review.
                  </p>

                  {!isRejecting ? (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleApprove}
                        disabled={isReviewing}
                        className="flex items-center gap-1 px-3 py-2 bg-green-600 text-white rounded-lg text-xs font-semibold hover:bg-green-700 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700"
                      >
                        <CheckCircle className="w-3.5 h-3.5" />
                        Setujui Tugas (Approve)
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsRejecting(true)}
                        disabled={isReviewing}
                        className="flex items-center gap-1 px-3 py-2 bg-red-600 text-white rounded-lg text-xs font-semibold hover:bg-red-700 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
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
                        className="text-xs text-gray-500"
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
                          className="px-3 py-2 bg-red-600 text-white rounded-lg text-xs font-semibold hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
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
                          className="px-3 py-2 border border-gray-300 rounded-lg text-xs"
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  )}
                </>
              ) : currentUser?.role === 'STAFF' ? (
                <p className="text-xs text-amber-700">
                  Tugas ini sedang menunggu peninjauan dari Staff Ahli
                </p>
              ) : (
                <p className="text-xs text-amber-700">
                  Informasi review hanya tersedia untuk pengguna yang memiliki
                  akses.
                </p>
              )}

              {errorMessage && (
                <p role="alert" className="text-xs text-red-700">
                  {errorMessage}
                </p>
              )}
            </div>
          )}

          <div className="space-y-3">
            <h4 className="font-semibold text-gray-900">Log Aktivitas</h4>

            <form onSubmit={handleAddLog} className="flex gap-2">
              <input
                type="text"
                placeholder="Catat progres atau kendala..."
                value={logInput}
                onChange={(e) => setLogInput(e.target.value)}
                className="flex-1 px-3 py-1.5 border border-gray-300 rounded-lg text-xs"
              />

              <button
                type="submit"
                className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700 flex items-center gap-1"
              >
                <Send className="w-3.5 h-3.5" />
                Catat
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
