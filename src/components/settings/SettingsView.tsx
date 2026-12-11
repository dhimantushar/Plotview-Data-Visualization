import React, { useState, useEffect } from 'react';
import { SystemSettings, MeasurementUnit } from '../../types';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  Settings as SettingsIcon,
  Save,
  Building2,
  Calendar,
  FileText,
  CheckCircle2
} from 'lucide-react';

export const SettingsView: React.FC = () => {
  const { role } = useAuth();
  const toast = useToast();
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    api.getSettings().then(setSettings).finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setSuccess(false);
    try {
      const updated = await api.updateSettings(settings);
      setSettings(updated);
      setSuccess(true);
      toast.success('System settings saved successfully');
      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
      toast.error(err.message || 'Failed to update settings');
    } finally {
      setSaving(false);
    }
  };

  if (!settings) return null;

  const isAdmin = role === 'admin';

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 text-slate-200 bg-slate-950">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
          <SettingsIcon className="w-5 h-5 text-emerald-400" />
          System Preferences &amp; Organization Profile
        </h1>
        <p className="text-xs text-slate-400">
          Configure measurement units, company branding, invoice prefixes, and legal terms.
        </p>
      </div>

      {success && (
        <div className="p-3 bg-emerald-950/80 border border-emerald-800 rounded-xl text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>System configuration successfully saved.</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5 text-xs max-w-3xl">
        {/* Unit Preferences */}
        <div className="p-5 bg-slate-900 border border-slate-800 rounded-xl space-y-4">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <Building2 className="w-4 h-4 text-emerald-400" />
            Unit &amp; Measurement Standards
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-slate-300 font-medium mb-1">Default Display Unit</label>
              <select
                disabled={!isAdmin}
                value={settings.preferredUnit}
                onChange={e => setSettings({ ...settings, preferredUnit: e.target.value as MeasurementUnit })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white disabled:opacity-50"
              >
                <option value="sq_yd">Square Yards / Gaj (Standard India/Global Layouts)</option>
                <option value="sq_ft">Square Feet (Sq. Ft)</option>
                <option value="sq_m">Square Metres (Sq. M)</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1">Currency Symbol</label>
              <input
                disabled={!isAdmin}
                type="text"
                value={settings.currencySymbol}
                onChange={e => setSettings({ ...settings, currencySymbol: e.target.value })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white font-mono disabled:opacity-50"
              />
            </div>
          </div>
        </div>

        {/* Developer Organization Branding */}
        <div className="p-5 bg-slate-900 border border-slate-800 rounded-xl space-y-4">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <Building2 className="w-4 h-4 text-blue-400" />
            Developer / Agency Letterhead Details
          </h2>

          <div className="space-y-3">
            <div>
              <label className="block text-slate-300 font-medium mb-1">Organization Legal Name</label>
              <input
                disabled={!isAdmin}
                type="text"
                value={settings.companyName}
                onChange={e => setSettings({ ...settings, companyName: e.target.value })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white disabled:opacity-50"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1">Registered Office Address</label>
              <input
                disabled={!isAdmin}
                type="text"
                value={settings.companyAddress}
                onChange={e => setSettings({ ...settings, companyAddress: e.target.value })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white disabled:opacity-50"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-300 font-medium mb-1">Contact Phone</label>
                <input
                  disabled={!isAdmin}
                  type="text"
                  value={settings.companyPhone}
                  onChange={e => setSettings({ ...settings, companyPhone: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white font-mono disabled:opacity-50"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Contact Email</label>
                <input
                  disabled={!isAdmin}
                  type="email"
                  value={settings.companyEmail}
                  onChange={e => setSettings({ ...settings, companyEmail: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white font-mono disabled:opacity-50"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Operational Policies & Serial Prefixes */}
        <div className="p-5 bg-slate-900 border border-slate-800 rounded-xl space-y-4">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <Calendar className="w-4 h-4 text-amber-400" />
            Booking Policies &amp; Serial Formats
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-300 font-medium mb-1">Reservation Validity (Days)</label>
              <input
                disabled={!isAdmin}
                type="number"
                min="1"
                max="90"
                value={settings.defaultReservationValidityDays}
                onChange={e => setSettings({ ...settings, defaultReservationValidityDays: Number(e.target.value) })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white font-mono disabled:opacity-50"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1">Receipt Prefix</label>
              <input
                disabled={!isAdmin}
                type="text"
                value={settings.receiptPrefix}
                onChange={e => setSettings({ ...settings, receiptPrefix: e.target.value })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white font-mono disabled:opacity-50"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1">Booking Prefix</label>
              <input
                disabled={!isAdmin}
                type="text"
                value={settings.bookingPrefix}
                onChange={e => setSettings({ ...settings, bookingPrefix: e.target.value })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white font-mono disabled:opacity-50"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-300 font-medium mb-1">Terms &amp; Conditions (Receipt Footer)</label>
            <textarea
              disabled={!isAdmin}
              value={settings.termsAndConditions}
              onChange={e => setSettings({ ...settings, termsAndConditions: e.target.value })}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-white disabled:opacity-50"
              rows={3}
            />
          </div>
        </div>

        {isAdmin && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg shadow-lg shadow-emerald-950/40 flex items-center gap-1.5 transition-colors"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Settings'}</span>
            </button>
          </div>
        )}
      </form>
    </div>
  );
};
