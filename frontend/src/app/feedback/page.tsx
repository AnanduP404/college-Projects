'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, MessageSquare, Star } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';
import { FeedbackEntry } from '@/types';

export default function FeedbackPage() {
  const { user } = useAuth();
  const [feedbackList, setFeedbackList] = useState<FeedbackEntry[]>([]);
  const [avgRating, setAvgRating] = useState(0);
  const [rating, setRating] = useState(5);
  const [category, setCategory] = useState('Recovery Experience');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadFeedback = async () => {
    try {
      const data = await apiFetch<{
        feedback: FeedbackEntry[];
        average_rating: number;
      }>('/api/feedback');
      setFeedbackList(data.feedback || []);
      setAvgRating(data.average_rating || 0);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadFeedback();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/feedback', {
        method: 'POST',
        body: JSON.stringify({ rating, category, comment }),
      });
      setMsg(res.message);
      setComment('');
      setRating(5);
      await loadFeedback();
    } catch (e: any) {
      setErr(e.message || 'Could not submit feedback.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Portal Feedback &amp; Ratings
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Share your experience using CampusFind to help improve campus recovery services.
            </p>
          </div>
          <div className="card-surface px-5 py-3 flex items-center gap-3">
            <Star className="w-6 h-6 text-amber-500 fill-amber-500" />
            <div>
              <p className="text-xl font-extrabold text-slate-900 leading-none">
                {avgRating} / 5
              </p>
              <p className="text-xs text-slate-500">{feedbackList.length} reviews</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
          {/* Submit Feedback Form */}
          <div className="lg:col-span-2">
            <div className="card-surface p-6">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-4">
                <MessageSquare className="w-4 h-4 text-blue-600" />
                Submit Your Feedback
              </h2>

              {!user ? (
                <div className="text-sm text-slate-600 space-y-3">
                  <p>Please log in with your student or staff account to post feedback.</p>
                  <Link
                    href="/login"
                    className="inline-flex px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold text-xs"
                  >
                    Login to Submit Feedback
                  </Link>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {msg && (
                    <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4" />
                      {msg}
                    </div>
                  )}
                  {err && (
                    <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
                      {err}
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      Rating
                    </label>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRating(star)}
                          className="p-1 focus:outline-none"
                        >
                          <Star
                            className={`w-7 h-7 transition ${
                              star <= rating
                                ? 'text-amber-500 fill-amber-500'
                                : 'text-slate-300'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Category
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    >
                      <option value="Recovery Experience">Recovery Experience</option>
                      <option value="User Interface">User Interface</option>
                      <option value="Matching & Search">Matching &amp; Search</option>
                      <option value="Staff Workflow">Staff Workflow</option>
                      <option value="General">General</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Comments *
                    </label>
                    <textarea
                      rows={4}
                      required
                      minLength={5}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="Write your feedback..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm"
                  >
                    {submitting ? 'Submitting...' : 'Submit Feedback'}
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Feedback Feed */}
          <div className="lg:col-span-3 space-y-4">
            {feedbackList.length === 0 ? (
              <div className="card-surface p-8 text-center text-sm text-slate-500">
                No feedback entries yet.
              </div>
            ) : (
              feedbackList.map((fb) => (
                <div key={fb.id} className="card-surface p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{fb.author_name}</p>
                      <p className="text-xs text-slate-500">
                        {fb.author_role} &middot; {fb.author_department} &middot; {fb.category}
                      </p>
                    </div>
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
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">{fb.comment}</p>
                  {fb.admin_response && (
                    <div className="mt-3 p-3 rounded-xl bg-blue-50 border border-blue-100 text-xs text-blue-900">
                      <strong>Admin Response:</strong> {fb.admin_response}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
