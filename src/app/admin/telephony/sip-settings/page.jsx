'use client';

import * as React from 'react';
import { CheckCircle2, Lock, ServerCog } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Label } from '@/components/common/Label';
import { toast } from '@/hooks/use-toast';
import { createSipTrunk, listSipTrunks, telephonyError, testSipTrunk, updateSipTrunk } from '@/modules/telephony/telephony-api';

export default function SipSettingsPage() {
  const [trunks, setTrunks] = React.useState([]);
  const [form, setForm] = React.useState({
    providerName: '',
    sipServer: '',
    sipPort: '5060',
    transport: 'UDP',
    authMode: 'REGISTRATION',
    sipUsername: '',
    sipPassword: '',
    authorizedIps: '',
    businessNumber: '',
    callerId: '',
    maxConcurrentChannels: '10',
  });
  const [editingId, setEditingId] = React.useState(null);

  const load = React.useCallback(async () => {
    try {
      const list = await listSipTrunks();
      setTrunks(Array.isArray(list) ? list : []);
    } catch (err) {
      toast.error(telephonyError(err));
    }
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const handleSave = async () => {
    try {
      if (editingId) {
        await updateSipTrunk(editingId, form);
        toast.success('SIP trunk updated (password encrypted at rest).');
      } else {
        await createSipTrunk(form);
        toast.success('SIP trunk configured.');
      }
      setEditingId(null);
      setForm({ ...form, sipPassword: '' });
      load();
    } catch (err) {
      toast.error(telephonyError(err));
    }
  };

  const handleTest = async (id) => {
    try {
      const res = await testSipTrunk(id);
      toast.success(res?.message || 'Connection test completed.');
      load();
    } catch (err) {
      toast.error(telephonyError(err));
    }
  };

  return (
    <div className="space-y-5 p-4 md:p-6">
      <div className="flex items-center gap-3 rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
        <div className="flex size-11 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A]"><ServerCog className="size-5" /></div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">SIP &amp; PBX Settings</h1>
          <p className="text-sm text-slate-500">Configure Indian telecom SIP trunk credentials (encrypted AES-256-GCM on backend; never exposed).</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-6 space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900">{editingId ? 'Edit SIP Trunk' : 'Add SIP Trunk'}</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div><Label className="text-xs">Provider Name *</Label><Input value={form.providerName} onChange={(e) => setForm({ ...form, providerName: e.target.value })} placeholder="e.g. Tata Tele / Airtel" className="rounded-xl" /></div>
            <div><Label className="text-xs">SIP Server *</Label><Input value={form.sipServer} onChange={(e) => setForm({ ...form, sipServer: e.target.value })} placeholder="sip.provider.in" className="rounded-xl" /></div>
            <div><Label className="text-xs">Port</Label><Input value={form.sipPort} onChange={(e) => setForm({ ...form, sipPort: e.target.value })} className="rounded-xl" /></div>
            <div>
              <Label className="text-xs">Transport</Label>
              <select value={form.transport} onChange={(e) => setForm({ ...form, transport: e.target.value })} className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm">
                <option value="UDP">UDP</option>
                <option value="TCP">TCP</option>
                <option value="TLS">TLS (Recommended)</option>
              </select>
            </div>
            <div><Label className="text-xs">Business Number (DID) *</Label><Input value={form.businessNumber} onChange={(e) => setForm({ ...form, businessNumber: e.target.value })} placeholder="+91..." className="rounded-xl" /></div>
            <div><Label className="text-xs">Caller ID</Label><Input value={form.callerId} onChange={(e) => setForm({ ...form, callerId: e.target.value })} className="rounded-xl" /></div>
            <div><Label className="text-xs">SIP Username</Label><Input value={form.sipUsername} onChange={(e) => setForm({ ...form, sipUsername: e.target.value })} className="rounded-xl" /></div>
            <div><Label className="text-xs">SIP Password {editingId ? '(leave blank to keep)' : ''}</Label><Input type="password" value={form.sipPassword} onChange={(e) => setForm({ ...form, sipPassword: e.target.value })} className="rounded-xl" /></div>
            <div><Label className="text-xs">Authorized IPs (comma-separated)</Label><Input value={form.authorizedIps} onChange={(e) => setForm({ ...form, authorizedIps: e.target.value })} className="rounded-xl" /></div>
            <div><Label className="text-xs">Max Concurrent Channels</Label><Input type="number" value={form.maxConcurrentChannels} onChange={(e) => setForm({ ...form, maxConcurrentChannels: e.target.value })} className="rounded-xl" /></div>
          </div>
          <Button type="button" onClick={handleSave} className="rounded-xl bg-[#16A34A] text-white"><Lock className="mr-1.5 size-4" /> Save Encrypted Trunk</Button>
        </div>

        <div className="lg:col-span-6 space-y-3">
          {trunks.map((t) => (
            <div key={t.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold text-slate-900">{t.providerName}</div>
                  <div className="text-xs text-slate-500">{t.sipServer}:{t.sipPort} ({t.transport}) · DID: {t.businessNumber}</div>
                  <div className="mt-1 text-xs font-semibold text-slate-700">Status: {t.registrationStatus}</div>
                  {t.lastError ? <div className="mt-1 text-xs text-amber-700">{t.lastError}</div> : null}
                </div>
                <Button type="button" variant="outline" onClick={() => handleTest(t.id)} className="h-8 rounded-lg text-xs">
                  <CheckCircle2 className="mr-1 size-3.5 text-[#16A34A]" /> Test Connection
                </Button>
              </div>
            </div>
          ))}
          {trunks.length === 0 ? <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-400">No SIP trunks configured.</div> : null}
        </div>
      </div>
    </div>
  );
}
