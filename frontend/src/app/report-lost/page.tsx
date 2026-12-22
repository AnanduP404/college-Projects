'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, FilePlus2, GitCompare, Upload } from 'lucide-react';
import { DashboardShell } from '@/components/DashboardShell';
import { apiFetch, ITEM_CATEGORIES } from '@/lib/api';

export default function ReportLostPage() {
  const [form, setForm] = useState({
    item_name: '',
    category: 'Wallets',
    description: '',
    colour: '',
    lost_date: new Date().toISOString().slice(0, 10),
    lost_location: '',
    identifying_info: '',
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ id: number; matches_found: number } | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setImageFile(file);
    if (file) {
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setPreviewUrl(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('item_name', form.item_name);
      fd.append('category', form.category);
      fd.append('description', form.description);
      fd.append('colour', form.colour);
      fd.append('lost_date', form.lost_date);
      fd.append('lost_location', form.lost_location);
      fd.append('identifying_info', form.identifying_info);
      if (imageFile) {
        fd.append('image', imageFile);
      }

      const data = await apiFetch<{ id: number; matches_found: number }>('/api/items/lost', {
        method: 'POST',
        body: fd,
        isFormData: true,
      });
      setResult(data);
    } catch (err: any) {
      setError(err.message || 'Could not submit lost item report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardShell
      title="Report Lost Item"
      subtitle="Provide detailed information to help locate your lost belonging"
    >
      <div className="max-w-3xl mx-auto card-surface p-6 sm:p-8">
        {result ? (
          <div className="text-center py-6">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-extrabold text-slate-900">
              Lost Item Report Submitted!
            </h2>
            <p className="text-sm text-slate-600 mt-2 max-w-md mx-auto">
              Your report #{result.id} has been saved and queued for administrator review. You can
              view or edit it anytime from your Profile while it is under review.
            </p>
            {result.matches_found > 0 && (
              <div className="mt-5 p-4 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-sm inline-flex items-center gap-2">
                <GitCompare className="w-5 h-5 shrink-0" />
                <span>
                  Good news! Our rule-based matcher found{' '}
                  <strong>{result.matches_found} possible matching found item(s)</strong>!
                </span>
              </div>
            )}
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href={`/items/lost/${result.id}`}
                className="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm hover:bg-blue-700"
              >
                View Report &amp; Matches
              </Link>
              <Link
                href="/matches"
                className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50"
              >
                Go to Matching Items
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Item Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.item_name}
                  onChange={(e) => setForm({ ...form, item_name: e.target.value })}
                  placeholder="e.g. Black Leather Wallet"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Item Category *
                </label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                >
                  {ITEM_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Item Colour *
                </label>
                <input
                  type="text"
                  required
                  value={form.colour}
                  onChange={(e) => setForm({ ...form, colour: e.target.value })}
                  placeholder="e.g. Black"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Lost Date *
                </label>
                <input
                  type="date"
                  required
                  value={form.lost_date}
                  onChange={(e) => setForm({ ...form, lost_date: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Lost Location *
                </label>
                <input
                  type="text"
                  required
                  value={form.lost_location}
                  onChange={(e) => setForm({ ...form, lost_location: e.target.value })}
                  placeholder="e.g. College Library"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Item Description *
              </label>
              <textarea
                rows={3}
                required
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe brand, size, condition, or where on campus you last had it..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Additional Identifying Information (kept private for ownership verification)
              </label>
              <textarea
                rows={2}
                value={form.identifying_info}
                onChange={(e) => setForm({ ...form, identifying_info: e.target.value })}
                placeholder="e.g. Stickers inside, last 4 digits of IMEI, initials written on back..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                Item Photograph (optional, JPG/PNG/WEBP, max 5 MB)
              </label>
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-blue-300 bg-blue-50/60 hover:bg-blue-50 text-blue-700 text-sm font-semibold">
                  <Upload className="w-4 h-4" />
                  Choose Image
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
                {previewUrl && (
                  <img
                    src={previewUrl}
                    alt="Preview"
                    className="w-24 h-20 object-cover rounded-lg border border-slate-200"
                  />
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm transition"
            >
              <FilePlus2 className="w-4 h-4" />
              {submitting ? 'Submitting Report...' : 'Submit Lost Item Report'}
            </button>
          </form>
        )}
      </div>
    </DashboardShell>
  );
}
