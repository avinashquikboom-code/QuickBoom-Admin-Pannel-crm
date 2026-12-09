'use client';

import * as React from 'react';
import { Mic, Play, RefreshCw } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { toast } from '@/hooks/use-toast';
import { getRecordingPlaybackUrl, listCallRecordings, telephonyError } from '@/modules/telephony/telephony-api';

export default function VoiceRecordingsPage() {
  const [rows, setRows] = React.useState([]);
  const [audioUrl, setAudioUrl] = React.useState('');

  const load = React.useCallback(async () => {
    try {
      const res = await listCallRecordings();
      setRows(Array.isArray(res) ? res : []);
    } catch (err) {
      toast.error(telephonyError(err));
    }
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const handlePlay = async (id) => {
    try {
      const res = await getRecordingPlaybackUrl(id);
      if (res?.url) setAudioUrl(res.url);
    } catch (err) {
      toast.error(telephonyError(err));
    }
  };

  return (
    <div className="space-y-5 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A]"><Mic className="size-5" /></div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Voice &amp; Recordings</h1>
            <p className="text-sm text-slate-500">Private S3 call recordings with short-lived authorized playback URLs.</p>
          </div>
        </div>
        <Button type="button" onClick={load} className="h-10 rounded-xl bg-[#16A34A] text-white"><RefreshCw className="mr-1.5 size-4" /> Refresh</Button>
      </div>

      {audioUrl ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
          <audio controls autoPlay src={audioUrl} className="w-full" />
        </div>
      ) : null}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-emerald-50/60 text-xs font-bold uppercase text-slate-600">
              <th className="px-4 py-3">Call</th>
              <th className="px-4 py-3">Duration</th>
              <th className="px-4 py-3">Retention</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Playback</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 font-semibold">{r.call?.callerName || r.call?.fromNumber || `Call #${r.callId}`}</td>
                <td className="px-4 py-3 text-xs">{r.durationSeconds}s</td>
                <td className="px-4 py-3 text-xs">{r.retentionDays} days</td>
                <td className="px-4 py-3 text-xs font-bold">{r.status}</td>
                <td className="px-4 py-3 text-right">
                  <Button type="button" variant="outline" onClick={() => handlePlay(r.id)} className="h-8 rounded-lg text-xs">
                    <Play className="mr-1 size-3.5" /> Play
                  </Button>
                </td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={5} className="p-10 text-center text-slate-400">No call recordings yet.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
