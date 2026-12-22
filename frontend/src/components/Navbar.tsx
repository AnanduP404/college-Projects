'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Bell, Compass, LogOut, Menu, Shield, User as UserIcon, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export function Navbar() {
  const { user, summary, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  const navLinkClass = (href: string) =>
    `px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
      pathname === href
        ? 'bg-blue-50 text-blue-700'
        : 'text-slate-600 hover:text-blue-700 hover:bg-slate-100'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm group-hover:bg-blue-700 transition">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <span className="text-lg font-bold text-slate-900 tracking-tight">CampusFind</span>
            <span className="hidden sm:block text-[11px] text-slate-500 -mt-1">
              College Lost &amp; Found
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-1">
          <Link href="/" className={navLinkClass('/')}>
            Home
          </Link>
          <Link href="/search" className={navLinkClass('/search')}>
            Search Items
          </Link>
          <Link href="/feedback" className={navLinkClass('/feedback')}>
            Feedback
          </Link>
          {user && (
            <>
              <Link
                href={user.role === 'admin' ? '/admin' : '/dashboard'}
                className={navLinkClass(user.role === 'admin' ? '/admin' : '/dashboard')}
              >
                Dashboard
              </Link>
              {user.role !== 'admin' && (
                <Link href="/matches" className={navLinkClass('/matches')}>
                  Matches
                </Link>
              )}
            </>
          )}
        </nav>

        {/* Right Actions */}
        <div className="hidden md:flex items-center gap-3">
          {!user ? (
            <>
              <Link
                href="/admin/login"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-blue-700 px-2.5 py-1.5 rounded-lg"
              >
                <Shield className="w-3.5 h-3.5" />
                Admin
              </Link>
              <Link
                href="/login"
                className="px-4 py-2 rounded-lg text-sm font-semibold text-blue-700 border border-blue-200 hover:bg-blue-50 transition"
              >
                Login
              </Link>
              <Link
                href="/register"
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-blue-600 text-white hover:bg-blue-700 shadow-sm transition"
              >
                Register
              </Link>
            </>
          ) : (
            <div className="flex items-center gap-2.5">
              <Link
                href="/notifications"
                className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-blue-700 transition"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5" />
                {(summary?.unread_notifications || 0) > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {summary?.unread_notifications}
                  </span>
                )}
              </Link>
              <Link
                href="/profile"
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-sm font-medium text-slate-800 transition"
              >
                <UserIcon className="w-4 h-4 text-blue-600" />
                <span className="max-w-[130px] truncate">{user.full_name}</span>
              </Link>
              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50 transition"
              >
                <LogOut className="w-4 h-4" />
                Logout
              </button>
            </div>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
          aria-label="Toggle Menu"
        >
          {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-2">
          <Link href="/" onClick={() => setMobileOpen(false)} className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100">
            Home
          </Link>
          <Link href="/search" onClick={() => setMobileOpen(false)} className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100">
            Search Items
          </Link>
          <Link href="/feedback" onClick={() => setMobileOpen(false)} className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100">
            Feedback
          </Link>
          {user ? (
            <>
              <Link
                href={user.role === 'admin' ? '/admin' : '/dashboard'}
                onClick={() => setMobileOpen(false)}
                className="block px-3 py-2 rounded-lg text-sm font-medium text-blue-700 bg-blue-50"
              >
                Dashboard
              </Link>
              <Link href="/notifications" onClick={() => setMobileOpen(false)} className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100">
                Notifications ({summary?.unread_notifications || 0})
              </Link>
              <Link href="/profile" onClick={() => setMobileOpen(false)} className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100">
                Profile
              </Link>
              <button
                onClick={handleLogout}
                className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50"
              >
                Logout
              </button>
            </>
          ) : (
            <div className="pt-2 flex flex-col gap-2">
              <Link href="/login" onClick={() => setMobileOpen(false)} className="w-full text-center px-4 py-2 rounded-lg border border-blue-200 text-blue-700 font-semibold text-sm">
                Login
              </Link>
              <Link href="/register" onClick={() => setMobileOpen(false)} className="w-full text-center px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold text-sm">
                Register
              </Link>
              <Link href="/admin/login" onClick={() => setMobileOpen(false)} className="w-full text-center px-4 py-2 rounded-lg text-slate-600 text-xs font-medium">
                Admin Login
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
