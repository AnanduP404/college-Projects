'use client';

import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Edit3, Trash2, X } from 'lucide-react';
import { DashboardShell } from '@/components/DashboardShell';
import { StatusBadge } from '@/components/StatusBadge';
import { apiFetch, getImageUrl, ITEM_STATUSES } from '@/lib/api';

export default function AdminFoundItemsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [filter, setFilter] = useState('');
  const [msg, setMsg] = useState('');
  const [editing, setEditing] = useState<any | null>(null);
  const [editForm, setEditForm] = useState({
    item_name: '',
    colour: '',
    found_location: '',
    item_status: 'Available',
    admin_remarks: '',
  });

  const load = async () => {
    const q = filter ? `?approval_status=${filter}` : '';
    const data = await apiFetch<{ items: any[] }>(`/api/admin/found-items${q}`);
    setItems(data.items || []);
  };

  useEffect(() => {
    load();
  }, [filter]);

  const moderate = async (id: number, approval_status: 'approved' | 'rejected') => {
    const remarks = prompt(
      approval_status === 'rejected'
        ? 'Reason for rejecting this found report:'
        : 'Optional approval remarks:'
    );
    if (approval_status === 'rejected' && remarks === null) return;
    await apiFetch(`/api/admin/found-items/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ approval_status, admin_remarks: remarks || '' }),
    });
    setMsg(
      `Found item #${id} marked ${approval_status}. ${
        approval_status === 'approved' ? 'Matching lost-item reporters have been notified!' : ''
      }`
    );
    await load();
  };

  const removeItem = async (id: number) => {
    if (!confirm(`Permanently delete found item #${id}?`)) return;
    await apiFetch(`/api/admin/found-items/${id}`, { method: 'DELETE' });
    setMsg(`Found item #${id} removed.`);
    await load();
  };

  const openEdit = (item: any) => {
    setEditing(item);
    setEditForm({
      item_name: item.item_name,
      colour: item.colour,
      found_location: item.found_location,
      item_status: item.item_status,
      admin_remarks: item.admin_remarks || '',
    });
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    await apiFetch(`/api/admin/found-items/${editing.id}`, {
      method: 'PATCH',
      body: JSON.stringify(editForm),
    });
    setMsg(`Updated found item #${editing.id}.`);
    setEditing(null);
    await load();
  };

  return (
    <DashboardShell
      adminOnly
      title="Found Item Management"
      subtitle="Approve found item reports to list them publicly and trigger match alerts"
    >
      {msg && (
        <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {msg}
        </div>
      )}

      <div className="mb-5 flex flex-wrap gap-2">
        {['', 'pending', 'approved', 'rejected'].map((st) => (
          <button
            key={st || 'all'}
            onClick={() => setFilter(st)}
            className={`px-4 py-1.5 rounded-xl text-xs font-semibold capitalize border ${
              filter === st
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {st || 'All Reports'}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {items.map((item) => {
          const img = getImageUrl(item.image_path);
          return (
            <div key={item.id} className="card-surface p-4 flex flex-col md:flex-row gap-4">
              <div className="w-full md:w-36 h-28 rounded-xl bg-slate-100 overflow-hidden shrink-0">
                {img ? (
                  <img src={img} alt={item.item_name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
                    No Image
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-slate-900">
                    #{item.id} &middot; {item.item_name}
                  </h3>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={item.approval_status} />
                    <StatusBadge status={item.item_status} />
                  </div>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {item.category} &middot; {item.colour} &middot; {item.found_location} &middot;{' '}
                  {String(item.found_date).slice(0, 10)}
                </p>
                <p className="text-sm text-slate-700 mt-2">{item.description}</p>
                <p className="text-xs text-slate-500 mt-1.5">
                  Finder: <strong>{item.reporter_name}</strong> ({item.reporter_email},{' '}
                  {item.reporter_campus_id})
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {item.approval_status !== 'approved' && (
                    <button
                      onClick={() => moderate(item.id, 'approved')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                    >
                      <Check className="w-3.5 h-3.5" /> Approve
                    </button>
                  )}
                  {item.approval_status !== 'rejected' && (
                    <button
                      onClick={() => moderate(item.id, 'rejected')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
                    >
                      <X className="w-3.5 h-3.5" /> Reject
                    </button>
                  )}
                  <button
                    onClick={() => openEdit(item)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    onClick={() => removeItem(item.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 text-xs font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={saveEdit} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-extrabold">Edit Found Item #{editing.id}</h3>
            <div>
              <label className="block text-xs font-semibold mb-1">Item Name</label>
              <input
                type="text"
                required
                value={editForm.item_name}
                onChange={(e) => setEditForm({ ...editForm, item_name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Colour</label>
                <input
                  type="text"
                  required
                  value={editForm.colour}
                  onChange={(e) => setEditForm({ ...editForm, colour: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Item Status</label>
                <select
                  value={editForm.item_status}
                  onChange={(e) => setEditForm({ ...editForm, item_status: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {ITEM_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Found Location</label>
              <input
                type="text"
                required
                value={editForm.found_location}
                onChange={(e) => setEditForm({ ...editForm, found_location: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Admin Remarks</label>
              <textarea
                rows={2}
                value={editForm.admin_remarks}
                onChange={(e) => setEditForm({ ...editForm, admin_remarks: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-blue-600 text-white text-sm font-bold"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}
    </DashboardShell>
  );
}
