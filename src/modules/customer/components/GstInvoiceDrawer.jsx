'use client';

import * as React from 'react';
import { SlideOverDrawer } from '@/components/common/Drawer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/hooks/use-toast';
import {
  Building2,
  Calculator,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Send,
  ShieldCheck,
} from 'lucide-react';
import {
  billingError,
  downloadGstInvoicePdf,
  generateGstInvoice,
  issueGstInvoice,
  loadCustomerGstProfiles,
  loadGstSettings,
  updateGstSettings,
} from '@/modules/customer/billing-api';

const inr = (v) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(v) || 0);

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export function GstSettingsDrawer({ open, onClose, onSaved }) {
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [form, setForm] = React.useState({
    companyLegalName: '',
    companyGstin: '',
    companyState: '',
    companyStateCode: '',
    companyAddress: '',
    companyEmail: '',
    companyPhone: '',
    invoicePrefix: 'INV',
    defaultSacCode: '',
  });

  React.useEffect(() => {
    if (!open) return;
    setLoading(true);
    loadGstSettings()
      .then((data) => {
        setForm({
          companyLegalName: data.companyLegalName || '',
          companyGstin: data.companyGstin || '',
          companyState: data.companyState || '',
          companyStateCode: data.companyStateCode || '',
          companyAddress: data.companyAddress || '',
          companyEmail: data.companyEmail || '',
          companyPhone: data.companyPhone || '',
          invoicePrefix: data.invoicePrefix || 'INV',
          defaultSacCode: data.defaultSacCode || '',
        });
      })
      .catch((err) => toast.error(billingError(err)))
      .finally(() => setLoading(false));
  }, [open]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateGstSettings(form);
      toast.success('Company GST configuration saved');
      onSaved?.();
      onClose();
    } catch (err) {
      toast.error(billingError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SlideOverDrawer
      open={open}
      onClose={onClose}
      title="Company GST Configuration"
      description="Configure legal business details used on all issued GST tax invoices."
      width="max-w-xl"
    >
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="size-6 animate-spin text-emerald-700" />
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Company Legal Name *
            </label>
            <Input
              required
              value={form.companyLegalName}
              onChange={(e) => setForm((f) => ({ ...f, companyLegalName: e.target.value }))}
              placeholder="e.g. QuikBoom Marketing Pvt Ltd"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Company GSTIN *
              </label>
              <Input
                required
                value={form.companyGstin}
                onChange={(e) => {
                  const val = e.target.value.toUpperCase();
                  setForm((f) => ({
                    ...f,
                    companyGstin: val,
                    companyStateCode: val.length >= 2 && /^\d{2}/.test(val) ? val.slice(0, 2) : f.companyStateCode,
                  }));
                }}
                placeholder="24AABCU9603R1ZM"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                State Code *
              </label>
              <Input
                required
                maxLength={2}
                value={form.companyStateCode}
                onChange={(e) => setForm((f) => ({ ...f, companyStateCode: e.target.value }))}
                placeholder="24"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Registered State *
              </label>
              <Input
                required
                value={form.companyState}
                onChange={(e) => setForm((f) => ({ ...f, companyState: e.target.value }))}
                placeholder="Gujarat"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Invoice Prefix &amp; Default SAC
              </label>
              <div className="grid grid-cols-2 gap-2">
                <Input
                  value={form.invoicePrefix}
                  onChange={(e) => setForm((f) => ({ ...f, invoicePrefix: e.target.value.toUpperCase() }))}
                  placeholder="INV"
                />
                <Input
                  value={form.defaultSacCode}
                  onChange={(e) => setForm((f) => ({ ...f, defaultSacCode: e.target.value }))}
                  placeholder="SAC 998311"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Registered Business Address *
            </label>
            <textarea
              required
              rows={3}
              value={form.companyAddress}
              onChange={(e) => setForm((f) => ({ ...f, companyAddress: e.target.value }))}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
              placeholder="Full registered address"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <Input
                type="email"
                value={form.companyEmail}
                onChange={(e) => setForm((f) => ({ ...f, companyEmail: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
              <Input
                value={form.companyPhone}
                onChange={(e) => setForm((f) => ({ ...f, companyPhone: e.target.value }))}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving} className="bg-[#163A2E] hover:bg-[#1f4f3f] text-white">
              {saving ? 'Saving…' : 'Save GST Settings'}
            </Button>
          </div>
        </form>
      )}
    </SlideOverDrawer>
  );
}

export function GstInvoiceDrawer({
  open,
  onClose,
  requestRecord,
  sourceInvoice,
  onSuccess,
}) {
  const [gstSettings, setGstSettings] = React.useState(null);
  const [customerProfiles, setCustomerProfiles] = React.useState([]);
  const [selectedProfileId, setSelectedProfileId] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [issuing, setIssuing] = React.useState(false);
  const [generatedInvoice, setGeneratedInvoice] = React.useState(null);

  const [form, setForm] = React.useState({
    customerGstin: '',
    billingName: '',
    billingAddress: '',
    billingState: '',
    billingStateCode: '',
    placeOfSupply: '',
    placeOfSupplyCode: '',
    supplyType: 'INTRA_STATE',
    sacCode: '',
    gstRate: '18',
    updateCustomerBilling: true,
    saveAsGstProfile: false,
    notes: '',
    description: '',
    quantity: 1,
    unitPrice: 0,
    discount: 0,
  });

  const applyGstProfile = React.useCallback((p) => {
    if (!p) return;
    setForm((f) => ({
      ...f,
      billingName: p.legalName || f.billingName,
      customerGstin: p.gstin || '',
      billingAddress: p.billingAddress || f.billingAddress,
      billingState: p.state || f.billingState,
      billingStateCode: p.stateCode || f.billingStateCode,
      placeOfSupply: p.state || f.placeOfSupply,
      placeOfSupplyCode: p.stateCode || f.placeOfSupplyCode,
    }));
  }, []);

  React.useEffect(() => {
    if (!open) return;
    setGeneratedInvoice(null);
    loadGstSettings().then(setGstSettings).catch(() => {});

    const custId = requestRecord?.customerId || sourceInvoice?.customerId;
    if (custId) {
      loadCustomerGstProfiles(custId)
        .then((profiles) => {
          setCustomerProfiles(profiles || []);
          const def = (profiles || []).find((p) => p.isDefault) || (profiles || [])[0];
          if (def && !requestRecord?.customerGstin) {
            setSelectedProfileId(String(def.id));
            applyGstProfile(def);
          } else {
            setSelectedProfileId('');
          }
        })
        .catch(() => setCustomerProfiles([]));
    } else {
      setCustomerProfiles([]);
      setSelectedProfileId('');
    }

    const cust = requestRecord?.customer || sourceInvoice?.customer || {};
    const gstin = requestRecord?.customerGstin || sourceInvoice?.gstin || cust.gstin || '';
    const state = requestRecord?.billingState || cust.state || '';
    const stateCode = requestRecord?.billingStateCode || cust.stateCode || (gstin.length >= 2 ? gstin.slice(0, 2) : '');
    const firstItem = sourceInvoice?.items?.[0];

    setForm({
      customerGstin: gstin,
      billingName: requestRecord?.billingName || cust.companyName || cust.name || '',
      billingAddress: requestRecord?.billingAddress || cust.billingAddress || cust.address || '',
      billingState: state,
      billingStateCode: stateCode,
      placeOfSupply: state,
      placeOfSupplyCode: stateCode,
      supplyType: 'INTRA_STATE',
      sacCode: sourceInvoice?.sacCode || firstItem?.sacHsnCode || '',
      gstRate: String(
        sourceInvoice?.gstRate ?? firstItem?.taxRate ?? (sourceInvoice?.taxAmount > 0 ? 18 : 0),
      ),
      updateCustomerBilling: true,
      notes: requestRecord?.notes || sourceInvoice?.notes || '',
      description:
        firstItem?.itemName ||
        sourceInvoice?.planName ||
        requestRecord?.proposalRef ||
        requestRecord?.workRef ||
        'Professional Services',
      quantity: firstItem?.quantity || 1,
      unitPrice: Number(firstItem?.unitPrice ?? sourceInvoice?.subTotal ?? 0),
      discount: Number(firstItem?.discount ?? sourceInvoice?.discount ?? 0),
    });
  }, [open, requestRecord, sourceInvoice]);

  React.useEffect(() => {
    if (!gstSettings?.companyStateCode || !form.placeOfSupplyCode) return;
    const isIntra = gstSettings.companyStateCode === form.placeOfSupplyCode;
    setForm((f) => ({ ...f, supplyType: isIntra ? 'INTRA_STATE' : 'INTER_STATE' }));
  }, [gstSettings?.companyStateCode, form.placeOfSupplyCode]);

  const gross = Math.max(0, Number(form.unitPrice || 0) * Math.max(1, Number(form.quantity || 1)));
  const disc = Math.min(gross, Math.max(0, Number(form.discount || 0)));
  const taxable = Math.max(0, gross - disc);
  const rate = Math.max(0, Number(form.gstRate || 0));
  const totalTax = Math.round(((taxable * rate) / 100) * 100) / 100;
  const cgst = form.supplyType === 'INTRA_STATE' ? Math.round((totalTax / 2) * 100) / 100 : 0;
  const sgst = form.supplyType === 'INTRA_STATE' ? Math.round((totalTax - cgst) * 100) / 100 : 0;
  const igst = form.supplyType === 'INTER_STATE' ? totalTax : 0;
  const grandTotal = Math.round((taxable + totalTax) * 100) / 100;
  const paidSoFar = Number(sourceInvoice?.paidAmount || 0);
  const balanceDue = Math.max(0, Math.round((grandTotal - paidSoFar) * 100) / 100);

  const handleGenerate = async () => {
    if (form.customerGstin && !GSTIN_REGEX.test(form.customerGstin.trim().toUpperCase())) {
      toast.error('Invalid Customer GSTIN format (expected 15-character GSTIN).');
      return;
    }
    setSubmitting(true);
    try {
      const created = await generateGstInvoice({
        requestId: requestRecord?.id,
        sourceInvoiceId: sourceInvoice?.id,
        customerId: requestRecord?.customerId || sourceInvoice?.customerId,
        proposalId: requestRecord?.proposalId,
        workId: requestRecord?.workId,
        gstProfileId: selectedProfileId ? Number(selectedProfileId) : undefined,
        saveAsGstProfile: form.saveAsGstProfile,
        customerGstin: form.customerGstin || undefined,
        billingName: form.billingName || undefined,
        billingAddress: form.billingAddress || undefined,
        billingState: form.billingState || undefined,
        billingStateCode: form.billingStateCode || undefined,
        placeOfSupply: form.placeOfSupply || form.billingState || undefined,
        placeOfSupplyCode: form.placeOfSupplyCode || form.billingStateCode || undefined,
        supplyType: form.supplyType,
        sacCode: form.sacCode || undefined,
        gstRate: rate,
        updateCustomerBilling: form.updateCustomerBilling,
        notes: form.notes || undefined,
        items: [
          {
            description: form.description || 'Service',
            sacHsnCode: form.sacCode || undefined,
            quantity: Number(form.quantity || 1),
            unitPrice: Number(form.unitPrice || 0),
            discount: Number(form.discount || 0),
            taxRate: rate,
          },
        ],
      });
      setGeneratedInvoice(created);
      toast.success(`GST Invoice ${created.invoiceNo} generated`);
      onSuccess?.();
    } catch (err) {
      toast.error(billingError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleIssue = async () => {
    if (!generatedInvoice?.id) return;
    setIssuing(true);
    try {
      const issued = await issueGstInvoice(generatedInvoice.id);
      setGeneratedInvoice(issued);
      toast.success(`GST Invoice ${issued.invoiceNo} issued & customer notified`);
      onSuccess?.();
    } catch (err) {
      toast.error(billingError(err));
    } finally {
      setIssuing(false);
    }
  };

  return (
    <SlideOverDrawer
      open={open}
      onClose={onClose}
      title={generatedInvoice ? `GST Invoice ${generatedInvoice.invoiceNo}` : 'Generate GST Tax Invoice'}
      description="Verify customer GSTIN, place of supply, SAC/HSN, and applicable tax treatment before issuing."
      width="max-w-2xl"
    >
      <div className="space-y-5">
        {gstSettings && !gstSettings.isConfigured && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
            Company GST Settings are incomplete. Please configure Company Legal Name, GSTIN, State, and Address in <strong>GST Settings</strong> before generating an invoice.
          </div>
        )}

        {/* Customer Billing Details */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
              <Building2 className="size-4 text-emerald-700" />
              Customer Billing &amp; GST Details
            </div>
            {customerProfiles.length > 0 && (
              <select
                value={selectedProfileId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedProfileId(id);
                  const found = customerProfiles.find((p) => String(p.id) === id);
                  if (found) applyGstProfile(found);
                }}
                className="h-8 rounded-lg border border-emerald-300 bg-white px-2.5 text-xs font-semibold text-emerald-900"
              >
                <option value="">Custom / Manual Entry</option>
                {customerProfiles.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.legalName} {p.gstin ? `(${p.gstin})` : '(Unregistered)'}
                    {p.isDefault ? ' ★' : ''}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Billing Name</label>
              <Input
                value={form.billingName}
                onChange={(e) => setForm((f) => ({ ...f, billingName: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Customer GSTIN (Optional)</label>
              <Input
                value={form.customerGstin}
                onChange={(e) => {
                  const val = e.target.value.toUpperCase();
                  const sc = val.length >= 2 && /^\d{2}/.test(val) ? val.slice(0, 2) : f_stateCode(form.billingStateCode);
                  setForm((f) => ({
                    ...f,
                    customerGstin: val,
                    billingStateCode: sc,
                    placeOfSupplyCode: sc,
                  }));
                }}
                placeholder="24AABCU9603R1ZM"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Billing Address</label>
            <Input
              value={form.billingAddress}
              onChange={(e) => setForm((f) => ({ ...f, billingAddress: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Place of Supply (State)</label>
              <Input
                value={form.placeOfSupply}
                onChange={(e) => setForm((f) => ({ ...f, placeOfSupply: e.target.value, billingState: e.target.value }))}
                placeholder="Gujarat"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">State Code</label>
              <Input
                maxLength={2}
                value={form.placeOfSupplyCode}
                onChange={(e) => setForm((f) => ({ ...f, placeOfSupplyCode: e.target.value, billingStateCode: e.target.value }))}
                placeholder="24"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Supply Type</label>
              <select
                value={form.supplyType}
                onChange={(e) => setForm((f) => ({ ...f, supplyType: e.target.value }))}
                className="h-9 w-full rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium"
              >
                <option value="INTRA_STATE">Intra-State (CGST + SGST)</option>
                <option value="INTER_STATE">Inter-State (IGST)</option>
              </select>
            </div>
          </div>
          <div className="flex flex-wrap gap-4">
            <label className="inline-flex items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={form.updateCustomerBilling}
                onChange={(e) => setForm((f) => ({ ...f, updateCustomerBilling: e.target.checked }))}
                className="rounded border-slate-300"
              />
              Save updated billing address / GSTIN to customer profile
            </label>
            {!selectedProfileId && (
              <label className="inline-flex items-center gap-2 text-xs text-emerald-800 font-medium">
                <input
                  type="checkbox"
                  checked={form.saveAsGstProfile}
                  onChange={(e) => setForm((f) => ({ ...f, saveAsGstProfile: e.target.checked }))}
                  className="rounded border-slate-300"
                />
                Save as new Customer GST Profile
              </label>
            )}
          </div>
        </div>

        {/* Service & GST Rate */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
            <FileText className="size-4 text-emerald-700" />
            Service &amp; Tax Classification
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Service / Product Description</label>
              <Input
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">SAC / HSN Code</label>
              <Input
                value={form.sacCode}
                onChange={(e) => setForm((f) => ({ ...f, sacCode: e.target.value }))}
                placeholder="998311"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Qty</label>
              <Input
                type="number"
                min={1}
                value={form.quantity}
                onChange={(e) => setForm((f) => ({ ...f, quantity: Number(e.target.value) || 1 }))}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Unit Price (₹)</label>
              <Input
                type="number"
                min={0}
                step="0.01"
                value={form.unitPrice}
                onChange={(e) => setForm((f) => ({ ...f, unitPrice: Number(e.target.value) || 0 }))}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Discount (₹)</label>
              <Input
                type="number"
                min={0}
                step="0.01"
                value={form.discount}
                onChange={(e) => setForm((f) => ({ ...f, discount: Number(e.target.value) || 0 }))}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">GST Rate (%)</label>
              <Input
                type="number"
                min={0}
                max={100}
                step="0.01"
                value={form.gstRate}
                onChange={(e) => setForm((f) => ({ ...f, gstRate: e.target.value }))}
              />
            </div>
          </div>
        </div>

        {/* Live Calculation Summary */}
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-2 text-xs">
          <div className="flex items-center gap-2 font-bold text-emerald-900 mb-1">
            <Calculator className="size-4" />
            Tax &amp; Settlement Preview
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Taxable Value</span>
            <span className="font-semibold text-slate-900">{inr(taxable)}</span>
          </div>
          {form.supplyType === 'INTRA_STATE' ? (
            <>
              <div className="flex justify-between">
                <span className="text-slate-600">CGST ({rate / 2}%)</span>
                <span className="font-semibold text-slate-900">{inr(cgst)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">SGST ({rate / 2}%)</span>
                <span className="font-semibold text-slate-900">{inr(sgst)}</span>
              </div>
            </>
          ) : (
            <div className="flex justify-between">
              <span className="text-slate-600">IGST ({rate}%)</span>
              <span className="font-semibold text-slate-900">{inr(igst)}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-emerald-200 pt-2 text-sm font-bold text-slate-900">
            <span>Grand Total</span>
            <span>{inr(grandTotal)}</span>
          </div>
          <div className="flex justify-between text-emerald-800">
            <span>Already Paid</span>
            <span className="font-semibold">{inr(paidSoFar)}</span>
          </div>
          <div className="flex justify-between text-amber-800">
            <span>Balance Due</span>
            <span className="font-semibold">{inr(balanceDue)}</span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-100">
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
          {!generatedInvoice ? (
            <Button
              type="button"
              disabled={submitting}
              onClick={handleGenerate}
              className="bg-[#163A2E] hover:bg-[#1f4f3f] text-white"
            >
              {submitting ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Generating…
                </>
              ) : (
                <>
                  <ShieldCheck className="mr-2 size-4" />
                  Generate GST Invoice
                </>
              )}
            </Button>
          ) : !generatedInvoice.isImmutable ? (
            <Button
              type="button"
              disabled={issuing}
              onClick={handleIssue}
              className="bg-emerald-700 hover:bg-emerald-800 text-white"
            >
              {issuing ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Issuing &amp; Sending PDF…
                </>
              ) : (
                <>
                  <Send className="mr-2 size-4" />
                  Issue Invoice &amp; Notify Customer
                </>
              )}
            </Button>
          ) : (
            <Button
              type="button"
              onClick={() => downloadGstInvoicePdf(generatedInvoice.id, generatedInvoice.invoiceNo)}
              className="bg-emerald-700 hover:bg-emerald-800 text-white"
            >
              <Download className="mr-2 size-4" />
              Download GST PDF
            </Button>
          )}
        </div>
        {generatedInvoice?.isImmutable && (
          <div className="flex items-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-emerald-900">
            <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
            Issued &amp; locked ({generatedInvoice.invoiceNo}). Customer has been notified in the Customer App.
          </div>
        )}
      </div>
    </SlideOverDrawer>
  );
}

function f_stateCode(existing) {
  return existing || '';
}
