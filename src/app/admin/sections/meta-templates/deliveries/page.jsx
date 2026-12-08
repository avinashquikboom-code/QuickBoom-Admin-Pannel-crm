'use client';

import * as React from 'react';
import { RefreshCw, RotateCw } from 'lucide-react';
import api from '../../../../../../lib/api';
import { Button } from '@/components/common/Button';
import { toast } from '@/hooks/use-toast';

const STATUSES = ['PENDING', 'SENT', 'DELIVERED', 'READ', 'FAILED'];

const STATUS_BADGES = {
  PENDING: 'bg-amber-50 text-amber-700',
  SENT: 'bg-teal-50 text-teal-700',
  DELIVERED: 'bg-emerald-50 text-emerald-700',
  READ: 'bg-sky-50 text-sky-700',
  FAILED: 'bg-rose-50 text-rose-700',
};

const EVENT_LABELS = {
  CUSTOMER_PLAN_PURCHASE: 'Plan purchase confirmation',
  CUSTOMER_PLAN_EXPIRY_REMINDER: 'Plan expiry reminder',
  CUSTOMER_CALENDAR_PDF: 'Content calendar PDF',
  CUSTOMER_SCHEDULE_CREATED: 'Schedule added',
  CUSTOMER_SCHEDULE_UPDATED: 'Schedule updated / rescheduled',
  CUSTOMER_SCHEDULE_CANCELLED: 'Schedule cancelled',
};

const errorMessage = (err) =>
  err?.response?.data?.message || err?.message || 'Unable to reach the server.';

const formatTime = (value) =>
  value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

export default function WhatsAppDeliveriesPage() {
  const [rows, setRows] = React.useState([]);
  const [status, setStatus] = React.useState('');
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [retryingId, setRetryingId] = React.useState(null);
  const latestRequest = React.useRef(0);

  const load = React.useCallback(async () => {
    const request = ++latestRequest.current;
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/notifications/whatsapp-deliveries', {
        params: status ? { status } : {},
      });
      // A slower response for a previous filter must not replace the current one.
      if (request === latestRequest.current) setRows(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      if (request === latestRequest.current) {
        setRows([]);
        setError(errorMessage(err));
      }
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, [status]);

  React.useEffect(() => {
    load();
  }, [load]);

  const retry = async (row) => {
    setRetryingId(row.id);
    try {
      const res = await api.post(`/notifications/whatsapp-deliveries/${row.id}/retry`, {});
      const result = res?.data ?? res;
      if (result?.success) {
        toast({
          title: result.skippedDuplicate ? 'Already being sent' : 'Message accepted by WhatsApp',
        });
      } else {
        toast({
          variant: 'destructive',
          title: 'Retry failed',
          description: result?.error || result?.reason || 'WhatsApp did not accept the message.',
        });
      }
    } catch (err) {
      toast({ variant: 'destructive', title: 'Retry failed', description: errorMessage(err) });
    } finally {
      setRetryingId(null);
      load();
    }
  };

  return (
    <div className="space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">WhatsApp Delivery Status</h1>
          <p className="text-sm text-slate-500">
            Automated customer messages, newest first (latest 100).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label="Filter by status"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <Button variant="outline" onClick={load} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="p-3">Customer</th>
                <th className="p-3">Message</th>
                <th className="p-3">Status</th>
                <th className="p-3">Details</th>
                <th className="p-3">Attempts</th>
                <th className="p-3">Created</th>
                <th className="p-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(loading && !rows.length) || error || !rows.length ? (
                <tr>
                  <td colSpan={7} className={`p-8 text-center ${error ? 'text-rose-600' : 'text-slate-500'}`}>
                    {loading ? 'Loading…' : error || 'No WhatsApp messages found.'}
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id} className="align-top">
                    <td className="p-3">
                      <div className="font-medium text-slate-800">
                        {row.customerName || `Customer #${row.customerId}`}
                      </div>
                      <div className="text-xs text-slate-500">{row.recipient || '—'}</div>
                    </td>
                    <td className="p-3">
                      <div>{EVENT_LABELS[row.eventKey] || row.eventKey}</div>
                      <div className="text-xs text-slate-500">{row.templateName || '—'}</div>
                    </td>
                    <td className="p-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_BADGES[row.status] || 'bg-slate-100 text-slate-700'}`}>
                        {row.status}
                      </span>
                    </td>
                    <td className="max-w-xs p-3 text-xs text-slate-600">
                      {row.status === 'FAILED' ? (
                        <>
                          <div className="font-medium">{row.errorCode}</div>
                          <div className="break-words">{row.error}</div>
                        </>
                      ) : (
                        <div className="break-all">{row.providerMessageId || '—'}</div>
                      )}
                    </td>
                    <td className="p-3">{row.attempts}</td>
                    <td className="whitespace-nowrap p-3 text-xs text-slate-600">{formatTime(row.createdAt)}</td>
                    <td className="p-3 text-right">
                      {row.status === 'FAILED' && (
                        <Button variant="outline" size="sm" onClick={() => retry(row)} disabled={retryingId !== null}>
                          <RotateCw className={`mr-1 h-3.5 w-3.5 ${retryingId === row.id ? 'animate-spin' : ''}`} />
                          Retry WhatsApp
                        </Button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
