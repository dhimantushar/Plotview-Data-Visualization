import React, { useState, useEffect } from 'react';
import { Plot, Booking, Customer, Payment, Enquiry, AuditLog, ReportSummary } from '../../types';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { formatINR, formatIndianDenomination } from '../../utils/currency';
import {
  Layers,
  CheckCircle2,
  Clock,
  IndianRupee,
  Users,
  CreditCard,
  TrendingUp,
  FileText,
  ArrowUpRight,
  ShieldCheck,
  Building,
  RefreshCw
} from 'lucide-react';

interface DashboardProps {
  onNavigateTab: (tab: any) => void;
  onSelectPlotById: (plotId: string) => void;
}

export const DashboardView: React.FC<DashboardProps> = ({ onNavigateTab, onSelectPlotById }) => {
  const { role, isAuthenticated, isLoading: authLoading } = useAuth();
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [recentBookings, setRecentBookings] = useState<Booking[]>([]);
  const [recentEnquiries, setRecentEnquiries] = useState<Enquiry[]>([]);
  const [recentAudit, setRecentAudit] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    if (authLoading) return;
    setLoading(true);
    try {
      // 1. Fetch summary report safely with fallback to plots calculation
      let sumRes: ReportSummary | null = null;
      try {
        sumRes = await api.getSummaryReport();
      } catch {
        try {
          const plots = await api.getPlots();
          sumRes = {
            plots: {
              total: plots.length,
              available: plots.filter((p) => p.status === 'available').length,
              reserved: plots.filter((p) => p.status === 'reserved').length,
              sold: plots.filter((p) => p.status === 'sold').length,
              blocked: plots.filter((p) => p.status === 'blocked').length,
              totalInventoryValue: plots.reduce((sum, p) => sum + p.askingPrice, 0)
            },
            bookings: { total: 0, active: 0, sold: 0, cancelled: 0, totalAgreedValue: 0 },
            financials: { totalCollections: 0, totalOutstandingBalance: 0 },
            crm: { totalCustomers: 0, totalEnquiries: 0, convertedEnquiries: 0 }
          };
        } catch {
          // ignore
        }
      }
      setSummary(sumRes);

      // 2. Fetch authenticated records (bookings, enquiries, audit logs) if signed in
      if (isAuthenticated) {
        try {
          const bkgRes = await api.getBookings();
          setRecentBookings((bkgRes || []).slice(0, 5));
        } catch {
          setRecentBookings([]);
        }

        try {
          const enqRes = await api.getEnquiries();
          setRecentEnquiries((enqRes || []).slice(0, 5));
        } catch {
          setRecentEnquiries([]);
        }

        if (role === 'admin') {
          try {
            const audRes = await api.getAuditLogs(5);
            setRecentAudit(audRes || []);
          } catch {
            setRecentAudit([]);
          }
        } else {
          setRecentAudit([]);
        }
      } else {
        setRecentBookings([]);
        setRecentEnquiries([]);
        setRecentAudit([]);
      }
    } catch (err) {
      console.error('Failed to load dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading) {
      loadData();
    }
  }, [role, isAuthenticated, authLoading]);

  if (loading && !summary) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-slate-400">
        <RefreshCw className="w-6 h-6 animate-spin text-emerald-500 mr-2" />
        <span>Loading dashboard analytics...</span>
      </div>
    );
  }

  const p = summary?.plots;
  const f = summary?.financials;
  const b = summary?.bookings;
  const c = summary?.crm;

  const totalPlotCount = p?.total || 1;
  const availPct = Math.round(((p?.available || 0) / totalPlotCount) * 100);
  const resvPct = Math.round(((p?.reserved || 0) / totalPlotCount) * 100);
  const soldPct = Math.round(((p?.sold || 0) / totalPlotCount) * 100);

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 text-slate-200 bg-slate-950">
      {/* Page Title & Quick Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <Building className="w-5 h-5 text-emerald-400" />
            Executive Layout Dashboard
          </h1>
          <p className="text-xs text-slate-400">
            Real-time digital inventory, reservation pipeline, and financial collections overview.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onNavigateTab('map')}
            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold shadow-md shadow-emerald-950/40 transition-colors flex items-center gap-1.5"
          >
            <span>Interactive Layout Map</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* KPI Stat Cards Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        {/* Total Plots */}
        <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Total Inventory</span>
            <Layers className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-bold text-white font-mono">{p?.total || 0}</div>
          <div className="text-[11px] text-slate-400">
            Valuation: <span className="text-emerald-400 font-mono">{formatINR(p?.totalInventoryValue)}</span>
          </div>
        </div>

        {/* Available Plots */}
        <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Available for Sale</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-emerald-400 font-mono">{p?.available || 0}</div>
          <div className="text-[11px] text-slate-400">
            {availPct}% of township layout
          </div>
        </div>

        {/* Reserved Plots */}
        <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Active Reservations</span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-amber-400 font-mono">{p?.reserved || 0}</div>
          <div className="text-[11px] text-slate-400">
            {resvPct}% under token deposit
          </div>
        </div>

        {/* Sold Plots */}
        <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Sold &amp; Deeds Executed</span>
            <CheckCircle2 className="w-4 h-4 text-red-400" />
          </div>
          <div className="text-2xl font-bold text-red-400 font-mono">{p?.sold || 0}</div>
          <div className="text-[11px] text-slate-400">
            {soldPct}% ownership settled
          </div>
        </div>
      </div>

      {/* Financials & CRM metrics cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Total Collections */}
        <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Recorded Collections</span>
            <IndianRupee className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-xl font-bold text-emerald-400 font-mono">
            {formatINR(f?.totalCollections)}
          </div>
          <div className="text-[11px] text-slate-500">Verified bank &amp; receipt entries</div>
        </div>

        {/* Outstanding Balance */}
        <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Outstanding Balance</span>
            <CreditCard className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-xl font-bold text-amber-400 font-mono">
            {formatINR(f?.totalOutstandingBalance)}
          </div>
          <div className="text-[11px] text-slate-500">Across active reservations</div>
        </div>

        {/* Registered Customers */}
        <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Registered Customers</span>
            <Users className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-xl font-bold text-white font-mono">{c?.totalCustomers || 0}</div>
          <div className="text-[11px] text-slate-500">Verified buyer profiles</div>
        </div>

        {/* Enquiries Pipeline */}
        <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl space-y-1">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Enquiries &amp; Pipeline</span>
            <FileText className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-xl font-bold text-white font-mono">
            {c?.totalEnquiries || 0}
          </div>
          <div className="text-[11px] text-slate-500">
            {c?.convertedEnquiries || 0} converted to reservations
          </div>
        </div>
      </div>

      {/* Visual Inventory Status Progress Bar */}
      <div className="p-5 bg-slate-900 border border-slate-800 rounded-xl space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Plot Status Distribution</h2>
          <div className="text-xs text-slate-400">
            Total {p?.total} plots in Green Valley Phase 1
          </div>
        </div>

        {/* Segmented Bar */}
        <div className="w-full h-4 bg-slate-800 rounded-full overflow-hidden flex">
          <div
            style={{ width: `${availPct}%` }}
            className="bg-emerald-500 h-full transition-all"
            title={`Available: ${p?.available} (${availPct}%)`}
          />
          <div
            style={{ width: `${resvPct}%` }}
            className="bg-amber-500 h-full transition-all"
            title={`Reserved: ${p?.reserved} (${resvPct}%)`}
          />
          <div
            style={{ width: `${soldPct}%` }}
            className="bg-red-500 h-full transition-all"
            title={`Sold: ${p?.sold} (${soldPct}%)`}
          />
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 text-xs text-slate-400 flex-wrap pt-1">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-emerald-500 inline-block" />
            <span>Available: {p?.available} ({availPct}%)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-amber-500 inline-block" />
            <span>Reserved: {p?.reserved} ({resvPct}%)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-red-500 inline-block" />
            <span>Sold: {p?.sold} ({soldPct}%)</span>
          </div>
          {p?.blocked ? (
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-slate-500 inline-block" />
              <span>Blocked: {p.blocked}</span>
            </div>
          ) : null}
        </div>
      </div>

      {/* Recent Bookings and Enquiries Dual Column */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Bookings */}
        <div className="p-5 bg-slate-900 border border-slate-800 rounded-xl space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-400" />
              Recent Booking Records
            </h2>
            <button
              onClick={() => onNavigateTab('bookings')}
              className="text-xs text-emerald-400 hover:text-emerald-300 transition-colors font-medium"
            >
              View all →
            </button>
          </div>

          <div className="space-y-2">
            {recentBookings.length === 0 ? (
              <div className="text-xs text-slate-500 py-4 text-center">No bookings recorded yet.</div>
            ) : (
              recentBookings.map(bkg => (
                <div
                  key={bkg.id}
                  onClick={() => onSelectPlotById(bkg.plotId)}
                  className="p-3 bg-slate-850 hover:bg-slate-800 rounded-lg border border-slate-800 transition-colors cursor-pointer flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white">Plot {bkg.plotNumber}</span>
                      <span className="font-mono text-slate-400 text-[11px]">{bkg.bookingNumber}</span>
                    </div>
                    <div className="text-slate-400 text-[11px] mt-0.5">{bkg.customerName}</div>
                  </div>
                  <div className="text-right">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                        bkg.status === 'sold'
                          ? 'bg-red-950 text-red-300 border border-red-800'
                          : bkg.status === 'reserved'
                          ? 'bg-amber-950 text-amber-300 border border-amber-800'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {bkg.status}
                    </span>
                    <div className="font-mono font-medium text-emerald-400 mt-1">
                      {formatINR(bkg.agreedPrice)}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Customer Enquiry Pipeline */}
        <div className="p-5 bg-slate-900 border border-slate-800 rounded-xl space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-400" />
              Customer Enquiries Pipeline
            </h2>
            <button
              onClick={() => onNavigateTab('customers')}
              className="text-xs text-blue-400 hover:text-blue-300 transition-colors font-medium"
            >
              View CRM →
            </button>
          </div>

          <div className="space-y-2">
            {recentEnquiries.length === 0 ? (
              <div className="text-xs text-slate-500 py-4 text-center">No customer enquiries logged.</div>
            ) : (
              recentEnquiries.map(enq => (
                <div
                  key={enq.id}
                  className="p-3 bg-slate-850 rounded-lg border border-slate-800 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-medium text-white">{enq.customerName}</div>
                    <div className="text-slate-400 text-[11px]">
                      {enq.plotNumber ? `Interested in Plot ${enq.plotNumber}` : 'General inquiry'} · {enq.customerPhone}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 text-[10px] font-semibold uppercase">
                    {enq.stage.replace('_', ' ')}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Admin Audit Logs snippet */}
      {role === 'admin' && recentAudit.length > 0 && (
        <div className="p-5 bg-slate-900 border border-slate-800 rounded-xl space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Recent Immutable Audit Trail
            </h2>
            <button
              onClick={() => onNavigateTab('audit')}
              className="text-xs text-emerald-400 hover:text-emerald-300 transition-colors font-medium"
            >
              View full audit register →
            </button>
          </div>

          <div className="space-y-2 text-xs">
            {recentAudit.map(log => (
              <div
                key={log.id}
                className="p-2.5 bg-slate-850 rounded-lg border border-slate-800/80 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono text-emerald-400 text-[11px] font-semibold">[{log.action}]</span>
                  <span className="text-slate-300">{log.details}</span>
                </div>
                <div className="text-right text-[11px] text-slate-500 shrink-0">
                  <span>{new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  <span className="ml-1 text-slate-400">· {log.actorName}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
