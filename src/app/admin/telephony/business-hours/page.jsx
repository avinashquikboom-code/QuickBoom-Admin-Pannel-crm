'use client';

import * as React from 'react';
import { Clock, Save } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Label } from '@/components/common/Label';
import { toast } from '@/hooks/use-toast';
import { listBusinessHours, saveBusinessHours, telephonyError } from '@/modules/telephony/telephony-api';

export default function BusinessHoursPage() {
  const [name, setName] = React.useState('Default Office Hours');
  const [openTime, setOpenTime] = React.useState('09:30');
  const [closeTime, setCloseTime] = React.useState('18:30');
  const [afterHoursAction, setAfterHoursAction] = React.useState('VOICEMAIL');
  const [greeting, setGreeting] = React.useState('Our office is currently closed. Please leave a message after the tone.');
  const [existingId, setExistingId] = React.useState(null);

  React.useEffect(() => {
    listBusinessHours().then((list) => {
      const first = Array.isArray(list) ? list[0] : null;
      if (first) {
        setExistingId(first.id);
        setName(first.name);
        setAfterHoursAction(first.afterHoursAction || 'VOICEMAIL');
        setGreeting(first.afterHoursGreeting || '');
      }
    }).catch(() => {});
  }, []);

  const handleSave = async () => {
    try {
      const saved = await saveBusinessHours({
        name,
        timezone: 'Asia/Kolkata',
        scheduleJson: { monToSat: { open: openTime, close: closeTime } },
        afterHoursAction,
        afterHoursGreeting: greeting,
        isDefault: true,
      }, existingId);
      setExistingId(saved.id);
      toast.success('Business hours saved (Asia/Kolkata).');
    } catch (err) {
      toast.error(telephonyError(err));
    }
  };

  return (
    <div className="space-y-5 p-4 md:p-6">
      <div className="flex items-center gap-3 rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
        <div className="flex size-11 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A]"><Clock className="size-5" /></div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Business Hours &amp; Holiday Routing</h1>
          <p className="text-sm text-slate-500">Configure operating hours (Asia/Kolkata) and after-hours IVR fallback.</p>
        </div>
      </div>

      <div className="max-w-xl space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <Label className="mb-1 block text-xs font-semibold">Schedule Name</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} className="rounded-xl" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><Label className="mb-1 block text-xs font-semibold">Open Time</Label><Input type="time" value={openTime} onChange={(e) => setOpenTime(e.target.value)} className="rounded-xl" /></div>
          <div><Label className="mb-1 block text-xs font-semibold">Close Time</Label><Input type="time" value={closeTime} onChange={(e) => setCloseTime(e.target.value)} className="rounded-xl" /></div>
        </div>
        <div>
          <Label className="mb-1 block text-xs font-semibold">After-Hours Action</Label>
          <select value={afterHoursAction} onChange={(e) => setAfterHoursAction(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm">
            <option value="VOICEMAIL">Send to Voicemail</option>
            <option value="PLAY_GREETING_HANGUP">Play After-Hours Greeting &amp; Hangup</option>
          </select>
        </div>
        <div>
          <Label className="mb-1 block text-xs font-semibold">After-Hours Greeting</Label>
          <Input value={greeting} onChange={(e) => setGreeting(e.target.value)} className="rounded-xl" />
        </div>
        <Button type="button" onClick={handleSave} className="rounded-xl bg-[#16A34A] text-white"><Save className="mr-1.5 size-4" /> Save Business Hours</Button>
      </div>
    </div>
  );
}
