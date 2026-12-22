'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  KeyRound,
  Save,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { DashboardShell } from '@/components/DashboardShell';
import { StatusBadge } from '@/components/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import { apiFetch, ITEM_CATEGORIES } from '@/lib/api';
import { PortalItem } from '@/types';

const LOCKED = new Set(['Claim Pending', 'Approved', 'Returned', 'Closed']);

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [profileForm, setProfileForm] = useState({
    full_name: '',
    campus_id: '',
    department: '',
    phone: '',
  });
  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '' });
  const [myLost, setMyLost] = useState<PortalItem[]>([]);
  const [myFound, setMyFound] = useState<PortalItem[]>([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // Edit Item Modal
  const [editingItem, setEditingItem] = useState<PortalItem | null>(null);
  const [editForm, setEditForm] = useState({
    item_name: '',
    category: 'Wallets',
    colour: '',
    location: '',
    date: '',
    description: '',
  });

  const loadMyItems = async () => {
    try {
      const data = await apiFetch<{ lost_items: PortalItem[]; found_items: PortalItem[] }>(
        '/api/items/my'
      );
      setMyLost(data.lost_items || []);
      setMyFound(data.found_items || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (user) {
      setProfileForm({
        full_name: user.full_name,
        campus_id: user.campus_id,
        department: user.department,
        phone: user.phone,
      });
      loadMyItems();
    }
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify(profileForm),
      });
      await refreshUser();
      setMsg(res.message);
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const handleChangePw = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/change-password', {
        method: 'PUT',
        body: JSON.stringify(pwForm),
      });
      setPwForm({ current_password: '', new_password: '' });
      setMsg(res.message);
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const openEdit = (item: PortalItem) => {
    setEditingItem(item);
    setEditForm({
      item_name: item.item_name,
      category: item.category,
      colour: item.colour,
      location: item.location,
      date: String(item.date).slice(0, 10),
      description: item.description,
    });
  };

  const handleUpdateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setMsg('');
    setErr('');
    try {
      const payload =
        editingItem.type === 'lost'
          ? {
              item_name: editForm.item_name,
              category: editForm.category,
              colour: editForm.colour,
              lost_location: editForm.location,
              lost_date: editForm.date,
              description: editForm.description,
            }
          : {
              item_name: editForm.item_name,
              category: editForm.category,
              colour: editForm.colour,
              found_location: editForm.location,
              found_date: editForm.date,
              description: editForm.description,
            };

      const res = await apiFetch<{ message: string }>(
        `/api/items/${editingItem.type}/${editingItem.id}`,
        {
          method: 'PUT',
          body: JSON.stringify(payload),
        }
      );
      setMsg(res.message);
      setEditingItem(null);
      await loadMyItems();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const handleDeleteItem = async (item: PortalItem) => {
    if (!confirm(`Delete your ${item.type} report "${item.item_name}"?`)) return;
    setMsg('');
    setErr('');
    try {
      const res = await apiFetch<{ message: string }>(`/api/items/${item.type}/${item.id}`, {
        method: 'DELETE',
      });
      setMsg(res.message);
      await loadMyItems();
      await refreshUser();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const allMyItems = [...myLost, ...myFound].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  return (
    <DashboardShell
      title="My Profile & Reports"
      subtitle="Manage your personal information, password, and submitted item reports"
    >
      {msg && (
        <div className="mb-5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}
      {err && (
        <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{err}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Profile Form */}
        <form onSubmit={handleSaveProfile} className="card-surface p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <UserIcon className="w-4 h-4 text-blue-600" />
            Account Information
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={profileForm.full_name}
                onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Student / Staff ID
              </label>
              <input
                type="text"
                required
                value={profileForm.campus_id}
                onChange={(e) => setProfileForm({ ...profileForm, campus_id: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Department</label>
              <input
                type="text"
                required
                value={profileForm.department}
                onChange={(e) => setProfileForm({ ...profileForm, department: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Phone</label>
              <input
                type="text"
                required
                value={profileForm.phone}
                onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          </div>
          <div className="text-xs text-slate-500">
            Email: <strong>{user?.email}</strong> &middot; Role:{' '}
            <strong className="uppercase">{user?.role}</strong>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold"
          >
            <Save className="w-4 h-4" />
            Save Changes
          </button>
        </form>

        {/* Change Password */}
        <form onSubmit={handleChangePw} className="card-surface p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-blue-600" />
            Change Password
          </h2>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Current Password
            </label>
            <input
              type="password"
              required
              value={pwForm.current_password}
              onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              New Password (min 6 characters)
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={pwForm.new_password}
              onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold"
          >
            Update Password
          </button>
        </form>
      </div>

      {/* My Reported Items Table */}
      <div className="card-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">My Lost &amp; Found Reports</h2>
            <p className="text-xs text-slate-500">
              Reports can be edited or deleted unless a claim is pending or resolved.
            </p>
          </div>
        </div>

        {allMyItems.length === 0 ? (
          <p className="text-sm text-slate-500">You have not submitted any item reports yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2.5 pr-4">Type</th>
                  <th className="py-2.5 pr-4">Item Name</th>
                  <th className="py-2.5 pr-4">Category</th>
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 pr-4">Approval</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allMyItems.map((item) => {
                  const isLocked = LOCKED.has(item.item_status);
                  return (
                    <tr key={`${item.type}-${item.id}`}>
                      <td className="py-3 pr-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase ${
                            item.type === 'lost'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-blue-100 text-blue-700'
                          }`}
                        >
                          {item.type}
                        </span>
                      </td>
                      <td className="py-3 pr-4 font-semibold text-slate-900">
                        <Link
                          href={`/items/${item.type}/${item.id}`}
                          className="hover:text-blue-600"
                        >
                          {item.item_name}
                        </Link>
                      </td>
                      <td className="py-3 pr-4 text-slate-600">{item.category}</td>
                      <td className="py-3 pr-4 text-slate-600">
                        {String(item.date).slice(0, 10)}
                      </td>
                      <td className="py-3 pr-4">
                        <StatusBadge status={item.approval_status} />
                      </td>
                      <td className="py-3 pr-4">
                        <StatusBadge status={item.item_status} />
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            disabled={isLocked}
                            onClick={() => openEdit(item)}
                            title={isLocked ? 'Locked due to claim/return status' : 'Edit report'}
                            className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            disabled={isLocked}
                            onClick={() => handleDeleteItem(item)}
                            title={isLocked ? 'Locked due to claim/return status' : 'Delete report'}
                            className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleUpdateItem}
            className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl"
          >
            <h3 className="text-lg font-extrabold text-slate-900">
              Edit {editingItem.type === 'lost' ? 'Lost' : 'Found'} Item #{editingItem.id}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Item Name</label>
                <input
                  type="text"
                  required
                  value={editForm.item_name}
                  onChange={(e) => setEditForm({ ...editForm, item_name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
                <select
                  value={editForm.category}
                  onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {ITEM_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Colour</label>
                <input
                  type="text"
                  required
                  value={editForm.colour}
                  onChange={(e) => setEditForm({ ...editForm, colour: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={editForm.date}
                  onChange={(e) => setEditForm({ ...editForm, date: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Location</label>
              <input
                type="text"
                required
                value={editForm.location}
                onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Description</label>
              <textarea
                rows={3}
                required
                value={editForm.description}
                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </DashboardShell>
  );
}
