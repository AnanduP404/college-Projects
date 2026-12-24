'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, GitCompare, Info } from 'lucide-react';
import { DashboardShell } from '@/components/DashboardShell';
import { ItemCard } from '@/components/ItemCard';
import { StatusBadge } from '@/components/StatusBadge';
import { fetchMyMatches } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { PortalItem } from '@/types';

interface MatchGroup {
  lost_item: PortalItem;
  matches: PortalItem[];
}

export default function MatchesPage() {
  const { user, loading: authLoading } = useAuth();
  const [groups, setGroups] = useState<MatchGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadMatches() {
      if (authLoading) return;
      if (!user) {
        setLoading(false);
        return;
      }
      setError('');
      try {
        const data = await fetchMyMatches(user.id);
        setGroups(data || []);
      } catch (err: any) {
        setError(err.message || 'Could not load matching items.');
        setGroups([]);
      } finally {
        setLoading(false);
      }
    }
    loadMatches();
  }, [user, authLoading]);

  return (
    <DashboardShell
      title="Rule-Based Matching Items"
      subtitle="Automatic matches comparing item name, category, colour, location, and date"
    >
      <div className="mb-6 p-4 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-sm flex items-start gap-3">
        <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
        <div>
          <strong>How Matching Works:</strong> CampusFind uses deterministic database rules
          (no AI/ML) to score found items against your active lost item reports based on category,
          name keywords, colour, campus location, and report date.
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="h-64 rounded-2xl bg-slate-200 animate-pulse" />
      ) : groups.length === 0 ? (
        <div className="card-surface p-10 text-center">
          <GitCompare className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h2 className="text-base font-bold text-slate-900">No Active Lost Reports</h2>
          <p className="text-sm text-slate-500 mt-1 mb-4">
            Report a lost item first to see rule-based found item matches here.
          </p>
          <Link
            href="/report-lost"
            className="inline-flex px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700"
          >
            Report a Lost Item
          </Link>
        </div>
      ) : (
        <div className="space-y-8">
          {groups.map((g) => (
            <section key={g.lost_item.id} className="card-surface p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 mb-5 border-b border-slate-100">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-rose-600">
                    Your Lost Item #{g.lost_item.id}
                  </span>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    {g.lost_item.item_name} ({g.lost_item.colour})
                  </h2>
                  <p className="text-xs text-slate-500">
                    {g.lost_item.category} &middot; Lost near {g.lost_item.location} on{' '}
                    {String(g.lost_item.date).slice(0, 10)}
                  </p>
                </div>
                <StatusBadge status={g.lost_item.item_status} />
              </div>

              {g.matches.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No matching found items detected yet for this report. We will notify you as soon
                  as a matching found item is approved.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {g.matches.map((match) => (
                    <ItemCard key={`m-${g.lost_item.id}-${match.id}`} item={match} />
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}
