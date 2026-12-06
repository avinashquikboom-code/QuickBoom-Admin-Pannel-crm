'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Calendar, CheckCircle2, FileText, Mail, Phone, ShoppingCart, User } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { PageTitleCard } from '@/components/common/PageTitleCard';
import { getPosProposalById } from '@/modules/pos/pos-api';
import { crmError } from '@/modules/crm/crm-api';

function formatInr(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
}

function formatDate(v) {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function PosProposalDetailsPage() {
  const params = useParams();
  const id = params?.id;
  const [proposal, setProposal] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    getPosProposalById(id)
      .then((data) => {
        if (active) setProposal(data);
      })
      .catch((err) => {
        if (active) setError(crmError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading POS proposal...</div>;
  }

  if (error || !proposal) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 p-6">
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm font-semibold text-rose-700">
          {error || 'POS Proposal not found.'}
        </div>
        <Link href="/admin/master/point-of-sale">
          <Button variant="outline" className="rounded-xl">
            <ArrowLeft className="mr-2 size-4" /> Back to Point of Sale
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageTitleCard
        moduleName="MASTER MANAGEMENT"
        title={proposal.proposalNumber}
        description={`Created on ${formatDate(proposal.createdAt)} • Proposal only (no payment or subscription activated yet)`}
        icon={ShoppingCart}
        badge={proposal.status}
        actions={
          <Link href="/admin/master/point-of-sale">
            <Button className="rounded-xl bg-[#16A34A] text-white hover:bg-[#15803D]">
              <ArrowLeft className="mr-2 size-4" /> New POS Proposal
            </Button>
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="min-w-0 space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
            <User className="size-4 shrink-0 text-[#16A34A]" /> Customer & Lead Details
          </div>
          <div className="break-words text-sm font-semibold text-slate-900 sm:text-base">
            {proposal.customerName}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-600">
            {proposal.customerPhone ? (
              <span className="inline-flex items-center gap-1.5">
                <Phone className="size-3.5 shrink-0 text-slate-400" /> {proposal.customerPhone}
              </span>
            ) : null}
            {proposal.customerEmail ? (
              <span className="inline-flex items-center gap-1.5 break-all">
                <Mail className="size-3.5 shrink-0 text-slate-400" /> {proposal.customerEmail}
              </span>
            ) : null}
          </div>
          {proposal.linkedCustomerId ? (
            <div className="text-xs font-semibold text-[#15803D]">
              Linked Customer ID: #{proposal.linkedCustomerId}
            </div>
          ) : null}
        </div>

        <div className="min-w-0 space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
            <Calendar className="size-4 shrink-0 text-[#16A34A]" /> Schedule Dates
          </div>
          <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
            <div className="rounded-xl bg-slate-50 px-3 py-2 sm:bg-transparent sm:p-0">
              <div className="text-slate-500">POS Date</div>
              <div className="mt-0.5 font-semibold text-slate-900">{formatDate(proposal.posDate)}</div>
            </div>
            <div className="rounded-xl bg-slate-50 px-3 py-2 sm:bg-transparent sm:p-0">
              <div className="text-slate-500">Start Date</div>
              <div className="mt-0.5 font-semibold text-slate-900">{formatDate(proposal.packageStartDate)}</div>
            </div>
            <div className="rounded-xl bg-slate-50 px-3 py-2 sm:bg-transparent sm:p-0">
              <div className="text-slate-500">End Date</div>
              <div className="mt-0.5 font-semibold text-slate-900">{formatDate(proposal.packageEndDate)}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {/* Desktop & Tablet Table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[600px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-emerald-50/60 text-xs font-bold uppercase text-slate-600">
                <th className="px-4 py-3">Plan Name</th>
                <th className="px-4 py-3">Plan Type</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3 text-right">Unit Price</th>
                <th className="px-4 py-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(proposal.items || []).map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3 font-semibold text-slate-900">{item.planName}</td>
                  <td className="px-4 py-3 text-slate-600">{item.planType}</td>
                  <td className="px-4 py-3 text-right">{item.quantity}</td>
                  <td className="px-4 py-3 text-right">{formatInr(item.unitPrice)}</td>
                  <td className="px-4 py-3 text-right font-semibold text-slate-900">{formatInr(item.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards */}
        <div className="divide-y divide-slate-100 md:hidden">
          {(proposal.items || []).map((item) => (
            <div key={item.id} className="space-y-2 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="font-semibold text-slate-900">{item.planName}</div>
                <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-[#15803D]">
                  {item.planType}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-xs">
                <div>
                  <div className="text-slate-500">Qty</div>
                  <div className="font-semibold text-slate-900">{item.quantity}</div>
                </div>
                <div>
                  <div className="text-slate-500">Unit Price</div>
                  <div className="font-semibold text-slate-900">{formatInr(item.unitPrice)}</div>
                </div>
                <div className="text-right">
                  <div className="text-slate-500">Total</div>
                  <div className="font-bold text-[#15803D]">{formatInr(item.lineTotal)}</div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col justify-between gap-5 border-t border-slate-200 bg-slate-50/50 p-4 sm:p-5 lg:flex-row lg:items-start">
          <div className="min-w-0 max-w-md text-xs text-slate-600">
            <div className="mb-1 flex items-center gap-1.5 font-bold text-slate-700">
              <FileText className="size-3.5 shrink-0 text-[#16A34A]" /> Notes
            </div>
            <p className="break-words">{proposal.notes || 'No notes provided.'}</p>
          </div>
          <div className="w-full space-y-1.5 text-sm lg:max-w-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">Subtotal</span>
              <span className="font-semibold">{formatInr(proposal.subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">
                Discount ({proposal.discountType === 'PERCENTAGE' ? `${proposal.discountValue}%` : 'Fixed'})
              </span>
              <span className="font-semibold text-rose-600">- {formatInr(proposal.discountAmount)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold text-[#15803D]">
              <span>Net Total</span>
              <span>{formatInr(proposal.netTotal)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
