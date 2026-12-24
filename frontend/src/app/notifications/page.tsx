'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, Bell, CheckCheck, GitCompare, Megaphone, ShieldCheck } from 'lucide-react';
import { DashboardShell } from '@/components/DashboardShell';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { NotificationItem } from '@/types';

export default function NotificationsPage() {
  const { user, refreshUser } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadNotifications = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchNotifications();
      setNotifications(data || []);
    } catch (err: any) {
      setError(err.message || 'Could not load notifications.');
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const markRead = async (id: number) => {
    setError('');
    try {
      await markNotificationRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
      await refreshUser();
    } catch (err: any) {
      setError(err.message || 'Could not mark notification as read.');
    }
  };

  const markAllRead = async () => {
    if (!user) return;
    setError('');
    try {
      await markAllNotificationsRead(user.id);
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      await refreshUser();
    } catch (err: any) {
      setError(err.message || 'Could not mark all notifications as read.');
    }
  };

  const displayed =
    filter === 'unread' ? notifications.filter((n) => !n.is_read) : notifications;

  const getIcon = (type: NotificationItem['type']) => {
    if (type === 'match') return <GitCompare className="w-5 h-5 text-emerald-600" />;
    if (type === 'announcement') return <Megaphone className="w-5 h-5 text-indigo-600" />;
    if (type === 'approval' || type === 'returned' || type === 'claim')
      return <ShieldCheck className="w-5 h-5 text-blue-600" />;
    return <Bell className="w-5 h-5 text-slate-600" />;
  };

  return (
    <DashboardShell
      title="Notifications"
      subtitle="Stay updated on matches, claim approvals, returns, and campus announcements"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1">
          <button
            onClick={() => setFilter('all')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold ${
              filter === 'all' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            All ({notifications.length})
          </button>
          <button
            onClick={() => setFilter('unread')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold ${
              filter === 'unread' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Unread ({notifications.filter((n) => !n.is_read).length})
          </button>
        </div>

        <button
          onClick={markAllRead}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
        >
          <CheckCheck className="w-4 h-4 text-blue-600" />
          Mark All Read
        </button>
      </div>

      {error && (
        <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="h-64 rounded-2xl bg-slate-200 animate-pulse" />
      ) : displayed.length === 0 ? (
        <div className="card-surface p-10 text-center text-sm text-slate-500">
          No notifications to display.
        </div>
      ) : (
        <div className="space-y-3">
          {displayed.map((n) => (
            <div
              key={n.id}
              className={`card-surface p-4 flex items-start gap-4 ${
                !n.is_read ? 'border-blue-300 bg-blue-50/40' : ''
              }`}
            >
              <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0">
                {getIcon(n.type)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">{n.title}</h3>
                  <span className="text-[11px] text-slate-400">
                    {new Date(n.created_at).toLocaleString()}
                  </span>
                </div>
                <p className="text-sm text-slate-600 mt-1">{n.message}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-3">
                  {(n.related_item_type === 'lost' || n.related_item_type === 'found') &&
                    n.related_item_id && (
                      <Link
                        href={`/items/${n.related_item_type}/${n.related_item_id}`}
                        className="text-xs font-semibold text-blue-600 hover:underline"
                      >
                        View Related Item &rarr;
                      </Link>
                    )}
                  {n.related_item_type === 'claim' && (
                    <Link
                      href="/claims"
                      className="text-xs font-semibold text-blue-600 hover:underline"
                    >
                      View My Claims &rarr;
                    </Link>
                  )}
                  {!n.is_read && (
                    <button
                      onClick={() => markRead(n.id)}
                      className="text-xs font-semibold text-slate-600 hover:text-blue-700"
                    >
                      Mark as read
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}
