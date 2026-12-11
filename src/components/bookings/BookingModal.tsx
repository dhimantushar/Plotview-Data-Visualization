import React, { useState, useEffect } from 'react';
import { Plot, Customer, Booking } from '../../types';
import { api } from '../../services/api';
import { formatINR } from '../../utils/currency';
import { X, IndianRupee, Calendar, User, Phone, CheckCircle, AlertTriangle } from 'lucide-react';

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  plot: Plot | null;
  onBookingSuccess: (booking: Booking, updatedPlot: Plot) => void;
}

export const BookingModal: React.FC<BookingModalProps> = ({
  isOpen,
  onClose,
  plot,
  onBookingSuccess
}) => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [isNewCustomer, setIsNewCustomer] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustEmail, setNewCustEmail] = useState('');

  const [agreedPrice, setAgreedPrice] = useState('');
  const [tokenAmount, setTokenAmount] = useState('500000');
  const [validityDays, setValidityDays] = useState('14');
  const [notes, setNotes] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      api.getCustomers().then(custs => {
        setCustomers(custs);
        if (custs.length > 0 && !selectedCustomerId) {
          setSelectedCustomerId(custs[0].id);
        }
      });
      if (plot) {
        setAgreedPrice(String(plot.askingPrice));
      }
      setError(null);
    }
  }, [isOpen, plot]);

  if (!isOpen || !plot) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      let custId = selectedCustomerId;

      // Inline customer creation if selected
      if (isNewCustomer) {
        if (!newCustName.trim() || !newCustPhone.trim()) {
          throw new Error('Customer name and phone number are required');
        }
        const createdCustomer = await api.createCustomer({
          name: newCustName.trim(),
          phone: newCustPhone.trim(),
          email: newCustEmail.trim() || undefined,
          enquirySource: 'Walk-in',
          interestedPlotId: plot.id
        });
        custId = createdCustomer.id;
      }

      if (!custId) {
        throw new Error('Please select or create a customer');
      }

      const res = await api.reservePlot({
        plotId: plot.id,
        customerId: custId,
        agreedPrice: Number(agreedPrice) || plot.askingPrice,
        tokenAmount: Number(tokenAmount) || 0,
        validityDays: Number(validityDays) || 14,
        notes: notes.trim()
      });

      onBookingSuccess(res.booking, res.plot);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to complete reservation');
    } finally {
      setLoading(false);
    }
  };

  const calculatedBalance = Math.max(0, (Number(agreedPrice) || plot.askingPrice) - (Number(tokenAmount) || 0));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-lg w-full p-5 space-y-4 shadow-2xl my-8 text-xs text-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <IndianRupee className="w-5 h-5 text-emerald-400" />
              Atomic Plot Reservation Workflow
            </h2>
            <p className="text-xs text-slate-400">
              Secures Plot {plot.plotNumber} against double-booking race conditions.
            </p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Selected Plot Summary Box */}
        <div className="p-3 bg-slate-850 rounded-lg border border-slate-800 grid grid-cols-3 gap-2">
          <div>
            <span className="text-slate-400 block text-[10px]">Plot Identifier</span>
            <span className="font-bold text-white font-mono text-sm">Plot {plot.plotNumber}</span>
            <span className="text-slate-500 block text-[10px]">Sector {plot.sector}</span>
          </div>
          <div>
            <span className="text-slate-400 block text-[10px]">Area</span>
            <span className="font-bold text-emerald-400 font-mono text-sm">{plot.areaSqYd} Yd²</span>
            <span className="text-slate-500 block text-[10px]">{plot.dimensions.lengthFt}' × {plot.dimensions.widthFt}'</span>
          </div>
          <div>
            <span className="text-slate-400 block text-[10px]">Asking Price</span>
            <span className="font-bold text-white font-mono text-sm">{formatINR(plot.askingPrice)}</span>
            <span className="text-slate-500 block text-[10px]">{formatINR(plot.ratePerUnit)}/Yd²</span>
          </div>
        </div>

        {error && (
          <div className="p-3 bg-red-950/80 border border-red-800 rounded-lg text-xs text-red-200 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">Reservation Conflict</div>
              <div>{error}</div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Customer Selection or Inline Creation */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-slate-300">Customer Buyer Profile *</label>
              <button
                type="button"
                onClick={() => setIsNewCustomer(!isNewCustomer)}
                className="text-[11px] text-emerald-400 hover:text-emerald-300 underline"
              >
                {isNewCustomer ? 'Select Existing Customer' : '+ Add New Customer'}
              </button>
            </div>

            {!isNewCustomer ? (
              <select
                value={selectedCustomerId}
                onChange={e => setSelectedCustomerId(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white"
              >
                {customers.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phone})
                  </option>
                ))}
              </select>
            ) : (
              <div className="p-3 bg-slate-850 rounded-lg border border-slate-800 space-y-2">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-0.5">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={newCustName}
                    onChange={e => setNewCustName(e.target.value)}
                    placeholder="e.g. Vikram Malhotra"
                    className="w-full bg-slate-800 border border-slate-700 rounded p-1.5 text-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-0.5">Phone Number *</label>
                    <input
                      type="text"
                      required
                      value={newCustPhone}
                      onChange={e => setNewCustPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full bg-slate-800 border border-slate-700 rounded p-1.5 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-0.5">Email (Optional)</label>
                    <input
                      type="email"
                      value={newCustEmail}
                      onChange={e => setNewCustEmail(e.target.value)}
                      placeholder="alex@example.com"
                      className="w-full bg-slate-800 border border-slate-700 rounded p-1.5 text-white"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Pricing & Token */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 font-medium mb-1">Agreed Sale Price (₹) *</label>
              <input
                type="number"
                min="1"
                required
                value={agreedPrice}
                onChange={e => setAgreedPrice(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-medium mb-1">Token Deposit Amount (₹)</label>
              <input
                type="number"
                min="0"
                value={tokenAmount}
                onChange={e => setTokenAmount(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white font-mono text-sm"
              />
            </div>
          </div>

          {/* Balance calculation preview */}
          <div className="p-2.5 bg-slate-850 rounded-lg border border-slate-800 flex justify-between items-center">
            <span className="text-slate-400">Post-Token Outstanding Balance:</span>
            <span className="font-mono font-bold text-amber-400 text-sm">
              {formatINR(calculatedBalance)}
            </span>
          </div>

          {/* Reservation Expiry Validity */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 font-medium mb-1">Reservation Validity (Days)</label>
              <input
                type="number"
                min="1"
                max="90"
                value={validityDays}
                onChange={e => setValidityDays(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-medium mb-1">Reservation Notes</label>
              <input
                type="text"
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="e.g. Token received via bank transfer..."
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
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg shadow-lg shadow-emerald-950/40 flex items-center gap-1.5"
            >
              <CheckCircle className="w-4 h-4" />
              <span>{loading ? 'Reserving...' : 'Commit Reservation'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
