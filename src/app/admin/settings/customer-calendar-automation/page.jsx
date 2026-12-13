'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  Save,
  Settings2,
  UserCog,
} from 'lucide-react';
import api from '../../../../../lib/api';
import { toast } from '@/hooks/use-toast';

const PRESET_DELAYS = [
  { label: 'Immediate (0 days)', value: 0 },
  { label: '1 Day', value: 1 },
  { label: '2 Days (Default)', value: 2 },
  { label: '3 Days', value: 3 },
  { label: '7 Days', value: 7 },
];

export default function CustomerCalendarAutomationPage() {
  const [loading, setLoading] = useState(true);
  const [savingGlobal, setSavingGlobal] = useState(false);
  const [savingPlanId, setSavingPlanId] = useState(null);
  const [savingCustomer, setSavingCustomer] = useState(false);

  const [enabled, setEnabled] = useState(true);
  const [defaultDelayDays, setDefaultDelayDays] = useState(2);
  const [applyToNewCustomers, setApplyToNewCustomers] = useState(true);
  const [plans, setPlans] = useState([]);
  const [customerOverrides, setCustomerOverrides] = useState([]);

  // Individual customer override form
  const [customerIdInput, setCustomerIdInput] = useState('');
  const [customerDelayInput, setCustomerDelayInput] = useState('');
  const [customerCustomDate, setCustomerCustomDate] = useState('');
  const [customerEnabled, setCustomerEnabled] = useState('inherit');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/settings/customer-calendar-automation');
      const data = res?.data || res;
      setEnabled(data?.global?.enabled ?? true);
      setDefaultDelayDays(data?.global?.defaultDelayDays ?? 2);
      setApplyToNewCustomers(data?.global?.applyToNewCustomers ?? true);
      setPlans(Array.isArray(data?.plans) ? data.plans : []);
      setCustomerOverrides(
        Array.isArray(data?.customerOverrides) ? data.customerOverrides : [],
      );
    } catch (err) {
      toast({
        title: 'Failed to load calendar automation settings',
        description: err?.response?.data?.message || err?.message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaveGlobal = async (e) => {
    e.preventDefault();
    setSavingGlobal(true);
    try {
      await api.put('/admin/settings/customer-calendar-automation', {
        enabled,
        defaultDelayDays: Number(defaultDelayDays),
        applyToNewCustomers,
      });
      toast({ title: 'Global calendar automation settings saved' });
      load();
    } catch (err) {
      toast({
        title: 'Save failed',
        description: err?.response?.data?.message || err?.message,
        variant: 'destructive',
      });
    } finally {
      setSavingGlobal(false);
    }
  };

  const handleSavePlan = async (planId, planDelay, planEnabled) => {
    setSavingPlanId(planId);
    try {
      await api.put(
        `/admin/settings/customer-calendar-automation/plans/${planId}`,
        {
          enabled: planEnabled,
          delayDays:
            planDelay === '' || planDelay === null ? null : Number(planDelay),
        },
      );
      toast({ title: 'Plan scheduling rule updated' });
      load();
    } catch (err) {
      toast({
        title: 'Failed to update plan rule',
        description: err?.response?.data?.message || err?.message,
        variant: 'destructive',
      });
    } finally {
      setSavingPlanId(null);
    }
  };

  const handleSaveCustomerOverride = async (e) => {
    e.preventDefault();
    const cid = Number(customerIdInput);
    if (!cid || Number.isNaN(cid)) {
      toast({ title: 'Enter a valid Customer ID', variant: 'destructive' });
      return;
    }
    setSavingCustomer(true);
    try {
      await api.put(
        `/admin/settings/customer-calendar-automation/customers/${cid}`,
        {
          enabled:
            customerEnabled === 'inherit'
              ? null
              : customerEnabled === 'enabled',
          delayDays:
            customerDelayInput === '' ? null : Number(customerDelayInput),
          customStartDate: customerCustomDate || null,
        },
      );
      toast({ title: `Saved override for Customer #${cid}` });
      setCustomerIdInput('');
      setCustomerDelayInput('');
      setCustomerCustomDate('');
      setCustomerEnabled('inherit');
      load();
    } catch (err) {
      toast({
        title: 'Failed to save customer override',
        description: err?.response?.data?.message || err?.message,
        variant: 'destructive',
      });
    } finally {
      setSavingCustomer(false);
    }
  };

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600/10 text-emerald-700">
            <Calendar className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
              Customer Calendar Automation
            </h1>
            <p className="text-sm text-slate-500">
              Control when customer work calendars start after plan activation. Priority: Individual Customer → Subscription Plan → Global Default (2 days).
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-20 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-600" />
          Loading automation configuration...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Global Default Configuration */}
          <form
            onSubmit={handleSaveGlobal}
            className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Settings2 className="h-4 w-4 text-emerald-600" />
              <h2 className="text-base font-bold text-slate-900">
                Global Default Configuration
              </h2>
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div>
                <div className="text-sm font-semibold text-slate-900">
                  Enable Automatic Calendar Scheduling
                </div>
                <div className="text-xs text-slate-500">
                  Automatically schedule customer calendars upon successful plan purchase.
                </div>
              </div>
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
              />
            </label>

            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Quick Delay Presets
              </label>
              <div className="flex flex-wrap gap-1.5">
                {PRESET_DELAYS.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => setDefaultDelayDays(p.value)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      Number(defaultDelayDays) === p.value
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-800">
                Custom Scheduling Delay (Days)
              </label>
              <input
                type="number"
                min={0}
                max={365}
                value={defaultDelayDays}
                onChange={(e) => setDefaultDelayDays(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-600 focus:bg-white"
              />
              <p className="mt-1 text-xs text-slate-500">
                0 = Immediate scheduling on activation date. Default is 2 days. Applies to future purchases only.
              </p>
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div>
                <div className="text-sm font-semibold text-slate-900">
                  Apply Settings to New Customers
                </div>
                <div className="text-xs text-slate-500">
                  Existing generated calendars remain untouched.
                </div>
              </div>
              <input
                type="checkbox"
                checked={applyToNewCustomers}
                onChange={(e) => setApplyToNewCustomers(e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
              />
            </label>

            <button
              type="submit"
              disabled={savingGlobal}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {savingGlobal ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save Global Settings
            </button>
          </form>

          {/* Plan-Level Configuration */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-emerald-600" />
                <h2 className="text-base font-bold text-slate-900">
                  Scheduling by Subscription Plan
                </h2>
              </div>
              <span className="text-xs text-slate-400">
                Leave blank to inherit global ({defaultDelayDays}d)
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {plans.map((plan) => (
                <PlanScheduleRow
                  key={plan.id}
                  plan={plan}
                  globalDelay={defaultDelayDays}
                  saving={savingPlanId === plan.id}
                  onSave={handleSavePlan}
                />
              ))}
              {plans.length === 0 && (
                <p className="py-8 text-center text-xs text-slate-400">
                  No subscription plans found.
                </p>
              )}
            </div>
          </div>

          {/* Individual Customer Overrides */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-12">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <UserCog className="h-4 w-4 text-emerald-600" />
              <h2 className="text-base font-bold text-slate-900">
                Individual Customer Overrides (Highest Priority)
              </h2>
            </div>

            <form
              onSubmit={handleSaveCustomerOverride}
              className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-5"
            >
              <input
                type="number"
                value={customerIdInput}
                onChange={(e) => setCustomerIdInput(e.target.value)}
                placeholder="Customer ID *"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium"
              />
              <select
                value={customerEnabled}
                onChange={(e) => setCustomerEnabled(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium"
              >
                <option value="inherit">Inherit Plan/Global</option>
                <option value="enabled">Force Enabled</option>
                <option value="disabled">Force Disabled</option>
              </select>
              <input
                type="number"
                min={0}
                max={365}
                value={customerDelayInput}
                onChange={(e) => setCustomerDelayInput(e.target.value)}
                placeholder="Delay Days (blank=inherit)"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium"
              />
              <input
                type="date"
                value={customerCustomDate}
                onChange={(e) => setCustomerCustomDate(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium"
              />
              <button
                type="submit"
                disabled={savingCustomer}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {savingCustomer ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                Save Override
              </button>
            </form>

            {customerOverrides.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2.5">Customer</th>
                      <th className="px-3 py-2.5">Auto-Schedule</th>
                      <th className="px-3 py-2.5">Delay Override</th>
                      <th className="px-3 py-2.5">Custom Start Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {customerOverrides.map((c) => (
                      <tr key={c.id}>
                        <td className="px-3 py-2.5 font-semibold text-slate-900">
                          #{c.id} · {c.name}
                        </td>
                        <td className="px-3 py-2.5">
                          {c.calendarAutoScheduleEnabled === null
                            ? 'Inherit'
                            : c.calendarAutoScheduleEnabled
                              ? 'Enabled'
                              : 'Disabled'}
                        </td>
                        <td className="px-3 py-2.5">
                          {c.calendarDelayDays !== null
                            ? `${c.calendarDelayDays} days`
                            : 'Inherit'}
                        </td>
                        <td className="px-3 py-2.5 font-mono">
                          {c.calendarCustomStartDate
                            ? new Date(c.calendarCustomStartDate)
                                .toISOString()
                                .split('T')[0]
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function PlanScheduleRow({ plan, globalDelay, saving, onSave }) {
  const [delay, setDelay] = useState(
    plan.calendarDelayDays !== null && plan.calendarDelayDays !== undefined
      ? String(plan.calendarDelayDays)
      : '',
  );
  const [enabled, setEnabled] = useState(plan.calendarAutoScheduleEnabled);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div>
        <div className="text-sm font-semibold text-slate-900">{plan.name}</div>
        <div className="text-xs text-slate-500">
          {plan.code} · Effective:{' '}
          <span className="font-semibold text-emerald-700">
            {delay !== '' ? `${delay}d` : `${globalDelay}d (Global)`}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <select
          value={enabled === null ? 'inherit' : enabled ? 'true' : 'false'}
          onChange={(e) =>
            setEnabled(
              e.target.value === 'inherit' ? null : e.target.value === 'true',
            )
          }
          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
        >
          <option value="inherit">Inherit</option>
          <option value="true">Enabled</option>
          <option value="false">Disabled</option>
        </select>
        <input
          type="number"
          min={0}
          max={365}
          value={delay}
          onChange={(e) => setDelay(e.target.value)}
          placeholder={`${globalDelay}d`}
          className="w-24 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
        />
        <button
          type="button"
          disabled={saving}
          onClick={() => onSave(plan.id, delay, enabled)}
          className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save'}
        </button>
      </div>
    </div>
  );
}
