'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Bell,
  CheckCircle2,
  ClipboardList,
  Clock,
  FilePlus2,
  GitCompare,
  PackageCheck,
  Search,
} from 'lucide-react';
import { DashboardShell } from '@/components/DashboardShell';
import { StatusBadge } from '@/components/StatusBadge';
import { AnalyticsCharts } from '@/components/AnalyticsCharts';
import { useAuth } from '@/context/AuthContext';
import {
  fetchDashboardAnalytics,
  fetchMyItems,
  fetchNotifications,
} from '@/lib/api';
import { AnalyticsData, NotificationItem, PortalItem } from '@/types';

export default function StudentDashboardPage() {
  const { user, summary, refreshUser } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [myItems, setMyItems] = useState<PortalItem[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  const userId = user?.id;

  useEffect(() => {
    let active = true;
    async function load() {
      if (!userId) return;
      try {
        const [notifRes, myRes, analyticsRes] = await Promise.all([
          fetchNotifications(),
          fetchMyItems(userId),
          fetchDashboardAnalytics(),
        ]);
        if (!active) return;
        setNotifications((notifRes || []).slice(0, 5));
        const combined = [...(myRes.lost_items || []), ...(myRes.found_items || [])].sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
        setMyItems(combined.slice(0, 6));
        setAnalytics(analyticsRes);
      } catch {
        // Ignore transient load error
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [userId]);

  return (
    <DashboardShell
      title={`Welcome back, ${user?.full_name || 'Member'}!`}
      subtitle={`${user?.role === 'staff' ? 'College Staff' : 'Student'} Dashboard · ${user?.department || ''}`}
    >
      {/* Quick Action Banner */}
      <div className="bg-gradient-to-r from-blue-700 to-blue-600 rounded-2xl p-6 text-white mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div>
          <h2 className="text-xl font-extrabold">Need to report an item on campus?</h2>
          <p className="text-blue-100 text-sm mt-1">
            Submit a report with clear details and a photo to trigger automatic rule-based matching.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/report-lost"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-blue-700 font-bold text-sm hover:bg-blue-50 transition"
          >
            <FilePlus2 className="w-4 h-4" />
            Report Lost Item
          </Link>
          <Link
            href="/report-found"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-800 text-white font-bold text-sm hover:bg-blue-900 transition"
          >
            <PackageCheck className="w-4 h-4" />
            Report Found Item
          </Link>
          <Link
            href="/search"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-blue-300/40 text-white font-semibold text-sm hover:bg-blue-800/40 transition"
          >
            <Search className="w-4 h-4" />
            Search Portal
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="card-surface p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Lost Reported
            </span>
            <div className="w-9 h-9 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
              <ClipboardList className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-extrabold text-slate-900">{summary?.lost_reported ?? 0}</p>
          <p className="text-xs text-slate-500 mt-1">Total lost reports submitted</p>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Found Reported
            </span>
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <PackageCheck className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-extrabold text-slate-900">{summary?.found_reported ?? 0}</p>
          <p className="text-xs text-slate-500 mt-1">Found items you logged</p>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Items Recovered
            </span>
            <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-extrabold text-slate-900">{summary?.items_recovered ?? 0}</p>
          <p className="text-xs text-slate-500 mt-1">Completed claim returns</p>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Pending Claims
            </span>
            <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-extrabold text-slate-900">{summary?.pending_claims ?? 0}</p>
          <p className="text-xs text-slate-500 mt-1">Awaiting admin verification</p>
        </div>
      </div>

      {/* Notifications & Recent Reports */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <div className="card-surface p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Bell className="w-4 h-4 text-blue-600" />
              Recent Notifications
            </h3>
            <Link href="/notifications" className="text-xs font-semibold text-blue-600 hover:underline">
              View All
            </Link>
          </div>
          {loading ? (
            <p className="text-sm text-slate-500">Loading notifications...</p>
          ) : notifications.length === 0 ? (
            <p className="text-sm text-slate-500">No notifications yet.</p>
          ) : (
            <div className="space-y-3">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-3 rounded-xl border text-sm ${
                    n.is_read
                      ? 'bg-white border-slate-200'
                      : 'bg-blue-50/70 border-blue-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{n.title}</span>
                    {!n.is_read && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-600 text-white">
                        NEW
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{n.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <GitCompare className="w-4 h-4 text-blue-600" />
              Your Recent Item Reports
            </h3>
            <Link href="/profile" className="text-xs font-semibold text-blue-600 hover:underline">
              Manage All
            </Link>
          </div>
          {loading ? (
            <p className="text-sm text-slate-500">Loading your reports...</p>
          ) : myItems.length === 0 ? (
            <div className="text-sm text-slate-500 py-6 text-center">
              You have not reported any items yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {myItems.map((item) => (
                <Link
                  key={`${item.type}-${item.id}`}
                  href={`/items/${item.type}/${item.id}`}
                  className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50 px-2 rounded-lg transition"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                          item.type === 'lost'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-blue-100 text-blue-700'
                        }`}
                      >
                        {item.type}
                      </span>
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {item.item_name}
                      </p>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {item.location} &middot; {String(item.date).slice(0, 10)}
                    </p>
                  </div>
                  <StatusBadge status={item.item_status} />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Campus Analytics Charts */}
      {analytics && (
        <div>
          <h3 className="text-base font-bold text-slate-900 mb-4">
            Campus Recovery Statistics (Live Database Charts)
          </h3>
          <AnalyticsCharts data={analytics} />
        </div>
      )}
    </DashboardShell>
  );
}
