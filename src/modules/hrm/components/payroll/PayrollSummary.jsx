'use client';
import { formatCurrency } from '@/lib/currency';
import { FontAwesomeIcon } from '@/components/icons/FontAwesomeIcon';
import * as React from 'react';
import { Card, CardContent } from '@/components/common/Card';
import {
  faCheckCircle,
  faClock,
  faIndianRupeeSign,
  faPercent,
  faUsers,
  faWallet,
} from '@fortawesome/free-solid-svg-icons';

export function PayrollSummary({ records }) {
  const totals = React.useMemo(() => {
    return records.reduce(
      (acc, r) => {
        const net = Number(r.netPay || 0);
        const isPaid = String(r.status || '').toLowerCase() === 'paid';
        acc.employees += 1;
        acc.basic += Number(r.basicSalary || 0);
        acc.gross += Number(r.grossPay || 0);
        acc.deductions += Number(r.totalDeductions || 0);
        acc.net += net;
        if (isPaid) {
          acc.paidSalary += net;
          acc.paidCount += 1;
        } else {
          acc.pendingSalary += net;
          acc.pendingCount += 1;
        }
        return acc;
      },
      {
        employees: 0,
        basic: 0,
        gross: 0,
        deductions: 0,
        net: 0,
        paidSalary: 0,
        paidCount: 0,
        pendingSalary: 0,
        pendingCount: 0,
      },
    );
  }, [records]);

  return (
    <div className="grid grid-cols-1 min-[440px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 w-full">
      <Card className="border border-slate-200 bg-white shadow-2xs">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-400 uppercase">
              Total Employees
            </span>
            <FontAwesomeIcon icon={faUsers} className="size-4 text-slate-400" />
          </div>
          <p className="text-xl font-bold text-slate-900 mt-1">{totals.employees}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">In selected period</p>
        </CardContent>
      </Card>

      <Card className="border border-slate-200 bg-white shadow-2xs">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-400 uppercase">
              Total Gross Salary
            </span>
            <FontAwesomeIcon icon={faIndianRupeeSign} className="size-4 text-slate-400" />
          </div>
          <p className="text-xl font-bold text-slate-900 mt-1">
            {formatCurrency(totals.gross)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Basic: {formatCurrency(totals.basic)}
          </p>
        </CardContent>
      </Card>

      <Card className="border border-slate-200 bg-white shadow-2xs">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-400 uppercase">
              Total Deductions
            </span>
            <FontAwesomeIcon icon={faPercent} className="size-4 text-rose-500" />
          </div>
          <p className="text-xl font-bold text-rose-600 mt-1">
            -{formatCurrency(totals.deductions)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Late, Tax &amp; Penalties</p>
        </CardContent>
      </Card>

      <Card className="border border-brand-light bg-brand-light/50 shadow-2xs">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-brand-dark uppercase">
              Total Net Salary
            </span>
            <FontAwesomeIcon icon={faWallet} className="size-4 text-brand-dark" />
          </div>
          <p className="text-xl font-bold text-brand-dark mt-1">
            {formatCurrency(totals.net)}
          </p>
          <p className="text-[11px] text-brand-dark/80 mt-0.5">Net payroll total</p>
        </CardContent>
      </Card>

      <Card className="border border-emerald-200/80 bg-emerald-50/40 shadow-2xs">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-emerald-700 uppercase">
              Paid Salary
            </span>
            <FontAwesomeIcon icon={faCheckCircle} className="size-4 text-emerald-600" />
          </div>
          <p className="text-xl font-bold text-emerald-800 mt-1">
            {formatCurrency(totals.paidSalary)}
          </p>
          <p className="text-[11px] text-emerald-700 mt-0.5">
            {totals.paidCount} employee{totals.paidCount === 1 ? '' : 's'} paid
          </p>
        </CardContent>
      </Card>

      <Card className="border border-amber-200/80 bg-amber-50/40 shadow-2xs">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-amber-700 uppercase">
              Pending Salary
            </span>
            <FontAwesomeIcon icon={faClock} className="size-4 text-amber-600" />
          </div>
          <p className="text-xl font-bold text-amber-800 mt-1">
            {formatCurrency(totals.pendingSalary)}
          </p>
          <p className="text-[11px] text-amber-700 mt-0.5">
            {totals.pendingCount} pending
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
