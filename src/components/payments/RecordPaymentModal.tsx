import React, { useState, useEffect } from 'react';
import { Booking, Payment, PaymentMethod } from '../../types';
import { api } from '../../services/api';
import { formatINR } from '../../utils/currency';
import { X, CreditCard, Calendar, FileText } from 'lucide-react';

interface RecordPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  booking: Booking | null;
  onPaymentRecorded: (payment: Payment, updatedBooking: Booking) => void;
}

export const RecordPaymentModal: React.FC<RecordPaymentModalProps> = ({
  isOpen,
  onClose,
  booking,
  onPaymentRecorded
}) => {
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bank_transfer');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (booking && isOpen) {
      // Suggest outstanding balance as default amount
      setAmount(String(booking.balanceAmount > 0 ? booking.balanceAmount : ''));
      setReferenceNumber(`TXN-${Date.now().toString(36).toUpperCase()}`);
      setError(null);
    }
  }, [booking, isOpen]);

  if (!isOpen || !booking) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setError('Amount must be greater than zero');
      return;
    }
    if (!referenceNumber.trim()) {
      setError('Transaction / Reference ID is required');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await api.recordPayment({
        bookingId: booking.id,
        amount: numAmount,
        paymentDate: new Date(paymentDate).toISOString(),
        paymentMethod,
        referenceNumber: referenceNumber.trim(),
        notes: notes.trim()
      });
      onPaymentRecorded(res.payment, res.booking);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to record payment');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-md w-full p-5 space-y-4 shadow-2xl text-xs text-slate-200">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-emerald-400" />
              Record Payment Receipt
            </h2>
            <p className="text-xs text-slate-400">
              Booking {booking.bookingNumber} · Plot {booking.plotNumber}
            </p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Current Balance Summary Box */}
        <div className="p-3 bg-slate-850 rounded-lg border border-slate-800 space-y-1.5">
          <div className="flex justify-between">
            <span className="text-slate-400">Customer:</span>
            <span className="font-semibold text-white">{booking.customerName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Agreed Price:</span>
            <span className="font-mono text-slate-200">{formatINR(booking.agreedPrice)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Already Paid:</span>
            <span className="font-mono text-emerald-400 font-semibold">{formatINR(booking.totalPaid)}</span>
          </div>
          <div className="flex justify-between pt-1 border-t border-slate-800">
            <span className="text-slate-300 font-medium">Outstanding Balance:</span>
            <span className="font-mono text-amber-400 font-bold">{formatINR(booking.balanceAmount)}</span>
          </div>
        </div>

        {error && (
          <div className="p-2.5 bg-red-950/80 border border-red-800 rounded-lg text-xs text-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-slate-300 font-medium mb-1">Payment Amount (₹) *</label>
            <input
              type="number"
              min="1"
              required
              value={amount}
              onChange={e => setAmount(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white font-mono text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 font-medium mb-1">Payment Mode *</label>
              <select
                value={paymentMethod}
                onChange={e => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white"
              >
                <option value="bank_transfer">Bank Wire / RTGS / NEFT</option>
                <option value="upi">UPI (GPay / PhonePe / Paytm)</option>
                <option value="cheque">Banker's Cheque</option>
                <option value="cash">Cash Voucher</option>
                <option value="demand_draft">Demand Draft</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1">Transaction Ref # *</label>
              <input
                type="text"
                required
                value={referenceNumber}
                onChange={e => setReferenceNumber(e.target.value)}
                placeholder="e.g. UTR-9921820"
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 font-medium mb-1">Payment Date *</label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={e => setPaymentDate(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-medium mb-1">Ledger Notes</label>
              <input
                type="text"
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="e.g. Part payment tranche 2"
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-750 text-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg shadow-lg shadow-emerald-950/40"
            >
              {loading ? 'Recording...' : 'Record Payment & Issue Receipt'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
