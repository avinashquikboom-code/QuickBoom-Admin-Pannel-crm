'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Loader2, Layers } from 'lucide-react';
import { getLeadStatusVisual } from '@/modules/crm/lead-status-config';

/**
 * Reusable, portal-rendered premium CRM Lead Status Dropdown.
 * Supports all 13 statuses with Lucide icons, tinted icon containers,
 * selected-row highlight + checkmark, keyboard navigation, and Escape/outside-click close.
 */
export function LeadStatusDropdown({
  stages = [],
  value = '',
  onChange,
  disabled = false,
  loading = false,
  valueType = 'id', // 'id' (stage.id || stage.key) | 'key' (stage.key)
  includeAllOption = false,
  allOptionLabel = 'All stages',
  ariaLabel = 'Select lead status',
  className = '',
  size = 'sm', // 'sm' | 'md'
}) {
  const [open, setOpen] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(-1);
  const [menuStyle, setMenuStyle] = React.useState(null);
  const triggerRef = React.useRef(null);
  const menuRef = React.useRef(null);

  const options = React.useMemo(() => {
    const list = (stages || []).map((s) => ({
      value: String(valueType === 'key' ? s.key : s.id || s.key),
      label: `${s.name}${s.isActive === false ? ' (inactive)' : ''}`,
      stage: s,
      visual: getLeadStatusVisual(s),
    }));
    if (includeAllOption) {
      return [
        {
          value: '',
          label: allOptionLabel,
          stage: null,
          visual: {
            icon: Layers,
            iconBox: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
            pill: 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-200',
            selectedRow: 'bg-slate-100 border-slate-300 text-slate-900 dark:bg-slate-800 dark:border-slate-600 dark:text-slate-100',
            checkColor: 'text-slate-700 dark:text-slate-200',
          },
        },
        ...list,
      ];
    }
    return list;
  }, [stages, valueType, includeAllOption, allOptionLabel]);

  const currentValue = String(value ?? '');
  const selectedOption =
    options.find((opt) => opt.value === currentValue) ||
    options.find((opt) => opt.stage?.key && opt.stage.key === currentValue) ||
    null;

  const selectedVisual = selectedOption?.visual || getLeadStatusVisual(currentValue);
  const SelectedIcon = selectedVisual.icon;

  const updateMenuPosition = React.useCallback(() => {
    if (!triggerRef.current || typeof window === 'undefined') return;
    const rect = triggerRef.current.getBoundingClientRect();
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    const menuWidth = Math.max(228, Math.min(272, rect.width + 60));
    const estimatedHeight = Math.min(336, options.length * 42 + 16);

    let left = rect.left;
    if (left + menuWidth > viewportW - 12) {
      left = Math.max(12, viewportW - menuWidth - 12);
    }

    const spaceBelow = viewportH - rect.bottom - 12;
    const openUpward = spaceBelow < estimatedHeight && rect.top > spaceBelow;
    const top = openUpward
      ? Math.max(12, rect.top - estimatedHeight - 6)
      : Math.min(viewportH - estimatedHeight - 12, rect.bottom + 6);

    setMenuStyle({
      position: 'fixed',
      top: `${top}px`,
      left: `${left}px`,
      width: `${menuWidth}px`,
      zIndex: 9999,
    });
  }, [options.length]);

  React.useEffect(() => {
    if (!open) return;
    updateMenuPosition();
    const idx = options.findIndex((o) => o.value === currentValue);
    setActiveIndex(idx >= 0 ? idx : 0);

    const handleScrollOrResize = () => updateMenuPosition();
    const handlePointerDown = (e) => {
      if (
        triggerRef.current?.contains(e.target) ||
        menuRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, updateMenuPosition, options, currentValue]);

  const handleSelect = (opt) => {
    setOpen(false);
    if (opt.value !== currentValue) {
      onChange?.(opt.value, opt.stage);
    }
  };

  const handleTriggerKeyDown = (e) => {
    if (disabled || loading) return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else if (e.key === 'ArrowDown') {
        setActiveIndex((prev) => (prev + 1) % Math.max(1, options.length));
      } else if (e.key === 'Enter' && activeIndex >= 0 && options[activeIndex]) {
        handleSelect(options[activeIndex]);
      }
    } else if (open && e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + options.length) % Math.max(1, options.length));
    }
  };

  const sizeClasses =
    size === 'md'
      ? 'h-9 px-2.5 text-xs gap-2'
      : 'h-7 px-2 text-[11px] gap-1.5';

  const iconBoxTriggerClasses = size === 'md' ? 'size-5 rounded-md' : 'size-4 rounded-md';
  const iconTriggerClasses = size === 'md' ? 'size-3.5' : 'size-3';

  return (
    <div className={`relative inline-block ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled || loading}
        onClick={() => !disabled && !loading && setOpen((v) => !v)}
        onKeyDown={handleTriggerKeyDown}
        className={`inline-flex w-full items-center justify-between rounded-full border font-semibold transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 disabled:cursor-not-allowed disabled:opacity-60 ${sizeClasses} ${selectedVisual.pill}`}
      >
        <span className="inline-flex items-center gap-1.5 min-w-0">
          <span
            className={`inline-flex shrink-0 items-center justify-center ${iconBoxTriggerClasses} ${selectedVisual.iconBox}`}
          >
            <SelectedIcon className={iconTriggerClasses} strokeWidth={2.1} />
          </span>
          <span className="truncate">
            {selectedOption?.label || currentValue || 'Select status'}
          </span>
        </span>
        {loading ? (
          <Loader2 className="size-3.5 shrink-0 animate-spin opacity-80" />
        ) : (
          <ChevronDown
            className={`size-3.5 shrink-0 opacity-70 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          />
        )}
      </button>

      {open &&
        menuStyle &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label={ariaLabel}
            style={menuStyle}
            className="rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-[0_14px_36px_-8px_rgba(15,23,42,0.18)] ring-1 ring-slate-900/5 dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="max-h-[320px] overflow-y-auto space-y-1 pr-0.5">
              {options.map((opt, idx) => {
                const Icon = opt.visual.icon;
                const isSelected = opt.value === currentValue;
                const isFocused = idx === activeIndex;
                return (
                  <button
                    key={opt.value || '__all__'}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => handleSelect(opt)}
                    className={`flex w-full items-center justify-between gap-2.5 rounded-xl border px-2.5 py-2 text-left text-xs font-medium transition-all duration-150 ${
                      isSelected
                        ? `${opt.visual.selectedRow} font-semibold shadow-xs`
                        : isFocused
                          ? 'border-transparent bg-slate-100/80 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                          : 'border-transparent text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`inline-flex size-7 shrink-0 items-center justify-center rounded-lg ${opt.visual.iconBox}`}
                      >
                        <Icon className="size-3.5" strokeWidth={2.1} />
                      </span>
                      <span className="truncate">{opt.label}</span>
                    </span>
                    {isSelected && (
                      <Check
                        className={`size-4 shrink-0 ${opt.visual.checkColor}`}
                        strokeWidth={2.5}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
