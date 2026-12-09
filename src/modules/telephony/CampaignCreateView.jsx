'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { PhoneOutgoing, Save } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Label } from '@/components/common/Label';
import { toast } from '@/hooks/use-toast';
import { createCallCampaign, listCallQueues, listIvrFlows, listSipTrunks, telephonyError } from './telephony-api';

export default function CampaignCreateView() {
  const router = useRouter();
  const [trunks, setTrunks] = React.useState([]);
  const [queues, setQueues] = React.useState([]);
  const [flows, setFlows] = React.useState([]);
  const [saving, setSaving] = React.useState(false);

  const [form, setForm] = React.useState({
    name: '',
    description: '',
    campaignType: 'AUTO_IVR',
    dialingStrategy: 'PROGRESSIVE',
    language: 'en-IN',
    sipTrunkId: '',
    ivrFlowId: '',
    queueId: '',
    callerId: '',
    audioPromptText: 'Welcome to Quik Boom Marketing Agency. Press 1 for Sales, 2 for Support, 3 for Callback, 9 to opt out.',
    collectDtmf: true,
    maxConcurrentCalls: '3',
    callsPerMinute: '10',
    dailyLimit: '200',
    retryIntervalMinutes: '15',
    maxAttemptsPerContact: '2',
    consentVerified: false,
    dltVoiceApproved: false,
  });

  React.useEffect(() => {
    Promise.all([
      listSipTrunks().catch(() => []),
      listCallQueues().catch(() => []),
      listIvrFlows().catch(() => []),
    ]).then(([t, q, f]) => {
      setTrunks(Array.isArray(t) ? t : []);
      setQueues(Array.isArray(q) ? q : []);
      setFlows(Array.isArray(f) ? f : []);
    });
  }, []);

  const handleSave = async () => {
    if (!form.name.trim()) {
      toast.error('Campaign name is required.');
      return;
    }
    setSaving(true);
    try {
      await createCallCampaign({
        ...form,
        sipTrunkId: form.sipTrunkId ? Number(form.sipTrunkId) : null,
        ivrFlowId: form.ivrFlowId ? Number(form.ivrFlowId) : null,
        queueId: form.queueId ? Number(form.queueId) : null,
        maxConcurrentCalls: Number(form.maxConcurrentCalls),
        callsPerMinute: Number(form.callsPerMinute),
        dailyLimit: Number(form.dailyLimit),
        retryIntervalMinutes: Number(form.retryIntervalMinutes),
        maxAttemptsPerContact: Number(form.maxAttemptsPerContact),
      });
      toast.success('Campaign draft saved.');
      router.push('/admin/telephony/auto-calling/campaigns');
    } catch (err) {
      toast.error(telephonyError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 p-4 md:p-6">
      <div className="flex items-center gap-3 rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
        <div className="flex size-11 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A]"><PhoneOutgoing className="size-5" /></div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Create Automatic Calling Campaign</h1>
          <p className="text-sm text-slate-500">Configure Auto IVR or Auto Agent Dialer with Asterisk PBX and TRAI/DLT compliance.</p>
        </div>
      </div>

      <div className="max-w-3xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div><Label className="text-xs">Campaign Name *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Q1 Renewal Follow-up" className="rounded-xl" /></div>
          <div>
            <Label className="text-xs">Calling Mode</Label>
            <select value={form.campaignType} onChange={(e) => setForm({ ...form, campaignType: e.target.value })} className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm">
              <option value="AUTO_IVR">Mode A: Automatic IVR Calling</option>
              <option value="AUTO_DIALER">Mode B: Automatic Agent Dialer</option>
            </select>
          </div>
          {form.campaignType === 'AUTO_DIALER' ? (
            <div>
              <Label className="text-xs">Dialing Strategy</Label>
              <select value={form.dialingStrategy} onChange={(e) => setForm({ ...form, dialingStrategy: e.target.value })} className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm">
                <option value="PREVIEW">Preview Dialing</option>
                <option value="PROGRESSIVE">Progressive Dialing</option>
                <option value="POWER">Power Dialing</option>
              </select>
            </div>
          ) : null}
          <div>
            <Label className="text-xs">SIP Trunk</Label>
            <select value={form.sipTrunkId} onChange={(e) => setForm({ ...form, sipTrunkId: e.target.value })} className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm">
              <option value="">Default Active Trunk</option>
              {trunks.map((t) => <option key={t.id} value={t.id}>{t.providerName} ({t.businessNumber})</option>)}
            </select>
          </div>
          <div>
            <Label className="text-xs">Queue / Employee Group</Label>
            <select value={form.queueId} onChange={(e) => setForm({ ...form, queueId: e.target.value })} className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm">
              <option value="">Select Queue</option>
              {queues.map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}
            </select>
          </div>
          <div>
            <Label className="text-xs">IVR Flow</Label>
            <select value={form.ivrFlowId} onChange={(e) => setForm({ ...form, ivrFlowId: e.target.value })} className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm">
              <option value="">Use Prompt Below</option>
              {flows.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          </div>
          <div><Label className="text-xs">Max Concurrent Calls</Label><Input type="number" value={form.maxConcurrentCalls} onChange={(e) => setForm({ ...form, maxConcurrentCalls: e.target.value })} className="rounded-xl" /></div>
          <div><Label className="text-xs">Calls Per Minute</Label><Input type="number" value={form.callsPerMinute} onChange={(e) => setForm({ ...form, callsPerMinute: e.target.value })} className="rounded-xl" /></div>
          <div><Label className="text-xs">Retry Interval (Minutes)</Label><Input type="number" value={form.retryIntervalMinutes} onChange={(e) => setForm({ ...form, retryIntervalMinutes: e.target.value })} className="rounded-xl" /></div>
          <div><Label className="text-xs">Max Attempts Per Contact</Label><Input type="number" value={form.maxAttemptsPerContact} onChange={(e) => setForm({ ...form, maxAttemptsPerContact: e.target.value })} className="rounded-xl" /></div>
        </div>

        <div>
          <Label className="text-xs">IVR Voice Prompt / Script</Label>
          <Input value={form.audioPromptText} onChange={(e) => setForm({ ...form, audioPromptText: e.target.value })} className="rounded-xl" />
        </div>

        <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/60 p-4 text-xs">
          <div className="font-bold text-amber-900">Indian Telecom &amp; TRAI/TCCCPR Compliance</div>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={form.consentVerified} onChange={(e) => setForm({ ...form, consentVerified: e.target.checked })} className="size-4 accent-[#16A34A]" />
            Customer consent has been verified for all target contacts (CRM/Excel is not automatic proof of consent)
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={form.dltVoiceApproved} onChange={(e) => setForm({ ...form, dltVoiceApproved: e.target.checked })} className="size-4 accent-[#16A34A]" />
            Voice telemarketing registration, permitted numbering series, and SIP provider approval confirmed
          </label>
        </div>

        <Button type="button" disabled={saving} onClick={handleSave} className="rounded-xl bg-[#16A34A] px-5 text-white hover:bg-[#15803D]">
          <Save className="mr-1.5 size-4" /> {saving ? 'Saving...' : 'Save Campaign Draft'}
        </Button>
      </div>
    </div>
  );
}
