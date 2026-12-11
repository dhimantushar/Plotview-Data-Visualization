import React, { useState, useEffect } from 'react';
import { Plot, Booking, UserRole } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { formatINR } from '../../utils/currency';
import {
  X,
  Calendar,
  IndianRupee,
  Maximize2,
  Compass,
  User,
  Phone,
  FileText,
  Clock,
  CheckCircle,
  AlertCircle,
  Lock,
  Unlock,
  Archive,
  CreditCard,
  Edit3
} from 'lucide-react';

interface PlotDrawerProps {
  plot: Plot | null;
  onClose: () => void;
  onOpenBooking: (plot: Plot) => void;
  onOpenPayment: (booking: Booking) => void;
  onOpenEnquiry: (plot: Plot) => void;
  onPlotUpdated: (plot: Plot) => void;
}

export const PlotDrawer: React.FC<PlotDrawerProps> = ({
  plot,
  onClose,
  onOpenBooking,
  onOpenPayment,
  onOpenEnquiry,
  onPlotUpdated
}) => {
  const { role } = useAuth();
  const [activeBooking, setActiveBooking] = useState<Booking | null>(null);
  const [loadingBooking, setLoadingBooking] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [completeSaleModalOpen, setCompleteSaleModalOpen] = useState(false);
  const [saleNotes, setSaleNotes] = useState('');

  const [actionError, setActionError] = useState<string | null>(null);

  // Plot Label & Colony inline editor
  const [isEditingLabel, setIsEditingLabel] = useState(false);
  const [editPlotNumber, setEditPlotNumber] = useState('');
  const [editColony, setEditColony] = useState('');
  const [savingLabel, setSavingLabel] = useState(false);

  // Unit display toggle
  const [selectedUnit, setSelectedUnit] = useState<'sq_yd' | 'sq_ft' | 'sq_m'>('sq_yd');

  useEffect(() => {
    setActionError(null);
    if (plot) {
      setEditPlotNumber(plot.plotNumber);
      setEditColony(plot.sector);
      setIsEditingLabel(false);
    }
    if (plot && plot.activeBookingId) {
      setLoadingBooking(true);
      api.getBookingDetails(plot.activeBookingId)
        .then(res => setActiveBooking(res.booking))
        .catch(err => console.error('Error fetching booking details:', err))
        .finally(() => setLoadingBooking(false));
    } else {
      setActiveBooking(null);
    }
  }, [plot]);

  const handleSaveLabel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!plot) return;
    if (!editPlotNumber.trim()) {
      setActionError('Plot label / number cannot be empty.');
      return;
    }
    setSavingLabel(true);
    setActionError(null);
    try {
      const updated = await api.updatePlot(plot.id, {
        plotNumber: editPlotNumber.trim(),
        sector: editColony.trim() || plot.sector
      });
      onPlotUpdated(updated);
      setIsEditingLabel(false);
    } catch (err: any) {
      setActionError(err.message || 'Failed to update plot label');
    } finally {
      setSavingLabel(false);
    }
  };

  if (!plot) return null;

  const handleToggleBlock = async () => {
    if (!plot) return;
    setActionLoading(true);
    setActionError(null);
    try {
      const newStatus = plot.status === 'blocked' ? 'available' : 'blocked';
      const updated = await api.updatePlot(plot.id, { status: newStatus });
      onPlotUpdated(updated);
    } catch (err: any) {
      setActionError(err.message || 'Failed to update plot status');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelReservation = async () => {
    if (!activeBooking) return;
    if (!cancelReason.trim()) {
      setActionError('Please enter a cancellation reason for the audit trail.');
      return;
    }
    setActionLoading(true);
    setActionError(null);
    try {
      const res = await api.cancelReservation(activeBooking.id, cancelReason);
      setCancelModalOpen(false);
      setCancelReason('');
      onPlotUpdated(res.plot);
      setActiveBooking(null);
    } catch (err: any) {
      setActionError(err.message || 'Failed to cancel reservation');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCompleteSale = async () => {
    if (!activeBooking) return;
    setActionLoading(true);
    setActionError(null);
    try {
      const res = await api.completeSale(activeBooking.id, saleNotes);
      setCompleteSaleModalOpen(false);
      setSaleNotes('');
      onPlotUpdated(res.plot);
      setActiveBooking(res.booking);
    } catch (err: any) {
      setActionError(err.message || 'Failed to complete sale deed');
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusBadge = () => {
    switch (plot.status) {
      case 'available':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 text-xs font-semibold uppercase">
            <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
            Available for Booking
          </span>
        );
      case 'reserved':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-amber-950 text-amber-300 border border-amber-800 text-xs font-semibold uppercase">
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            Under Reservation
          </span>
        );
      case 'sold':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-red-950 text-red-300 border border-red-800 text-xs font-semibold uppercase">
            <CheckCircle className="w-3.5 h-3.5 text-red-400" />
            Sold &amp; Deed Executed
          </span>
        );
      case 'blocked':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-800 text-slate-300 border border-slate-700 text-xs font-semibold uppercase">
            <Lock className="w-3.5 h-3.5 text-slate-400" />
            Blocked / On Hold
          </span>
        );
    }
  };

  return (
    <div className="w-full md:w-96 bg-slate-900 border-l border-slate-800 h-full flex flex-col shadow-2xl z-20 shrink-0 overflow-hidden">
      {/* Drawer Header */}
      <div className="p-4 border-b border-slate-800 flex items-start justify-between bg-slate-900/90 gap-2">
        <div className="flex-1 min-w-0">
          {!isEditingLabel ? (
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-bold text-white tracking-tight">Plot {plot.plotNumber}</h2>
                <span className="text-xs text-slate-400">Colony: {plot.sector}</span>
                {(role === 'admin' || role === 'dealer') && (
                  <button
                    type="button"
                    onClick={() => setIsEditingLabel(true)}
                    className="p-1 text-slate-400 hover:text-emerald-400 hover:bg-slate-800 rounded transition-colors"
                    title="Edit plot number / label"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <div className="mt-1.5">{getStatusBadge()}</div>
            </div>
          ) : (
            <form onSubmit={handleSaveLabel} className="space-y-2 py-0.5">
              <div className="space-y-1">
                <label className="text-[10px] text-slate-400 font-semibold block uppercase">Edit Plot Label &amp; Colony</label>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <input
                      type="text"
                      required
                      value={editPlotNumber}
                      onChange={e => setEditPlotNumber(e.target.value)}
                      placeholder="e.g. 101, A-01"
                      className="w-full bg-slate-950 border border-slate-700 rounded p-1.5 text-xs text-white font-mono font-bold focus:outline-none focus:border-emerald-500"
                    />
                    <span className="text-[9px] text-slate-500 block mt-0.5">Plot label</span>
                  </div>
                  <div>
                    <input
                      type="text"
                      value={editColony}
                      onChange={e => setEditColony(e.target.value)}
                      placeholder="Colony"
                      className="w-full bg-slate-950 border border-slate-700 rounded p-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                    />
                    <span className="text-[9px] text-slate-500 block mt-0.5">Colony name</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={savingLabel}
                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-[11px] font-semibold transition-colors"
                >
                  {savingLabel ? 'Saving...' : 'Save Label'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingLabel(false)}
                  className="px-2 py-1 text-slate-400 hover:text-white rounded text-[11px]"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
        <button
          onClick={onClose}
          className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
          title="Close Drawer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Drawer Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs text-slate-300">
        {actionError && (
          <div className="p-3 bg-red-950/70 border border-red-800 rounded-xl text-xs text-red-200 flex items-start justify-between gap-2">
            <span>{actionError}</span>
            <button
              onClick={() => setActionError(null)}
              className="text-red-400 hover:text-white"
            >
              ×
            </button>
          </div>
        )}

        {/* Pricing Summary Card */}
        <div className="p-3.5 bg-slate-850 rounded-xl border border-slate-800 space-y-2">
          <div className="flex justify-between items-baseline">
            <span className="text-slate-400 font-medium">Asking Price:</span>
            <span className="text-xl font-bold text-emerald-400 font-mono">
              {formatINR(plot.askingPrice)}
            </span>
          </div>
          <div className="flex justify-between items-center text-slate-400 pt-1 border-t border-slate-800/80">
            <span>Rate per Sq. Yd:</span>
            <span className="font-mono text-slate-200">{formatINR(plot.ratePerUnit)} / Sq. Yd</span>
          </div>
        </div>

        {/* Specifications & Dimensions */}
        <div className="space-y-2.5">
          <h3 className="font-semibold text-slate-200 text-xs uppercase tracking-wider flex items-center gap-1.5">
            <Maximize2 className="w-3.5 h-3.5 text-emerald-400" />
            Land Dimensions &amp; Area
          </h3>

          <div className="grid grid-cols-2 gap-2">
            <div className="p-2.5 bg-slate-800/60 rounded-lg border border-slate-800">
              <span className="text-slate-400 block text-[11px]">Dimensions:</span>
              <span className="font-semibold text-slate-100 text-sm font-mono">
                {plot.dimensions.lengthFt}' × {plot.dimensions.widthFt}'
              </span>
            </div>
            <div className="p-2.5 bg-slate-800/60 rounded-lg border border-slate-800">
              <span className="text-slate-400 block text-[11px]">Orientation:</span>
              <span className="font-semibold text-slate-100 text-sm flex items-center gap-1">
                <Compass className="w-3.5 h-3.5 text-blue-400" />
                {plot.facing}
              </span>
            </div>
          </div>

          {/* Unit Converter Tabs */}
          <div className="p-2.5 bg-slate-800/40 rounded-lg border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-slate-400 text-[11px]">Calculated Area:</span>
              <div className="flex items-center gap-1 bg-slate-800 p-0.5 rounded">
                <button
                  onClick={() => setSelectedUnit('sq_yd')}
                  className={`px-2 py-0.5 text-[10px] rounded transition-colors ${
                    selectedUnit === 'sq_yd' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-400'
                  }`}
                >
                  Sq Yd (Gaj)
                </button>
                <button
                  onClick={() => setSelectedUnit('sq_ft')}
                  className={`px-2 py-0.5 text-[10px] rounded transition-colors ${
                    selectedUnit === 'sq_ft' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-400'
                  }`}
                >
                  Sq Ft
                </button>
                <button
                  onClick={() => setSelectedUnit('sq_m')}
                  className={`px-2 py-0.5 text-[10px] rounded transition-colors ${
                    selectedUnit === 'sq_m' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-400'
                  }`}
                >
                  Sq M
                </button>
              </div>
            </div>

            <div className="text-base font-bold text-slate-100 font-mono">
              {selectedUnit === 'sq_yd' && `${plot.areaSqYd} Sq. Yards (Gaj)`}
              {selectedUnit === 'sq_ft' && `${plot.areaSqFt.toLocaleString()} Sq. Feet`}
              {selectedUnit === 'sq_m' && `${plot.areaSqM} Sq. Metres`}
            </div>
          </div>
        </div>

        {/* Active Booking Summary (if reserved or sold) */}
        {activeBooking && (
          <div className="p-3.5 bg-slate-850 rounded-xl border border-slate-700/80 space-y-2.5">
            <div className="flex items-center justify-between pb-1.5 border-b border-slate-700/80">
              <span className="font-semibold text-slate-200">Active Booking</span>
              <span className="font-mono text-emerald-400 text-[11px]">{activeBooking.bookingNumber}</span>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-400">Customer:</span>
                <span className="font-medium text-slate-200">{activeBooking.customerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Phone:</span>
                <span className="font-medium text-slate-200">{activeBooking.customerPhone}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Agreed Price:</span>
                <span className="font-mono text-slate-200">{formatINR(activeBooking.agreedPrice)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Total Paid:</span>
                <span className="font-mono text-emerald-400 font-semibold">{formatINR(activeBooking.totalPaid)}</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-slate-800">
                <span className="text-slate-400">Outstanding Balance:</span>
                <span className="font-mono text-amber-400 font-bold">{formatINR(activeBooking.balanceAmount)}</span>
              </div>
              {activeBooking.reservationExpiryDate && (
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>Reservation Expiry:</span>
                  <span className="text-amber-300 font-medium">
                    {new Date(activeBooking.reservationExpiryDate).toLocaleDateString()}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Notes & Description */}
        {plot.notes && (
          <div className="p-3 bg-slate-800/40 rounded-lg border border-slate-800 space-y-1">
            <span className="text-slate-400 text-[11px] block font-medium">Notes &amp; Boundary Details:</span>
            <p className="text-slate-300 italic">{plot.notes}</p>
          </div>
        )}
      </div>

      {/* Drawer Action Bar */}
      <div className="p-4 border-t border-slate-800 bg-slate-900/90 space-y-2 shrink-0">
        {/* If plot is Available */}
        {plot.status === 'available' && (
          <div className="space-y-2">
            {(role === 'admin' || role === 'dealer') && (
              <button
                onClick={() => onOpenBooking(plot)}
                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg shadow-lg shadow-emerald-950/40 transition-colors flex items-center justify-center gap-2"
              >
                <IndianRupee className="w-4 h-4" />
                Reserve Plot (Token Deposit)
              </button>
            )}

            <button
              onClick={() => onOpenEnquiry(plot)}
              className="w-full py-2 px-4 bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium rounded-lg border border-slate-700 transition-colors flex items-center justify-center gap-2"
            >
              <FileText className="w-4 h-4 text-emerald-400" />
              Log Customer Enquiry
            </button>
          </div>
        )}

        {/* If plot is Reserved */}
        {plot.status === 'reserved' && activeBooking && (
          <div className="space-y-2">
            {(role === 'admin' || role === 'dealer') && (
              <button
                onClick={() => onOpenPayment(activeBooking)}
                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <CreditCard className="w-4 h-4" />
                Record Payment Entry
              </button>
            )}

            {role === 'admin' && (
              <button
                onClick={() => setCompleteSaleModalOpen(true)}
                className="w-full py-2 px-4 bg-blue-700 hover:bg-blue-600 text-white font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <CheckCircle className="w-4 h-4" />
                Execute Sale Deed (Mark Sold)
              </button>
            )}

            {(role === 'admin' || role === 'dealer') && (
              <button
                onClick={() => setCancelModalOpen(true)}
                className="w-full py-1.5 px-4 bg-slate-800 hover:bg-red-950 hover:text-red-300 text-slate-300 font-medium rounded-lg border border-slate-700 transition-colors flex items-center justify-center gap-2 text-[11px]"
              >
                Release / Cancel Reservation
              </button>
            )}
          </div>
        )}

        {/* Admin Utility actions */}
        {role === 'admin' && (
          <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[11px]">
            {plot.status !== 'reserved' && plot.status !== 'sold' && (
              <button
                onClick={handleToggleBlock}
                disabled={actionLoading}
                className="text-slate-400 hover:text-white flex items-center gap-1"
              >
                {plot.status === 'blocked' ? (
                  <>
                    <Unlock className="w-3.5 h-3.5 text-emerald-400" />
                    Unblock Plot
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                    Block Plot
                  </>
                )}
              </button>
            )}
            <span className="text-slate-600">ID: {plot.id}</span>
          </div>
        )}
      </div>

      {/* Cancellation Confirmation Modal */}
      {cancelModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 max-w-sm w-full space-y-4">
            <h3 className="text-base font-bold text-white">Confirm Reservation Release</h3>
            <p className="text-xs text-slate-400">
              Releasing this reservation will return Plot {plot.plotNumber} to Available status. All historical payment records will remain safely preserved in the audit register.
            </p>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Reason for Cancellation (Required):</label>
              <textarea
                value={cancelReason}
                onChange={e => setCancelReason(e.target.value)}
                placeholder="e.g. Customer requested refund or selected different sector..."
                className="w-full p-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white"
                rows={3}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setCancelModalOpen(false)}
                className="px-3 py-1.5 bg-slate-800 text-slate-300 rounded-lg text-xs"
              >
                Back
              </button>
              <button
                onClick={handleCancelReservation}
                disabled={actionLoading}
                className="px-4 py-1.5 bg-red-600 hover:bg-red-500 text-white font-semibold rounded-lg text-xs"
              >
                Confirm Release
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Complete Sale Confirmation Modal */}
      {completeSaleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 max-w-sm w-full space-y-4">
            <h3 className="text-base font-bold text-white">Execute Sale Deed Workflow</h3>
            <p className="text-xs text-slate-400">
              Confirm that deed registration documents have been executed. This will permanently mark Plot {plot.plotNumber} as SOLD.
            </p>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Registration Notes / Deed Number:</label>
              <textarea
                value={saleNotes}
                onChange={e => setSaleNotes(e.target.value)}
                placeholder="e.g. Registration Deed #2026/GVT/889 registered at Sub-Registrar office..."
                className="w-full p-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white"
                rows={3}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setCompleteSaleModalOpen(false)}
                className="px-3 py-1.5 bg-slate-800 text-slate-300 rounded-lg text-xs"
              >
                Back
              </button>
              <button
                onClick={handleCompleteSale}
                disabled={actionLoading}
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg text-xs"
              >
                Complete Sale
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
