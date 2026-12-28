'use client';

import * as React from 'react';
import { Loader2, Save, ShieldCheck, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/hooks/use-toast';
import { crmError } from '@/modules/crm/crm-api';
import {
  fetchCompanyGstSettings,
  saveCompanyGstSettings,
} from '@/modules/pos/pos-api';
import { saveIntegration } from '@/modules/suite/suite-api';

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

const INDIAN_STATES = {
  '01': 'Jammu & Kashmir',
  '02': 'Himachal Pradesh',
  '03': 'Punjab',
  '04': 'Chandigarh',
  '05': 'Uttarakhand',
  '06': 'Haryana',
  '07': 'Delhi',
  '08': 'Rajasthan',
  '09': 'Uttar Pradesh',
  '10': 'Bihar',
  '11': 'Sikkim',
  '12': 'Arunachal Pradesh',
  '13': 'Nagaland',
  '14': 'Manipur',
  '15': 'Mizoram',
  '16': 'Tripura',
  '17': 'Meghalaya',
  '18': 'Assam',
  '19': 'West Bengal',
  '20': 'Jharkhand',
  '21': 'Odisha',
  '22': 'Chhattisgarh',
  '23': 'Madhya Pradesh',
  '24': 'Gujarat',
  '25': 'Daman & Diu',
  '26': 'Dadra & Nagar Haveli',
  '27': 'Maharashtra',
  '29': 'Karnataka',
  '30': 'Goa',
  '31': 'Lakshadweep',
  '32': 'Kerala',
  '33': 'Tamil Nadu',
  '34': 'Puducherry',
  '35': 'Andaman & Nicobar Islands',
  '36': 'Telangana',
  '37': 'Andhra Pradesh',
  '38': 'Ladakh',
  '97': 'Other Territory',
};

export function GstinConfigDrawer({ open, onClose, initialMeta = null, onSaved }) {
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [form, setForm] = React.useState({
    companyLegalName: '',
    tradeName: '',
    companyGstin: '',
    panNumber: '',
    companyState: '',
    companyStateCode: '',
    companyAddress: '',
    pincode: '',
    registrationType: 'REGULAR',
    registrationStatus: 'ACTIVE',
    isDefaultGstin: true,
    invoicePrefix: 'INV',
    defaultSacCode: '998311',
  });

  React.useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    fetchCompanyGstSettings()
      .then((res) => {
        if (cancelled) return;
        const metaCfg =
          initialMeta?.config && typeof initialMeta.config === 'object'
            ? initialMeta.config
            : {};
        const gstin = String(res?.companyGstin || '').toUpperCase();
        setForm({
          companyLegalName: res?.companyLegalName || '',
          tradeName: metaCfg.tradeName || res?.companyLegalName || '',
          companyGstin: gstin,
          panNumber: metaCfg.panNumber || (gstin.length >= 12 ? gstin.slice(2, 12) : ''),
          companyState: res?.companyState || '',
          companyStateCode: res?.companyStateCode || (gstin.length >= 2 ? gstin.slice(0, 2) : ''),
          companyAddress: res?.companyAddress || '',
          pincode: metaCfg.pincode || '',
          registrationType: metaCfg.registrationType || 'REGULAR',
          registrationStatus: metaCfg.registrationStatus || 'ACTIVE',
          isDefaultGstin: metaCfg.isDefaultGstin !== false,
          invoicePrefix: res?.invoicePrefix || 'INV',
          defaultSacCode: res?.defaultSacCode || '998311',
        });
      })
      .catch((err) => {
        if (!cancelled) {
          toast.error(crmError(err) || 'Failed to load company GSTIN settings.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, initialMeta]);

  const handleGstinChange = (raw) => {
    const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15);
    const code = clean.slice(0, 2);
    const inferredState = INDIAN_STATES[code];
    const inferredPan = clean.length >= 12 ? clean.slice(2, 12) : form.panNumber;
    setForm((prev) => ({
      ...prev,
      companyGstin: clean,
      companyStateCode: code.length === 2 ? code : prev.companyStateCode,
      companyState: inferredState || prev.companyState,
      panNumber: clean.length >= 12 ? inferredPan : prev.panNumber,
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const gstin = form.companyGstin.trim().toUpperCase();
    if (!form.companyLegalName.trim()) {
      toast.error('Company Legal Name is required.');
      return;
    }
    if (!GSTIN_REGEX.test(gstin)) {
      toast.error('Enter a valid 15-character GSTIN (e.g., 24AABCU9603R1ZM).');
      return;
    }
    const stateCode = form.companyStateCode.trim() || gstin.slice(0, 2);
    if (gstin.slice(0, 2) !== stateCode) {
      toast.error(`GSTIN prefix (${gstin.slice(0, 2)}) must match State Code (${stateCode}).`);
      return;
    }
    if (!form.companyState.trim()) {
      toast.error('State is required.');
      return;
    }
    if (!form.companyAddress.trim()) {
      toast.error('Registered Business Address is required.');
      return;
    }

    setSaving(true);
    try {
      await saveCompanyGstSettings({
        companyLegalName: form.companyLegalName.trim(),
        companyGstin: gstin,
        companyState: form.companyState.trim(),
        companyStateCode: stateCode,
        companyAddress: form.companyAddress.trim(),
        invoicePrefix: form.invoicePrefix.trim() || 'INV',
        defaultSacCode: form.defaultSacCode.trim() || '998311',
      });

      await saveIntegration('GSTIN_META', {
        isEnabled: true,
        environment: 'LIVE',
        config: {
          tradeName: form.tradeName.trim() || form.companyLegalName.trim(),
          panNumber: form.panNumber.trim().toUpperCase() || gstin.slice(2, 12),
          pincode: form.pincode.trim(),
          registrationType: form.registrationType,
          registrationStatus: form.registrationStatus,
          isDefaultGstin: Boolean(form.isDefaultGstin),
        },
      }).catch(() => null);

      toast.success('Company GSTIN configuration saved.');
      onSaved?.();
      onClose();
    } catch (err) {
      toast.error(crmError(err) || 'Failed to save GSTIN configuration.');
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end bg-slate-900/40 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-emerald-50 text-[#107569]">
              <ShieldCheck className="size-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                GSTIN Configuration
              </h2>
              <p className="text-[11px] text-slate-500">
                Company GST registration details for GST invoices and POS billing
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5 space-y-3.5 text-xs">
            {loading ? (
              <div className="flex items-center justify-center py-12 text-slate-500">
                <Loader2 className="mr-2 size-4 animate-spin text-[#107569]" />
                Loading GSTIN details...
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Company Legal Name *
                    </label>
                    <Input
                      value={form.companyLegalName}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, companyLegalName: e.target.value }))
                      }
                      placeholder="QuikBoom Technologies Pvt Ltd"
                      className="h-9 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Trade Name
                    </label>
                    <Input
                      value={form.tradeName}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, tradeName: e.target.value }))
                      }
                      placeholder="QB Suite"
                      className="h-9 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      GSTIN Number (15 chars) *
                    </label>
                    <Input
                      value={form.companyGstin}
                      onChange={(e) => handleGstinChange(e.target.value)}
                      placeholder="24AABCU9603R1ZM"
                      maxLength={15}
                      className="h-9 text-xs font-mono uppercase"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      PAN Number
                    </label>
                    <Input
                      value={form.panNumber}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          panNumber: e.target.value.toUpperCase().slice(0, 10),
                        }))
                      }
                      placeholder="AABCU9603R"
                      maxLength={10}
                      className="h-9 text-xs font-mono uppercase"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      State *
                    </label>
                    <Input
                      value={form.companyState}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, companyState: e.target.value }))
                      }
                      placeholder="Gujarat"
                      className="h-9 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      State Code (2 digits) *
                    </label>
                    <Input
                      value={form.companyStateCode}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          companyStateCode: e.target.value.replace(/\D/g, '').slice(0, 2),
                        }))
                      }
                      placeholder="24"
                      maxLength={2}
                      className="h-9 text-xs font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Registered Business Address *
                  </label>
                  <textarea
                    rows={2}
                    value={form.companyAddress}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, companyAddress: e.target.value }))
                    }
                    placeholder="Full registered office address"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#107569]"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Pincode
                    </label>
                    <Input
                      value={form.pincode}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          pincode: e.target.value.replace(/\D/g, '').slice(0, 6),
                        }))
                      }
                      placeholder="390001"
                      maxLength={6}
                      className="h-9 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Registration Type
                    </label>
                    <select
                      value={form.registrationType}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, registrationType: e.target.value }))
                      }
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium"
                    >
                      <option value="REGULAR">Regular</option>
                      <option value="COMPOSITION">Composition</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Registration Status
                    </label>
                    <select
                      value={form.registrationStatus}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, registrationStatus: e.target.value }))
                      }
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium"
                    >
                      <option value="ACTIVE">Active</option>
                      <option value="INACTIVE">Inactive</option>
                      <option value="SUSPENDED">Suspended</option>
                      <option value="CANCELLED">Cancelled</option>
                    </select>
                  </div>
                </div>

                <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 cursor-pointer">
                  <div>
                    <span className="block font-semibold text-slate-800">
                      Default GSTIN
                    </span>
                    <span className="block text-[11px] text-slate-500">
                      Use this GSTIN for all QB Suite GST invoices and POS tax rules
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={form.isDefaultGstin}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, isDefaultGstin: e.target.checked }))
                    }
                    className="size-4 accent-[#107569]"
                  />
                </label>
              </>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="h-9 text-xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={saving || loading}
              className="h-9 bg-[#163A2E] text-xs font-semibold text-white hover:bg-[#1f4f3f]"
            >
              <Save className="mr-1.5 size-3.5" />
              {saving ? 'Saving...' : 'Save Configuration'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
