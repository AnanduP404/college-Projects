'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Compass,
  GitCompare,
  Lock,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { ItemCard } from '@/components/ItemCard';
import { apiFetch } from '@/lib/api';
import { PortalItem } from '@/types';

interface PublicStats {
  total_lost: number;
  total_found: number;
  total_recovered: number;
  active_members: number;
  recovery_rate: number;
}

export default function HomePage() {
  const [recentLost, setRecentLost] = useState<PortalItem[]>([]);
  const [recentFound, setRecentFound] = useState<PortalItem[]>([]);
  const [stats, setStats] = useState<PublicStats>({
    total_lost: 0,
    total_found: 0,
    total_recovered: 0,
    active_members: 0,
    recovery_rate: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadLanding() {
      try {
        const [recentRes, statsRes] = await Promise.all([
          apiFetch<{ lost_items: PortalItem[]; found_items: PortalItem[] }>('/api/items/recent'),
          apiFetch<PublicStats>('/api/analytics/public'),
        ]);
        setRecentLost(recentRes.lost_items || []);
        setRecentFound(recentRes.found_items || []);
        setStats(statsRes);
      } catch {
        // Keep clean fallback if API is offline during static preview
      } finally {
        setLoading(false);
      }
    }
    loadLanding();
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      {/* Hero Section */}
      <section className="relative bg-gradient-to-br from-blue-900 via-blue-800 to-blue-700 text-white overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
            <div>
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/25 border border-blue-400/40 text-xs font-semibold text-blue-100 mb-5">
                <Compass className="w-3.5 h-3.5" />
                Official College Lost &amp; Found Portal
              </span>
              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight mb-5">
                Recover Lost Campus Belongings Faster with <span className="text-blue-200">CampusFind</span>
              </h1>
              <p className="text-base sm:text-lg text-blue-100 leading-relaxed mb-8 max-w-xl">
                A centralized, verified portal for college students and staff to report lost
                valuables, log found items, discover rule-based matches, and complete secure
                ownership verification.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white text-blue-800 font-bold text-sm hover:bg-blue-50 shadow-lg transition"
                >
                  Create Account
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-600/60 border border-blue-300/40 text-white font-semibold text-sm hover:bg-blue-600 transition"
                >
                  Student / Staff Login
                </Link>
                <Link
                  href="/search"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-white/30 text-white font-semibold text-sm hover:bg-white/10 transition"
                >
                  <Search className="w-4 h-4" />
                  Browse Items
                </Link>
              </div>
            </div>

            {/* Hero Highlight Card */}
            <div className="bg-white/10 backdrop-blur border border-white/20 rounded-2xl p-6 sm:p-8 shadow-xl">
              <h2 className="text-lg font-bold text-white mb-4">
                How Students Recover Lost Belongings
              </h2>
              <ol className="space-y-4 text-sm text-blue-50">
                <li className="flex items-start gap-3">
                  <span className="w-7 h-7 rounded-full bg-white text-blue-800 font-bold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <div>
                    <p className="font-semibold text-white">Report or Search Immediately</p>
                    <p className="text-blue-100/90 text-xs mt-0.5">
                      Submit a lost item report with photo &amp; location, or search approved found items across campus blocks.
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-7 h-7 rounded-full bg-white text-blue-800 font-bold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <div>
                    <p className="font-semibold text-white">Automatic Rule-Based Matching</p>
                    <p className="text-blue-100/90 text-xs mt-0.5">
                      CampusFind checks item name, category, colour, location, and dates to alert you when a matching item is found.
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-7 h-7 rounded-full bg-white text-blue-800 font-bold flex items-center justify-center shrink-0">
                    3
                  </span>
                  <div>
                    <p className="font-semibold text-white">Submit Ownership Proof &amp; Collect</p>
                    <p className="text-blue-100/90 text-xs mt-0.5">
                      Provide unique identifying details (serial number, stickers, contents). Once approved by Admin, collect it at the Helpdesk with your College ID.
                    </p>
                  </div>
                </li>
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* Live Statistics Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-8 relative z-10 w-full">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card-surface p-5 flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <ClipboardList className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-extrabold text-slate-900">{stats.total_lost}</p>
              <p className="text-xs font-medium text-slate-500">Lost Items Listed</p>
            </div>
          </div>
          <div className="card-surface p-5 flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Search className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-extrabold text-slate-900">{stats.total_found}</p>
              <p className="text-xs font-medium text-slate-500">Found Items Logged</p>
            </div>
          </div>
          <div className="card-surface p-5 flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-extrabold text-slate-900">{stats.total_recovered}</p>
              <p className="text-xs font-medium text-slate-500">
                Items Returned ({stats.recovery_rate}%)
              </p>
            </div>
          </div>
          <div className="card-surface p-5 flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-extrabold text-slate-900">{stats.active_members}</p>
              <p className="text-xs font-medium text-slate-500">Campus Members</p>
            </div>
          </div>
        </div>
      </section>

      {/* About the Portal & How It Works */}
      <section id="about" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
            About CampusFind
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2 mb-3">
            Built for Safe, Transparent Campus Recovery
          </h2>
          <p className="text-sm sm:text-base text-slate-600">
            Instead of scattered noticeboards or informal chat messages, CampusFind centralizes every
            lost and found report under college administrator oversight.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="card-surface p-6">
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
              <GitCompare className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 mb-2">
              Rule-Based Smart Matching
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Deterministic database matching compares category, item keywords, colour, campus
              location, and report dates to highlight likely matches without black-box AI.
            </p>
          </div>
          <div className="card-surface p-6">
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 mb-2">
              Verified Ownership Claims
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Claimants provide unique identifying details and supporting proof. Administrators
              review claims before approving handovers, preventing false claims.
            </p>
          </div>
          <div className="card-surface p-6">
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
              <Lock className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 mb-2">
              Privacy-Protected Listings
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Personal phone numbers, emails, and hidden verification notes are protected from
              public view and shared only with authorized administrators.
            </p>
          </div>
        </div>
      </section>

      {/* Recently Reported Found Items */}
      <section className="bg-white border-y border-slate-200 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-8">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
                Found on Campus
              </span>
              <h2 className="text-2xl font-extrabold text-slate-900 mt-1">
                Recently Reported Found Items
              </h2>
            </div>
            <Link
              href="/search?type=found"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700"
            >
              View All Found Items
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-80 rounded-xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : recentFound.length === 0 ? (
            <p className="text-sm text-slate-500">No approved found items reported yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {recentFound.map((item) => (
                <ItemCard key={`found-${item.id}`} item={item} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Recently Reported Lost Items */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 w-full">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-rose-600">
              Help Locate
            </span>
            <h2 className="text-2xl font-extrabold text-slate-900 mt-1">
              Recently Reported Lost Items
            </h2>
          </div>
          <Link
            href="/search?type=lost"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700"
          >
            View All Lost Items
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-80 rounded-xl bg-slate-200 animate-pulse" />
            ))}
          </div>
        ) : recentLost.length === 0 ? (
          <p className="text-sm text-slate-500">No approved lost items reported yet.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {recentLost.map((item) => (
              <ItemCard key={`lost-${item.id}`} item={item} />
            ))}
          </div>
        )}
      </section>

      {/* CTA Banner */}
      <section className="bg-blue-600 text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div>
            <h2 className="text-2xl font-extrabold">Lost or Found Something Today?</h2>
            <p className="text-blue-100 text-sm mt-1">
              Sign in with your Student or Staff account to log an item in under two minutes.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/report-lost"
              className="px-5 py-2.5 rounded-xl bg-white text-blue-700 font-bold text-sm hover:bg-blue-50 transition"
            >
              Report Lost Item
            </Link>
            <Link
              href="/report-found"
              className="px-5 py-2.5 rounded-xl bg-blue-800 text-white font-bold text-sm hover:bg-blue-900 transition"
            >
              Report Found Item
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
