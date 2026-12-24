'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  GitCompare,
  MapPin,
  Palette,
  ShieldCheck,
  Tag,
  Upload,
  User as UserIcon,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { StatusBadge } from '@/components/StatusBadge';
import { ItemCard } from '@/components/ItemCard';
import { useAuth } from '@/context/AuthContext';
import {
  fetchItemDetail,
  fetchItemMatches,
  fetchMyItems,
  getImageUrl,
  submitClaim,
} from '@/lib/api';
import { ItemHistoryEntry, PortalItem } from '@/types';

export default function ItemDetailsPage() {
  const params = useParams<{ type: string; id: string }>();
  const rawType = params.type;
  const isValidType = rawType === 'lost' || rawType === 'found';
  const type: 'lost' | 'found' = rawType === 'lost' ? 'lost' : 'found';
  const id = params.id;
  const { user } = useAuth();

  const [item, setItem] = useState<PortalItem | null>(null);
  const [history, setHistory] = useState<ItemHistoryEntry[]>([]);
  const [matches, setMatches] = useState<PortalItem[]>([]);
  const [myLostItems, setMyLostItems] = useState<PortalItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Claim Modal / Form state
  const [showClaimForm, setShowClaimForm] = useState(false);
  const [identifyingDetails, setIdentifyingDetails] = useState('');
  const [proofDescription, setProofDescription] = useState('');
  const [linkedLostId, setLinkedLostId] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [claimSubmitting, setClaimSubmitting] = useState(false);
  const [claimMsg, setClaimMsg] = useState('');
  const [claimErr, setClaimErr] = useState('');

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError('');
      try {
        if (!isValidType) {
          throw new Error('Invalid item type in URL.');
        }
        const numericId = Number(id);
        if (!Number.isInteger(numericId) || numericId <= 0) {
          throw new Error('Invalid item ID in URL.');
        }
        const [detailRes, matchRes] = await Promise.all([
          fetchItemDetail(type, numericId),
          fetchItemMatches(type, numericId),
        ]);
        setItem(detailRes.item);
        setHistory(detailRes.history || []);
        setMatches(matchRes || []);

        if (user && type === 'found') {
          const myRes = await fetchMyItems(user.id);
          setMyLostItems(myRes.lost_items || []);
        }
      } catch (err: any) {
        setError(err.message || 'Could not load item details.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [type, isValidType, id, user]);

  const handleClaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setClaimErr('');
    setClaimMsg('');
    setClaimSubmitting(true);
    try {
      const numericId = Number(id);
      await submitClaim(
        {
          found_item_id: numericId,
          lost_item_id: linkedLostId ? Number(linkedLostId) : null,
          identifying_details: identifyingDetails,
          proof_description: proofDescription,
        },
        proofFile
      );
      setClaimMsg(
        'Claim request submitted successfully. An administrator will review your ownership verification details.'
      );
      setShowClaimForm(false);
      setIdentifyingDetails('');
      setProofDescription('');
      setProofFile(null);
      const detailRes = await fetchItemDetail(type, numericId);
      setItem(detailRes.item);
      setHistory(detailRes.history || []);
    } catch (err: any) {
      setClaimErr(err.message || 'Could not submit claim.');
    } finally {
      setClaimSubmitting(false);
    }
  };

  const imageUrl = getImageUrl(item?.image_path);
  const canClaim =
    item &&
    type === 'found' &&
    item.approval_status === 'approved' &&
    !['Returned', 'Closed'].includes(item.item_status);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Link
          href="/search"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-blue-700 mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Search
        </Link>

        {loading ? (
          <div className="h-96 rounded-2xl bg-slate-200 animate-pulse" />
        ) : error || !item ? (
          <div className="card-surface p-8 text-center">
            <AlertCircle className="w-10 h-10 text-red-500 mx-auto mb-3" />
            <h1 className="text-lg font-bold text-slate-900">Item Unavailable</h1>
            <p className="text-sm text-slate-600 mt-1">{error}</p>
          </div>
        ) : (
          <div className="space-y-8">
            {claimMsg && (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>{claimMsg}</span>
              </div>
            )}

            {/* Main Details Card */}
            <div className="card-surface overflow-hidden grid grid-cols-1 lg:grid-cols-2">
              <div className="bg-slate-100 min-h-[300px] flex items-center justify-center">
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt={item.item_name}
                    className="w-full h-full max-h-[420px] object-cover"
                  />
                ) : (
                  <div className="text-slate-400 text-sm flex flex-col items-center">
                    <Tag className="w-10 h-10 mb-2 text-slate-300" />
                    No photograph uploaded
                  </div>
                )}
              </div>

              <div className="p-6 sm:p-8 flex flex-col">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${
                        item.type === 'lost'
                          ? 'bg-rose-600 text-white'
                          : 'bg-blue-600 text-white'
                      }`}
                    >
                      {item.type} item
                    </span>
                    <span className="text-xs font-semibold text-blue-600 uppercase">
                      {item.category}
                    </span>
                  </div>
                  <StatusBadge status={item.item_status} />
                </div>

                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mb-3">
                  {item.item_name}
                </h1>
                <p className="text-sm text-slate-700 leading-relaxed mb-6">{item.description}</p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm border-y border-slate-100 py-4 mb-5">
                  <div className="flex items-center gap-2 text-slate-700">
                    <Palette className="w-4 h-4 text-blue-600" />
                    <span>
                      <strong>Colour:</strong> {item.colour}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-700">
                    <Calendar className="w-4 h-4 text-blue-600" />
                    <span>
                      <strong>Date:</strong> {String(item.date).slice(0, 10)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-700 sm:col-span-2">
                    <MapPin className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>
                      <strong>Location:</strong> {item.location}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-700 sm:col-span-2">
                    <UserIcon className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>
                      <strong>Reported by:</strong> {item.reporter_name} ({item.reporter_role},{' '}
                      {item.reporter_department})
                    </span>
                  </div>
                </div>

                {item.additional_details && (
                  <div className="mb-5 p-3.5 rounded-xl bg-blue-50 border border-blue-100 text-xs text-blue-900">
                    <strong>Safekeeping / Additional Note:</strong> {item.additional_details}
                  </div>
                )}

                {item.identifying_info && (
                  <div className="mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                    <strong>Private Identifying Info (Visible only to owner/admin):</strong>{' '}
                    {item.identifying_info}
                  </div>
                )}

                <div className="mt-auto">
                  {canClaim && (
                    <div>
                      {user ? (
                        <button
                          onClick={() => setShowClaimForm(!showClaimForm)}
                          className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm transition"
                        >
                          <ShieldCheck className="w-4 h-4" />
                          {showClaimForm ? 'Hide Claim Form' : 'Submit Ownership Claim'}
                        </button>
                      ) : (
                        <Link
                          href="/login"
                          className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm inline-flex items-center justify-center gap-2"
                        >
                          Log in to Claim This Item
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Ownership Verification Claim Form */}
            {showClaimForm && canClaim && user && (
              <div className="card-surface p-6 sm:p-8 border-2 border-blue-200">
                <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2 mb-1">
                  <ShieldCheck className="w-5 h-5 text-blue-600" />
                  Ownership Verification Form
                </h2>
                <p className="text-xs text-slate-600 mb-5">
                  To prevent false claims, provide unique identifying details that only the true
                  owner would know. An administrator will verify your submission.
                </p>

                {claimErr && (
                  <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
                    {claimErr}
                  </div>
                )}

                <form onSubmit={handleClaimSubmit} className="space-y-4">
                  {myLostItems.length > 0 && (
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1">
                        Link to Your Lost Item Report (Optional)
                      </label>
                      <select
                        value={linkedLostId}
                        onChange={(e) => setLinkedLostId(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
                      >
                        <option value="">-- Select matching lost report (optional) --</option>
                        {myLostItems.map((l) => (
                          <option key={l.id} value={l.id}>
                            #{l.id} - {l.item_name} ({l.colour})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      Unique Identifying Details *
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={identifyingDetails}
                      onChange={(e) => setIdentifyingDetails(e.target.value)}
                      placeholder="Describe contents, scratches, wallpaper, serial/IMEI digits, stickers, or initials..."
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      Supporting Proof of Ownership *
                    </label>
                    <textarea
                      rows={2}
                      required
                      value={proofDescription}
                      onChange={(e) => setProofDescription(e.target.value)}
                      placeholder="e.g. Can unlock device PIN, have purchase receipt, or student ID card..."
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      Upload Supporting Photo / Receipt (Optional)
                    </label>
                    <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700">
                      <Upload className="w-4 h-4" />
                      {proofFile ? proofFile.name : 'Attach Supporting Image'}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <div className="flex gap-3">
                    <button
                      type="submit"
                      disabled={claimSubmitting}
                      className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm"
                    >
                      {claimSubmitting ? 'Submitting Claim...' : 'Submit Claim for Verification'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowClaimForm(false)}
                      className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Item History Timeline */}
            <div className="card-surface p-6">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-4">
                <Clock className="w-4 h-4 text-blue-600" />
                Item Status History &amp; Tracking
              </h2>
              {history.length === 0 ? (
                <p className="text-sm text-slate-500">No history events recorded yet.</p>
              ) : (
                <div className="space-y-4">
                  {history.map((h) => (
                    <div key={h.id} className="flex items-start gap-3 border-l-2 border-blue-200 pl-4">
                      <div className="flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={h.status} />
                          <span className="text-xs text-slate-400">
                            {new Date(h.created_at).toLocaleString()}
                          </span>
                          {h.changed_by_name && (
                            <span className="text-xs text-slate-500">by {h.changed_by_name}</span>
                          )}
                        </div>
                        {h.remarks && <p className="text-sm text-slate-700 mt-1">{h.remarks}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Rule-Based Matching Items */}
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2 mb-4">
                <GitCompare className="w-5 h-5 text-blue-600" />
                Rule-Based Possible Matches
              </h2>
              {matches.length === 0 ? (
                <div className="card-surface p-6 text-sm text-slate-500">
                  No strong rule-based matches found yet based on name, category, colour, location,
                  and date.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {matches.map((m) => (
                    <ItemCard key={`match-${m.type}-${m.id}`} item={m} />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
