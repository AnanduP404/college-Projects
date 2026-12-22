'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, MessageSquare, Star, Trash2 } from 'lucide-react';
import { DashboardShell } from '@/components/DashboardShell';
import { apiFetch } from '@/lib/api';
import { FeedbackEntry } from '@/types';

export default function AdminFeedbackPage() {
  const [feedbackList, setFeedbackList] = useState<FeedbackEntry[]>([]);
  const [msg, setMsg] = useState('');

  const loadFeedback = async () => {
    const data = await apiFetch<{ feedback: FeedbackEntry[] }>('/api/admin/feedback');
    setFeedbackList(data.feedback || []);
  };

  useEffect(() => {
    loadFeedback();
  }, []);

  const toggleVisibility = async (fb: FeedbackEntry) => {
    await apiFetch(`/api/admin/feedback/${fb.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_visible: !fb.is_visible }),
    });
    setMsg(`Feedback #${fb.id} visibility updated.`);
    await loadFeedback();
  };

  const replyFeedback = async (fb: FeedbackEntry) => {
    const resp = prompt('Enter official admin response:', fb.admin_response || '');
    if (resp === null) return;
    await apiFetch(`/api/admin/feedback/${fb.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ admin_response: resp }),
    });
    setMsg(`Admin response saved for feedback #${fb.id}.`);
    await loadFeedback();
  };

  const deleteFeedback = async (id: number) => {
    if (!confirm(`Delete feedback #${id}?`)) return;
    await apiFetch(`/api/admin/feedback/${id}`, { method: 'DELETE' });
    setMsg(`Feedback #${id} deleted.`);
    await loadFeedback();
  };

  return (
    <DashboardShell
      adminOnly
      title="Feedback Management"
      subtitle="Respond to user reviews and moderate inappropriate feedback"
    >
      {msg && (
        <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {msg}
        </div>
      )}

      <div className="space-y-4">
        {feedbackList.map((fb) => (
          <div key={fb.id} className="card-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div>
                <p className="text-sm font-bold text-slate-900">
                  {fb.author_name}{' '}
                  <span className="text-xs font-normal text-slate-500">({fb.author_email})</span>
                </p>
                <p className="text-xs text-slate-500">
                  {fb.category} &middot; {new Date(fb.created_at).toLocaleString()}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`w-4 h-4 ${
                        s <= fb.rating ? 'text-amber-500 fill-amber-500' : 'text-slate-200'
                      }`}
                    />
                  ))}
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                    fb.is_visible ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {fb.is_visible ? 'Visible' : 'Hidden'}
                </span>
              </div>
            </div>

            <p className="text-sm text-slate-700">{fb.comment}</p>
            {fb.admin_response && (
              <div className="mt-2 p-2.5 rounded-lg bg-blue-50 text-xs text-blue-900">
                <strong>Admin Response:</strong> {fb.admin_response}
              </div>
            )}

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                onClick={() => replyFeedback(fb)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-semibold"
              >
                <MessageSquare className="w-3.5 h-3.5" /> Reply
              </button>
              <button
                onClick={() => toggleVisibility(fb)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold"
              >
                {fb.is_visible ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" /> Hide
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" /> Show
                  </>
                )}
              </button>
              <button
                onClick={() => deleteFeedback(fb.id)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 text-xs font-semibold"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </DashboardShell>
  );
}
