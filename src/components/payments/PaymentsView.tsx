import React, { useState, useEffect, useMemo } from 'react';
import { Payment, PaymentStatus, Booking, SystemSettings } from '../../types';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { PrintableReceiptModal } from './PrintableReceiptModal';
import { formatINR } from '../../utils/currency';
import {
  CreditCard,
  Search,
  Filter,
  Printer,
  RotateCcw,
  FileSpreadsheet,
  CheckCircle,
  AlertOctagon,
  IndianRupee
} from 'lucide-react';

export const PaymentsView: React.FC = () => {
  const { role } = useAuth();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PaymentStatus>('all');
  const [methodFilter, setMethodFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);

  // Selected payment for receipt viewing
  const [selectedReceipt, setSelectedReceipt] = useState<Payment | null>(null);

  // Reversal modal state
  const [paymentToReverse, setPaymentToReverse] = useState<Payment | null>(null);
  const [reversalReason, setReversalReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [pays, bkgs, sets] = await Promise.all([
        api.getPayments(),
        api.getBookings(),
        api.getSettings()
      ]);
      setPayments(pays);
      setBookings(bkgs);
      setSettings(sets);
    } catch (err) {
      console.error('Failed to load payments:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredPayments = useMemo(() => {
    return payments.filter(p => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (methodFilter !== 'all' && p.paymentMethod !== methodFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase().trim();
        return (
          p.receiptNumber.toLowerCase().includes(q) ||
          p.plotNumber.toLowerCase().includes(q) ||
          p.customerName.toLowerCase().includes(q) ||
          p.referenceNumber.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [payments, statusFilter, methodFilter, search]);

  const [actionError, setActionError] = useState<string | null>(null);

  const totalCollections = useMemo(() => {
    return payments
      .filter(p => p.status === 'verified')
      .reduce((sum, p) => sum + p.amount, 0);
  }, [payments]);

  const handleExportCsv = async () => {
    try {
      await api.downloadCsv('payments');
    } catch (err: any) {
      setActionError(err.message || 'Failed to download CSV');
    }
  };

  const handleConfirmReversal = async () => {
    if (!paymentToReverse || !reversalReason.trim()) {
      setActionError('Please enter a reversal reason for accounting audit.');
      return;
    }
    setActionLoading(true);
    setActionError(null);
    try {
      await api.reversePayment(paymentToReverse.id, reversalReason);
      setPaymentToReverse(null);
      setReversalReason('');
      await loadData();
    } catch (err: any) {
      setActionError(err.message || 'Failed to reverse payment');
    } finally {
      setActionLoading(false);
    }
  };

  const selectedBookingForReceipt = selectedReceipt
    ? bookings.find(b => b.id === selectedReceipt.bookingId)
    : null;

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 text-slate-200 bg-slate-950">
      {actionError && (
        <div className="p-3 bg-red-950/70 border border-red-800 rounded-xl text-xs text-red-200 flex items-center justify-between">
          <span>{actionError}</span>
          <button onClick={() => setActionError(null)} className="text-red-400 hover:text-white ml-2">×</button>
        </div>
      )}

      {/* Title & Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-emerald-400" />
            Payments &amp; Collections Ledger
          </h1>
          <p className="text-xs text-slate-400">
            Recorded receipts, bank reconciliations, and printable payment voucher proofs.
          </p>
        </div>

        <button
          onClick={handleExportCsv}
          className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium border border-slate-700 transition-colors flex items-center gap-1.5"
        >
          <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
          <span>Export Payments CSV</span>
        </button>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl space-y-1">
          <span className="text-xs text-slate-400">Total Verified Collections</span>
          <div className="text-2xl font-bold text-emerald-400 font-mono">
            {formatINR(totalCollections)}
          </div>
          <span className="text-[11px] text-slate-500">Across all executed transactions</span>
        </div>

        <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl space-y-1">
          <span className="text-xs text-slate-400">Total Receipts Issued</span>
          <div className="text-2xl font-bold text-white font-mono">
            {payments.filter(p => p.status === 'verified').length}
          </div>
          <span className="text-[11px] text-slate-500">Official serial receipts</span>
        </div>

        <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl space-y-1">
          <span className="text-xs text-slate-400">Reversals &amp; Adjustments</span>
          <div className="text-2xl font-bold text-slate-400 font-mono">
            {payments.filter(p => p.status === 'reversed').length}
          </div>
          <span className="text-[11px] text-slate-500">Audited corrections</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl flex flex-col sm:flex-row gap-3 text-xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search receipt #, plot, customer, ref ID..."
            className="w-full pl-9 pr-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-white placeholder-slate-400"
          />
        </div>

        <div className="w-full sm:w-44">
          <select
            value={methodFilter}
            onChange={e => setMethodFilter(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg p-1.5 text-slate-200"
          >
            <option value="all">All Payment Modes</option>
            <option value="bank_transfer">Bank Transfer</option>
            <option value="upi">UPI / Instant</option>
            <option value="cheque">Cheque</option>
            <option value="cash">Cash</option>
            <option value="demand_draft">Demand Draft</option>
          </select>
        </div>

        <div className="w-full sm:w-36">
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value as any)}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg p-1.5 text-slate-200"
          >
            <option value="all">All Status</option>
            <option value="verified">Verified</option>
            <option value="reversed">Reversed</option>
          </select>
        </div>
      </div>

      {/* Payments Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-850 border-b border-slate-800 text-slate-400 uppercase font-semibold text-[11px]">
              <tr>
                <th className="py-3 px-4">Receipt #</th>
                <th className="py-3 px-4">Plot #</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4">Payment Mode</th>
                <th className="py-3 px-4">Reference ID</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
                    No payment receipts found matching criteria.
                  </td>
                </tr>
              ) : (
                filteredPayments.map(p => (
                  <tr key={p.id} className="hover:bg-slate-800/60 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-white">
                      {p.receiptNumber}
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-emerald-400">
                      Plot {p.plotNumber}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-200">
                      {p.customerName}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-emerald-400 text-sm">
                      {formatINR(p.amount)}
                    </td>
                    <td className="py-3 px-4 uppercase text-slate-300">
                      {p.paymentMethod.replace('_', ' ')}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-400 text-[11px]">
                      {p.referenceNumber}
                    </td>
                    <td className="py-3 px-4 text-slate-400 text-[11px]">
                      {new Date(p.paymentDate).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4">
                      {p.status === 'verified' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 text-[10px] font-semibold uppercase">
                          <CheckCircle className="w-3 h-3 text-emerald-400" />
                          Verified
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700 text-[10px] font-semibold uppercase" title={p.reversalReason}>
                          <AlertOctagon className="w-3 h-3 text-slate-500" />
                          Reversed
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setSelectedReceipt(p)}
                          className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded transition-colors"
                          title="Print Official Receipt Voucher"
                        >
                          <Printer className="w-3.5 h-3.5 text-emerald-400" />
                        </button>

                        {role === 'admin' && p.status === 'verified' && (
                          <button
                            onClick={() => setPaymentToReverse(p)}
                            className="p-1.5 bg-slate-800 hover:bg-red-950 hover:text-red-300 text-slate-400 rounded transition-colors"
                            title="Reverse Payment Entry"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Printable Receipt Modal */}
      {selectedReceipt && (
        <PrintableReceiptModal
          isOpen={true}
          onClose={() => setSelectedReceipt(null)}
          payment={selectedReceipt}
          booking={selectedBookingForReceipt}
          settings={settings}
        />
      )}

      {/* Reversal Modal */}
      {paymentToReverse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 text-xs">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 max-w-sm w-full space-y-4">
            <h3 className="text-base font-bold text-white">Reverse Payment Receipt</h3>
            <p className="text-slate-400">
              Receipt: <span className="font-mono text-emerald-400">{paymentToReverse.receiptNumber}</span> (${paymentToReverse.amount.toLocaleString()}) for Plot {paymentToReverse.plotNumber}.
              This will deduct ${paymentToReverse.amount} from total paid and increase outstanding balance on the booking.
            </p>
            <div>
              <label className="block text-slate-300 font-medium mb-1">Reversal Reason *</label>
              <textarea
                value={reversalReason}
                onChange={e => setReversalReason(e.target.value)}
                placeholder="Reason required for accounting audit..."
                className="w-full p-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                rows={3}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setPaymentToReverse(null)}
                className="px-3 py-1.5 bg-slate-800 text-slate-300 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmReversal}
                disabled={actionLoading}
                className="px-4 py-1.5 bg-red-600 hover:bg-red-500 text-white font-semibold rounded-lg"
              >
                Confirm Reversal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
