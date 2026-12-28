'use client';

import * as React from 'react';
import { BadgePercent, ChevronDown, Search, UserCheck, X } from 'lucide-react';
import { Input } from '@/components/ui/input';

function EmployeeAvatar({ name, profileImage }) {
  const initials = String(name || 'E')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  if (profileImage) {
    return (
      <img
        src={profileImage}
        alt={name}
        className="size-8 shrink-0 rounded-full border border-slate-200 object-cover"
      />
    );
  }
  return (
    <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[11px] font-bold text-[#107569]">
      {initials || 'TC'}
    </div>
  );
}

export function PosTelecallerCard({
  telecallers = [],
  selectedTelecaller,
  onSelectTelecaller,
  required = false,
  loading = false,
  variant = 'card',
}) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const boxRef = React.useRef(null);

  React.useEffect(() => {
    const onOutside = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return telecallers;
    return telecallers.filter((t) =>
      [t.fullName, t.employeeCode, t.department, t.designation]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q)),
    );
  }, [telecallers, query]);

  if (variant === 'inline') {
    return (
      <div ref={boxRef} className="relative">
        <div
          className={`flex h-9 w-full items-center justify-between gap-2 rounded-lg border px-2.5 text-xs transition-colors ${
            selectedTelecaller
              ? 'border-emerald-300 bg-emerald-50/70 text-slate-900'
              : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-white'
          }`}
        >
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="flex min-w-0 flex-1 items-center gap-2 text-left"
          >
            <UserCheck className="size-4 shrink-0 text-emerald-600" />
            {selectedTelecaller ? (
              <span className="truncate font-semibold text-slate-900">
                {selectedTelecaller.fullName}
                <span className="ml-1 font-normal text-slate-500">
                  ({selectedTelecaller.employeeCode})
                </span>
              </span>
            ) : (
              <span className="truncate text-slate-500">
                {loading
                  ? 'Loading telecallers...'
                  : required
                    ? 'Select Telecaller *'
                    : 'Telecaller (Optional)...'}
              </span>
            )}
          </button>
          {selectedTelecaller ? (
            <button
              type="button"
              onClick={() => onSelectTelecaller(null)}
              title="Clear telecaller"
              className="shrink-0 rounded p-0.5 text-rose-500 hover:bg-rose-50"
            >
              <X className="size-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              className="shrink-0 text-slate-400"
            >
              <ChevronDown className="size-4" />
            </button>
          )}
        </div>

        {open && (
          <div className="absolute left-0 right-0 z-50 mt-1 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
            <div className="relative mb-2">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search telecaller..."
                className="h-8 pl-8 text-xs"
                autoFocus
              />
            </div>
            <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <div className="px-2 py-3 text-center text-xs text-slate-500">
                  No active eligible telecallers found.
                </div>
              ) : (
                filtered.map((emp) => {
                  const isSelected = selectedTelecaller?.id === emp.id;
                  return (
                    <button
                      key={emp.id}
                      type="button"
                      onClick={() => {
                        onSelectTelecaller(emp);
                        setOpen(false);
                        setQuery('');
                      }}
                      className={`flex w-full items-center justify-between gap-2 px-2 py-2 text-left text-xs transition-colors hover:bg-emerald-50 ${
                        isSelected ? 'bg-emerald-50/70' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <EmployeeAvatar name={emp.fullName} profileImage={emp.profileImage} />
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-slate-900">
                            {emp.fullName}
                          </div>
                          <div className="truncate text-[10.5px] text-slate-500">
                            {emp.employeeCode}
                            {emp.designation ? ` · ${emp.designation}` : ''}
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-[#107569]">
                        {emp.commission?.label || 'Configured'}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      ref={boxRef}
      className="relative rounded-xl border border-slate-200 bg-white p-3 shadow-2xs space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
          <UserCheck className="size-3.5 text-emerald-600" />
          Telecaller Assignment
          {required && <span className="text-rose-600">*</span>}
        </h3>
        {selectedTelecaller && (
          <button
            type="button"
            onClick={() => onSelectTelecaller(null)}
            className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-rose-600 hover:underline"
          >
            <X className="size-3" />
            Clear
          </button>
        )}
      </div>

      {selectedTelecaller ? (
        <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/60 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <EmployeeAvatar
                name={selectedTelecaller.fullName}
                profileImage={selectedTelecaller.profileImage}
              />
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-slate-900">
                  {selectedTelecaller.fullName}
                </div>
                <div className="truncate text-[10.5px] text-slate-500">
                  {selectedTelecaller.employeeCode}
                  {selectedTelecaller.designation
                    ? ` · ${selectedTelecaller.designation}`
                    : ''}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              className="shrink-0 rounded-md border border-emerald-200 bg-white px-2 py-1 text-[10.5px] font-semibold text-[#107569] hover:bg-emerald-50"
            >
              Change
            </button>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-emerald-200/60 pt-1.5 text-[10.5px]">
            <span className="inline-flex items-center gap-1 text-slate-600">
              <BadgePercent className="size-3.5 text-[#107569]" />
              Commission Rule
            </span>
            <span className="font-semibold text-[#107569]">
              {selectedTelecaller.commission?.label || 'Standard role rule'}
            </span>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex h-9 w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-left text-xs text-slate-600 hover:border-emerald-300 hover:bg-white"
        >
          <span className="truncate">
            {loading
              ? 'Loading telecallers...'
              : 'Select telecaller for commission attribution...'}
          </span>
          <ChevronDown className="size-4 shrink-0 text-slate-400" />
        </button>
      )}

      {open && (
        <div className="absolute left-0 right-0 z-40 mt-1 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
          <div className="relative mb-2">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, code, designation..."
              className="h-8 pl-8 text-xs"
              autoFocus
            />
          </div>
          <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <div className="px-2 py-3 text-center text-xs text-slate-500">
                No active eligible telecallers found.
              </div>
            ) : (
              filtered.map((emp) => {
                const isSelected = selectedTelecaller?.id === emp.id;
                return (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => {
                      onSelectTelecaller(emp);
                      setOpen(false);
                      setQuery('');
                    }}
                    className={`flex w-full items-center justify-between gap-2 px-2 py-2 text-left text-xs transition-colors hover:bg-emerald-50 ${
                      isSelected ? 'bg-emerald-50/70' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <EmployeeAvatar name={emp.fullName} profileImage={emp.profileImage} />
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-slate-900">
                          {emp.fullName}
                        </div>
                        <div className="truncate text-[10.5px] text-slate-500">
                          {emp.employeeCode}
                          {emp.designation ? ` · ${emp.designation}` : ''}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-[#107569]">
                      {emp.commission?.label || 'Configured'}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
