import React from 'react';
import Link from 'next/link';
import { Calendar, MapPin, Palette, Tag, ArrowRight, Sparkles } from 'lucide-react';
import { PortalItem } from '@/types';
import { getImageUrl } from '@/lib/api';
import { StatusBadge } from './StatusBadge';

export function ItemCard({ item }: { item: PortalItem }) {
  const imageUrl = getImageUrl(item.image_path);
  const formattedDate = String(item.date || '').slice(0, 10);

  return (
    <div className="card-surface overflow-hidden flex flex-col hover:shadow-md hover:border-blue-200 transition-all">
      <div className="relative h-44 bg-slate-100 overflow-hidden">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={item.item_name}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 text-xs">
            <Tag className="w-8 h-8 mb-1 text-slate-300" />
            No Photo Uploaded
          </div>
        )}
        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wide shadow-sm ${
              item.type === 'lost'
                ? 'bg-rose-600 text-white'
                : 'bg-blue-600 text-white'
            }`}
          >
            {item.type}
          </span>
          {typeof item.match_score === 'number' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-600 text-white shadow-sm">
              <Sparkles className="w-3 h-3" />
              {item.match_score}% Match
            </span>
          )}
        </div>
        <div className="absolute top-3 right-3">
          <StatusBadge status={item.item_status} className="shadow-sm bg-white/95" />
        </div>
      </div>

      <div className="p-4 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="text-xs font-semibold text-blue-600 uppercase tracking-wide">
            {item.category}
          </span>
          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
            <Palette className="w-3.5 h-3.5" />
            {item.colour}
          </span>
        </div>

        <h3 className="text-base font-bold text-slate-900 line-clamp-1 mb-1">
          {item.item_name}
        </h3>
        <p className="text-sm text-slate-600 line-clamp-2 mb-3 flex-1">
          {item.description}
        </p>

        {item.match_reasons && item.match_reasons.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-1">
            {item.match_reasons.slice(0, 3).map((reason) => (
              <span
                key={reason}
                className="text-[11px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium"
              >
                {reason}
              </span>
            ))}
          </div>
        )}

        <div className="space-y-1.5 text-xs text-slate-500 border-t border-slate-100 pt-3 mb-3">
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-blue-500 shrink-0" />
            <span className="truncate">{item.location}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-blue-500 shrink-0" />
            <span>
              {item.type === 'lost' ? 'Lost on' : 'Found on'} {formattedDate}
            </span>
          </div>
        </div>

        <Link
          href={`/items/${item.type}/${item.id}`}
          className="inline-flex items-center justify-center gap-1.5 w-full py-2 px-3 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-600 hover:text-white text-sm font-semibold transition-colors"
        >
          View Details
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
