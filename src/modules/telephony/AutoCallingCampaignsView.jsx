'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  FileSpreadsheet,
  Pause,
  PhoneCall,
  Play,
  Plus,
  RefreshCw,
  Search,
  Square,
  Trash2,
  Users,
} from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import {
  addCampaignCrmContacts,
  confirmCampaignImport,
  controlCallCampaign,
  deleteCallCampaign,
  getCampaignContacts,
  getCampaignStats,
  listCallCampaigns,
  previewCampaignImport,
  sendCampaignTestCall,
  telephonyError,
} from './telephony-api';
import { loadCustomers, loadLeads } from '@/modules/crm/crm-api';

export default function AutoCallingCampaignsView({
  campaignType = '',
  title = 'Campaign Management',
  subtitle = 'Manage automated IVR and agent dialer campaigns powered by Asterisk PBX.',
}) {
  const [rows, setRows] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState('');
  const [status, setStatus] = React.useState('');

  // Selected campaign detail drawer/modal
  const [activeCamp, setActiveCamp] = React.useState(null);
  const [stats, setStats] = React.useState(null);
  const [contacts, setContacts] = React.useState([]);
  const [confirmCtrl, setConfirmCtrl] = React.useState(null); // { camp, action }

  // Import Excel/CSV state
  const [importJob, setImportJob] = React.useState(null);
  const [importConsent, setImportConsent] = React.useState(false);

  // CRM Leads/Customers picker state
  const [crmModalOpen, setCrmModalOpen] = React.useState(false);
  const [crmLeads, setCrmLeads] = React.useState([]);
  const [crmCustomers, setCrmCustomers] = React.useState([]);
  const [selectedLeadIds, setSelectedLeadIds] = React.useState([]);
  const [selectedCustomerIds, setSelectedCustomerIds] = React.useState([]);
  const [crmConsent, setCrmConsent] = React.useState(false);

  // Test call state
  const [testNumber, setTestNumber] = React.useState('');

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await listCallCampaigns({
        campaignType: campaignType || undefined,
        status: status || undefined,
        search: search || undefined,
      });
      setRows(Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : []);
    } catch (err) {
      toast.error(telephonyError(err));
    } finally {
      setLoading(false);
    }
  }, [campaignType, status, search]);

  React.useEffect(() => { load(); }, [load]);

  const openDetail = async (camp) => {
    setActiveCamp(camp);
    setImportJob(null);
    try {
      const [st, cts] = await Promise.all([
        getCampaignStats(camp.id),
        getCampaignContacts(camp.id),
      ]);
      setStats(st);
      setContacts(Array.isArray(cts?.data) ? cts.data : []);
    } catch (err) {
      toast.error(telephonyError(err));
    }
  };

  const handleControl = async () => {
    if (!confirmCtrl) return;
    try {
      await controlCallCampaign(confirmCtrl.camp.id, confirmCtrl.action);
      toast.success(`Campaign ${confirmCtrl.action}ed.`);
      setConfirmCtrl(null);
      load();
      if (activeCamp?.id === confirmCtrl.camp.id) openDetail(confirmCtrl.camp);
    } catch (err) {
      toast.error(telephonyError(err));
    }
  };

  const handleFileImportPreview = async (file) => {
    if (!file || !activeCamp) return;
    try {
      const job = await previewCampaignImport(activeCamp.id, file);
      setImportJob(job);
      toast.success(`Parsed ${job.totalRows} rows (${job.validRows} valid).`);
    } catch (err) {
      toast.error(telephonyError(err));
    }
  };

  const handleConfirmImport = async () => {
    if (!activeCamp || !importJob) return;
    try {
      const res = await confirmCampaignImport(activeCamp.id, importJob.id, importConsent);
      toast.success(`Imported ${res.importedCount} contacts.`);
      setImportJob(null);
      openDetail(activeCamp);
    } catch (err) {
      toast.error(telephonyError(err));
    }
  };

  const openCrmPicker = async () => {
    setCrmModalOpen(true);
    try {
      const [ls, cs] = await Promise.all([loadLeads({ limit: 50 }), loadCustomers({ limit: 50 })]);
      setCrmLeads(Array.isArray(ls?.data) ? ls.data : Array.isArray(ls) ? ls : []);
      setCrmCustomers(Array.isArray(cs?.data) ? cs.data : Array.isArray(cs) ? cs : []);
    } catch {
      setCrmLeads([]);
      setCrmCustomers([]);
    }
  };

  const handleAddCrmContacts = async () => {
    if (!activeCamp) return;
    try {
      const res = await addCampaignCrmContacts(activeCamp.id, {
        leadIds: selectedLeadIds,
        customerIds: selectedCustomerIds,
        consentConfirmed: crmConsent,
      });
      toast.success(`Added ${res.addedCount} CRM contacts.`);
      setCrmModalOpen(false);
      setSelectedLeadIds([]);
      setSelectedCustomerIds([]);
      openDetail(activeCamp);
    } catch (err) {
      toast.error(telephonyError(err));
    }
  };

  return (
    <div className="space-y-5 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-slate-900">{title}</h1>
          <p className="text-sm text-slate-500">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/admin/telephony/auto-calling/create">
            <Button type="button" className="h-10 rounded-xl bg-[#16A34A] px-4 text-sm font-semibold text-white hover:bg-[#15803D]">
              <Plus className="mr-1.5 size-4" /> Create Campaign
            </Button>
          </Link>
          <Button type="button" variant="outline" onClick={load} disabled={loading} className="h-10 rounded-xl">
            <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search campaigns..." className="h-10 rounded-xl pl-9" />
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm">
          <option value="">All Statuses</option>
          {['DRAFT', 'SCHEDULED', 'RUNNING', 'PAUSED', 'COMPLETED', 'STOPPED'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-12 text-center text-sm text-slate-500">Loading campaigns...</div>
        ) : rows.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">No calling campaigns found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-emerald-50/60 text-xs font-bold uppercase text-slate-600">
                  <th className="px-4 py-3">Campaign</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3">Contacts</th>
                  <th className="px-4 py-3">Concurrency / Rate</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((c) => (
                  <tr key={c.id} className="hover:bg-emerald-50/30">
                    <td className="px-4 py-3">
                      <button type="button" onClick={() => openDetail(c)} className="font-semibold text-[#15803D] hover:underline">
                        {c.name}
                      </button>
                      <div className="text-xs text-slate-500">{c.description || '—'}</div>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold">{c.campaignType} {c.dialingStrategy ? `(${c.dialingStrategy})` : ''}</td>
                    <td className="px-4 py-3 text-xs">{c._count?.recipients ?? 0}</td>
                    <td className="px-4 py-3 text-xs">{c.maxConcurrentCalls} concurrent · {c.callsPerMinute}/min</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-bold">{c.status}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {c.status === 'DRAFT' || c.status === 'PAUSED' ? (
                          <Button type="button" variant="outline" onClick={() => setConfirmCtrl({ camp: c, action: c.status === 'PAUSED' ? 'resume' : 'start' })} className="h-8 rounded-lg border-emerald-200 bg-emerald-50 px-2.5 text-xs text-[#15803D]">
                            <Play className="mr-1 size-3.5" /> {c.status === 'PAUSED' ? 'Resume' : 'Start'}
                          </Button>
                        ) : null}
                        {c.status === 'RUNNING' ? (
                          <Button type="button" variant="outline" onClick={() => setConfirmCtrl({ camp: c, action: 'pause' })} className="h-8 rounded-lg px-2.5 text-xs">
                            <Pause className="mr-1 size-3.5" /> Pause
                          </Button>
                        ) : null}
                        {c.status === 'RUNNING' || c.status === 'PAUSED' ? (
                          <Button type="button" variant="outline" onClick={() => setConfirmCtrl({ camp: c, action: 'stop' })} className="h-8 rounded-lg border-rose-200 text-rose-600 px-2.5 text-xs">
                            <Square className="mr-1 size-3.5" /> Stop
                          </Button>
                        ) : null}
                        <Button type="button" variant="outline" onClick={() => openDetail(c)} className="h-8 rounded-lg px-2.5 text-xs">Manage</Button>
                        {c.status !== 'RUNNING' ? (
                          <button type="button" onClick={() => deleteCallCampaign(c.id).then(() => { toast.success('Deleted'); load(); })} className="p-1.5 text-rose-500">
                            <Trash2 className="size-4" />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Campaign Detail & Import Modal */}
      <Dialog open={Boolean(activeCamp)} onOpenChange={(o) => !o && setActiveCamp(null)}>
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto rounded-2xl bg-white p-6">
          <DialogTitle className="text-lg font-bold text-slate-900">{activeCamp?.name} ({activeCamp?.campaignType})</DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            Status: <b>{activeCamp?.status}</b> · Consent Verified: <b>{activeCamp?.consentVerified ? 'Yes' : 'No'}</b> · DLT Voice Approved: <b>{activeCamp?.dltVoiceApproved ? 'Yes' : 'No'}</b>
          </DialogDescription>

          {stats?.counts ? (
            <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5">
              {[
                ['Total', stats.counts.totalContacts],
                ['Pending', stats.counts.pendingCalls],
                ['Answered', stats.counts.answeredCalls],
                ['Callbacks', stats.counts.callbackRequests],
                ['Opted Out', stats.counts.optedOut],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-center">
                  <div className="text-[11px] font-semibold text-slate-500">{k}</div>
                  <div className="text-lg font-bold text-slate-900">{v}</div>
                </div>
              ))}
            </div>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={openCrmPicker} className="h-9 rounded-xl text-xs font-semibold">
              <Users className="mr-1.5 size-3.5 text-[#16A34A]" /> Add CRM Leads / Customers
            </Button>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50">
              <FileSpreadsheet className="size-3.5 text-[#16A34A]" /> Import Excel / CSV
              <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => handleFileImportPreview(e.target.files?.[0])} />
            </label>
            <div className="ml-auto flex items-center gap-2">
              <Input value={testNumber} onChange={(e) => setTestNumber(e.target.value)} placeholder="Authorized test number" className="h-9 w-44 rounded-xl text-xs" />
              <Button
                type="button"
                variant="outline"
                onClick={() => sendCampaignTestCall(activeCamp.id, testNumber).then(() => toast.success('Test call originated.')).catch((e) => toast.error(telephonyError(e)))}
                className="h-9 rounded-xl text-xs font-semibold"
              >
                <PhoneCall className="mr-1 size-3.5" /> Test Call
              </Button>
            </div>
          </div>

          {importJob ? (
            <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 text-xs space-y-2">
              <div className="font-bold text-slate-900">Import Preview: {importJob.filename}</div>
              <div>Total: {importJob.totalRows} · Valid: <b className="text-emerald-700">{importJob.validRows}</b> · Duplicates: {importJob.duplicateRows} · Rejected: <b className="text-rose-700">{importJob.rejectedRows}</b></div>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={importConsent} onChange={(e) => setImportConsent(e.target.checked)} className="size-4 accent-[#16A34A]" />
                Confirm customer consent has been obtained for imported records
              </label>
              <Button type="button" onClick={handleConfirmImport} className="h-8 rounded-lg bg-[#16A34A] px-3 text-xs text-white">Confirm Import ({importJob.validRows})</Button>
            </div>
          ) : null}

          <div className="mt-4 max-h-60 overflow-y-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 font-bold text-slate-600">
                <tr><th className="p-2.5">Name</th><th className="p-2.5">Phone</th><th className="p-2.5">Source</th><th className="p-2.5">Status</th><th className="p-2.5">Attempts</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {contacts.map((ct) => (
                  <tr key={ct.id}>
                    <td className="p-2.5 font-medium">{ct.name || '—'}</td>
                    <td className="p-2.5 font-mono">{ct.phone}</td>
                    <td className="p-2.5">{ct.source}</td>
                    <td className="p-2.5 font-semibold">{ct.status}</td>
                    <td className="p-2.5">{ct.attempts}</td>
                  </tr>
                ))}
                {contacts.length === 0 ? <tr><td colSpan={5} className="p-6 text-center text-slate-400">No contacts added yet.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </DialogContent>
      </Dialog>

      {/* CRM Contacts Picker */}
      <Dialog open={crmModalOpen} onOpenChange={setCrmModalOpen}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto rounded-2xl bg-white p-6">
          <DialogTitle className="text-base font-bold">Select CRM Leads &amp; Customers</DialogTitle>
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <h4 className="mb-1 text-xs font-bold text-slate-600">CRM Leads ({crmLeads.length})</h4>
              <div className="max-h-52 space-y-1 overflow-y-auto rounded-xl border p-2 text-xs">
                {crmLeads.map((l) => (
                  <label key={l.id} className="flex items-center justify-between gap-2 rounded p-1 hover:bg-emerald-50">
                    <span className="truncate">{l.firstName} {l.lastName} ({l.phone || 'no phone'})</span>
                    <input type="checkbox" checked={selectedLeadIds.includes(l.id)} onChange={(e) => setSelectedLeadIds((p) => e.target.checked ? [...p, l.id] : p.filter((x) => x !== l.id))} />
                  </label>
                ))}
              </div>
            </div>
            <div>
              <h4 className="mb-1 text-xs font-bold text-slate-600">CRM Customers ({crmCustomers.length})</h4>
              <div className="max-h-52 space-y-1 overflow-y-auto rounded-xl border p-2 text-xs">
                {crmCustomers.map((c) => (
                  <label key={c.id} className="flex items-center justify-between gap-2 rounded p-1 hover:bg-emerald-50">
                    <span className="truncate">{c.name} ({c.phone || 'no phone'})</span>
                    <input type="checkbox" checked={selectedCustomerIds.includes(c.id)} onChange={(e) => setSelectedCustomerIds((p) => e.target.checked ? [...p, c.id] : p.filter((x) => x !== c.id))} />
                  </label>
                ))}
              </div>
            </div>
          </div>
          <label className="mt-3 flex items-center gap-2 text-xs">
            <input type="checkbox" checked={crmConsent} onChange={(e) => setCrmConsent(e.target.checked)} className="size-4 accent-[#16A34A]" />
            Confirm calling consent for selected CRM records
          </label>
          <div className="mt-4 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCrmModalOpen(false)}>Cancel</Button>
            <Button type="button" onClick={handleAddCrmContacts} className="bg-[#16A34A] text-white">Add Selected</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Start / Stop Confirmation */}
      <Dialog open={Boolean(confirmCtrl)} onOpenChange={(o) => !o && setConfirmCtrl(null)}>
        <DialogContent className="max-w-md rounded-2xl bg-white p-6">
          <DialogTitle className="text-base font-bold">Confirm Campaign {confirmCtrl?.action?.toUpperCase()}</DialogTitle>
          <DialogDescription className="text-sm text-slate-600">
            Are you sure you want to <b>{confirmCtrl?.action}</b> campaign <b>{confirmCtrl?.camp?.name}</b>?
          </DialogDescription>
          <div className="mt-4 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setConfirmCtrl(null)}>Cancel</Button>
            <Button type="button" onClick={handleControl} className="bg-[#16A34A] text-white">Confirm</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
