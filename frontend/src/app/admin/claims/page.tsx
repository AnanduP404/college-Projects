'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, PackageCheck, ShieldCheck, XCircle } from 'lucide-react';
import { DashboardShell } from '@/components/DashboardShell';
import { StatusBadge } from '@/components/StatusBadge';
import { apiFetch, getImageUrl } from '@/lib/api';
import { Claim, ClaimStatus } from '@/types';

export default function AdminClaimsPage() {
  const [claims, setClaims] = useState<Claim[]>([]);
  const [filter, setFilter] = useState('');
  const [selected, setSelected] = useState<Claim | null>(null);
  const [notes, setNotes] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadClaims = async () => {
    const q = filter ? `?status=${filter}` : '';
    const data = await apiFetch<{ claims: Claim[] }>(`/api/admin/claims${q}`);
    setClaims(data.claims || []);
  };

  useEffect(() => {
    loadClaims();
  }, [filter]);

  const processClaim = async (claimId: number, status: ClaimStatus) => {
    setMsg('');
    setErr('');
    try {
      const res = await apiFetch<{ message: string }>(`/api/admin/claims/${claimId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, verification_notes: notes }),
      });
      setMsg(res.message);
      setSelected(null);
      setNotes('');
      await loadClaims();
    } catch (e: any) {
      setErr(e.message || 'Could not process claim.');
    }
  };

  return (
    <DashboardShell
      adminOnly
      title="Claim Management & Ownership Verification"
      subtitle="Verify claimant evidence against found item records before approving handovers"
    >
      {msg && (
        <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {msg}
        </div>
      )}
      {err && (
        <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
          {err}
        </div>
      )}

      <div className="mb-5 flex flex-wrap gap-2">
        {['', 'Pending', 'Approved', 'Returned', 'Rejected'].map((st) => (
          <button
            key={st || 'all'}
            onClick={() => setFilter(st)}
            className={`px-4 py-1.5 rounded-xl text-xs font-semibold border ${
              filter === st
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {st || 'All Claims'}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {claims.map((c) => (
          <div key={c.id} className="card-surface p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-slate-400">Claim #{c.id}</span>
                <h3 className="text-base font-bold text-slate-900">{c.found_item_name}</h3>
                <StatusBadge status={c.status} />
              </div>
              <p className="text-xs text-slate-600">
                Claimant: <strong>{c.claimant_name}</strong> ({c.claimant_campus_id},{' '}
                {c.claimant_department}) &middot; {c.claimant_email}
              </p>
              <p className="text-xs text-slate-500">
                <strong>Claimant Details:</strong> {c.identifying_details}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  setSelected(c);
                  setNotes(c.verification_notes || '');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
              >
                <ShieldCheck className="w-4 h-4" />
                Verify &amp; Process
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Ownership Verification Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-5 shadow-xl my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  Ownership Verification — Claim #{selected.id}
                </h3>
                <p className="text-xs text-slate-500">
                  Compare claimant evidence with the found item &amp; linked lost item records
                </p>
              </div>
              <StatusBadge status={selected.status} />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <p className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">
                  Found Item Record
                </p>
                {getImageUrl(selected.found_image_path) && (
                  <img
                    src={getImageUrl(selected.found_image_path) || ''}
                    alt={selected.found_item_name || ''}
                    className="w-full h-32 object-cover rounded-lg"
                  />
                )}
                <p>
                  <strong>Item:</strong> {selected.found_item_name} ({selected.found_colour})
                </p>
                <p>
                  <strong>Location:</strong> {selected.found_location}
                </p>
                <p>
                  <strong>Description:</strong> {selected.found_description}
                </p>
                <p>
                  <strong>Finder Note:</strong> {selected.found_additional_details || 'None'}
                </p>
                <p>
                  <strong>Reported Found By:</strong> {selected.finder_name} ({selected.finder_campus_id})
                </p>
              </div>

              <div className="p-4 rounded-xl bg-blue-50/50 border border-blue-200 space-y-2">
                <p className="font-bold text-blue-900 uppercase tracking-wider text-[11px]">
                  Claimant Submission
                </p>
                <p>
                  <strong>Claimant:</strong> {selected.claimant_name} ({selected.claimant_campus_id})
                </p>
                <p>
                  <strong>Phone / Email:</strong> {selected.claimant_phone} / {selected.claimant_email}
                </p>
                <p>
                  <strong>Identifying Details:</strong> {selected.identifying_details}
                </p>
                <p>
                  <strong>Supporting Proof:</strong> {selected.proof_description}
                </p>
                {selected.lost_identifying_info && (
                  <p className="p-2 rounded bg-white border border-blue-100">
                    <strong>Linked Lost Report Info:</strong> {selected.lost_identifying_info}
                  </p>
                )}
                {getImageUrl(selected.proof_image_path) && (
                  <div>
                    <p className="font-semibold mb-1">Uploaded Proof Image:</p>
                    <img
                      src={getImageUrl(selected.proof_image_path) || ''}
                      alt="Proof"
                      className="w-full h-32 object-cover rounded-lg border"
                    />
                  </div>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Verification Notes / Pickup Instructions
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Record verification findings or pickup desk details..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Close
              </button>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => processClaim(selected.id, 'Rejected')}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
                >
                  <XCircle className="w-4 h-4" /> Reject Claim
                </button>
                <button
                  onClick={() => processClaim(selected.id, 'Approved')}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  <CheckCircle2 className="w-4 h-4" /> Approve Ownership
                </button>
                <button
                  onClick={() => processClaim(selected.id, 'Returned')}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                >
                  <PackageCheck className="w-4 h-4" /> Mark as Returned
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
