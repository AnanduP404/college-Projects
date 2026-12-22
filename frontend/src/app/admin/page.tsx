'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  Megaphone,
  PackageCheck,
  Send,
  Users,
} from 'lucide-react';
import { DashboardShell } from '@/components/DashboardShell';
import { AnalyticsCharts } from '@/components/AnalyticsCharts';
import { apiFetch } from '@/lib/api';
import { AnalyticsData } from '@/types';

interface AdminOverview {
  stats: {
    total_users: number;
    total_lost_items: number;
    total_found_items: number;
    total_recovered_items: number;
    pending_claims: number;
    total_reports: number;
    pending_lost_approvals: number;
    pending_found_approvals: number;
  };
  recent_logs: {
    id: number;
    admin_name: string;
    action: string;
    target_type: string;
    details: string;
    created_at: string;
  }[];
  recent_reports: {
    id: number;
    report_type: string;
    title: string;
    summary: string;
    status: string;
    created_at: string;
  }[];
}

export default function AdminDashboardPage() {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [announceTitle, setAnnounceTitle] = useState('');
  const [announceMsg, setAnnounceMsg] = useState('');
  const [announceStatus, setAnnounceStatus] = useState('');
  const [sending, setSending] = useState(false);

  const loadData = async () => {
    try {
      const [ovRes, anRes] = await Promise.all([
        apiFetch<AdminOverview>('/api/admin/overview'),
        apiFetch<AnalyticsData>('/api/analytics/dashboard'),
      ]);
      setOverview(ovRes);
      setAnalytics(anRes);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setAnnounceStatus('');
    setSending(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/admin/announcements', {
        method: 'POST',
        body: JSON.stringify({ title: announceTitle, message: announceMsg }),
      });
      setAnnounceStatus(res.message);
      setAnnounceTitle('');
      setAnnounceMsg('');
      await loadData();
    } catch (err: any) {
      setAnnounceStatus(err.message || 'Failed to publish announcement.');
    } finally {
      setSending(false);
    }
  };

  const s = overview?.stats;

  return (
    <DashboardShell
      adminOnly
      title="Administrator Dashboard"
      subtitle="System-wide monitoring, approvals, ownership verification, and campus analytics"
    >
      {/* 6 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4 mb-8">
        <Link href="/admin/users" className="card-surface p-4 hover:border-blue-300 transition">
          <Users className="w-5 h-5 text-blue-600 mb-2" />
          <p className="text-2xl font-extrabold text-slate-900">{s?.total_users ?? 0}</p>
          <p className="text-xs text-slate-500">Registered Users</p>
        </Link>
        <Link href="/admin/lost-items" className="card-surface p-4 hover:border-blue-300 transition">
          <ClipboardList className="w-5 h-5 text-rose-600 mb-2" />
          <p className="text-2xl font-extrabold text-slate-900">{s?.total_lost_items ?? 0}</p>
          <p className="text-xs text-slate-500">
            Lost Items ({s?.pending_lost_approvals ?? 0} pending)
          </p>
        </Link>
        <Link href="/admin/found-items" className="card-surface p-4 hover:border-blue-300 transition">
          <PackageCheck className="w-5 h-5 text-blue-600 mb-2" />
          <p className="text-2xl font-extrabold text-slate-900">{s?.total_found_items ?? 0}</p>
          <p className="text-xs text-slate-500">
            Found Items ({s?.pending_found_approvals ?? 0} pending)
          </p>
        </Link>
        <div className="card-surface p-4">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 mb-2" />
          <p className="text-2xl font-extrabold text-slate-900">{s?.total_recovered_items ?? 0}</p>
          <p className="text-xs text-slate-500">Recovered Items</p>
        </div>
        <Link href="/admin/claims" className="card-surface p-4 hover:border-blue-300 transition">
          <Clock className="w-5 h-5 text-amber-600 mb-2" />
          <p className="text-2xl font-extrabold text-slate-900">{s?.pending_claims ?? 0}</p>
          <p className="text-xs text-slate-500">Pending Claims</p>
        </Link>
        <div className="card-surface p-4">
          <FileText className="w-5 h-5 text-indigo-600 mb-2" />
          <p className="text-2xl font-extrabold text-slate-900">{s?.total_reports ?? 0}</p>
          <p className="text-xs text-slate-500">Total Reports</p>
        </div>
      </div>

      {/* Chart.js Dashboard Analytics */}
      {analytics && (
        <div className="mb-8">
          <AnalyticsCharts data={analytics} />
        </div>
      )}

      {/* Announcement Broadcaster & Admin Activity Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <form onSubmit={handlePublishAnnouncement} className="card-surface p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-blue-600" />
            Publish Campus Announcement
          </h2>
          {announceStatus && (
            <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 text-xs">
              {announceStatus}
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Announcement Title
            </label>
            <input
              type="text"
              required
              value={announceTitle}
              onChange={(e) => setAnnounceTitle(e.target.value)}
              placeholder="e.g. Extended Lost & Found Desk Hours"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Message to All Active Users
            </label>
            <textarea
              rows={3}
              required
              value={announceMsg}
              onChange={(e) => setAnnounceMsg(e.target.value)}
              placeholder="Write the campus-wide notification message..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={sending}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold"
          >
            <Send className="w-4 h-4" />
            {sending ? 'Sending...' : 'Broadcast Announcement'}
          </button>
        </form>

        <div className="card-surface p-6">
          <h2 className="text-base font-bold text-slate-900 mb-4">Recent Admin Audit Logs</h2>
          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {(overview?.recent_logs || []).map((log) => (
              <div key={log.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-blue-700">{log.action}</span>
                  <span className="text-slate-400">
                    {new Date(log.created_at).toLocaleString()}
                  </span>
                </div>
                <p className="text-slate-700 mt-1">{log.details}</p>
                <p className="text-slate-400 mt-0.5">By {log.admin_name}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* System Reports Table */}
      <div className="card-surface p-6">
        <h2 className="text-base font-bold text-slate-900 mb-4">Recent System Reports</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2 pr-4">Type</th>
                <th className="py-2 pr-4">Title</th>
                <th className="py-2 pr-4">Summary</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(overview?.recent_reports || []).map((r) => (
                <tr key={r.id}>
                  <td className="py-2.5 pr-4 font-semibold uppercase text-xs text-blue-700">
                    {r.report_type}
                  </td>
                  <td className="py-2.5 pr-4 font-semibold text-slate-900">{r.title}</td>
                  <td className="py-2.5 pr-4 text-slate-600 text-xs">{r.summary}</td>
                  <td className="py-2.5 pr-4 text-xs font-semibold capitalize">{r.status}</td>
                  <td className="py-2.5 text-xs text-slate-500">
                    {new Date(r.created_at).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardShell>
  );
}
