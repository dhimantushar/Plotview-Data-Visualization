import React, { useState, useEffect, useMemo } from 'react';
import { Customer, Enquiry, EnquiryStage, Plot } from '../../types';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatINR } from '../../utils/currency';
import {
  Users,
  Search,
  Plus,
  Phone,
  Mail,
  MapPin,
  Calendar,
  ChevronRight,
  UserCheck,
  Building,
  CheckCircle,
  Clock,
  ArrowRight
} from 'lucide-react';

interface CustomersViewProps {
  onSelectPlotById: (plotId: string) => void;
}

export const CustomersView: React.FC<CustomersViewProps> = ({ onSelectPlotById }) => {
  const { role } = useAuth();
  const toast = useToast();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [plots, setPlots] = useState<Plot[]>([]);
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'pipeline' | 'list'>('pipeline');
  const [loading, setLoading] = useState(true);

  // New customer modal
  const [addCustomerModalOpen, setAddCustomerModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [enquirySource, setEnquirySource] = useState<Customer['enquirySource']>('Walk-in');
  const [interestedPlotId, setInterestedPlotId] = useState('');
  const [notes, setNotes] = useState('');

  // Move stage modal / inline action
  const [stageUpdateModal, setStageUpdateModal] = useState<{ enquiry: Enquiry; newStage: EnquiryStage } | null>(null);
  const [stageNotes, setStageNotes] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [custs, enqs, pls] = await Promise.all([
        api.getCustomers(),
        api.getEnquiries(),
        api.getPlots()
      ]);
      setCustomers(custs);
      setEnquiries(enqs);
      setPlots(pls);
    } catch (err) {
      console.error('Failed to load customers:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;

    try {
      const created = await api.createCustomer({
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        address: address.trim() || undefined,
        enquirySource,
        interestedPlotId: interestedPlotId || undefined,
        notes: notes.trim()
      });

      // If interested in a plot, also create initial enquiry
      if (interestedPlotId) {
        const targetPlot = plots.find(p => p.id === interestedPlotId);
        await api.createEnquiry({
          customerId: created.id,
          customerName: created.name,
          customerPhone: created.phone,
          projectId: targetPlot?.projectId || 'proj_green_valley',
          plotId: targetPlot?.id,
          plotNumber: targetPlot?.plotNumber,
          stage: 'new',
          notes: `Interested in Plot ${targetPlot?.plotNumber || ''}`
        });
      }

      setAddCustomerModalOpen(false);
      setName('');
      setPhone('');
      setEmail('');
      setAddress('');
      setNotes('');
      await loadData();
      toast.success(`Customer ${name} added successfully`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to create customer');
    }
  };

  const handleUpdateStage = async () => {
    if (!stageUpdateModal) return;
    try {
      await api.updateEnquiryStage(stageUpdateModal.enquiry.id, stageUpdateModal.newStage, stageNotes);
      setStageUpdateModal(null);
      setStageNotes('');
      await loadData();
      toast.success(`Enquiry stage updated to ${stageUpdateModal.newStage}`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to update stage');
    }
  };

  const stages: { id: EnquiryStage; label: string; color: string }[] = [
    { id: 'new', label: 'New Lead', color: 'border-blue-500' },
    { id: 'contacted', label: 'Contacted', color: 'border-cyan-500' },
    { id: 'visit_scheduled', label: 'Site Visit', color: 'border-purple-500' },
    { id: 'negotiation', label: 'Negotiation', color: 'border-amber-500' },
    { id: 'converted', label: 'Converted', color: 'border-emerald-500' },
    { id: 'closed_lost', label: 'Closed / Lost', color: 'border-slate-500' }
  ];

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 text-slate-200 bg-slate-950">
      {/* Title & Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-emerald-400" />
            Customer Management &amp; CRM Pipeline
          </h1>
          <p className="text-xs text-slate-400">
            Track buyer interactions, scheduled site visits, plot interest, and conversion funnels.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* View toggle */}
          <div className="flex items-center bg-slate-800 p-0.5 rounded-lg border border-slate-700 text-xs">
            <button
              onClick={() => setViewMode('pipeline')}
              className={`px-2.5 py-1 rounded transition-colors ${
                viewMode === 'pipeline' ? 'bg-slate-700 text-white font-semibold' : 'text-slate-400'
              }`}
            >
              Pipeline Board
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`px-2.5 py-1 rounded transition-colors ${
                viewMode === 'list' ? 'bg-slate-700 text-white font-semibold' : 'text-slate-400'
              }`}
            >
              Customer Directory
            </button>
          </div>

          <button
            onClick={() => setAddCustomerModalOpen(true)}
            className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold shadow-md shadow-emerald-950/40 transition-colors flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Add Customer</span>
          </button>
        </div>
      </div>

      {/* PIPELINE KANBAN VIEW */}
      {viewMode === 'pipeline' && (
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3 pt-2">
          {stages.map(st => {
            const stageEnqs = enquiries.filter(e => e.stage === st.id);
            return (
              <div
                key={st.id}
                className={`bg-slate-900 border-t-2 ${st.color} border-slate-800 rounded-xl p-3 flex flex-col h-[calc(100vh-230px)] min-h-[450px] shadow-lg`}
              >
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800">
                  <span className="font-semibold text-xs text-white">{st.label}</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-800 text-slate-400 font-mono font-medium">
                    {stageEnqs.length}
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto space-y-2.5 pr-0.5">
                  {stageEnqs.map(enq => (
                    <div
                      key={enq.id}
                      className="p-2.5 bg-slate-850 hover:bg-slate-800 border border-slate-750 rounded-lg text-xs space-y-1.5 transition-all shadow-sm"
                    >
                      <div className="font-semibold text-white truncate">{enq.customerName}</div>
                      <div className="text-[11px] text-slate-400 flex items-center gap-1">
                        <Phone className="w-3 h-3 text-slate-500" />
                        <span>{enq.customerPhone}</span>
                      </div>

                      {enq.plotNumber && (
                        <button
                          onClick={() => enq.plotId && onSelectPlotById(enq.plotId)}
                          className="px-2 py-0.5 bg-slate-800 hover:bg-slate-750 text-emerald-400 border border-emerald-900/60 rounded text-[11px] font-mono flex items-center gap-1"
                        >
                          <span>Plot {enq.plotNumber}</span>
                          <ArrowRight className="w-2.5 h-2.5" />
                        </button>
                      )}

                      {enq.notes && (
                        <p className="text-[10px] text-slate-400 line-clamp-2 italic">
                          {enq.notes}
                        </p>
                      )}

                      {/* Advance Stage Selector */}
                      <div className="pt-1.5 border-t border-slate-800 flex items-center justify-between text-[10px]">
                        <span className="text-slate-500">Stage:</span>
                        <select
                          value={enq.stage}
                          onChange={e =>
                            setStageUpdateModal({
                              enquiry: enq,
                              newStage: e.target.value as EnquiryStage
                            })
                          }
                          className="bg-slate-800 text-slate-300 border border-slate-700 rounded px-1 py-0.5"
                        >
                          {stages.map(s => (
                            <option key={s.id} value={s.id}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                  {stageEnqs.length === 0 && (
                    <div className="text-center py-8 text-slate-600 text-[11px]">
                      No leads
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CUSTOMER DIRECTORY LIST VIEW */}
      {viewMode === 'list' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-850 border-b border-slate-800 text-slate-400 uppercase font-semibold text-[11px]">
                <tr>
                  <th className="py-3 px-4">Customer Name</th>
                  <th className="py-3 px-4">Contact Phone</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Source</th>
                  <th className="py-3 px-4">Interested Plot</th>
                  <th className="py-3 px-4">Notes</th>
                  <th className="py-3 px-4">Added</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {customers.map(c => {
                  const targetPlot = c.interestedPlotId
                    ? plots.find(p => p.id === c.interestedPlotId)
                    : null;
                  return (
                    <tr key={c.id} className="hover:bg-slate-800/60 transition-colors">
                      <td className="py-3 px-4 font-bold text-white">
                        {c.name}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-300">
                        {c.phone}
                      </td>
                      <td className="py-3 px-4 text-slate-400">
                        {c.email || '—'}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 text-[10px]">
                          {c.enquirySource}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {targetPlot ? (
                          <button
                            onClick={() => onSelectPlotById(targetPlot.id)}
                            className="text-emerald-400 hover:underline font-mono font-semibold"
                          >
                            Plot {targetPlot.plotNumber}
                          </button>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-400 truncate max-w-xs">
                        {c.notes || '—'}
                      </td>
                      <td className="py-3 px-4 text-slate-500 text-[11px]">
                        {new Date(c.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Customer Modal */}
      {addCustomerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-md w-full p-5 space-y-4 shadow-2xl text-xs text-slate-200">
            <h2 className="text-base font-bold text-white">Add Customer Buyer Profile</h2>
            <form onSubmit={handleCreateCustomer} className="space-y-3">
              <div>
                <label className="block text-slate-300 font-medium mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="e.g. David Sterling"
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Phone Number *</label>
                  <input
                    type="text"
                    required
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="david@example.com"
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Lead Source</label>
                  <select
                    value={enquirySource}
                    onChange={e => setEnquirySource(e.target.value as any)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white"
                  >
                    <option value="Walk-in">Walk-in</option>
                    <option value="Website">Website</option>
                    <option value="Referral">Referral</option>
                    <option value="Phone">Phone</option>
                    <option value="Exhibition">Exhibition</option>
                    <option value="Campaign">Campaign</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Interested Plot</label>
                  <select
                    value={interestedPlotId}
                    onChange={e => setInterestedPlotId(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white"
                  >
                    <option value="">None / General</option>
                    {plots.map(p => (
                      <option key={p.id} value={p.id}>
                        Plot {p.plotNumber} ({formatINR(p.askingPrice)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Address</label>
                <input
                  type="text"
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                  placeholder="Residential address..."
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Notes</label>
                <textarea
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="Preferences, budget, timeline..."
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white"
                  rows={2}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setAddCustomerModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg shadow-md"
                >
                  Save Customer Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Stage Change Modal */}
      {stageUpdateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 text-xs">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 max-w-sm w-full space-y-4">
            <h3 className="text-base font-bold text-white">Update Lead Stage</h3>
            <p className="text-slate-400">
              Moving lead for <span className="text-white font-semibold">{stageUpdateModal.enquiry.customerName}</span> to{' '}
              <span className="text-emerald-400 font-semibold uppercase">{stageUpdateModal.newStage}</span>.
            </p>
            <div>
              <label className="block text-slate-300 font-medium mb-1">Follow-up Notes / Discussion</label>
              <textarea
                value={stageNotes}
                onChange={e => setStageNotes(e.target.value)}
                placeholder="e.g. Completed site visit, client interested in East road..."
                className="w-full p-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                rows={3}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setStageUpdateModal(null)}
                className="px-3 py-1.5 bg-slate-800 text-slate-300 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleUpdateStage}
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg"
              >
                Confirm Stage Move
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
