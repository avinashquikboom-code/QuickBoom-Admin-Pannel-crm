'use client';

import * as React from 'react';
import {
  Search,
  Plus,
  Upload,
  MessageSquare,
  Pencil,
  Trash2,
  X,
  Download,
  CheckCircle2,
  AlertCircle,
  Users,
  RefreshCw,
} from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { toast } from '@/hooks/use-toast';
import {
  listInboxContacts,
  createInboxContact,
  updateInboxContact,
  deleteInboxContact,
  previewInboxCsvImport,
  commitInboxCsvImport,
} from './whatsapp-inbox-api';

const DIRECTORY_TABS = [
  { key: 'ALL', label: 'All Contacts', countKey: 'all' },
  { key: 'CRM_LEADS', label: 'CRM Leads', countKey: 'crmLeads' },
  { key: 'WON_CUSTOMERS', label: 'Won Customers', countKey: 'wonCustomers' },
  { key: 'IMPORTED', label: 'Imported Contacts', countKey: 'imported' },
  { key: 'CONVERSATIONS', label: 'WhatsApp Conversations', countKey: 'conversations' },
];

const EMPTY_FORM = {
  name: '',
  mobile: '',
  countryCode: '+91',
  email: '',
  companyName: '',
  whatsappOptIn: false,
  tagsText: '',
  notes: '',
  assignedEmployeeId: '',
};

export function WhatsAppContactModal({
  open,
  initialContact,
  employees = [],
  onClose,
  onSaved,
}) {
  const [form, setForm] = React.useState(EMPTY_FORM);
  const [saving, setSaving] = React.useState(false);
  const [duplicateConflict, setDuplicateConflict] = React.useState(null);

  React.useEffect(() => {
    if (!open) return;
    setDuplicateConflict(null);
    if (initialContact) {
      let matchedEmpId = initialContact.assignedEmployeeId ? String(initialContact.assignedEmployeeId) : '';
      if (!matchedEmpId && initialContact.assignedToId && Array.isArray(employees)) {
        const found = employees.find((e) => Number(e.userId) === Number(initialContact.assignedToId));
        if (found) matchedEmpId = String(found.id);
      }
      setForm({
        name: initialContact.name || '',
        mobile: initialContact.phone || '',
        countryCode: initialContact.countryCode || '+91',
        email: initialContact.email || '',
        companyName: initialContact.companyName || '',
        whatsappOptIn: Boolean(initialContact.whatsappOptIn),
        tagsText: Array.isArray(initialContact.tags) ? initialContact.tags.join(', ') : '',
        notes: initialContact.notes || '',
        assignedEmployeeId: matchedEmpId,
      });
    } else {
      setForm(EMPTY_FORM);
    }
  }, [open, initialContact, employees]);

  if (!open) return null;

  const isEdit = Boolean(initialContact?.contactId);

  const buildPayload = (updateExisting = false) => ({
    name: form.name.trim() || undefined,
    mobile: form.mobile.trim(),
    countryCode: form.countryCode.trim() || '+91',
    email: form.email.trim() || undefined,
    companyName: form.companyName.trim() || undefined,
    whatsappOptIn: Boolean(form.whatsappOptIn),
    tags: form.tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean),
    notes: form.notes.trim() || undefined,
    assignedEmployeeId: form.assignedEmployeeId ? Number(form.assignedEmployeeId) : null,
    updateExisting,
  });

  const handleSubmit = async (e, forceUpdateExisting = false) => {
    if (e) e.preventDefault();
    if (!form.mobile.trim()) {
      toast.error('Mobile number is required');
      return;
    }
    setSaving(true);
    try {
      const payload = buildPayload(forceUpdateExisting);
      const saved = isEdit
        ? await updateInboxContact(initialContact.contactId, payload)
        : await createInboxContact(payload);
      toast.success(isEdit || forceUpdateExisting ? 'Contact updated' : 'Contact saved');
      setDuplicateConflict(null);
      onSaved?.(saved);
      onClose?.();
    } catch (err) {
      const data = err?.response?.data;
      if (err?.response?.status === 409 && data?.existingContact) {
        setDuplicateConflict(data.existingContact);
      } else {
        toast.error(data?.message || 'Failed to save contact');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h3 className="text-sm font-bold text-slate-900">
            {isEdit ? 'Edit WhatsApp Contact' : 'Add WhatsApp Contact'}
          </h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={(e) => handleSubmit(e, false)} className="p-4 space-y-3">
          {duplicateConflict && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-2">
              <div className="font-semibold flex items-center gap-1.5">
                <AlertCircle className="size-4 text-amber-600 shrink-0" />
                Contact already exists ({duplicateConflict.phone || form.mobile})
              </div>
              <p className="text-[11px] text-amber-800">
                Existing: {duplicateConflict.firstName} {duplicateConflict.lastName || ''}
                {duplicateConflict.companyName ? ` (${duplicateConflict.companyName})` : ''}. Update the existing contact instead?
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  className="bg-amber-600 hover:bg-amber-700 text-white h-7 text-xs"
                  disabled={saving}
                  onClick={() => handleSubmit(null, true)}
                >
                  Update Existing Contact
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  onClick={() => setDuplicateConflict(null)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Contact Name</label>
              <Input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Rohan Sharma"
                className="h-9 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Company Name</label>
              <Input
                value={form.companyName}
                onChange={(e) => setForm((f) => ({ ...f, companyName: e.target.value }))}
                placeholder="Optional"
                className="h-9 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Country Code</label>
              <Input
                value={form.countryCode}
                onChange={(e) => setForm((f) => ({ ...f, countryCode: e.target.value }))}
                placeholder="+91"
                className="h-9 text-xs"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Mobile Number <span className="text-rose-500">*</span>
              </label>
              <Input
                value={form.mobile}
                onChange={(e) => setForm((f) => ({ ...f, mobile: e.target.value }))}
                placeholder="9876543210"
                required
                className="h-9 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Email</label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="Optional"
                className="h-9 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Tags (comma separated)</label>
              <Input
                value={form.tagsText}
                onChange={(e) => setForm((f) => ({ ...f, tagsText: e.target.value }))}
                placeholder="vip, retail, follow-up"
                className="h-9 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">Assigned Employee</label>
            <select
              value={form.assignedEmployeeId}
              onChange={(e) => setForm((f) => ({ ...f, assignedEmployeeId: e.target.value }))}
              className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
            >
              <option value="">Unassigned</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {`${emp.firstName || ''} ${emp.lastName || ''}`.trim() || emp.email}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">Notes</label>
            <textarea
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              rows={2}
              placeholder="Optional notes..."
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.whatsappOptIn}
              onChange={(e) => setForm((f) => ({ ...f, whatsappOptIn: e.target.checked }))}
              className="rounded border-slate-300 text-[#16A34A] focus:ring-[#16A34A]"
            />
            WhatsApp Opt-in Enabled
          </label>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <Button type="button" variant="outline" size="sm" disabled={saving} onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={saving}
              className="bg-[#16A34A] hover:bg-[#15803D] text-white"
            >
              {saving ? 'Saving...' : isEdit ? 'Update Contact' : 'Save Contact'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function WhatsAppDeleteContactDialog({
  open,
  contact,
  deleting = false,
  onCancel,
  onConfirm,
}) {
  if (!open || !contact) return null;
  const isLinkedCrm = Boolean(contact.leadId || contact.customerId);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="rounded-full bg-rose-50 p-2 text-rose-600 shrink-0">
            <Trash2 className="size-4" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-sm font-bold text-slate-900">Delete Contact?</h3>
            <p className="text-xs text-slate-600">
              Are you sure you want to delete this contact? This action cannot be undone.
            </p>
            <div className="text-xs font-medium text-slate-800 pt-0.5">
              {contact.name || 'Unnamed Contact'} {contact.phone ? `(${contact.phone})` : ''}
            </div>
            {isLinkedCrm && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900">
                This contact is linked to a CRM Lead or Customer. Only the WhatsApp contact entry will be deleted; the underlying CRM Lead, Customer, Subscriptions, and WhatsApp message history will remain intact.
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
          <Button type="button" variant="outline" size="sm" disabled={deleting} onClick={onCancel}>
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={deleting}
            onClick={onConfirm}
            className="bg-rose-600 hover:bg-rose-700 text-white"
          >
            {deleting ? 'Deleting...' : 'Delete Contact'}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function WhatsAppCsvImportModal({ open, onClose, onImported }) {
  const [file, setFile] = React.useState(null);
  const [preview, setPreview] = React.useState(null);
  const [mapping, setMapping] = React.useState({});
  const [duplicateMode, setDuplicateMode] = React.useState('SKIP');
  const [loadingPreview, setLoadingPreview] = React.useState(false);
  const [importing, setImporting] = React.useState(false);
  const [result, setResult] = React.useState(null);

  React.useEffect(() => {
    if (!open) return;
    setFile(null);
    setPreview(null);
    setMapping({});
    setDuplicateMode('SKIP');
    setResult(null);
  }, [open]);

  if (!open) return null;

  const runPreview = async (targetFile, customMap = {}) => {
    if (!targetFile) return;
    setLoadingPreview(true);
    setResult(null);
    try {
      const res = await previewInboxCsvImport(targetFile, customMap);
      setPreview(res);
      setMapping(res.mapping || {});
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to parse CSV file');
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleFileChange = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    runPreview(f, {});
  };

  const handleCommit = async () => {
    if (!preview?.rows?.length) return;
    setImporting(true);
    try {
      const summary = await commitInboxCsvImport({
        rows: preview.rows,
        duplicateMode,
      });
      setResult(summary);
      toast.success(`Imported ${summary.imported} contacts`);
      onImported?.();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'CSV import failed');
    } finally {
      setImporting(false);
    }
  };

  const downloadInvalidCsv = () => {
    const invalid = result?.invalidRows?.length
      ? result.invalidRows
      : (preview?.rows || []).filter((r) => r.status === 'INVALID');
    if (!invalid.length) return;
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = ['Row,Name,Mobile,CountryCode,Email,CompanyName,Error'];
    for (const r of invalid) {
      lines.push(
        [
          r.rowNumber,
          esc(r.data?.name),
          esc(r.data?.mobile),
          esc(r.data?.countryCode),
          esc(r.data?.email),
          esc(r.data?.companyName),
          esc(r.error),
        ].join(','),
      );
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'whatsapp-invalid-contacts.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const mappingFields = [
    { key: 'name', label: 'Name' },
    { key: 'mobile', label: 'Mobile Number *' },
    { key: 'countryCode', label: 'Country Code' },
    { key: 'email', label: 'Email' },
    { key: 'companyName', label: 'Company Name' },
    { key: 'tags', label: 'Tags' },
    { key: 'whatsappOptIn', label: 'Opt-in Status' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h3 className="text-sm font-bold text-slate-900">Import WhatsApp Contacts (CSV)</h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="size-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-center space-y-2">
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-[#16A34A] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-[#15803D]"
            />
            <p className="text-[11px] text-slate-500">
              Supports Name, Mobile Number, Country Code, Email, Company Name, Tags, WhatsApp Opt-in Status (up to 100 rows per file).
            </p>
          </div>

          {loadingPreview && (
            <div className="py-4 text-center text-xs text-slate-500">Parsing and validating CSV...</div>
          )}

          {preview && !result && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                  <div className="text-[10px] text-slate-500 font-semibold">TOTAL ROWS</div>
                  <div className="text-base font-bold text-slate-900">{preview.totalRows}</div>
                </div>
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5">
                  <div className="text-[10px] text-emerald-700 font-semibold">VALID</div>
                  <div className="text-base font-bold text-emerald-700">{preview.validCount}</div>
                </div>
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5">
                  <div className="text-[10px] text-amber-700 font-semibold">DUPLICATE</div>
                  <div className="text-base font-bold text-amber-700">{preview.duplicateCount}</div>
                </div>
                <div className="rounded-lg border border-rose-200 bg-rose-50 p-2.5">
                  <div className="text-[10px] text-rose-700 font-semibold">INVALID</div>
                  <div className="text-base font-bold text-rose-700">{preview.invalidCount}</div>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">Column Mapping</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    onClick={() => runPreview(file, mapping)}
                  >
                    Apply Mapping
                  </Button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {mappingFields.map((f) => (
                    <div key={f.key}>
                      <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">{f.label}</label>
                      <select
                        value={mapping[f.key] || ''}
                        onChange={(e) => setMapping((m) => ({ ...m, [f.key]: e.target.value }))}
                        className="w-full h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs"
                      >
                        <option value="">-- Ignore --</option>
                        {(preview.headers || []).map((h) => (
                          <option key={h} value={h}>{h}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                <span className="text-xs font-semibold text-slate-700">When duplicate mobile is found:</span>
                <div className="flex items-center gap-4 text-xs">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="dupMode"
                      checked={duplicateMode === 'SKIP'}
                      onChange={() => setDuplicateMode('SKIP')}
                    />
                    Skip Duplicates
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="dupMode"
                      checked={duplicateMode === 'UPDATE'}
                      onChange={() => setDuplicateMode('UPDATE')}
                    />
                    Update Existing Contacts
                  </label>
                </div>
              </div>

              <div className="max-h-56 overflow-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[10px] uppercase text-slate-500 sticky top-0">
                    <tr>
                      <th className="px-2.5 py-2">#</th>
                      <th className="px-2.5 py-2">Name</th>
                      <th className="px-2.5 py-2">Mobile</th>
                      <th className="px-2.5 py-2">Company</th>
                      <th className="px-2.5 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(preview.rows || []).slice(0, 50).map((r) => (
                      <tr key={r.rowNumber}>
                        <td className="px-2.5 py-1.5 text-slate-400">{r.rowNumber}</td>
                        <td className="px-2.5 py-1.5 font-medium text-slate-800">{r.data?.name || '—'}</td>
                        <td className="px-2.5 py-1.5 font-mono text-slate-700">{r.data?.mobile || '—'}</td>
                        <td className="px-2.5 py-1.5 text-slate-600">{r.data?.companyName || '—'}</td>
                        <td className="px-2.5 py-1.5">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              r.status === 'VALID'
                                ? 'bg-emerald-50 text-emerald-700'
                                : r.status === 'DUPLICATE'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {r.status}
                            {r.error ? `: ${r.error}` : ''}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {result && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-800">
                <CheckCircle2 className="size-4" />
                Import Completed
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="rounded-lg bg-white p-2 border border-emerald-100">
                  <div className="text-slate-500">Imported</div>
                  <div className="text-base font-bold text-emerald-700">{result.imported}</div>
                </div>
                <div className="rounded-lg bg-white p-2 border border-emerald-100">
                  <div className="text-slate-500">Updated</div>
                  <div className="text-base font-bold text-blue-700">{result.updated}</div>
                </div>
                <div className="rounded-lg bg-white p-2 border border-emerald-100">
                  <div className="text-slate-500">Skipped</div>
                  <div className="text-base font-bold text-amber-700">{result.skipped}</div>
                </div>
                <div className="rounded-lg bg-white p-2 border border-emerald-100">
                  <div className="text-slate-500">Failed / Invalid</div>
                  <div className="text-base font-bold text-rose-700">{result.failed}</div>
                </div>
              </div>
              {result.invalidRows?.length > 0 && (
                <Button type="button" size="sm" variant="outline" onClick={downloadInvalidCsv}>
                  <Download className="size-3.5 mr-1.5" />
                  Download Invalid Rows CSV ({result.invalidRows.length})
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3">
          <div>
            {preview?.invalidCount > 0 && !result && (
              <Button type="button" size="sm" variant="outline" onClick={downloadInvalidCsv}>
                <Download className="size-3.5 mr-1.5" />
                Download Invalid CSV
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              {result ? 'Done' : 'Cancel'}
            </Button>
            {preview && !result && (
              <Button
                type="button"
                size="sm"
                disabled={importing || (preview.validCount === 0 && preview.duplicateCount === 0)}
                onClick={handleCommit}
                className="bg-[#16A34A] hover:bg-[#15803D] text-white"
              >
                {importing ? 'Importing...' : `Import ${preview.validCount + (duplicateMode === 'UPDATE' ? preview.duplicateCount : 0)} Contacts`}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function WhatsAppContactDirectory({
  employees = [],
  onStartChat,
  onOpenAddContact,
  onOpenImportCsv,
  refreshKey = 0,
}) {
  const [tab, setTab] = React.useState('ALL');
  const [search, setSearch] = React.useState('');
  const [sourceFilter, setSourceFilter] = React.useState('');
  const [stageFilter, setStageFilter] = React.useState('');
  const [employeeFilter, setEmployeeFilter] = React.useState('');
  const [tagFilter, setTagFilter] = React.useState('');
  const [page, setPage] = React.useState(1);

  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [items, setItems] = React.useState([]);
  const [meta, setMeta] = React.useState({ total: 0, totalPages: 1, counts: {} });

  const [editingContact, setEditingContact] = React.useState(null);
  const [deletingContact, setDeletingContact] = React.useState(null);
  const [deletingBusy, setDeletingBusy] = React.useState(false);

  const loadDirectory = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await listInboxContacts({
        tab,
        search: search || undefined,
        source: sourceFilter || undefined,
        stage: stageFilter || undefined,
        assignedEmployeeId: employeeFilter || undefined,
        tag: tagFilter || undefined,
        page,
        limit: 25,
      });
      setItems(Array.isArray(res?.data) ? res.data : []);
      setMeta(res?.meta || { total: 0, totalPages: 1, counts: {} });
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || 'Failed to load contacts directory';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [tab, search, sourceFilter, stageFilter, employeeFilter, tagFilter, page]);

  React.useEffect(() => {
    if (refreshKey > 0) {
      setPage(1);
    }
  }, [refreshKey]);

  React.useEffect(() => {
    const t = setTimeout(() => loadDirectory(), 200);
    return () => clearTimeout(t);
  }, [loadDirectory, refreshKey]);

  const handleDelete = (item) => {
    if (!item?.contactId) return;
    setDeletingContact(item);
  };

  const confirmDelete = async () => {
    if (!deletingContact?.contactId || deletingBusy) return;
    setDeletingBusy(true);
    try {
      await deleteInboxContact(deletingContact.contactId);
      toast.success('Contact deleted');
      setDeletingContact(null);
      loadDirectory();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not delete contact');
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      {/* Toolbar & Tabs */}
      <div className="border-b border-slate-200 p-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {DIRECTORY_TABS.map((t) => {
              const count = meta?.counts?.[t.countKey];
              const active = tab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => {
                    if (t.key === tab) return;
                    setItems([]);
                    setError('');
                    setTab(t.key);
                    setPage(1);
                    if (['WON_CUSTOMERS', 'IMPORTED'].includes(t.key)) {
                      setStageFilter('');
                    }
                  }}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#16A34A] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <span>{t.label}</span>
                  {typeof count === 'number' && (
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                        active ? 'bg-white/20 text-white' : 'bg-white text-slate-600'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <Button type="button" size="sm" variant="outline" onClick={loadDirectory}>
              <RefreshCw className="size-3.5 mr-1" />
              Refresh
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={onOpenImportCsv}>
              <Upload className="size-3.5 mr-1.5" />
              Import CSV
            </Button>
            <Button
              type="button"
              size="sm"
              className="bg-[#16A34A] hover:bg-[#15803D] text-white"
              onClick={onOpenAddContact}
            >
              <Plus className="size-3.5 mr-1.5" />
              Add Contact
            </Button>
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
          <div className="relative lg:col-span-2">
            <Search className="size-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, mobile number, company..."
              className="pl-8 h-8 text-xs"
            />
          </div>
          <Input
            value={sourceFilter}
            onChange={(e) => {
              setSourceFilter(e.target.value);
              setPage(1);
            }}
            placeholder="Filter by source (e.g. DATA_CAPTURE)"
            className="h-8 text-xs"
          />
          <Input
            value={stageFilter}
            onChange={(e) => {
              setStageFilter(e.target.value);
              setPage(1);
            }}
            placeholder="Filter by lead stage (e.g. Hot)"
            className="h-8 text-xs"
          />
          <div className="flex items-center gap-2">
            <select
              value={employeeFilter}
              onChange={(e) => {
                setEmployeeFilter(e.target.value);
                setPage(1);
              }}
              className="w-full h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700"
            >
              <option value="">All Employees</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {`${emp.firstName || ''} ${emp.lastName || ''}`.trim() || emp.email}
                </option>
              ))}
            </select>
            <Input
              value={tagFilter}
              onChange={(e) => {
                setTagFilter(e.target.value);
                setPage(1);
              }}
              placeholder="Tag"
              className="h-8 text-xs w-28"
            />
          </div>
        </div>
      </div>

      {/* Directory Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[11px] font-semibold uppercase text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-4 py-2.5">Contact</th>
              <th className="px-4 py-2.5">Mobile Number</th>
              <th className="px-4 py-2.5">CRM / Stage</th>
              <th className="px-4 py-2.5">Source</th>
              <th className="px-4 py-2.5">Assigned</th>
              <th className="px-4 py-2.5">Tags</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                  Loading contacts...
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center space-y-2">
                  <AlertCircle className="size-6 mx-auto text-rose-500" />
                  <div className="text-xs font-semibold text-slate-800">Failed to load contacts</div>
                  <div className="text-[11px] text-rose-600">{error}</div>
                  <Button type="button" size="sm" variant="outline" onClick={loadDirectory}>
                    Retry
                  </Button>
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                  <Users className="size-6 mx-auto mb-2 opacity-40" />
                  No contacts found matching the current filters.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.key} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2.5">
                    <div className="font-semibold text-slate-900">{item.name || 'Unnamed Contact'}</div>
                    <div className="text-[11px] text-slate-500">
                      {[item.companyName, item.email].filter(Boolean).join(' • ') || '—'}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 font-mono font-medium text-slate-800 whitespace-nowrap">
                    {item.phone || '—'}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      {item.customerId && (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          Won Customer {item.planName ? `• ${item.planName}` : ''}
                        </span>
                      )}
                      {item.leadId && (
                        <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                          Lead{item.leadStage ? `: ${item.leadStage}` : ''}
                        </span>
                      )}
                      {!item.customerId && !item.leadId && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                          WhatsApp Contact
                        </span>
                      )}
                      {item.whatsappOptIn ? (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                          Opted In
                        </span>
                      ) : (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                          Not Opted In
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">{item.source || '—'}</td>
                  <td className="px-4 py-2.5 text-slate-600">{item.assignedEmployeeName || 'Unassigned'}</td>
                  <td className="px-4 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      {(item.tags || []).slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-700"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        className="h-7 px-2.5 text-xs bg-[#16A34A] hover:bg-[#15803D] text-white"
                        onClick={() => onStartChat?.(item)}
                      >
                        <MessageSquare className="size-3 mr-1" />
                        Chat
                      </Button>
                      {item.contactId && (
                        <>
                          <button
                            type="button"
                            onClick={() => setEditingContact(item)}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                            title="Edit Contact"
                          >
                            <Pencil className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            className="p-1.5 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50"
                            title="Delete Contact"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between border-t border-slate-200 px-4 py-2.5 text-xs text-slate-600">
        <span>
          Showing {items.length} of {meta.total || 0} contacts
        </span>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="h-7 text-xs"
          >
            Previous
          </Button>
          <span className="font-medium">
            Page {page} of {meta.totalPages || 1}
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={page >= (meta.totalPages || 1)}
            onClick={() => setPage((p) => p + 1)}
            className="h-7 text-xs"
          >
            Next
          </Button>
        </div>
      </div>

      <WhatsAppContactModal
        open={Boolean(editingContact)}
        initialContact={editingContact}
        employees={employees}
        onClose={() => setEditingContact(null)}
        onSaved={loadDirectory}
      />

      <WhatsAppDeleteContactDialog
        open={Boolean(deletingContact)}
        contact={deletingContact}
        deleting={deletingBusy}
        onCancel={() => !deletingBusy && setDeletingContact(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
