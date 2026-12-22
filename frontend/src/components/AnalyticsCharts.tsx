'use client';

import React from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import { AnalyticsData } from '@/types';
import { ITEM_CATEGORIES } from '@/lib/api';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

export function AnalyticsCharts({ data }: { data: AnalyticsData }) {
  const lostMap = new Map(data.lost_by_category.map((c) => [c.category, c.total]));
  const foundMap = new Map(data.found_by_category.map((c) => [c.category, c.total]));

  const categoryBarData = {
    labels: ITEM_CATEGORIES,
    datasets: [
      {
        label: 'Lost Items',
        data: ITEM_CATEGORIES.map((cat) => lostMap.get(cat) || 0),
        backgroundColor: 'rgba(225, 29, 72, 0.78)',
        borderRadius: 6,
      },
      {
        label: 'Found Items',
        data: ITEM_CATEGORIES.map((cat) => foundMap.get(cat) || 0),
        backgroundColor: 'rgba(37, 99, 235, 0.85)',
        borderRadius: 6,
      },
    ],
  };

  const monthlyLineData = {
    labels: data.monthly_reports.map((m) => m.month),
    datasets: [
      {
        label: 'Lost Reports',
        data: data.monthly_reports.map((m) => m.lost),
        borderColor: '#e11d48',
        backgroundColor: 'rgba(225, 29, 72, 0.15)',
        tension: 0.3,
      },
      {
        label: 'Found Reports',
        data: data.monthly_reports.map((m) => m.found),
        borderColor: '#2563eb',
        backgroundColor: 'rgba(37, 99, 235, 0.15)',
        tension: 0.3,
      },
    ],
  };

  const claimsDoughnutData = {
    labels: ['Pending', 'Approved', 'Returned', 'Rejected'],
    datasets: [
      {
        data: [
          data.claims_breakdown.Pending || 0,
          data.claims_breakdown.Approved || 0,
          data.claims_breakdown.Returned || 0,
          data.claims_breakdown.Rejected || 0,
        ],
        backgroundColor: ['#f59e0b', '#10b981', '#2563eb', '#ef4444'],
        borderWidth: 2,
        borderColor: '#ffffff',
      },
    ],
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="card-surface p-5 lg:col-span-2">
        <h3 className="text-sm font-bold text-slate-900 mb-4">
          Lost &amp; Found Items by Category
        </h3>
        <div className="h-72">
          <Bar
            data={categoryBarData}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { position: 'top' } },
              scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } },
            }}
          />
        </div>
      </div>

      <div className="card-surface p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-slate-900">Claims &amp; Recovery Status</h3>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700">
            {data.total_recovered} Returned
          </span>
        </div>
        <div className="h-72 flex items-center justify-center">
          <Doughnut
            data={claimsDoughnutData}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { position: 'bottom' } },
            }}
          />
        </div>
      </div>

      <div className="card-surface p-5 lg:col-span-3">
        <h3 className="text-sm font-bold text-slate-900 mb-4">Monthly Item Reporting Trend</h3>
        <div className="h-64">
          <Line
            data={monthlyLineData}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { position: 'top' } },
              scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } },
            }}
          />
        </div>
      </div>
    </div>
  );
}
