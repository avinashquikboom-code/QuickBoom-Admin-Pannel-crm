'use client';

import * as React from 'react';

/** A searchable, keyboard-operable selector whose results remain in the drawer flow. */
export function TemplateSelector({ label, items, value, onChange, disabled, loading, kind, isEligible }) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [active, setActive] = React.useState(0);
  const listId = React.useId();
  const root = React.useRef(null);
  const selected = items.find((item) => String(item.id) === String(value));
  const results = items.filter((item) => [item.name, item.templateName, item.subject, item.language, item.category, item.status].some((part) => String(part || '').toLowerCase().includes(query.trim().toLowerCase())));
  React.useEffect(() => { if (open) root.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); }, [open]);
  React.useEffect(() => { if (open && results[active]) document.getElementById(`${listId}-${results[active].id}`)?.scrollIntoView({ block: 'nearest' }); }, [active, open, listId, results]);
  React.useEffect(() => { const close = (event) => { if (!root.current?.contains(event.target)) setOpen(false); }; document.addEventListener('pointerdown', close); return () => document.removeEventListener('pointerdown', close); }, []);
  const choose = (item) => { if (item && isEligible(item)) { onChange(String(item.id)); setOpen(false); setQuery(''); } };
  return <div ref={root} className="min-w-0 space-y-1">
    <label htmlFor={`${listId}-input`} className="text-sm font-medium">{label}</label>
    <div className="flex gap-2"><input id={`${listId}-input`} role="combobox" aria-expanded={open} aria-controls={listId} aria-autocomplete="list" aria-activedescendant={open && results[active] ? `${listId}-${results[active].id}` : undefined} disabled={disabled} value={open ? query : (selected?.name || '')} placeholder={selected ? selected.name : 'Search templates…'} onFocus={() => { setOpen(true); setQuery(''); setActive(Math.max(0, results.findIndex((item) => String(item.id) === String(value)))); }} onChange={(event) => { setQuery(event.target.value); setActive(0); setOpen(true); }} onKeyDown={(event) => { if (event.key === 'ArrowDown') { event.preventDefault(); setOpen(true); setActive((index) => Math.min(index + 1, results.length - 1)); } else if (event.key === 'ArrowUp') { event.preventDefault(); setActive((index) => Math.max(index - 1, 0)); } else if (event.key === 'Enter' && open) { event.preventDefault(); choose(results[active]); } else if (event.key === 'Escape') { event.preventDefault(); setOpen(false); } }} className="h-10 min-w-0 flex-1 rounded-md border border-[#E2E8E5] px-3 text-sm" />{value && !disabled && <button type="button" className="rounded-md border px-3 text-sm" onClick={() => { onChange(''); setQuery(''); }}>Clear</button>}</div>
    {open && <div id={listId} role="listbox" className="max-h-56 overflow-y-auto rounded-md border border-[#E2E8E5] bg-white shadow-sm">{loading ? <p className="p-3 text-sm text-slate-500">Loading templates…</p> : !results.length ? <p className="p-3 text-sm text-slate-500">{items.length ? 'No results found.' : 'No templates available.'}</p> : results.map((item, index) => <div id={`${listId}-${item.id}`} role="option" aria-selected={String(item.id) === String(value)} aria-disabled={!isEligible(item)} key={item.id} onMouseEnter={() => setActive(index)} onClick={() => choose(item)} className={`cursor-pointer border-b px-3 py-2 text-sm last:border-0 ${index === active ? 'bg-emerald-50' : ''} ${String(item.id) === String(value) ? 'font-semibold text-emerald-800' : ''} ${!isEligible(item) ? 'opacity-50' : ''}`}><div>{item.name}</div><div className="text-xs font-normal text-slate-500">{kind === 'email' ? [item.subject, item.isActive === false ? 'Inactive' : 'Active', item.updatedAt && `Updated ${new Date(item.updatedAt).toLocaleDateString()}`].filter(Boolean).join(' · ') : [item.templateName, item.language, item.category, item.status].filter(Boolean).join(' · ')}</div></div>)}</div>}
  </div>;
}

export function requiredVariables(template, kind) {
  if (!template) return [];
  const text = kind === 'email' ? [template.subject, template.body] : [template.headerContent, template.body, template.footer, JSON.stringify(template.buttons || '')];
  return [...new Set(text.flatMap((part) => [...String(part || '').matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)].map((match) => match[1])))];
}

const DEFAULT_CRM_EMAIL_FIELDS = [
  { key: 'leadName', label: 'Lead name', group: 'CRM / Lead Fields', sample: 'Aarav Sharma' },
  { key: 'companyName', label: 'Company name', group: 'CRM / Lead Fields', sample: 'Quik Boom Marketing Agency' },
  { key: 'leadPhone', label: 'Customer phone', group: 'CRM / Lead Fields', sample: '+91 9876543210' },
  { key: 'customerEmail', label: 'Customer email', group: 'CRM / Lead Fields', sample: 'aarav@example.com' },
  { key: 'assignedEmployeeName', label: 'Assigned employee name', group: 'CRM / Lead Fields', sample: 'Riya Patel' },
  { key: 'stage', label: 'Lead stage', group: 'CRM / Lead Fields', sample: 'Proposal Sent' },
];

const DEFAULT_CRM_WHATSAPP_FIELDS = [
  { key: 'leadName', label: 'Lead name', group: 'CRM / Lead Fields', sample: 'Aarav Sharma' },
  { key: 'businessName', label: 'Business name', group: 'CRM / Lead Fields', sample: 'Sharma Enterprises' },
  { key: 'phone', label: 'Customer phone', group: 'CRM / Lead Fields', sample: '+91 9876543210' },
  { key: 'assignedEmployeeName', label: 'Assigned employee name', group: 'CRM / Lead Fields', sample: 'Riya Patel' },
  { key: 'assignedEmployeePhone', label: 'Assigned employee phone', group: 'CRM / Lead Fields', sample: '+91 9811122233' },
  { key: 'companyName', label: 'Company name', group: 'CRM / Lead Fields', sample: 'Quik Boom Marketing Agency' },
  { key: 'stage', label: 'Lead stage', group: 'CRM / Lead Fields', sample: 'Proposal Sent' },
];

const DEFAULT_FOLLOW_UP_FIELDS = [
  { key: 'follow_up_date', label: 'Follow-up Date', group: 'Follow-up / Scheduling Fields', sample: '07 Dec 2026' },
  { key: 'follow_up_time', label: 'Follow-up Time', group: 'Follow-up / Scheduling Fields', sample: '03:30 PM' },
  { key: 'follow_up_datetime', label: 'Follow-up Date & Time', group: 'Follow-up / Scheduling Fields', sample: '07 Dec 2026, 03:30 PM' },
  { key: 'follow_up_notes', label: 'Follow-up Notes', group: 'Follow-up / Scheduling Fields', sample: 'Follow-up scheduled with client' },
  { key: 'assigned_employee_name', label: 'Assigned Executive Name', group: 'Follow-up / Scheduling Fields', sample: 'Assigned Executive' },
  { key: 'assigned_employee_phone', label: 'Assigned Executive Phone', group: 'Follow-up / Scheduling Fields', sample: '+91 9811122233' },
];

const DEFAULT_POS_PROPOSAL_FIELDS = [
  { key: 'proposal_number', label: 'Proposal Number', group: 'POS / Proposal Fields', sample: 'POS-20261206-4255' },
  { key: 'customer_name', label: 'Customer Name', group: 'POS / Proposal Fields', sample: 'Aarav Sharma' },
  { key: 'proposal_date', label: 'Proposal Date', group: 'POS / Proposal Fields', sample: '06 Dec 2026' },
  { key: 'package_name', label: 'Package Name', group: 'POS / Proposal Fields', sample: 'QB Growth Plan' },
  { key: 'package_start_date', label: 'Package Start Date', group: 'POS / Proposal Fields', sample: '07 Dec 2026' },
  { key: 'package_end_date', label: 'Package End Date', group: 'POS / Proposal Fields', sample: '06 Jan 2027' },
  { key: 'subtotal', label: 'Subtotal', group: 'POS / Proposal Fields', sample: '₹15,000.00' },
  { key: 'discount', label: 'Discount', group: 'POS / Proposal Fields', sample: '₹1,500.00' },
  { key: 'net_total', label: 'Net Total', group: 'POS / Proposal Fields', sample: '₹13,500.00' },
  { key: 'valid_until', label: 'Valid Until', group: 'POS / Proposal Fields', sample: '13 Dec 2026' },
];

export function VariableMapping({ template, kind, value, onChange, disabled, fieldRegistry }) {
  const variables = requiredVariables(template, kind);
  let mapping = {};
  try { mapping = value ? JSON.parse(value) : {}; } catch { /* Existing malformed data is reported on save. */ }
  const defaultFields = kind === 'email'
    ? [...DEFAULT_CRM_EMAIL_FIELDS, ...DEFAULT_FOLLOW_UP_FIELDS, ...DEFAULT_POS_PROPOSAL_FIELDS]
    : [...DEFAULT_CRM_WHATSAPP_FIELDS, ...DEFAULT_FOLLOW_UP_FIELDS, ...DEFAULT_POS_PROPOSAL_FIELDS];
  const registeredFields = Array.isArray(fieldRegistry?.[kind]) && fieldRegistry[kind].length > 0
    ? fieldRegistry[kind]
    : defaultFields;
  const groups = Array.from(new Set(registeredFields.map((f) => f.group || 'Fields')));
  const knownIds = new Set(registeredFields.map((f) => f.key));
  const sampleByKey = Object.fromEntries(registeredFields.map((f) => [f.key, f.sample || f.label]));
  const isDocumentHeader = kind === 'whatsapp' && String(template?.headerType || '').toUpperCase() === 'DOCUMENT';
  const set = (key, source) => onChange(JSON.stringify({ ...mapping, [key]: source }, null, 2));
  if (!template) return null;
  return (
    <div className="space-y-3">
      <h4 className="text-sm font-semibold">Required variables</h4>
      {isDocumentHeader && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900">
          <span className="font-semibold">Document Header:</span> Generated Proposal PDF is automatically attached to this template&apos;s <span className="font-mono">DOCUMENT</span> header when sending a POS proposal.
        </div>
      )}
      {variables.length === 0 ? (
        <p className="text-xs text-slate-500">No variables detected.</p>
      ) : (
        variables.map((key) => {
          const source = mapping[key] || '';
          const custom = source && !knownIds.has(source);
          return (
            <div key={key} className="grid gap-1 sm:grid-cols-[1fr_2fr] sm:items-center">
              <span className="text-sm font-mono">{`{{${key}}}`}</span>
              <div>
                <select
                  aria-label={`Mapping for ${key}`}
                  disabled={disabled}
                  className="h-10 w-full rounded-md border border-[#E2E8E5] bg-white px-2 text-sm"
                  value={custom ? '__custom' : source}
                  onChange={(event) => set(key, event.target.value === '__custom' ? ' ' : event.target.value)}
                >
                  <option value="">Select a field</option>
                  {groups.map((group) => (
                    <optgroup key={group} label={group}>
                      {registeredFields
                        .filter((f) => (f.group || 'Fields') === group)
                        .map((f) => (
                          <option value={f.key} key={f.key}>
                            {f.label}
                          </option>
                        ))}
                    </optgroup>
                  ))}
                  <option value="__custom">Custom value</option>
                </select>
                {custom && (
                  <input
                    aria-label={`Custom value for ${key}`}
                    disabled={disabled}
                    className="mt-1 h-10 w-full rounded-md border px-2 text-sm"
                    value={source}
                    onChange={(event) => set(key, event.target.value || ' ')}
                    placeholder="Enter a value"
                  />
                )}
              </div>
            </div>
          );
        })
      )}
      {variables.some((key) => mapping[key]) && (
        <div className="rounded-md border border-[#E2E8E5] bg-slate-50/80 p-2.5 text-xs text-slate-600">
          <p className="mb-1 font-semibold text-slate-700">Sample Resolved Preview</p>
          <div className="space-y-0.5 font-mono">
            {variables
              .filter((key) => mapping[key])
              .map((key) => {
                const target = mapping[key];
                const sample = sampleByKey[target] || String(target || '').trim();
                return (
                  <div key={key} className="truncate">
                    <span className="text-slate-500">{`{{${key}}}`}:</span>{' '}
                    <span className="text-slate-800">{sample || '—'}</span>
                  </div>
                );
              })}
          </div>
        </div>
      )}
    </div>
  );
}
