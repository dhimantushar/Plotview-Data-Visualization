import React, { useState, useEffect } from 'react';
import { ReportSummary, Plot, Booking, Payment } from '../../types';
import { api } from '../../services/api';
import { formatINR } from '../../utils/currency';
import { useToast } from '../../context/ToastContext';
import {
  BarChart3,
  FileSpreadsheet,
  Download,
  IndianRupee,
  TrendingUp,
  CreditCard,
  Layers,
  Users,
  CheckCircle2,
  Clock,
  Printer
} from 'lucide-react';

export const ReportsView: React.FC = () => {
  const toast = useToast();
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [plots, setPlots] = useState<Plot[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.getSummaryReport(),
      api.getPlots(),
      api.getBookings(),
      api.getPayments()
    ]).then(([s, p, b, pay]) => {
      setSummary(s);
      setPlots(p);
      setBookings(b);
      setPayments(pay);
    }).finally(() => setLoading(false));
  }, []);

  const handleExport = async (type: 'plots' | 'bookings' | 'payments') => {
    try {
      await api.downloadCsv(type);
      toast.success(`${type.toUpperCase()} report exported successfully`);
    } catch (err: any) {
      toast.error(err.message || 'Export failed');
    }
  };

  const p = summary?.plots;
  const f = summary?.financials;
  const b = summary?.bookings;
  const c = summary?.crm;

  const totalPlots = p?.total || 1;
  const availPct = Math.round(((p?.available || 0) / totalPlots) * 100);
  const resvPct = Math.round(((p?.reserved || 0) / totalPlots) * 100);
  const soldPct = Math.round(((p?.sold || 0) / totalPlots) * 100);

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 text-slate-200 bg-slate-950">
      {/* Title & Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-emerald-400" />
            Executive Reports &amp; Financial Analytics
          </h1>
          <p className="text-xs text-slate-400">
            Real-time balance audits, collection velocity, inventory absorption, and sanitized CSV exports.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => window.print()}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium border border-slate-700 transition-colors flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* CSV Export Quick Action Cards */}
      <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl space-y-3">
        <h2 className="text-sm font-semibold text-white flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
          One-Click Sanitized CSV Dataset Exports
        </h2>
        <p className="text-xs text-slate-400">
          Exports are formatted to RFC 4180 standards and protected against spreadsheet formula injection attacks.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <button
            onClick={() => handleExport('plots')}
            className="p-3 bg-slate-850 hover:bg-slate-800 border border-slate-750 rounded-lg text-left transition-colors flex items-center justify-between group"
          >
            <div>
              <span className="font-semibold text-white text-xs block group-hover:text-emerald-400 transition-colors">
                Plot Master Inventory
              </span>
              <span className="text-[11px] text-slate-400">All plots, dimensions, prices</span>
            </div>
            <Download className="w-4 h-4 text-slate-400 group-hover:text-emerald-400 transition-colors" />
          </button>

          <button
            onClick={() => handleExport('bookings')}
            className="p-3 bg-slate-850 hover:bg-slate-800 border border-slate-750 rounded-lg text-left transition-colors flex items-center justify-between group"
          >
            <div>
              <span className="font-semibold text-white text-xs block group-hover:text-emerald-400 transition-colors">
                Bookings &amp; Reservations
              </span>
              <span className="text-[11px] text-slate-400">Agreed prices, balances, dates</span>
            </div>
            <Download className="w-4 h-4 text-slate-400 group-hover:text-emerald-400 transition-colors" />
          </button>

          <button
            onClick={() => handleExport('payments')}
            className="p-3 bg-slate-850 hover:bg-slate-800 border border-slate-750 rounded-lg text-left transition-colors flex items-center justify-between group"
          >
            <div>
              <span className="font-semibold text-white text-xs block group-hover:text-emerald-400 transition-colors">
                Payment Transactions
              </span>
              <span className="text-[11px] text-slate-400">Receipts, modes, bank references</span>
            </div>
            <Download className="w-4 h-4 text-slate-400 group-hover:text-emerald-400 transition-colors" />
          </button>
        </div>
      </div>

      {/* Financials & Balances Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Total Collections & Outstanding */}
        <div className="p-5 bg-slate-900 border border-slate-800 rounded-xl space-y-4">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <IndianRupee className="w-4 h-4 text-emerald-400" />
            Financial Realization Overview
          </h2>

          <div className="space-y-3 text-xs">
            <div className="flex justify-between items-center p-3 bg-slate-850 rounded-lg">
              <span className="text-slate-400">Total Recorded Collections:</span>
              <span className="font-mono text-lg font-bold text-emerald-400">
                {formatINR(f?.totalCollections)}
              </span>
            </div>

            <div className="flex justify-between items-center p-3 bg-slate-850 rounded-lg">
              <span className="text-slate-400">Active Outstanding Balance:</span>
              <span className="font-mono text-lg font-bold text-amber-400">
                {formatINR(f?.totalOutstandingBalance)}
              </span>
            </div>

            <div className="flex justify-between items-center p-3 bg-slate-850 rounded-lg">
              <span className="text-slate-400">Committed Deal Value:</span>
              <span className="font-mono text-base font-bold text-white">
                {formatINR(b?.totalAgreedValue)}
              </span>
            </div>
          </div>
        </div>

        {/* Absorption & Conversion Rates */}
        <div className="p-5 bg-slate-900 border border-slate-800 rounded-xl space-y-4">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-blue-400" />
            Sales Absorption &amp; Funnel Metrics
          </h2>

          <div className="space-y-3 text-xs">
            <div className="p-3 bg-slate-850 rounded-lg space-y-1.5">
              <div className="flex justify-between text-slate-300">
                <span>Inventory Sold &amp; Reserved:</span>
                <span className="font-bold text-emerald-400 font-mono">
                  {soldPct + resvPct}%
                </span>
              </div>
              <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                <div
                  style={{ width: `${soldPct + resvPct}%` }}
                  className="bg-emerald-500 h-full"
                />
              </div>
            </div>

            <div className="p-3 bg-slate-850 rounded-lg space-y-1.5">
              <div className="flex justify-between text-slate-300">
                <span>Enquiry-to-Reservation Conversion:</span>
                <span className="font-bold text-blue-400 font-mono">
                  {c?.totalEnquiries ? Math.round(((c.convertedEnquiries || 0) / c.totalEnquiries) * 100) : 0}%
                </span>
              </div>
              <span className="text-[11px] text-slate-500 block">
                {c?.convertedEnquiries || 0} converted out of {c?.totalEnquiries || 0} enquiries
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Sector Breakdown Table */}
      <div className="p-5 bg-slate-900 border border-slate-800 rounded-xl space-y-3">
        <h2 className="text-sm font-semibold text-white">Sector-by-Sector Inventory Breakdown</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-850 text-slate-400 uppercase font-semibold text-[11px] border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-3">Sector</th>
                <th className="py-2.5 px-3">Total Plots</th>
                <th className="py-2.5 px-3">Available</th>
                <th className="py-2.5 px-3">Reserved</th>
                <th className="py-2.5 px-3">Sold</th>
                <th className="py-2.5 px-3">Total Area (Yd²)</th>
                <th className="py-2.5 px-3 text-right">Valuation (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {['A', 'B', 'C', 'D'].map(sec => {
                const secPlots = plots.filter(pl => pl.sector === sec);
                const sAvail = secPlots.filter(pl => pl.status === 'available').length;
                const sResv = secPlots.filter(pl => pl.status === 'reserved').length;
                const sSold = secPlots.filter(pl => pl.status === 'sold').length;
                const sArea = secPlots.reduce((sum, pl) => sum + pl.areaSqYd, 0);
                const sVal = secPlots.reduce((sum, pl) => sum + pl.askingPrice, 0);

                return (
                  <tr key={sec} className="hover:bg-slate-800/50">
                    <td className="py-2.5 px-3 font-bold text-white">Sector {sec}</td>
                    <td className="py-2.5 px-3 font-mono">{secPlots.length}</td>
                    <td className="py-2.5 px-3 font-mono text-emerald-400 font-semibold">{sAvail}</td>
                    <td className="py-2.5 px-3 font-mono text-amber-400 font-semibold">{sResv}</td>
                    <td className="py-2.5 px-3 font-mono text-red-400 font-semibold">{sSold}</td>
                    <td className="py-2.5 px-3 font-mono">{Math.round(sArea).toLocaleString('en-IN')}</td>
                    <td className="py-2.5 px-3 font-mono text-right font-bold text-white">{formatINR(sVal)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
