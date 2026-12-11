import React, { useState, useEffect, useMemo } from 'react';
import { Booking, BookingStatus, Payment, Plot } from '../../types';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatINR } from '../../utils/currency';
import {
  CalendarCheck,
  Search,
  Filter,
  CreditCard,
  CheckCircle,
  Clock,
  XCircle,
  FileSpreadsheet,
  AlertTriangle,
  ArrowRight
} from 'lucide-react';

interface BookingsViewProps {
  onOpenPaymentModal: (booking: Booking) => void;
  onNavigateToPlot: (plotId: string) => void;
}

export const BookingsView: React.FC<BookingsViewProps> = ({
  onOpenPaymentModal,
  onNavigateToPlot
}) => {
  const { role } = useAuth();
  const toast = useToast();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | BookingStatus>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Cancellation modal state
  const [selectedBookingForCancel, setSelectedBookingForCancel] = useState<Booking | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  // Complete sale modal state
  const [selectedBookingForSale, setSelectedBookingForSale] = useState<Booking | null>(null);
  const [saleNotes, setSaleNotes] = useState('');

  const loadBookings = async () => {
    setLoading(true);
    try {
      const data = await api.getBookings();
      setBookings(data);
    } catch (err) {
      console.error('Failed to load bookings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBookings();
  }, []);

  const filteredBookings = useMemo(() => {
    return bookings.filter(b => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase().trim();
        return (
          b.bookingNumber.toLowerCase().includes(q) ||
          b.plotNumber.toLowerCase().includes(q) ||
          b.customerName.toLowerCase().includes(q) ||
          b.customerPhone.includes(q)
        );
      }
      return true;
    });
  }, [bookings, statusFilter, search]);

  const handleExportCsv = async () => {
    try {
      await api.downloadCsv('bookings');
      toast.success('Bookings CSV exported successfully');
    } catch (err: any) {
      toast.error(err.message || 'Failed to download CSV');
    }
  };

  const handleConfirmCancel = async () => {
    if (!selectedBookingForCancel || !cancelReason.trim()) {
      toast.error('Please provide a reason for cancellation');
      return;
    }
    setActionLoading(true);
    try {
      await api.cancelReservation(selectedBookingForCancel.id, cancelReason);
      setSelectedBookingForCancel(null);
      setCancelReason('');
      await loadBookings();
      toast.success('Reservation cancelled successfully');
    } catch (err: any) {
      toast.error(err.message || 'Failed to cancel reservation');
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmSale = async () => {
    if (!selectedBookingForSale) return;
    setActionLoading(true);
    try {
      await api.completeSale(selectedBookingForSale.id, saleNotes);
      setSelectedBookingForSale(null);
      setSaleNotes('');
      await loadBookings();
      toast.success('Sale successfully completed and deed marked');
    } catch (err: any) {
      toast.error(err.message || 'Failed to complete sale');
    } finally {
      setActionLoading(false);
    }
  };

  const renderStatusBadge = (status: BookingStatus) => {
    switch (status) {
      case 'reserved':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-800 text-[11px] font-semibold uppercase">
            <Clock className="w-3 h-3 text-amber-400" />
            Reserved
          </span>
        );
      case 'sold':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 text-[11px] font-semibold uppercase">
            <CheckCircle className="w-3 h-3 text-emerald-400" />
            Sold &amp; Deed Executed
          </span>
        );
      case 'cancelled':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700 text-[11px] font-semibold uppercase">
            <XCircle className="w-3 h-3 text-slate-500" />
            Cancelled
          </span>
        );
      case 'expired':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-red-950 text-red-300 border border-red-800 text-[11px] font-semibold uppercase">
            <AlertTriangle className="w-3 h-3 text-red-400" />
            Expired
          </span>
        );
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 text-slate-200 bg-slate-950">
      {/* Title & Export */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <CalendarCheck className="w-5 h-5 text-emerald-400" />
            Bookings &amp; Reservation Register
          </h1>
          <p className="text-xs text-slate-400">
            Authoritative transactional register of plot reservations, token receipts, and deed executions.
          </p>
        </div>

        <button
          onClick={handleExportCsv}
          className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium border border-slate-700 transition-colors flex items-center gap-1.5"
        >
          <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
          <span>Export Bookings CSV</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl flex flex-col sm:flex-row gap-3 text-xs items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search customer, booking #, plot..."
            className="w-full pl-9 pr-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-white placeholder-slate-400"
          />
        </div>

        {/* Status Tabs */}
        <div className="flex items-center gap-1 bg-slate-800 p-1 rounded-lg w-full sm:w-auto overflow-x-auto">
          <button
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1 rounded-md transition-colors ${
              statusFilter === 'all' ? 'bg-slate-700 text-white font-semibold' : 'text-slate-400 hover:text-white'
            }`}
          >
            All ({bookings.length})
          </button>
          <button
            onClick={() => setStatusFilter('reserved')}
            className={`px-3 py-1 rounded-md transition-colors ${
              statusFilter === 'reserved' ? 'bg-amber-950 text-amber-300 font-semibold' : 'text-slate-400 hover:text-white'
            }`}
          >
            Reserved ({bookings.filter(b => b.status === 'reserved').length})
          </button>
          <button
            onClick={() => setStatusFilter('sold')}
            className={`px-3 py-1 rounded-md transition-colors ${
              statusFilter === 'sold' ? 'bg-emerald-950 text-emerald-300 font-semibold' : 'text-slate-400 hover:text-white'
            }`}
          >
            Sold ({bookings.filter(b => b.status === 'sold').length})
          </button>
          <button
            onClick={() => setStatusFilter('cancelled')}
            className={`px-3 py-1 rounded-md transition-colors ${
              statusFilter === 'cancelled' ? 'bg-slate-700 text-slate-300 font-semibold' : 'text-slate-400 hover:text-white'
            }`}
          >
            Cancelled ({bookings.filter(b => b.status === 'cancelled').length})
          </button>
        </div>
      </div>

      {/* Bookings Cards / Table */}
      <div className="space-y-3">
        {filteredBookings.length === 0 ? (
          <div className="p-8 text-center text-slate-500 bg-slate-900 border border-slate-800 rounded-xl text-xs">
            No booking records match the filter criteria.
          </div>
        ) : (
          filteredBookings.map(bkg => (
            <div
              key={bkg.id}
              className="p-4 bg-slate-900 border border-slate-800 rounded-xl space-y-3 shadow-md hover:border-slate-700 transition-colors"
            >
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-800 text-xs">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-emerald-400 font-bold text-sm">{bkg.bookingNumber}</span>
                  <button
                    onClick={() => onNavigateToPlot(bkg.plotId)}
                    className="px-2 py-0.5 bg-slate-800 hover:bg-slate-750 text-slate-200 rounded border border-slate-700 font-mono font-medium flex items-center gap-1"
                  >
                    <span>Plot {bkg.plotNumber}</span>
                    <ArrowRight className="w-3 h-3 text-emerald-400" />
                  </button>
                  {renderStatusBadge(bkg.status)}
                </div>

                <div className="text-slate-400 text-[11px]">
                  <span>Date: {new Date(bkg.bookingDate).toLocaleDateString()}</span>
                  {bkg.reservationExpiryDate && bkg.status === 'reserved' && (
                    <span className="ml-2 text-amber-400">
                      · Expiry: {new Date(bkg.reservationExpiryDate).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </div>

              {/* Financial & Customer Details */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 block text-[11px]">Customer Buyer</span>
                  <span className="font-semibold text-white">{bkg.customerName}</span>
                  <span className="text-slate-500 block text-[11px]">{bkg.customerPhone}</span>
                </div>

                <div>
                  <span className="text-slate-400 block text-[11px]">Agreed Price</span>
                  <span className="font-mono font-bold text-white text-sm">
                    {formatINR(bkg.agreedPrice)}
                  </span>
                </div>

                <div>
                  <span className="text-slate-400 block text-[11px]">Total Paid So Far</span>
                  <span className="font-mono font-bold text-emerald-400 text-sm">
                    {formatINR(bkg.totalPaid)}
                  </span>
                  <span className="text-slate-500 block text-[10px]">
                    Token: {formatINR(bkg.tokenAmount)}
                  </span>
                </div>

                <div>
                  <span className="text-slate-400 block text-[11px]">Outstanding Balance</span>
                  <span className={`font-mono font-bold text-sm ${bkg.balanceAmount > 0 ? 'text-amber-400' : 'text-slate-400'}`}>
                    {formatINR(bkg.balanceAmount)}
                  </span>
                  <span className="text-slate-500 block text-[10px]">
                    {bkg.balanceAmount === 0 ? 'Fully Cleared' : 'Pending Realization'}
                  </span>
                </div>
              </div>

              {/* Action Buttons for Authorized Roles */}
              <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="text-slate-500 text-[11px]">
                  {bkg.notes ? `Note: ${bkg.notes}` : 'No notes'}
                </div>

                <div className="flex items-center gap-2">
                  {bkg.status === 'reserved' && (role === 'admin' || role === 'dealer') && (
                    <button
                      onClick={() => onOpenPaymentModal(bkg)}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-medium rounded-lg transition-colors flex items-center gap-1.5"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>Record Payment</span>
                    </button>
                  )}

                  {bkg.status === 'reserved' && role === 'admin' && (
                    <button
                      onClick={() => setSelectedBookingForSale(bkg)}
                      className="px-3 py-1.5 bg-blue-700 hover:bg-blue-600 text-white font-medium rounded-lg transition-colors flex items-center gap-1.5"
                    >
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>Execute Deed (Mark Sold)</span>
                    </button>
                  )}

                  {bkg.status === 'reserved' && (role === 'admin' || role === 'dealer') && (
                    <button
                      onClick={() => setSelectedBookingForCancel(bkg)}
                      className="px-2.5 py-1.5 bg-slate-800 hover:bg-red-950 hover:text-red-300 text-slate-300 rounded-lg border border-slate-700 transition-colors text-[11px]"
                    >
                      Release Reservation
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Cancellation Modal */}
      {selectedBookingForCancel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 max-w-sm w-full space-y-4 text-xs">
            <h3 className="text-base font-bold text-white">Release Reservation {selectedBookingForCancel.bookingNumber}</h3>
            <p className="text-slate-400">
              Plot {selectedBookingForCancel.plotNumber} will revert to AVAILABLE. Payment receipts remain intact in the accounting ledger.
            </p>
            <div>
              <label className="block text-slate-300 mb-1 font-medium">Cancellation Reason *</label>
              <textarea
                value={cancelReason}
                onChange={e => setCancelReason(e.target.value)}
                placeholder="Reason required for compliance audit..."
                className="w-full p-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                rows={3}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setSelectedBookingForCancel(null)}
                className="px-3 py-1.5 bg-slate-800 text-slate-300 rounded-lg"
              >
                Back
              </button>
              <button
                onClick={handleConfirmCancel}
                disabled={actionLoading}
                className="px-4 py-1.5 bg-red-600 hover:bg-red-500 text-white font-semibold rounded-lg"
              >
                Confirm Release
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Complete Sale Modal */}
      {selectedBookingForSale && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 max-w-sm w-full space-y-4 text-xs">
            <h3 className="text-base font-bold text-white">Mark Plot as Sold</h3>
            <p className="text-slate-400">
              Complete registration workflow for Plot {selectedBookingForSale.plotNumber}. Customer: {selectedBookingForSale.customerName}.
            </p>
            <div>
              <label className="block text-slate-300 mb-1 font-medium">Deed Number / Settlement Notes</label>
              <textarea
                value={saleNotes}
                onChange={e => setSaleNotes(e.target.value)}
                placeholder="Enter registered deed reference..."
                className="w-full p-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                rows={3}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setSelectedBookingForSale(null)}
                className="px-3 py-1.5 bg-slate-800 text-slate-300 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmSale}
                disabled={actionLoading}
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg"
              >
                Confirm Deed Sale
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
