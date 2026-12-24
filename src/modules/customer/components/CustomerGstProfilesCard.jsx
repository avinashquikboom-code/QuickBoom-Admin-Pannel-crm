'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/hooks/use-toast';
import {
  Building2,
  CheckCircle2,
  Edit3,
  Loader2,
  Plus,
  ShieldCheck,
  ShieldAlert,
  Star,
  Trash2,
} from 'lucide-react';
import {
  billingError,
  createCustomerGstProfile,
  deleteCustomerGstProfile,
  loadCustomerGstProfiles,
  setDefaultCustomerGstProfile,
  updateCustomerGstProfile,
  validateGstinApi,
  verifyCustomerGstProfile,
} from '@/modules/customer/billing-api';

const EMPTY_FORM = {
  legalName: '',
  gstin: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  state: '',
  stateCode: '',
  pincode: '',
  country: 'India',
  contactNumber: '',
  billingEmail: '',
  isDefault: false,
};

export function CustomerGstProfilesCard({ customerId, customer }) {
  const [profiles, setProfiles] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [showForm, setShowForm] = React.useState(false);
  const [editingId, setEditingId] = React.useState(null);
  const [saving, setSaving] = React.useState(false);
  const [validating, setValidating] = React.useState(false);
  const [validationInfo, setValidationInfo] = React.useState(null);
  const [form, setForm] = React.useState(EMPTY_FORM);

  const fetchProfiles = React.useCallback(async () => {
    if (!customerId) return;
    setLoading(true);
    try {
      const list = await loadCustomerGstProfiles(customerId);
      setProfiles(list || []);
    } catch (err) {
      toast.error(billingError(err));
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  React.useEffect(() => {
    fetchProfiles();
  }, [fetchProfiles]);

  const openNew = () => {
    setEditingId(null);
    setValidationInfo(null);
    setForm({
      ...EMPTY_FORM,
      legalName: customer?.companyName || customer?.name || '',
      addressLine1: customer?.address || '',
      city: customer?.city || '',
      state: customer?.state || '',
      stateCode: customer?.stateCode || '',
      pincode: customer?.pincode || '',
      contactNumber: customer?.phone || '',
      billingEmail: customer?.email || '',
      isDefault: profiles.length === 0,
    });
    setShowForm(true);
  };

  const openEdit = (p) => {
    setEditingId(p.id);
    setValidationInfo(null);
    setForm({
      legalName: p.legalName || '',
      gstin: p.gstin || '',
      addressLine1: p.addressLine1 || p.billingAddress || '',
      addressLine2: p.addressLine2 || '',
      city: p.city || '',
      state: p.state || '',
      stateCode: p.stateCode || '',
      pincode: p.pincode || '',
      country: p.country || 'India',
      contactNumber: p.contactNumber || '',
      billingEmail: p.billingEmail || '',
      isDefault: Boolean(p.isDefault),
    });
    setShowForm(true);
  };

  const handleValidateGstin = async () => {
    if (!form.gstin.trim()) return;
    setValidating(true);
    setValidationInfo(null);
    try {
      const res = await validateGstinApi(form.gstin.trim());
      setValidationInfo(res);
      setForm((f) => ({
        ...f,
        gstin: res.normalized || f.gstin,
        stateCode: res.stateCode || f.stateCode,
        state: res.stateName || f.state,
      }));
      toast.success(
        `Format Validated (${res.stateCode} - ${res.stateName || 'India'}). Official Verification Pending.`,
      );
    } catch (err) {
      toast.error(billingError(err));
    } finally {
      setValidating(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await updateCustomerGstProfile(customerId, editingId, form);
        toast.success('GST profile updated');
      } else {
        await createCustomerGstProfile(customerId, form);
        toast.success('GST profile added');
      }
      setShowForm(false);
      fetchProfiles();
    } catch (err) {
      toast.error(billingError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-sm font-bold text-[#173D30]">GST &amp; Billing Information</h4>
          <p className="text-xs text-slate-500">
            Manage customer-specific GST registrations and billing addresses.
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={openNew}
          className="h-8 rounded-lg bg-[#173D30] text-white hover:bg-[#1f4f3f] text-xs"
        >
          <Plus className="mr-1 size-3.5" />
          Add GST Profile
        </Button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSave}
          className="rounded-xl border border-emerald-200 bg-emerald-50/30 p-4 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Business / Legal Name *
              </label>
              <Input
                required
                value={form.legalName}
                onChange={(e) => setForm((f) => ({ ...f, legalName: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                GSTIN (Leave blank if Unregistered)
              </label>
              <div className="flex gap-1.5">
                <Input
                  value={form.gstin}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, gstin: e.target.value.toUpperCase() }))
                  }
                  placeholder="24AHXPS1640L1ZR"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={validating || !form.gstin.trim()}
                  onClick={handleValidateGstin}
                  className="shrink-0 text-xs"
                >
                  {validating ? 'Checking…' : 'Validate'}
                </Button>
              </div>
              {validationInfo && (
                <p className="mt-1 text-[11px] font-medium text-amber-800">
                  Format Validated ({validationInfo.stateCode} – {validationInfo.stateName}) •{' '}
                  Official Verification Pending
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Address Line 1
              </label>
              <Input
                value={form.addressLine1}
                onChange={(e) => setForm((f) => ({ ...f, addressLine1: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Address Line 2
              </label>
              <Input
                value={form.addressLine2}
                onChange={(e) => setForm((f) => ({ ...f, addressLine2: e.target.value }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">City</label>
              <Input
                value={form.city}
                onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">State</label>
              <Input
                value={form.state}
                onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                State Code
              </label>
              <Input
                maxLength={2}
                value={form.stateCode}
                onChange={(e) => setForm((f) => ({ ...f, stateCode: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Pincode</label>
              <Input
                value={form.pincode}
                onChange={(e) => setForm((f) => ({ ...f, pincode: e.target.value }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Contact Number
              </label>
              <Input
                value={form.contactNumber}
                onChange={(e) => setForm((f) => ({ ...f, contactNumber: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Billing Email
              </label>
              <Input
                type="email"
                value={form.billingEmail}
                onChange={(e) => setForm((f) => ({ ...f, billingEmail: e.target.value }))}
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={form.isDefault}
              onChange={(e) => setForm((f) => ({ ...f, isDefault: e.target.checked }))}
            />
            Set as default billing profile
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowForm(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={saving}
              className="bg-[#173D30] text-white hover:bg-[#1f4f3f]"
            >
              {saving ? 'Saving…' : editingId ? 'Update Profile' : 'Save Profile'}
            </Button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-8 text-xs text-slate-500">
          <Loader2 className="mr-2 size-4 animate-spin text-emerald-700" />
          Loading GST profiles…
        </div>
      ) : profiles.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-500">
          No GST billing profiles configured for this customer (Unregistered / uses default customer details).
        </div>
      ) : (
        <div className="space-y-3">
          {profiles.map((p) => (
            <div
              key={p.id}
              className={`rounded-xl border p-4 transition ${
                p.isDefault ? 'border-emerald-300 bg-emerald-50/30' : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Building2 className="size-4 text-[#173D30]" />
                    <span className="text-sm font-bold text-slate-900">{p.legalName}</span>
                    {p.isDefault && (
                      <span className="rounded-full bg-emerald-700 px-2 py-0.5 text-[10px] font-bold text-white">
                        Default
                      </span>
                    )}
                    {p.isVerified ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        <CheckCircle2 className="size-3" /> Verified
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        <ShieldAlert className="size-3" />{' '}
                        {p.gstin ? 'Format Validated • Official Pending' : 'Unregistered'}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 font-mono text-xs font-semibold text-slate-700">
                    GSTIN: {p.gstin || 'Not Registered'}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    {p.billingAddress || 'No address'}
                    {p.state ? ` • ${p.state}${p.stateCode ? ` (${p.stateCode})` : ''}` : ''}
                  </p>
                  {(p.contactNumber || p.billingEmail) && (
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {[p.contactNumber, p.billingEmail].filter(Boolean).join(' • ')}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {!p.isDefault && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setDefaultCustomerGstProfile(customerId, p.id)
                          .then(() => {
                            toast.success('Default GST profile updated');
                            fetchProfiles();
                          })
                          .catch((err) => toast.error(billingError(err)))
                      }
                      className="h-7 px-2 text-[11px]"
                    >
                      <Star className="mr-1 size-3" />
                      Set Default
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      verifyCustomerGstProfile(customerId, p.id, !p.isVerified)
                        .then(() => {
                          toast.success(p.isVerified ? 'Marked unverified' : 'Marked verified');
                          fetchProfiles();
                        })
                        .catch((err) => toast.error(billingError(err)))
                    }
                    className="h-7 px-2 text-[11px]"
                  >
                    <ShieldCheck className="mr-1 size-3" />
                    {p.isVerified ? 'Unverify' : 'Verify'}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => openEdit(p)}
                    className="h-7 px-2 text-[11px]"
                  >
                    <Edit3 className="size-3" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      deleteCustomerGstProfile(customerId, p.id)
                        .then(() => {
                          toast.success('GST profile removed');
                          fetchProfiles();
                        })
                        .catch((err) => toast.error(billingError(err)))
                    }
                    className="h-7 px-2 text-[11px] text-rose-600 border-rose-200"
                  >
                    <Trash2 className="size-3" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
