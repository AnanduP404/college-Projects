'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, PackageCheck, Upload } from 'lucide-react';
import { DashboardShell } from '@/components/DashboardShell';
import { apiFetch, ITEM_CATEGORIES } from '@/lib/api';

export default function ReportFoundPage() {
  const [form, setForm] = useState({
    item_name: '',
    category: 'Wallets',
    description: '',
    colour: '',
    found_date: new Date().toISOString().slice(0, 10),
    found_location: '',
    additional_details: '',
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdId, setCreatedId] = useState<number | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setImageFile(file);
    setPreviewUrl(file ? URL.createObjectURL(file) : null);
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
      fd.append('found_date', form.found_date);
      fd.append('found_location', form.found_location);
      fd.append('additional_details', form.additional_details);
      if (imageFile) {
        fd.append('image', imageFile);
      }

      const data = await apiFetch<{ id: number }>('/api/items/found', {
        method: 'POST',
        body: fd,
        isFormData: true,
      });
      setCreatedId(data.id);
    } catch (err: any) {
      setError(err.message || 'Could not submit found item report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardShell
      title="Report Found Item"
      subtitle="Help return a found belonging to its rightful campus owner"
    >
      <div className="max-w-3xl mx-auto card-surface p-6 sm:p-8">
        {createdId ? (
          <div className="text-center py-6">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-extrabold text-slate-900">
              Found Item Report Submitted!
            </h2>
            <p className="text-sm text-slate-600 mt-2 max-w-md mx-auto">
              Thank you for reporting this found item (#{createdId}). Once approved by an
              administrator, it will appear to all registered users and notify matching lost-item
              owners.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href={`/items/found/${createdId}`}
                className="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm hover:bg-blue-700"
              >
                View Found Report
              </Link>
              <Link
                href="/dashboard"
                className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50"
              >
                Return to Dashboard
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
                  placeholder="e.g. Black Bifold Wallet"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Category *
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
                  Colour *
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
                  Found Date *
                </label>
                <input
                  type="date"
                  required
                  value={form.found_date}
                  onChange={(e) => setForm({ ...form, found_date: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Found Location *
                </label>
                <input
                  type="text"
                  required
                  value={form.found_location}
                  onChange={(e) => setForm({ ...form, found_location: e.target.value })}
                  placeholder="e.g. College Library Reading Room"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Description *
              </label>
              <textarea
                rows={3}
                required
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe visible features without revealing secret contents used to verify ownership..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Additional Details / Safekeeping Location
              </label>
              <textarea
                rows={2}
                value={form.additional_details}
                onChange={(e) => setForm({ ...form, additional_details: e.target.value })}
                placeholder="e.g. Handed over to Central Library desk or Student Affairs Room 102"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                Upload Item Photograph (JPG/PNG/WEBP, max 5 MB)
              </label>
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-blue-300 bg-blue-50/60 hover:bg-blue-50 text-blue-700 text-sm font-semibold">
                  <Upload className="w-4 h-4" />
                  Upload Photo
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
              <PackageCheck className="w-4 h-4" />
              {submitting ? 'Submitting Report...' : 'Submit Found Item Report'}
            </button>
          </form>
        )}
      </div>
    </DashboardShell>
  );
}
