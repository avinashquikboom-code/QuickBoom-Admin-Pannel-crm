'use client';

import * as React from 'react';
import {
  CheckSquare,
  Loader2,
  PackageOpen,
  RotateCcw,
  ShoppingBag,
  Square,
  User,
  X,
} from 'lucide-react';
import { Button } from '@/components/common/Button';
import { toast } from '@/hooks/use-toast';
import { crmError } from '@/modules/crm/crm-api';
import {
  fetchPosProductPricing,
  getPosOrderById,
  listPosOrders,
} from '@/modules/pos/pos-api';

const formatInr = (n) =>
  `₹${Number(n || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDate = (d) => {
  if (!d) return '—';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

/**
 * Customer-specific POS Order History & Reorder modal/drawer.
 * Revalidates current product/plan availability, pricing, discounts, and GST
 * before adding selected items into the POS Billing Items table.
 */
export function PosCustomerOrdersModal({
  open,
  onClose,
  selectedCustomer,
  catalog = [],
  onReorderItems,
}) {
  const [loading, setLoading] = React.useState(false);
  const [orders, setOrders] = React.useState([]);
  const [selectedOrder, setSelectedOrder] = React.useState(null);
  const [loadingDetail, setLoadingDetail] = React.useState(false);
  const [selectedItemKeys, setSelectedItemKeys] = React.useState([]);
  const [reordering, setReordering] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setSelectedOrder(null);
    setSelectedItemKeys([]);
    if (!selectedCustomer?.id) {
      setOrders([]);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const params =
      selectedCustomer.kind === 'LEAD'
        ? { leadId: selectedCustomer.id, limit: 50 }
        : { customerId: selectedCustomer.id, limit: 50 };

    listPosOrders(params)
      .then((res) => {
        if (cancelled) return;
        const rows = Array.isArray(res?.orders)
          ? res.orders
          : Array.isArray(res?.data)
            ? res.data
            : Array.isArray(res)
              ? res
              : [];
        setOrders(rows);
      })
      .catch((err) => {
        if (!cancelled) {
          toast.error(crmError(err) || 'Failed to load customer orders.');
          setOrders([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, selectedCustomer?.id, selectedCustomer?.kind]);

  const handleOpenOrder = async (order) => {
    setSelectedOrder(order);
    const existingItems = Array.isArray(order?.items) ? order.items : [];
    if (existingItems.length > 0) {
      setSelectedItemKeys(existingItems.map((it, idx) => String(it.id ?? idx)));
      return;
    }
    setLoadingDetail(true);
    try {
      const res = await getPosOrderById(order.id);
      const fullOrder = res?.order || res?.invoice || res || order;
      const items = Array.isArray(fullOrder?.items) ? fullOrder.items : [];
      setSelectedOrder(fullOrder);
      setSelectedItemKeys(items.map((it, idx) => String(it.id ?? idx)));
    } catch (err) {
      toast.error(crmError(err) || 'Failed to load order items.');
    } finally {
      setLoadingDetail(false);
    }
  };

  const orderItems = Array.isArray(selectedOrder?.items) ? selectedOrder.items : [];
  const allSelected =
    orderItems.length > 0 &&
    orderItems.every((it, idx) => selectedItemKeys.includes(String(it.id ?? idx)));

  const toggleAll = () => {
    if (allSelected) {
      setSelectedItemKeys([]);
    } else {
      setSelectedItemKeys(orderItems.map((it, idx) => String(it.id ?? idx)));
    }
  };

  const toggleItem = (key) => {
    setSelectedItemKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const handleReorder = async () => {
    const picked = orderItems.filter((it, idx) =>
      selectedItemKeys.includes(String(it.id ?? idx)),
    );
    if (picked.length === 0) {
      toast.error('Select at least one item to reorder.');
      return;
    }

    setReordering(true);
    try {
      const revalidatedRows = [];
      const warnings = [];

      for (const it of picked) {
        const qty = Math.max(1, Number(it.quantity || it.qty || 1));
        const productId = it.productId ? Number(it.productId) : null;
        const planId = it.planId ? Number(it.planId) : null;

        if (productId || planId) {
          const kind = productId ? 'PRODUCT' : 'PLAN';
          const entityId = productId || planId;
          const catMatch = catalog.find((c) =>
            productId
              ? c.isInventoryProduct && Number(c.id) === productId
              : !c.isInventoryProduct && Number(c.id) === planId,
          );

          if (productId && catMatch && Number(catMatch.stock ?? 0) < qty) {
            warnings.push(
              `"${it.itemName || catMatch.name}" has insufficient stock (Available: ${catMatch.stock ?? 0}).`,
            );
            continue;
          }

          let live = null;
          try {
            const pRes = await fetchPosProductPricing(entityId, kind);
            live = pRes?.data || pRes || null;
          } catch {
            live = null;
          }

          if (productId && live && live.stock != null && Number(live.stock) < qty) {
            warnings.push(
              `"${it.itemName || live.name}" has insufficient stock (Available: ${live.stock}).`,
            );
            continue;
          }

          const cycle = String(it.billingCycle || 'MONTHLY').toUpperCase();
          const unitPrice = Number(
            live?.unitPrice ??
              (catMatch ? catMatch.unitPrice ?? catMatch.monthlyPrice : undefined) ??
              it.unitPrice ??
              0,
          );
          const taxClassification = String(
            live?.taxClassification || catMatch?.taxClassification || it.taxClassification || 'TAXABLE',
          ).toUpperCase();
          const taxPct =
            taxClassification === 'TAXABLE'
              ? Number(live?.taxRate ?? catMatch?.taxPct ?? it.taxRate ?? 0)
              : 0;
          const autoDisc = live?.automaticDiscount;

          revalidatedRows.push({
            key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            productId: productId ? String(productId) : '',
            planId: planId ? String(planId) : '',
            itemCode: it.itemCode || catMatch?.code || '',
            mrp: unitPrice,
            name: live?.name || catMatch?.name || it.itemName || 'Item',
            cycle,
            qty,
            price: unitPrice,
            discount: autoDisc?.amount ? Number(autoDisc.amount) : 0,
            discountType: autoDisc?.amount ? 'FLAT' : undefined,
            discountSource: autoDisc?.amount
              ? productId
                ? 'PRODUCT_AUTO'
                : 'PLAN_AUTO'
              : 'NONE',
            taxClassification,
            taxInclusive: Boolean(live?.taxInclusive ?? catMatch?.taxInclusive ?? it.taxInclusive),
            sacHsnCode: live?.sacHsnCode || catMatch?.sacHsnCode || it.sacHsnCode || '',
            taxPct,
          });
        } else {
          // Custom row from previous order
          revalidatedRows.push({
            key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            productId: '',
            planId: '',
            itemCode: it.itemCode || '',
            mrp: Number(it.unitPrice || 0),
            name: it.itemName || 'Custom Item',
            cycle: String(it.billingCycle || 'MONTHLY').toUpperCase(),
            qty,
            price: Number(it.unitPrice || 0),
            discount: 0,
            discountType: undefined,
            discountSource: 'NONE',
            taxClassification: String(it.taxClassification || 'TAXABLE').toUpperCase(),
            taxInclusive: Boolean(it.taxInclusive),
            sacHsnCode: it.sacHsnCode || '',
            taxPct: Number(it.taxRate || 0),
          });
        }
      }

      if (warnings.length > 0) {
        toast.error(warnings[0]);
      }
      if (revalidatedRows.length > 0) {
        onReorderItems(revalidatedRows);
        toast.success(
          `Added ${revalidatedRows.length} revalidated item${revalidatedRows.length > 1 ? 's' : ''} to Billing Items`,
        );
        onClose();
      }
    } finally {
      setReordering(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end bg-slate-900/40 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-emerald-50 text-[#107569]">
              <ShoppingBag className="size-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Customer Orders
              </h2>
              <p className="text-[11px] text-slate-500">
                {selectedCustomer
                  ? `${selectedCustomer.name} · Order History & Reorder`
                  : 'Select a customer to view orders'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {!selectedCustomer ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center">
              <User className="mb-2 size-8 text-slate-400" />
              <p className="text-sm font-semibold text-slate-700">
                No Customer Selected
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Please select a customer in the POS search bar to view their previous orders and reorder items.
              </p>
            </div>
          ) : loading ? (
            <div className="flex items-center justify-center py-12 text-xs text-slate-500">
              <Loader2 className="mr-2 size-4 animate-spin text-[#107569]" />
              Loading customer orders...
            </div>
          ) : selectedOrder ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedOrder(null);
                    setSelectedItemKeys([]);
                  }}
                  className="text-xs font-semibold text-[#107569] hover:underline"
                >
                  ← Back to Orders
                </button>
                <span className="text-xs font-bold text-slate-800">
                  {selectedOrder.invoiceNo}
                </span>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">Date</span>
                  <span className="font-semibold text-slate-800">
                    {formatDate(selectedOrder.issueDate || selectedOrder.createdAt)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Amount</span>
                  <span className="font-bold text-slate-900">
                    {formatInr(selectedOrder.totalAmount)}
                  </span>
                </div>
              </div>

              {loadingDetail ? (
                <div className="flex items-center justify-center py-8 text-xs text-slate-500">
                  <Loader2 className="mr-2 size-4 animate-spin text-[#107569]" />
                  Loading order items...
                </div>
              ) : orderItems.length === 0 ? (
                <p className="text-center text-xs text-slate-500 py-6">
                  No items found in this order.
                </p>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Order Items ({orderItems.length})
                    </span>
                    <button
                      type="button"
                      onClick={toggleAll}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#107569] hover:underline"
                    >
                      {allSelected ? (
                        <CheckSquare className="size-3.5" />
                      ) : (
                        <Square className="size-3.5" />
                      )}
                      {allSelected ? 'Deselect All' : 'Select All'}
                    </button>
                  </div>

                  {orderItems.map((it, idx) => {
                    const key = String(it.id ?? idx);
                    const checked = selectedItemKeys.includes(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => toggleItem(key)}
                        className={`flex w-full items-start justify-between gap-3 rounded-xl border p-3 text-left text-xs transition-colors ${
                          checked
                            ? 'border-[#107569] bg-emerald-50/40'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <span className="mt-0.5 text-[#107569]">
                            {checked ? (
                              <CheckSquare className="size-4" />
                            ) : (
                              <Square className="size-4 text-slate-400" />
                            )}
                          </span>
                          <div>
                            <div className="font-semibold text-slate-900">
                              {it.itemName}
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-500">
                              Qty {it.quantity} • {it.billingCycle || 'MONTHLY'} •{' '}
                              {formatInr(it.unitPrice)}
                            </div>
                          </div>
                        </div>
                        <span className="font-bold text-slate-900 tabular-nums">
                          {formatInr(it.total)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : orders.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center">
              <PackageOpen className="mb-2 size-8 text-slate-400" />
              <p className="text-sm font-semibold text-slate-700">
                No Previous Orders
              </p>
              <p className="mt-1 text-xs text-slate-500">
                This customer has no past POS orders yet.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {orders.map((o) => {
                const count = Array.isArray(o.items) ? o.items.length : 0;
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => handleOpenOrder(o)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-left shadow-2xs transition-colors hover:border-emerald-300 hover:bg-emerald-50/30"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">
                          {o.invoiceNo}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          {o.status || 'ISSUED'}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-slate-500 truncate">
                        {formatDate(o.issueDate || o.createdAt)}
                        {count > 0 ? ` · ${count} item${count > 1 ? 's' : ''}` : ''}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-extrabold text-[#163A2E]">
                        {formatInr(o.totalAmount)}
                      </div>
                      <div className="text-[10px] font-semibold text-[#107569]">
                        Open &amp; Reorder →
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {selectedOrder && orderItems.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50 px-5 py-3 flex items-center justify-between gap-3">
            <span className="text-xs text-slate-600">
              {selectedItemKeys.length} of {orderItems.length} selected
            </span>
            <Button
              type="button"
              disabled={reordering || selectedItemKeys.length === 0}
              onClick={handleReorder}
              className="h-9 rounded-lg bg-[#107569] px-4 text-xs font-bold text-white hover:bg-[#0D5F55] disabled:opacity-60"
            >
              <RotateCcw className="mr-1.5 size-3.5" />
              {reordering ? 'Revalidating...' : 'Reorder Selected'}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
