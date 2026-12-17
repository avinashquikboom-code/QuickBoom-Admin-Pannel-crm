import {
  PlusCircle,
  Unlink,
  Link,
  FileText,
  CalendarClock,
  Calendar,
  CalendarCheck,
  RefreshCw,
  Send,
  Handshake,
  Phone,
  Trophy,
  XCircle,
  Tag,
} from 'lucide-react';

/**
 * Centralized visual configuration for all 13 CRM Lead Statuses.
 * Maps both canonical keys and stage display names to Lucide icons and color tokens.
 */
export const LEAD_STATUS_VISUALS = {
  NEW: {
    label: 'New',
    icon: PlusCircle,
    iconBox: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400',
    pill: 'bg-blue-50/80 border-blue-200 text-blue-900 hover:border-blue-300 dark:bg-blue-950/40 dark:border-blue-800 dark:text-blue-200',
    selectedRow: 'bg-blue-50 border-blue-200 text-blue-900 dark:bg-blue-950/50 dark:border-blue-800 dark:text-blue-100',
    checkColor: 'text-blue-600 dark:text-blue-400',
  },
  NOT_CONNECTED: {
    label: 'Not Connected',
    icon: Unlink,
    iconBox: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    pill: 'bg-slate-50 border-slate-200 text-slate-800 hover:border-slate-300 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-200',
    selectedRow: 'bg-slate-100/80 border-slate-300 text-slate-900 dark:bg-slate-800 dark:border-slate-600 dark:text-slate-100',
    checkColor: 'text-slate-600 dark:text-slate-300',
  },
  CONNECTED: {
    label: 'Connected',
    icon: Link,
    iconBox: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
    pill: 'bg-emerald-50/80 border-emerald-200 text-emerald-900 hover:border-emerald-300 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200',
    selectedRow: 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/50 dark:border-emerald-800 dark:text-emerald-100',
    checkColor: 'text-emerald-600 dark:text-emerald-400',
  },
  DETAILS_SENT: {
    label: 'Details Shared',
    icon: FileText,
    iconBox: 'bg-purple-50 text-purple-600 dark:bg-purple-950/60 dark:text-purple-400',
    pill: 'bg-purple-50/80 border-purple-200 text-purple-900 hover:border-purple-300 dark:bg-purple-950/40 dark:border-purple-800 dark:text-purple-200',
    selectedRow: 'bg-purple-50 border-purple-200 text-purple-900 dark:bg-purple-950/50 dark:border-purple-800 dark:text-purple-100',
    checkColor: 'text-purple-600 dark:text-purple-400',
  },
  FOLLOW_UP: {
    label: 'Follow-up',
    icon: CalendarClock,
    iconBox: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400',
    pill: 'bg-blue-50/80 border-blue-200 text-blue-900 hover:border-blue-300 dark:bg-blue-950/40 dark:border-blue-800 dark:text-blue-200',
    selectedRow: 'bg-blue-50 border-blue-200 text-blue-900 dark:bg-blue-950/50 dark:border-blue-800 dark:text-blue-100',
    checkColor: 'text-blue-600 dark:text-blue-400',
  },
  VISIT_SCHEDULED: {
    label: 'Visit Scheduled',
    icon: Calendar,
    iconBox: 'bg-orange-50 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400',
    pill: 'bg-orange-50/80 border-orange-200 text-orange-900 hover:border-orange-300 dark:bg-orange-950/40 dark:border-orange-800 dark:text-orange-200',
    selectedRow: 'bg-orange-50 border-orange-200 text-orange-900 dark:bg-orange-950/50 dark:border-orange-800 dark:text-orange-100',
    checkColor: 'text-orange-600 dark:text-orange-400',
  },
  VISIT_COMPLETED: {
    label: 'Visit Completed',
    icon: CalendarCheck,
    iconBox: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
    pill: 'bg-emerald-50/80 border-emerald-200 text-emerald-900 hover:border-emerald-300 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200',
    selectedRow: 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/50 dark:border-emerald-800 dark:text-emerald-100',
    checkColor: 'text-emerald-600 dark:text-emerald-400',
  },
  RE_FOLLOW_UP: {
    label: 'Re-Follow-Up',
    icon: RefreshCw,
    iconBox: 'bg-purple-50 text-purple-600 dark:bg-purple-950/60 dark:text-purple-400',
    pill: 'bg-purple-50/80 border-purple-200 text-purple-900 hover:border-purple-300 dark:bg-purple-950/40 dark:border-purple-800 dark:text-purple-200',
    selectedRow: 'bg-purple-50 border-purple-200 text-purple-900 dark:bg-purple-950/50 dark:border-purple-800 dark:text-purple-100',
    checkColor: 'text-purple-600 dark:text-purple-400',
  },
  PROPOSAL_SENT: {
    label: 'Proposal Sent',
    icon: Send,
    iconBox: 'bg-teal-50 text-teal-600 dark:bg-teal-950/60 dark:text-teal-400',
    pill: 'bg-teal-50/80 border-teal-200 text-teal-900 hover:border-teal-300 dark:bg-teal-950/40 dark:border-teal-800 dark:text-teal-200',
    selectedRow: 'bg-teal-50 border-teal-200 text-teal-900 dark:bg-teal-950/50 dark:border-teal-800 dark:text-teal-100',
    checkColor: 'text-teal-600 dark:text-teal-400',
  },
  NEGOTIATION: {
    label: 'Negotiation',
    icon: Handshake,
    iconBox: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400',
    pill: 'bg-amber-50/80 border-amber-200 text-amber-900 hover:border-amber-300 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-200',
    selectedRow: 'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/50 dark:border-amber-800 dark:text-amber-100',
    checkColor: 'text-amber-600 dark:text-amber-400',
  },
  FINAL_CALL: {
    label: 'Final Call',
    icon: Phone,
    iconBox: 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400',
    pill: 'bg-rose-50/80 border-rose-200 text-rose-900 hover:border-rose-300 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-200',
    selectedRow: 'bg-rose-50 border-rose-200 text-rose-900 dark:bg-rose-950/50 dark:border-rose-800 dark:text-rose-100',
    checkColor: 'text-rose-600 dark:text-rose-400',
  },
  WON: {
    label: 'Won',
    icon: Trophy,
    iconBox: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
    pill: 'bg-emerald-50/80 border-emerald-200 text-emerald-900 hover:border-emerald-300 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200',
    selectedRow: 'bg-emerald-50 border-emerald-300 text-emerald-900 dark:bg-emerald-950/50 dark:border-emerald-700 dark:text-emerald-100',
    checkColor: 'text-emerald-600 dark:text-emerald-400',
  },
  LOST: {
    label: 'Lost',
    icon: XCircle,
    iconBox: 'bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400',
    pill: 'bg-red-50/80 border-red-200 text-red-900 hover:border-red-300 dark:bg-red-950/40 dark:border-red-800 dark:text-red-200',
    selectedRow: 'bg-red-50 border-red-200 text-red-900 dark:bg-red-950/50 dark:border-red-800 dark:text-red-100',
    checkColor: 'text-red-600 dark:text-red-400',
  },
};

const ALIAS_TO_CANONICAL = {
  NEW: 'NEW',
  NOT_CONNECTED: 'NOT_CONNECTED',
  CONTACTED: 'NOT_CONNECTED',
  CONNECTED: 'CONNECTED',
  CALL_BACK: 'CONNECTED',
  QUALIFIED: 'CONNECTED',
  DETAILS_SENT: 'DETAILS_SENT',
  DETAILS_SHARED: 'DETAILS_SENT',
  FOLLOW_UP: 'FOLLOW_UP',
  FOLLOWUP: 'FOLLOW_UP',
  VISIT_SCHEDULED: 'VISIT_SCHEDULED',
  VISIT: 'VISIT_SCHEDULED',
  VISIT_COMPLETED: 'VISIT_COMPLETED',
  VISIT_DONE: 'VISIT_COMPLETED',
  RE_FOLLOW_UP: 'RE_FOLLOW_UP',
  REFOLLOW_UP: 'RE_FOLLOW_UP',
  RE_FOLLOWUP: 'RE_FOLLOW_UP',
  PROPOSAL_SENT: 'PROPOSAL_SENT',
  PROPOSAL: 'PROPOSAL_SENT',
  NEGOTIATION: 'NEGOTIATION',
  FINAL_CALL: 'FINAL_CALL',
  WON: 'WON',
  CLOSED_WON: 'WON',
  CONVERTED: 'WON',
  LOST: 'LOST',
  CANCELLED: 'LOST',
};

const DEFAULT_VISUAL = {
  label: 'Status',
  icon: Tag,
  iconBox: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  pill: 'bg-slate-50 border-slate-200 text-slate-800 hover:border-slate-300 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-200',
  selectedRow: 'bg-slate-100 border-slate-300 text-slate-900 dark:bg-slate-800 dark:border-slate-600 dark:text-slate-100',
  checkColor: 'text-slate-600 dark:text-slate-300',
};

function normalizeToken(v) {
  return String(v || '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');
}

export function getLeadStatusVisual(stageOrKey) {
  if (!stageOrKey) return DEFAULT_VISUAL;
  const rawName = typeof stageOrKey === 'object' ? stageOrKey.name : null;
  const rawKey = typeof stageOrKey === 'object' ? stageOrKey.key || stageOrKey.status : stageOrKey;

  const byName = ALIAS_TO_CANONICAL[normalizeToken(rawName)];
  if (byName && LEAD_STATUS_VISUALS[byName]) return LEAD_STATUS_VISUALS[byName];

  const byKey = ALIAS_TO_CANONICAL[normalizeToken(rawKey)];
  if (byKey && LEAD_STATUS_VISUALS[byKey]) return LEAD_STATUS_VISUALS[byKey];

  return DEFAULT_VISUAL;
}
