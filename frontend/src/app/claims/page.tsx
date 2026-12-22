'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, ExternalLink, Search } from 'lucide-react';
import { DashboardShell } from '@/components/DashboardShell';
import { StatusBadge } from '@/components/StatusBadge';
import { apiFetch, getImageUrl } from '@/lib/api';
import { Claim } from '@/types';

export default function ClaimsPage() {
  const [claims, setClaims] = useState<Claim[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const data = await apiFetch<{ claims: Claim[] }>('/api/claims/my');
        setClaims(data.claims || []);
      } catch {
        setClaims([]);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  return (
    <DashboardShell
      title="Claim Management"
      subtitle="Track your ownership verification requests and pickup statuses"
    >
      {loading ? (
        <div className="h-64 rounded-2xl bg-slate-200 animate-pulse" />
      ) : claims.length === 0 ? (
        <div className="card-surface p-10 text-center">
          <CheckCircle2 className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h2 className="text-base font-bold text-slate-900">No Claim Requests Submitted</h2>
          <p className="text-sm text-slate-500 mt-1 mb-4">
            Search approved found items or check your matches to submit an ownership claim.
          </p>
          <Link
            href="/search?type=found"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700"
          >
            <Search className="w-4 h-4" />
            Browse Found Items
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {claims.map((claim) => {
            const img = getImageUrl(claim.found_image_path);
            return (
              <div key={claim.id} className="card-surface p-5 flex flex-col md:flex-row gap-5">
                <div className="w-full md:w-40 h-32 rounded-xl bg-slate-100 overflow-hidden shrink-0">
                  {img ? (
                    <img
                      src={img}
                      alt={claim.found_item_name || 'Found item'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
                      No Photo
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div>
                      <span className="text-xs font-semibold text-slate-400">
                        Claim #{claim.id}
                      </span>
                      <h3 className="text-lg font-bold text-slate-900">
                        {claim.found_item_name}
                      </h3>
                    </div>
                    <StatusBadge status={claim.status} />
                  </div>

                  <p className="text-xs text-slate-500 mb-3">
                    {claim.found_category} &middot; {claim.found_colour} &middot; Found at{' '}
                    {claim.found_location} on {String(claim.found_date || '').slice(0, 10)}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <div>
                      <span className="font-semibold text-slate-700 block">
                        Identifying Details Provided:
                      </span>
                      <p className="text-slate-600 mt-0.5">{claim.identifying_details}</p>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-700 block">
                        Supporting Proof:
                      </span>
                      <p className="text-slate-600 mt-0.5">{claim.proof_description}</p>
                    </div>
                  </div>

                  {claim.verification_notes && (
                    <div className="mt-3 p-3 rounded-xl bg-blue-50 border border-blue-100 text-xs text-blue-900">
                      <strong>Administrator Verification Note:</strong> {claim.verification_notes}
                    </div>
                  )}

                  <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                    <span>Submitted on {new Date(claim.created_at).toLocaleString()}</span>
                    <Link
                      href={`/items/found/${claim.found_item_id}`}
                      className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline"
                    >
                      View Found Item
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </DashboardShell>
  );
}
