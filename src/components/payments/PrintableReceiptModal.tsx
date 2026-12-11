import React from 'react';
import { Payment, Booking, SystemSettings } from '../../types';
import { X, Printer, Building2, CheckCircle2 } from 'lucide-react';
import { formatINR, numberToWordsINR } from '../../utils/currency';

interface PrintableReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  payment: Payment | null;
  booking?: Booking | null;
  settings?: SystemSettings | null;
}

export const PrintableReceiptModal: React.FC<PrintableReceiptModalProps> = ({
  isOpen,
  onClose,
  payment,
  booking,
  settings
}) => {
  if (!isOpen || !payment) return null;

  const handlePrint = () => {
    window.print();
  };

  const company = settings?.companyName || 'Apex Lands & Infrastructure Developers';
  const address = settings?.companyAddress || 'Plot 42, Cyber Gateway Boulevard, Sector 84, Gurugram, Haryana - 122004';
  const phone = settings?.companyPhone || '+91 98765 43210';
  const email = settings?.companyEmail || 'contact@apexlands.in';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white text-slate-900 rounded-xl max-w-2xl w-full p-6 sm:p-8 space-y-6 shadow-2xl my-8 print:m-0 print:p-6 print:shadow-none print:max-w-none">
        {/* Modal Controls (Hidden in Print) */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 print:hidden">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Official Payment Receipt Document
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-sm"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>
            <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-1">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* PRINTABLE RECEIPT CONTENT */}
        <div className="space-y-6 text-xs">
          {/* Company Letterhead */}
          <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded bg-slate-900 flex items-center justify-center text-white">
                  <Building2 className="w-4 h-4" />
                </div>
                <h1 className="text-lg font-bold tracking-tight text-slate-900 uppercase">
                  {company}
                </h1>
              </div>
              <p className="text-slate-600 text-[11px]">{address}</p>
              <p className="text-slate-600 text-[11px]">Phone: {phone} · Email: {email}</p>
            </div>

            <div className="text-right space-y-1">
              <div className="inline-block px-2.5 py-1 bg-slate-100 border border-slate-300 font-mono text-xs font-bold text-slate-900 rounded">
                RECEIPT
              </div>
              <div className="font-mono text-slate-900 font-bold text-sm">
                {payment.receiptNumber}
              </div>
              <div className="text-slate-500 text-[11px]">
                Date: {new Date(payment.paymentDate).toLocaleDateString()}
              </div>
            </div>
          </div>

          {/* Customer & Transaction Reference Grid */}
          <div className="grid grid-cols-2 gap-4 p-4 bg-slate-50 border border-slate-200 rounded-lg">
            <div>
              <span className="text-slate-500 text-[10px] uppercase font-bold block">Received From:</span>
              <span className="font-bold text-slate-900 text-sm block">{payment.customerName}</span>
              <span className="text-slate-600 text-[11px] block">Customer ID: {payment.customerId}</span>
            </div>

            <div>
              <span className="text-slate-500 text-[10px] uppercase font-bold block">Property Detail:</span>
              <span className="font-bold text-slate-900 text-sm block">Plot {payment.plotNumber}</span>
              <span className="text-slate-600 text-[11px] block">Booking Ref: {payment.bookingId}</span>
            </div>
          </div>

          {/* Payment Specifications Table */}
          <table className="w-full text-left border-collapse border border-slate-200">
            <thead>
              <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 text-[11px]">
                <th className="p-2.5">Description</th>
                <th className="p-2.5">Payment Mode</th>
                <th className="p-2.5">Reference / UTR ID</th>
                <th className="p-2.5 text-right">Amount Received</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-slate-200">
                <td className="p-2.5">
                  <span className="font-semibold text-slate-900">Plotted Land Installment</span>
                  <span className="block text-[11px] text-slate-500">{payment.notes || 'Recorded transaction entry'}</span>
                </td>
                <td className="p-2.5 uppercase font-medium text-slate-700">
                  {payment.paymentMethod.replace('_', ' ')}
                </td>
                <td className="p-2.5 font-mono text-slate-700">
                  {payment.referenceNumber}
                </td>
                <td className="p-2.5 text-right font-mono font-bold text-emerald-700 text-sm">
                  {formatINR(payment.amount)}
                </td>
              </tr>
            </tbody>
          </table>

          {/* Amount in Words */}
          <div className="p-2.5 bg-slate-50 border border-slate-200 rounded text-[11px]">
            <span className="text-slate-500 font-medium">Amount in Words: </span>
            <span className="font-semibold text-slate-900">{numberToWordsINR(payment.amount)}</span>
          </div>

          {/* Account Ledger Balance Summary */}
          {booking && (
            <div className="flex justify-end">
              <div className="w-72 space-y-1.5 p-3 bg-slate-50 border border-slate-200 rounded text-right">
                <div className="flex justify-between text-slate-600">
                  <span>Agreed Sale Consideration:</span>
                  <span className="font-mono font-semibold">{formatINR(booking.agreedPrice)}</span>
                </div>
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>Cumulative Paid:</span>
                  <span className="font-mono">{formatINR(booking.totalPaid)}</span>
                </div>
                <div className="flex justify-between text-slate-900 font-bold border-t border-slate-300 pt-1">
                  <span>Remaining Balance:</span>
                  <span className="font-mono">{formatINR(booking.balanceAmount)}</span>
                </div>
              </div>
            </div>
          )}

          {/* Stamp & Signatory Box */}
          <div className="pt-6 flex justify-between items-end">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-emerald-700 font-semibold text-xs">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Verified Transaction Entry</span>
              </div>
              <p className="text-[10px] text-slate-500">
                Recorded by: {payment.recordedByName || payment.recordedBy}
              </p>
            </div>

            <div className="w-48 text-center space-y-1">
              <div className="border-b border-slate-400 h-10"></div>
              <span className="text-[10px] font-bold text-slate-700 block uppercase">
                Authorized Signatory
              </span>
              <span className="text-[9px] text-slate-500 block">Apex Lands &amp; Infrastructure</span>
            </div>
          </div>

          {/* Statutory Property Disclaimer Notice */}
          <div className="p-2.5 bg-slate-50 border border-slate-200 rounded text-[10px] text-slate-500 leading-relaxed">
            <p className="font-bold text-slate-700 mb-0.5">STATUTORY REAL ESTATE NOTICE:</p>
            This receipt records an administrative payment entry entered into the PlotView management system and is subject to full bank realization. This receipt does not constitute title ownership, statutory registration, or government land revenue deed execution until a formal sale deed is registered before the appropriate revenue authority.
          </div>
        </div>
      </div>
    </div>
  );
};
