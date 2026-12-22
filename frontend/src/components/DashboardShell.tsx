'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  CheckCircle2,
  Compass,
  FilePlus2,
  FileSearch,
  GitCompare,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  PackageCheck,
  Search,
  Shield,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export function DashboardShell({
  children,
  adminOnly = false,
  title,
  subtitle,
}: {
  children: React.ReactNode;
  adminOnly?: boolean;
  title: string;
  subtitle?: string;
}) {
  const { user, summary, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!loading) {
      if (!user) {
        router.replace(adminOnly ? '/admin/login' : '/login');
      } else if (adminOnly && user.role !== 'admin') {
        router.replace('/dashboard');
      }
    }
  }, [loading, user, adminOnly, router]);

  if (loading || !user || (adminOnly && user.role !== 'admin')) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium text-slate-600">Loading CampusFind portal...</p>
        </div>
      </div>
    );
  }

  const userNav: NavItem[] = [
    { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { label: 'Report Lost Item', href: '/report-lost', icon: FilePlus2 },
    { label: 'Report Found Item', href: '/report-found', icon: PackageCheck },
    { label: 'Search Items', href: '/search', icon: Search },
    { label: 'Matching Items', href: '/matches', icon: GitCompare },
    { label: 'Claim Management', href: '/claims', icon: CheckCircle2 },
    {
      label: 'Notifications',
      href: '/notifications',
      icon: Bell,
      badge: summary?.unread_notifications || 0,
    },
    { label: 'Feedback & Rating', href: '/feedback', icon: MessageSquare },
    { label: 'My Profile', href: '/profile', icon: UserIcon },
  ];

  const adminNav: NavItem[] = [
    { label: 'Admin Dashboard', href: '/admin', icon: LayoutDashboard },
    { label: 'User Management', href: '/admin/users', icon: Users },
    { label: 'Lost Items', href: '/admin/lost-items', icon: FileSearch },
    { label: 'Found Items', href: '/admin/found-items', icon: PackageCheck },
    { label: 'Claim Verification', href: '/admin/claims', icon: CheckCircle2 },
    { label: 'Feedback Moderation', href: '/admin/feedback', icon: MessageSquare },
    { label: 'Public Search', href: '/search', icon: Search },
    { label: 'My Profile', href: '/profile', icon: UserIcon },
  ];

  const navItems = user.role === 'admin' ? adminNav : userNav;

  const handleLogout = async () => {
    await logout();
    router.push(adminOnly ? '/admin/login' : '/login');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-slate-900 text-slate-100 flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center">
              {user.role === 'admin' ? (
                <Shield className="w-4 h-4 text-white" />
              ) : (
                <Compass className="w-4 h-4 text-white" />
              )}
            </div>
            <div>
              <span className="font-bold text-white tracking-tight block leading-none">
                CampusFind
              </span>
              <span className="text-[11px] text-blue-300 uppercase tracking-wider">
                {user.role === 'admin' ? 'Admin Console' : `${user.role} Portal`}
              </span>
            </div>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </span>
                {item.badge ? (
                  <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-red-500 text-white">
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800">
          <div className="mb-3 px-2">
            <p className="text-sm font-semibold text-white truncate">{user.full_name}</p>
            <p className="text-xs text-slate-400 truncate">
              {user.campus_id} &middot; {user.department}
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-slate-800 hover:bg-red-600 text-slate-200 hover:text-white text-sm font-medium transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open Navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 truncate">{title}</h1>
              {subtitle && <p className="text-xs text-slate-500 truncate">{subtitle}</p>}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="hidden sm:inline-flex text-xs font-semibold text-slate-600 hover:text-blue-700 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50"
            >
              Public Home
            </Link>
            {user.role !== 'admin' && (
              <Link
                href="/notifications"
                className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5" />
                {(summary?.unread_notifications || 0) > 0 && (
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-red-600" />
                )}
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
