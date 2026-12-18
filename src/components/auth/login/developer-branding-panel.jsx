'use client';

import { FontAwesomeIcon } from '@/components/icons/FontAwesomeIcon';
import {
  faBug,
  faCode,
  faCodeBranch,
  faListCheck,
  faShieldHalved,
} from '@fortawesome/free-solid-svg-icons';

export const DEV_BRAND = {
  bg: '#0B1210',
  panel: '#101A17',
  card: '#0F1916',
  border: 'rgba(255,255,255,0.09)',
  text: '#E6F2EC',
  muted: '#8AA399',
  accent: '#34D399',
};

const TOOLS = [
  { icon: faListCheck, label: 'Tasks & Sprints', desc: 'Assigned work, priorities' },
  { icon: faBug, label: 'Issues', desc: 'Bugs, QA & triage' },
  { icon: faCodeBranch, label: 'Projects', desc: 'Releases & resources' },
  { icon: faShieldHalved, label: 'Work Sessions', desc: 'Attendance & time' },
];

function TerminalPreview() {
  const lines = [
    { c: DEV_BRAND.muted, t: '$ qb auth --department engineering' },
    { c: DEV_BRAND.text, t: '✓ verifying department access' },
    { c: DEV_BRAND.text, t: '✓ loading assigned projects' },
    { c: DEV_BRAND.accent, t: '→ workspace ready' },
  ];
  return (
    <div
      className="w-full max-w-md overflow-hidden rounded-xl font-mono text-[12px]"
      style={{ background: DEV_BRAND.bg, border: `1px solid ${DEV_BRAND.border}` }}
      aria-hidden
    >
      <div
        className="flex items-center gap-1.5 px-3 py-2"
        style={{ borderBottom: `1px solid ${DEV_BRAND.border}` }}
      >
        <span className="size-2.5 rounded-full bg-[#FF5F57]" />
        <span className="size-2.5 rounded-full bg-[#FEBC2E]" />
        <span className="size-2.5 rounded-full bg-[#28C840]" />
        <span className="ml-2 text-[10px]" style={{ color: DEV_BRAND.muted }}>
          developer@qb-suite
        </span>
      </div>
      <div className="space-y-1.5 px-4 py-3.5">
        {lines.map((l) => (
          <p key={l.t} style={{ color: l.c }}>
            {l.t}
          </p>
        ))}
        <p style={{ color: DEV_BRAND.accent }}>
          <span className="inline-block h-3.5 w-1.5 animate-pulse bg-current align-middle" />
        </p>
      </div>
    </div>
  );
}

export function DeveloperBrandingPanel() {
  return (
    <section
      className="relative hidden min-h-0 flex-col justify-center overflow-hidden px-8 py-8 lg:flex lg:w-[45%] lg:shrink-0 xl:px-12"
      style={{ background: DEV_BRAND.panel, borderRight: `1px solid ${DEV_BRAND.border}` }}
      aria-label="Developer workspace introduction"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            'linear-gradient(#34D399 1px, transparent 1px), linear-gradient(90deg, #34D399 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 -left-24 size-80 rounded-full opacity-20 blur-3xl"
        style={{ backgroundColor: DEV_BRAND.accent }}
      />

      <div className="relative z-10">
        <div className="flex items-center gap-3">
          <div
            className="flex size-11 items-center justify-center rounded-[13px]"
            style={{ background: 'rgba(52,211,153,0.12)', border: '1px solid rgba(52,211,153,0.3)' }}
          >
            <FontAwesomeIcon icon={faCode} className="size-5" style={{ color: DEV_BRAND.accent }} aria-hidden />
          </div>
          <div>
            <p className="text-lg font-bold leading-none tracking-tight text-white">QB Suite</p>
            <p
              className="mt-1 text-[10px] font-semibold uppercase tracking-[0.2em]"
              style={{ color: DEV_BRAND.accent }}
            >
              Developer Workspace
            </p>
          </div>
        </div>

        <h1 className="mt-8 max-w-md text-[1.85rem] font-bold leading-[1.18] tracking-tight text-white xl:text-[2.15rem]">
          Ship work. <span style={{ color: DEV_BRAND.accent }}>Track everything.</span>
        </h1>
        <p className="mt-3 max-w-[26rem] text-sm leading-relaxed" style={{ color: DEV_BRAND.muted }}>
          Your tasks, issues, projects and work sessions in one place, built for the engineering team.
        </p>

        <div className="mt-6 grid max-w-lg grid-cols-2 gap-3">
          {TOOLS.map(({ icon, label, desc }) => (
            <div
              key={label}
              className="flex items-start gap-2.5 rounded-xl px-3 py-2.5"
              style={{ background: 'rgba(255,255,255,0.04)', border: `1px solid ${DEV_BRAND.border}` }}
            >
              <FontAwesomeIcon
                icon={icon}
                className="mt-1 size-3.5 shrink-0"
                style={{ color: DEV_BRAND.accent }}
                aria-hidden
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">{label}</p>
                <p className="mt-0.5 truncate text-[11px]" style={{ color: DEV_BRAND.muted }}>
                  {desc}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-7">
          <TerminalPreview />
        </div>
      </div>
    </section>
  );
}


