'use client';

import * as React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  ExternalLink,
  GripVertical,
  Info,
  KeyRound,
  MessageSquareReply,
  Phone,
  Plus,
  ShoppingBag,
  Trash2,
  Workflow,
} from 'lucide-react';
import api from '../../../../lib/api';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const COUNTRY_CODES = ['+91', '+1', '+44', '+971', '+65', '+61', '+49', '+33'];

const BUTTON_GROUPS = [
  {
    group: 'Call to Action',
    options: [
      { key: 'URL_STATIC', type: 'URL', isDynamic: false, label: 'URL – Static URL' },
      { key: 'URL_DYNAMIC', type: 'URL', isDynamic: true, label: 'URL – Dynamic URL' },
      { key: 'PHONE_NUMBER', type: 'PHONE_NUMBER', label: 'Phone Number' },
      { key: 'COPY_CODE', type: 'COPY_CODE', label: 'Copy Code' },
      { key: 'FLOW', type: 'FLOW', label: 'WhatsApp Flow' },
      { key: 'VOICE_CALL', type: 'VOICE_CALL', label: 'WhatsApp Calling' },
    ],
  },
  {
    group: 'Quick Reply',
    options: [
      { key: 'QUICK_REPLY', type: 'QUICK_REPLY', label: 'Quick Reply' },
    ],
  },
  {
    group: 'Authentication',
    options: [
      { key: 'OTP_COPY', type: 'OTP', otpType: 'COPY_CODE', label: 'Copy OTP' },
      { key: 'OTP_ONE_TAP', type: 'OTP', otpType: 'ONE_TAP', label: 'One-Tap Autofill' },
      { key: 'OTP_ZERO_TAP', type: 'OTP', otpType: 'ZERO_TAP', label: 'Zero-Tap Authentication' },
    ],
  },
  {
    group: 'Commerce',
    options: [
      { key: 'CATALOG', type: 'CATALOG', label: 'Catalog' },
      { key: 'MPM', type: 'MPM', label: 'Multi-Product' },
    ],
  },
];

export function buttonOptionKey(btn) {
  const t = String(btn?.type || 'URL').toUpperCase();
  if (t === 'URL') {
    return btn?.isDynamic || /\{\{1\}\}/.test(String(btn?.url || '')) ? 'URL_DYNAMIC' : 'URL_STATIC';
  }
  if (t === 'OTP') {
    const ot = String(btn?.otpType || btn?.otp_type || 'COPY_CODE').toUpperCase();
    if (ot === 'ONE_TAP') return 'OTP_ONE_TAP';
    if (ot === 'ZERO_TAP') return 'OTP_ZERO_TAP';
    return 'OTP_COPY';
  }
  return t;
}

function defaultButtonForKey(key) {
  switch (key) {
    case 'URL_STATIC':
      return { type: 'URL', isDynamic: false, text: 'Visit Website', url: 'https://' };
    case 'URL_DYNAMIC':
      return { type: 'URL', isDynamic: true, text: 'Track Order', url: 'https://example.com/{{1}}', sampleValue: 'https://example.com/123' };
    case 'PHONE_NUMBER':
      return { type: 'PHONE_NUMBER', text: 'Call Us', countryCode: '+91', phoneNumber: '+91' };
    case 'COPY_CODE':
      return { type: 'COPY_CODE', text: 'Copy Offer Code', example: 'SAVE20' };
    case 'FLOW':
      return { type: 'FLOW', text: 'Open Form', flowId: '', flowAction: 'navigate', navigateScreen: '' };
    case 'VOICE_CALL':
      return { type: 'VOICE_CALL', text: 'Call on WhatsApp' };
    case 'OTP_COPY':
      return { type: 'OTP', otpType: 'COPY_CODE', text: 'Copy Code', codeExpirationMinutes: 10, addSecurityRecommendation: true };
    case 'OTP_ONE_TAP':
      return { type: 'OTP', otpType: 'ONE_TAP', text: 'Copy Code', autofillText: 'Autofill', packageName: '', signatureHash: '', codeExpirationMinutes: 10, addSecurityRecommendation: true };
    case 'OTP_ZERO_TAP':
      return { type: 'OTP', otpType: 'ZERO_TAP', text: 'Copy Code', autofillText: 'Autofill', packageName: '', signatureHash: '', zeroTapTermsAccepted: false, codeExpirationMinutes: 10, addSecurityRecommendation: true };
    case 'CATALOG':
      return { type: 'CATALOG', text: 'View Catalog', catalogId: '', thumbnailProductRetailerId: '' };
    case 'MPM':
      return { type: 'MPM', text: 'View Products', catalogId: '', thumbnailProductRetailerId: '', productRetailerIds: [] };
    default:
      return { type: 'QUICK_REPLY', text: 'Interested', payload: '', automationWorkflowId: '' };
  }
}

export function ActionButtonsBuilder({ category = 'UTILITY', buttons = [], onChange }) {
  const [capabilities, setCapabilities] = React.useState(null);
  const [flows, setFlows] = React.useState([]);
  const [catalogs, setCatalogs] = React.useState([]);
  const [productsByCatalog, setProductsByCatalog] = React.useState({});
  const [dragIdx, setDragIdx] = React.useState(null);

  const upperCat = String(category || 'UTILITY').toUpperCase();
  const limits = capabilities?.limits?.[upperCat] || (
    upperCat === 'AUTHENTICATION'
      ? { maxTotal: 1, URL: 0, PHONE_NUMBER: 0, COPY_CODE: 0, FLOW: 0, CATALOG: 0, MPM: 0, VOICE_CALL: 0, QUICK_REPLY: 0, OTP: 1 }
      : { maxTotal: 10, URL: 2, PHONE_NUMBER: 1, COPY_CODE: 1, FLOW: 1, CATALOG: 1, MPM: 1, VOICE_CALL: 1, QUICK_REPLY: 10, OTP: 0 }
  );

  React.useEffect(() => {
    let active = true;
    Promise.all([
      api.get('/templates/meta/capabilities').catch(() => null),
      api.get('/templates/meta/flows').catch(() => ({ flows: [] })),
      api.get('/templates/meta/catalogs').catch(() => ({ catalogs: [] })),
    ]).then(([capRes, flowRes, catRes]) => {
      if (!active) return;
      if (capRes) setCapabilities(capRes?.data || capRes);
      setFlows(Array.isArray(flowRes?.flows) ? flowRes.flows : Array.isArray(flowRes?.data?.flows) ? flowRes.data.flows : []);
      setCatalogs(Array.isArray(catRes?.catalogs) ? catRes.catalogs : Array.isArray(catRes?.data?.catalogs) ? catRes.data.catalogs : []);
    });
    return () => { active = false; };
  }, []);

  const loadProductsForCatalog = async (catalogId) => {
    if (!catalogId || productsByCatalog[catalogId]) return;
    try {
      const res = await api.get(`/templates/meta/catalogs/${encodeURIComponent(catalogId)}/products`);
      const list = Array.isArray(res?.products) ? res.products : Array.isArray(res?.data?.products) ? res.data.products : [];
      setProductsByCatalog((prev) => ({ ...prev, [catalogId]: list }));
    } catch {
      setProductsByCatalog((prev) => ({ ...prev, [catalogId]: [] }));
    }
  };

  const counts = React.useMemo(() => {
    const map = {};
    for (const b of buttons) {
      const t = String(b?.type || '').toUpperCase();
      map[t] = (map[t] || 0) + 1;
    }
    return map;
  }, [buttons]);

  const getDisabledReason = (opt, currentIdx = -1) => {
    const t = opt.type;
    if (upperCat === 'AUTHENTICATION' && t !== 'OTP') {
      return 'Authentication templates only support OTP buttons';
    }
    if (upperCat !== 'AUTHENTICATION' && t === 'OTP') {
      return 'OTP buttons are only available for Authentication templates';
    }
    const currentType = currentIdx >= 0 ? String(buttons[currentIdx]?.type || '').toUpperCase() : null;
    const countExcludingCurrent = (counts[t] || 0) - (currentType === t ? 1 : 0);
    const maxForType = limits[t] ?? 0;
    if (countExcludingCurrent >= maxForType) {
      return `Meta allows at most ${maxForType} ${t.replace('_', ' ')} button(s) in ${upperCat}`;
    }
    if (t === 'CATALOG' && (counts.MPM || 0) > (currentType === 'MPM' ? 1 : 0)) {
      return 'Cannot combine Catalog with Multi-Product (MPM)';
    }
    if (t === 'MPM' && (counts.CATALOG || 0) > (currentType === 'CATALOG' ? 1 : 0)) {
      return 'Cannot combine Multi-Product (MPM) with Catalog';
    }
    const elig = capabilities?.eligibility?.[t];
    if (elig && elig.enabled === false) {
      return elig.reason || `Not eligible on current WABA / API ${capabilities?.apiVersion || ''}`;
    }
    return null;
  };

  const maxTotal = limits.maxTotal ?? 10;
  const canAddMore = buttons.length < maxTotal;

  const addDefaultButton = () => {
    const firstValid = upperCat === 'AUTHENTICATION'
      ? defaultButtonForKey('OTP_COPY')
      : defaultButtonForKey('QUICK_REPLY');
    onChange([...buttons, firstValid]);
  };

  const updateAt = (idx, patchObj) => {
    const next = [...buttons];
    next[idx] = { ...next[idx], ...patchObj };
    onChange(next);
  };

  const moveButton = (from, to) => {
    if (to < 0 || to >= buttons.length || from === to) return;
    const next = [...buttons];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  };

  return (
    <div className="space-y-3 pt-2 border-t border-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Label className="text-xs font-semibold text-slate-700">
            Action Buttons ({buttons.length}/{maxTotal} max for {upperCat})
          </Label>
          <p className="text-[10px] text-slate-400">
            Meta Cloud API {capabilities?.apiVersion || 'v21.0'} · Drag to reorder · Category-aware limits enforced
          </p>
        </div>
        {canAddMore && (
          <button
            type="button"
            onClick={addDefaultButton}
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200"
          >
            <Plus className="size-3.5" /> Add Button
          </button>
        )}
      </div>

      {buttons.length === 0 ? (
        <p className="text-[11px] text-slate-400 italic py-1">No action buttons added.</p>
      ) : (
        <div className="space-y-2.5">
          {buttons.map((btn, idx) => {
            const optKey = buttonOptionKey(btn);
            const bType = String(btn.type || '').toUpperCase();
            const catalogId = btn.catalogId || '';
            const catalogProducts = catalogId ? (productsByCatalog[catalogId] || []) : [];

            return (
              <div
                key={idx}
                draggable={buttons.length > 1}
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIdx !== null && dragIdx !== idx) moveButton(dragIdx, idx);
                  setDragIdx(null);
                }}
                className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3 space-y-2.5 text-xs"
              >
                {/* Row 1: Drag Handle + Grouped Type Select + Reorder + Delete */}
                <div className="flex flex-wrap items-center gap-2">
                  {buttons.length > 1 && (
                    <span className="cursor-grab text-slate-400 hover:text-slate-600" title="Drag to reorder">
                      <GripVertical className="size-4" />
                    </span>
                  )}
                  <select
                    value={optKey}
                    onChange={(e) => {
                      const nextBtn = defaultButtonForKey(e.target.value);
                      const next = [...buttons];
                      next[idx] = nextBtn;
                      onChange(next);
                    }}
                    className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800 font-semibold min-w-[190px]"
                  >
                    {BUTTON_GROUPS.map((grp) => (
                      <optgroup key={grp.group} label={grp.group}>
                        {grp.options.map((opt) => {
                          const reason = getDisabledReason(opt, idx);
                          return (
                            <option
                              key={opt.key}
                              value={opt.key}
                              disabled={Boolean(reason) && opt.key !== optKey}
                              title={reason || ''}
                            >
                              {opt.label}{reason && opt.key !== optKey ? ' (Unavailable)' : ''}
                            </option>
                          );
                        })}
                      </optgroup>
                    ))}
                  </select>

                  {!['COPY_CODE', 'OTP'].includes(bType) && (
                    <Input
                      value={btn.text || ''}
                      maxLength={25}
                      onChange={(e) => updateAt(idx, { text: e.target.value })}
                      placeholder="Button Text (max 25 chars)"
                      className="h-8 text-xs grow min-w-[140px] border-slate-200 bg-white rounded-lg"
                    />
                  )}

                  <div className="flex items-center gap-1 ml-auto">
                    {buttons.length > 1 && (
                      <>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveButton(idx, idx - 1)}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                          title="Move up"
                        >
                          <ArrowUp className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === buttons.length - 1}
                          onClick={() => moveButton(idx, idx + 1)}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                          title="Move down"
                        >
                          <ArrowDown className="size-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => onChange(buttons.filter((_, i) => i !== idx))}
                      className="p-1 text-slate-400 hover:text-rose-600"
                      title="Remove button"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>

                {/* Dynamic Configuration Fields per Button Type */}
                {bType === 'URL' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <div className={optKey === 'URL_DYNAMIC' ? '' : 'sm:col-span-2'}>
                      <Label className="text-[10px] text-slate-500">
                        {optKey === 'URL_DYNAMIC' ? 'Dynamic URL (with {{1}})' : 'Static Website URL'}
                      </Label>
                      <Input
                        value={btn.url || ''}
                        onChange={(e) => updateAt(idx, { url: e.target.value })}
                        placeholder={optKey === 'URL_DYNAMIC' ? 'https://example.com/{{1}}' : 'https://example.com'}
                        className="h-8 text-xs bg-white border-slate-200"
                      />
                    </div>
                    {optKey === 'URL_DYNAMIC' && (
                      <div>
                        <Label className="text-[10px] text-slate-500">Sample Variable URL (Required by Meta)</Label>
                        <Input
                          value={btn.sampleValue || ''}
                          onChange={(e) => updateAt(idx, { sampleValue: e.target.value })}
                          placeholder="https://example.com/order-123"
                          className="h-8 text-xs bg-white border-slate-200"
                        />
                      </div>
                    )}
                  </div>
                )}

                {bType === 'PHONE_NUMBER' && (
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <div>
                      <Label className="text-[10px] text-slate-500">Country Code</Label>
                      <select
                        value={btn.countryCode || '+91'}
                        onChange={(e) => {
                          const code = e.target.value;
                          const digits = String(btn.phoneNumber || '').replace(/^\+\d{1,3}/, '').replace(/\D/g, '');
                          updateAt(idx, { countryCode: code, phoneNumber: `${code}${digits}` });
                        }}
                        className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                      >
                        {COUNTRY_CODES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-2">
                      <Label className="text-[10px] text-slate-500">Phone Number</Label>
                      <Input
                        value={btn.phoneNumber || ''}
                        onChange={(e) => updateAt(idx, { phoneNumber: e.target.value })}
                        placeholder="+919876543210"
                        className="h-8 text-xs bg-white border-slate-200"
                      />
                    </div>
                  </div>
                )}

                {bType === 'QUICK_REPLY' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <div>
                      <Label className="text-[10px] text-slate-500">Send-Time Reply Payload (Internal)</Label>
                      <Input
                        value={btn.payload || ''}
                        onChange={(e) => updateAt(idx, { payload: e.target.value })}
                        placeholder="e.g. INTERESTED_DEMO (not sent in Meta creation)"
                        className="h-8 text-xs bg-white border-slate-200"
                      />
                    </div>
                    <div>
                      <Label className="text-[10px] text-slate-500">Automation / Workflow Trigger (Optional)</Label>
                      <Input
                        value={btn.automationWorkflowId || ''}
                        onChange={(e) => updateAt(idx, { automationWorkflowId: e.target.value })}
                        placeholder="e.g. STAGE_QUALIFIED or workflow key"
                        className="h-8 text-xs bg-white border-slate-200"
                      />
                    </div>
                  </div>
                )}

                {bType === 'COPY_CODE' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <div>
                      <Label className="text-[10px] text-slate-500">Button Label (Meta Standard)</Label>
                      <Input
                        value={btn.text || 'Copy offer code'}
                        onChange={(e) => updateAt(idx, { text: e.target.value })}
                        className="h-8 text-xs bg-white border-slate-200"
                      />
                    </div>
                    <div>
                      <Label className="text-[10px] text-slate-500">Sample Coupon Code (max 15 chars)</Label>
                      <Input
                        value={btn.example || btn.sampleCode || ''}
                        maxLength={15}
                        onChange={(e) => updateAt(idx, { example: e.target.value, sampleCode: e.target.value })}
                        placeholder="e.g. SAVE20"
                        className="h-8 text-xs bg-white border-slate-200 font-mono"
                      />
                    </div>
                  </div>
                )}

                {bType === 'FLOW' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                    <div>
                      <Label className="text-[10px] text-slate-500">Connected WhatsApp Flow</Label>
                      <select
                        value={btn.flowId || ''}
                        onChange={(e) => updateAt(idx, { flowId: e.target.value })}
                        className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                      >
                        <option value="">{flows.length ? 'Select Published Flow...' : 'No flows found on WABA'}</option>
                        {flows.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name} ({f.status})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label className="text-[10px] text-slate-500">Flow Action</Label>
                      <select
                        value={btn.flowAction || 'navigate'}
                        onChange={(e) => updateAt(idx, { flowAction: e.target.value })}
                        className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                      >
                        <option value="navigate">Navigate to Screen</option>
                        <option value="data_exchange">Data Exchange</option>
                      </select>
                    </div>
                    <div>
                      <Label className="text-[10px] text-slate-500">Initial Screen (Optional)</Label>
                      <Input
                        value={btn.navigateScreen || ''}
                        onChange={(e) => updateAt(idx, { navigateScreen: e.target.value })}
                        placeholder="e.g. WELCOME_SCREEN"
                        className="h-8 text-xs bg-white border-slate-200"
                      />
                    </div>
                  </div>
                )}

                {bType === 'OTP' && (
                  <div className="space-y-2 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div>
                        <Label className="text-[10px] text-slate-500">Copy Button Text</Label>
                        <Input
                          value={btn.text || 'Copy Code'}
                          onChange={(e) => updateAt(idx, { text: e.target.value })}
                          className="h-8 text-xs bg-white border-slate-200"
                        />
                      </div>
                      {(optKey === 'OTP_ONE_TAP' || optKey === 'OTP_ZERO_TAP') && (
                        <div>
                          <Label className="text-[10px] text-slate-500">Autofill Button Text</Label>
                          <Input
                            value={btn.autofillText || 'Autofill'}
                            onChange={(e) => updateAt(idx, { autofillText: e.target.value })}
                            className="h-8 text-xs bg-white border-slate-200"
                          />
                        </div>
                      )}
                      <div>
                        <Label className="text-[10px] text-slate-500">OTP Expiration (mins)</Label>
                        <Input
                          type="number"
                          min={1}
                          max={90}
                          value={btn.codeExpirationMinutes ?? 10}
                          onChange={(e) => updateAt(idx, { codeExpirationMinutes: Number(e.target.value) })}
                          className="h-8 text-xs bg-white border-slate-200"
                        />
                      </div>
                    </div>
                    {(optKey === 'OTP_ONE_TAP' || optKey === 'OTP_ZERO_TAP') && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <Label className="text-[10px] text-slate-500">Android Package Name *</Label>
                          <Input
                            value={btn.packageName || ''}
                            onChange={(e) => updateAt(idx, { packageName: e.target.value })}
                            placeholder="com.quickboom.crm"
                            className="h-8 text-xs bg-white border-slate-200 font-mono"
                          />
                        </div>
                        <div>
                          <Label className="text-[10px] text-slate-500">App Signature Hash (11 chars) *</Label>
                          <Input
                            value={btn.signatureHash || ''}
                            onChange={(e) => updateAt(idx, { signatureHash: e.target.value })}
                            placeholder="K8a1b2C3d4E"
                            className="h-8 text-xs bg-white border-slate-200 font-mono"
                          />
                        </div>
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-700">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={btn.addSecurityRecommendation !== false}
                          onChange={(e) => updateAt(idx, { addSecurityRecommendation: e.target.checked })}
                          className="accent-emerald-700"
                        />
                        <span>Include Meta security recommendation</span>
                      </label>
                      {optKey === 'OTP_ZERO_TAP' && (
                        <label className="flex items-center gap-1.5 cursor-pointer text-amber-800">
                          <input
                            type="checkbox"
                            checked={Boolean(btn.zeroTapTermsAccepted)}
                            onChange={(e) => updateAt(idx, { zeroTapTermsAccepted: e.target.checked })}
                            className="accent-emerald-700"
                          />
                          <span>Accept Zero-Tap Terms &amp; Consent *</span>
                        </label>
                      )}
                    </div>
                  </div>
                )}

                {(bType === 'CATALOG' || bType === 'MPM') && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <div>
                      <Label className="text-[10px] text-slate-500">Connected Catalog</Label>
                      <select
                        value={catalogId}
                        onChange={(e) => {
                          const cid = e.target.value;
                          updateAt(idx, { catalogId: cid });
                          loadProductsForCatalog(cid);
                        }}
                        className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                      >
                        <option value="">{catalogs.length ? 'Select Catalog...' : 'No catalogs connected'}</option>
                        {catalogs.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.product_count ?? 0} products)
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label className="text-[10px] text-slate-500">Thumbnail Product Retailer ID</Label>
                      {catalogProducts.length > 0 ? (
                        <select
                          value={btn.thumbnailProductRetailerId || ''}
                          onChange={(e) => updateAt(idx, { thumbnailProductRetailerId: e.target.value })}
                          className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                        >
                          <option value="">Select Product...</option>
                          {catalogProducts.map((p) => (
                            <option key={p.id} value={p.retailer_id}>
                              {p.name} ({p.retailer_id})
                            </option>
                          ))}
                        </select>
                      ) : (
                        <Input
                          value={btn.thumbnailProductRetailerId || ''}
                          onChange={(e) => updateAt(idx, { thumbnailProductRetailerId: e.target.value })}
                          placeholder="e.g. SKU-1001"
                          className="h-8 text-xs bg-white border-slate-200"
                        />
                      )}
                    </div>
                  </div>
                )}

                {bType === 'VOICE_CALL' && (
                  <div className="flex items-center gap-2 rounded-lg bg-emerald-50/70 border border-emerald-200 px-2.5 py-1.5 text-[11px] text-emerald-800">
                    <Info className="size-3.5 shrink-0" />
                    <span>
                      WhatsApp Calling button enabled for Graph API {capabilities?.apiVersion || 'v21.0'}. Ensure Calling is enabled on your WABA phone number.
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function previewButtonIcon(type) {
  const t = String(type || '').toUpperCase();
  if (t === 'URL') return ExternalLink;
  if (t === 'PHONE_NUMBER' || t === 'VOICE_CALL') return Phone;
  if (t === 'COPY_CODE' || t === 'OTP') return Copy;
  if (t === 'FLOW') return Workflow;
  if (t === 'CATALOG' || t === 'MPM') return ShoppingBag;
  if (t === 'QUICK_REPLY') return MessageSquareReply;
  return KeyRound;
}
