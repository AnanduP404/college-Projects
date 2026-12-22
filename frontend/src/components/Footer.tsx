import React from 'react';
import Link from 'next/link';
import { Compass, Mail, MapPin, Phone } from 'lucide-react';

export function Footer() {
  return (
    <footer className="bg-slate-900 text-slate-300 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5 text-white mb-3">
              <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center">
                <Compass className="w-4 h-4" />
              </div>
              <span className="text-lg font-bold">CampusFind</span>
            </div>
            <p className="text-sm text-slate-400 max-w-md leading-relaxed">
              A centralized College Lost &amp; Found Portal built to help students and faculty report
              lost belongings, log found items, verify ownership securely, and reunite campus
              members with their valuables.
            </p>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-white uppercase tracking-wider mb-3">
              Quick Links
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link href="/search" className="hover:text-white transition">
                  Search Lost &amp; Found
                </Link>
              </li>
              <li>
                <Link href="/report-lost" className="hover:text-white transition">
                  Report Lost Item
                </Link>
              </li>
              <li>
                <Link href="/report-found" className="hover:text-white transition">
                  Report Found Item
                </Link>
              </li>
              <li>
                <Link href="/feedback" className="hover:text-white transition">
                  Portal Feedback
                </Link>
              </li>
              <li>
                <Link href="/admin/login" className="hover:text-white transition">
                  Administrator Login
                </Link>
              </li>
            </ul>
          </div>

          <div id="contact">
            <h4 className="text-sm font-semibold text-white uppercase tracking-wider mb-3">
              Campus Helpdesk
            </h4>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <span>Student Affairs &amp; Security Desk, Room 102, Main Block</span>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-blue-400 shrink-0" />
                <span>helpdesk@campusfind.edu</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-blue-400 shrink-0" />
                <span>+91 80 2345 6789 (9 AM – 5 PM)</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>&copy; {new Date().getFullYear()} CampusFind – College Lost and Found Portal. BCA Final Year Project.</p>
          <p>Rule-based verification &amp; database-driven matching (No AI/ML).</p>
        </div>
      </div>
    </footer>
  );
}
