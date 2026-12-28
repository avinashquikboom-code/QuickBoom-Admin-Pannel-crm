export const toPaise = (amount) => Math.round((Number(amount) || 0) * 100);
export const fromPaise = (paise) => Math.round(paise) / 100;
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

export function calculateItemSubtotal(row) {
  const qty = Math.max(0, Math.round(Number(row?.qty ?? row?.quantity ?? 0)));
  const unitPricePaise = Math.max(0, toPaise(row?.price ?? row?.unitPrice ?? 0));
  return qty * unitPricePaise;
}

export function calculateItemDiscount(row, subtotalPaise, defaultDiscountType = 'FLAT') {
  const rawVal = Math.max(0, Number(row?.discount ?? 0));
  const rowType = String(row?.discountType || defaultDiscountType || 'FLAT').toUpperCase();
  const isPct = rowType === 'PERCENTAGE';

  if (isPct) {
    const pct = Math.min(100, rawVal);
    const discPaise = Math.round((subtotalPaise * pct) / 100);
    return { itemDiscPaise: Math.min(subtotalPaise, discPaise), appliedType: 'PERCENTAGE', inputVal: pct };
  }

  const rawDiscPaise = toPaise(rawVal);
  return {
    itemDiscPaise: Math.min(subtotalPaise, rawDiscPaise),
    appliedType: 'FLAT',
    inputVal: rawVal,
  };
}

export function calculateTaxableAmount(netPaise, rate, taxInclusive, isTaxable) {
  if (!isTaxable || rate <= 0 || netPaise <= 0) {
    return netPaise;
  }
  if (taxInclusive) {
    return Math.round(netPaise / (1 + rate / 100));
  }
  return netPaise;
}

export function calculateItemTax(taxablePaise, rate, taxType, taxInclusive, netPaise) {
  if (taxType === 'EXEMPT' || rate <= 0 || netPaise <= 0) {
    return { totalTaxPaise: 0, cgstPaise: 0, sgstPaise: 0, igstPaise: 0 };
  }
  const totalTaxPaise = taxInclusive
    ? Math.max(0, netPaise - taxablePaise)
    : Math.round((taxablePaise * rate) / 100);

  if (taxType === 'IGST') {
    return { totalTaxPaise, cgstPaise: 0, sgstPaise: 0, igstPaise: totalTaxPaise };
  }
  const cgstPaise = Math.round(totalTaxPaise / 2);
  const sgstPaise = totalTaxPaise - cgstPaise;
  return { totalTaxPaise, cgstPaise, sgstPaise, igstPaise: 0 };
}

export function calculateBillingSummary(rows = [], options = {}) {
  const gstEnabled = options.gstEnabled !== false;
  const taxType = !gstEnabled
    ? 'EXEMPT'
    : options.taxType === 'IGST' || options.taxType === 'EXEMPT'
      ? options.taxType
      : 'CGST_SGST';
  const overrideRate =
    options.gstRateOverride !== '' &&
    options.gstRateOverride !== null &&
    options.gstRateOverride !== undefined
      ? Math.max(0, Number(options.gstRateOverride))
      : null;
  const globalTaxInclusive = Boolean(options.taxInclusive);
  const discountType = String(options.discountType || 'PERCENTAGE').toUpperCase() === 'FLAT'
    ? 'FLAT'
    : 'PERCENTAGE';
  const rawDiscountVal = Math.max(0, Number(options.discountValue || 0));
  const extraChargesPaise = Math.max(0, toPaise(options.extraCharges || 0));

  const stage1 = rows.map((row) => {
    const subtotalPaise = calculateItemSubtotal(row);
    const { itemDiscPaise, appliedType, inputVal } = calculateItemDiscount(
      row,
      subtotalPaise,
      discountType,
    );
    const afterItemDiscPaise = Math.max(0, subtotalPaise - itemDiscPaise);
    return { row, subtotalPaise, itemDiscPaise, appliedType, inputVal, afterItemDiscPaise };
  });

  const grossSubtotalPaise = stage1.reduce((s, x) => s + x.subtotalPaise, 0);
  const itemDiscTotalPaise = stage1.reduce((s, x) => s + x.itemDiscPaise, 0);
  const afterItemDiscTotalPaise = stage1.reduce((s, x) => s + x.afterItemDiscPaise, 0);

  const billDiscPaise =
    discountType === 'PERCENTAGE'
      ? Math.round((afterItemDiscTotalPaise * Math.min(100, rawDiscountVal)) / 100)
      : Math.min(afterItemDiscTotalPaise, toPaise(rawDiscountVal));

  let remainingBillDisc = billDiscPaise;
  const items = stage1.map((entry, idx) => {
    const { row, subtotalPaise, itemDiscPaise, appliedType, inputVal, afterItemDiscPaise } = entry;
    let billDiscSharePaise = 0;
    if (afterItemDiscTotalPaise > 0 && billDiscPaise > 0) {
      if (idx === stage1.length - 1) {
        billDiscSharePaise = Math.min(afterItemDiscPaise, remainingBillDisc);
      } else {
        billDiscSharePaise = Math.min(
          afterItemDiscPaise,
          Math.round((afterItemDiscPaise / afterItemDiscTotalPaise) * billDiscPaise),
        );
      }
      remainingBillDisc = Math.max(0, remainingBillDisc - billDiscSharePaise);
    }

    const totalItemDiscPaise = itemDiscPaise + billDiscSharePaise;
    const netPaise = Math.max(0, subtotalPaise - totalItemDiscPaise);

    const itemClass = String(row?.taxClassification || 'TAXABLE').toUpperCase();
    const isItemTaxable = gstEnabled && taxType !== 'EXEMPT' && itemClass === 'TAXABLE';
    const effectiveRate = !isItemTaxable
      ? 0
      : overrideRate !== null
        ? overrideRate
        : Math.max(0, Number(row?.taxPct ?? row?.taxRate ?? 0));

    const inclusive = Boolean(row?.taxInclusive) || globalTaxInclusive;
    const taxablePaise = calculateTaxableAmount(netPaise, effectiveRate, inclusive, isItemTaxable && effectiveRate > 0);
    const { totalTaxPaise, cgstPaise, sgstPaise, igstPaise } = calculateItemTax(
      taxablePaise,
      effectiveRate,
      taxType,
      inclusive,
      netPaise,
    );
    const finalTotalPaise = taxablePaise + totalTaxPaise;

    return {
      key: row?.key,
      subtotal: fromPaise(subtotalPaise),
      itemDiscount: fromPaise(itemDiscPaise),
      itemDiscountType: appliedType,
      itemDiscountInput: inputVal,
      billDiscountShare: fromPaise(billDiscSharePaise),
      totalDiscount: fromPaise(totalItemDiscPaise),
      discountSource: row?.discountSource || (itemDiscPaise > 0 ? 'MANUAL' : 'NONE'),
      taxClassification: isItemTaxable && effectiveRate > 0 ? 'TAXABLE' : itemClass === 'TAXABLE' ? 'EXEMPT' : itemClass,
      taxRate: effectiveRate,
      taxableAmount: fromPaise(taxablePaise),
      cgstAmount: fromPaise(cgstPaise),
      sgstAmount: fromPaise(sgstPaise),
      igstAmount: fromPaise(igstPaise),
      taxAmount: fromPaise(totalTaxPaise),
      finalTotal: fromPaise(finalTotalPaise),
      _paise: {
        subtotalPaise,
        totalItemDiscPaise,
        taxablePaise,
        cgstPaise,
        sgstPaise,
        igstPaise,
        totalTaxPaise,
        finalTotalPaise,
        isGstApplicable: isItemTaxable && effectiveRate > 0,
      },
    };
  });

  const totalDiscountPaise = itemDiscTotalPaise + (billDiscPaise - remainingBillDisc);
  const taxableTotalPaise = items.reduce((s, i) => s + i._paise.taxablePaise, 0);
  const gstApplicablePaise = items.reduce(
    (s, i) => s + (i._paise.isGstApplicable ? i._paise.taxablePaise : 0),
    0,
  );
  const exemptTotalPaise = items.reduce(
    (s, i) => s + (!i._paise.isGstApplicable ? i._paise.taxablePaise : 0),
    0,
  );
  const cgstTotalPaise = items.reduce((s, i) => s + i._paise.cgstPaise, 0);
  const sgstTotalPaise = items.reduce((s, i) => s + i._paise.sgstPaise, 0);
  const igstTotalPaise = items.reduce((s, i) => s + i._paise.igstPaise, 0);
  const taxTotalPaise = cgstTotalPaise + sgstTotalPaise + igstTotalPaise;
  const itemsFinalPaise = items.reduce((s, i) => s + i._paise.finalTotalPaise, 0);

  const finalCalc = calculateFinalPayable({
    itemsFinalPaise,
    extraChargesPaise,
    autoRoundOff: Boolean(options.autoRoundOff),
    manualRoundOff: Number(options.roundOff || 0),
  });

  return {
    items,
    subtotal: fromPaise(grossSubtotalPaise),
    itemDiscountTotal: fromPaise(itemDiscTotalPaise),
    billDiscountTotal: fromPaise(billDiscPaise - remainingBillDisc),
    totalDiscount: fromPaise(totalDiscountPaise),
    taxableAmount: fromPaise(taxableTotalPaise),
    gstApplicableAmount: fromPaise(gstApplicablePaise),
    exemptAmount: fromPaise(exemptTotalPaise),
    cgstAmount: fromPaise(cgstTotalPaise),
    sgstAmount: fromPaise(sgstTotalPaise),
    igstAmount: fromPaise(igstTotalPaise),
    totalTax: fromPaise(taxTotalPaise),
    extraCharges: fromPaise(extraChargesPaise),
    rawTotal: finalCalc.rawTotal,
    roundOff: finalCalc.roundOff,
    grandTotal: finalCalc.grandTotal,
  };
}

export function calculateFinalPayable({
  itemsFinalPaise,
  extraChargesPaise,
  autoRoundOff = false,
  manualRoundOff = 0,
}) {
  const rawPaise = itemsFinalPaise + extraChargesPaise;
  const rawTotal = fromPaise(rawPaise);
  if (autoRoundOff) {
    const grandTotal = Math.round(rawTotal);
    const roundOff = round2(grandTotal - rawTotal);
    return { rawTotal, roundOff, grandTotal };
  }
  const manualRoundOffPaise = toPaise(manualRoundOff);
  const grandTotal = fromPaise(rawPaise + manualRoundOffPaise);
  const roundOff = fromPaise(manualRoundOffPaise);
  return { rawTotal, roundOff, grandTotal };
}
