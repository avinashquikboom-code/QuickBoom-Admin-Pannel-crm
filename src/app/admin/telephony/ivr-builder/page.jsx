'use client';

import * as React from 'react';
import { CheckCircle2, GitBranch, History, Plus, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { toast } from '@/hooks/use-toast';
import { listIvrFlows, publishIvrFlow, saveIvrFlowDraft, telephonyError } from '@/modules/telephony/telephony-api';

const NODE_TYPES = [
  'WELCOME',
  'VOICE_PROMPT',
  'KEYPAD_INPUT',
  'DEPARTMENT_ROUTING',
  'EMPLOYEE_EXTENSION',
  'QUEUE',
  'BUSINESS_HOURS',
  'HOLIDAY_ROUTING',
  'VOICEMAIL',
  'CALL_TRANSFER',
  'END_CALL',
];

const DEFAULT_NODES = [
  { id: 'n1', type: 'WELCOME', label: 'Welcome Greeting', config: { text: 'Welcome to Quickboom. Press 1 for Sales, 2 for Support, 3 for Accounts, 4 for HR, 0 for Reception.' } },
  { id: 'n2', type: 'KEYPAD_INPUT', label: 'Main IVR Menu', config: { timeout: 8, retries: 2 } },
  { id: 'n3', type: 'QUEUE', label: 'Sales Queue (Press 1)', config: { queue: 'Sales' } },
  { id: 'n4', type: 'QUEUE', label: 'Support Queue (Press 2)', config: { queue: 'Customer Support' } },
];

const DEFAULT_EDGES = [
  { id: 'e1', source: 'n1', target: 'n2', label: 'next' },
  { id: 'e2', source: 'n2', target: 'n3', label: 'DTMF 1' },
  { id: 'e3', source: 'n2', target: 'n4', label: 'DTMF 2' },
];

export default function IvrFlowBuilderPage() {
  const [flows, setFlows] = React.useState([]);
  const [selectedFlowId, setSelectedFlowId] = React.useState(null);
  const [name, setName] = React.useState('Main Business IVR');
  const [nodes, setNodes] = React.useState(DEFAULT_NODES);
  const [edges, setEdges] = React.useState(DEFAULT_EDGES);
  const [newNodeType, setNewNodeType] = React.useState('VOICE_PROMPT');
  const [newNodeLabel, setNewNodeLabel] = React.useState('');
  const [edgeFrom, setEdgeFrom] = React.useState('n1');
  const [edgeTo, setEdgeTo] = React.useState('n2');
  const [edgeLabel, setEdgeLabel] = React.useState('DTMF 1');
  const [saving, setSaving] = React.useState(false);

  const load = React.useCallback(async () => {
    try {
      const list = await listIvrFlows();
      setFlows(Array.isArray(list) ? list : []);
    } catch (err) {
      toast.error(telephonyError(err));
    }
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const addNode = () => {
    const id = `n${Date.now().toString().slice(-4)}`;
    setNodes((prev) => [...prev, { id, type: newNodeType, label: newNodeLabel.trim() || newNodeType, config: {} }]);
    setNewNodeLabel('');
  };

  const addEdge = () => {
    if (!edgeFrom || !edgeTo || edgeFrom === edgeTo) return;
    setEdges((prev) => [...prev, { id: `e${Date.now()}`, source: edgeFrom, target: edgeTo, label: edgeLabel || 'next' }]);
  };

  const handleSaveDraft = async () => {
    setSaving(true);
    try {
      const res = await saveIvrFlowDraft({ id: selectedFlowId || undefined, name, isDefault: true, nodes, edges });
      setSelectedFlowId(res?.flow?.id || selectedFlowId);
      toast.success('IVR flow draft saved.');
      load();
    } catch (err) {
      toast.error(telephonyError(err));
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!selectedFlowId) {
      toast.error('Save draft first before publishing.');
      return;
    }
    setSaving(true);
    try {
      await publishIvrFlow(selectedFlowId);
      toast.success('IVR flow validated and published!');
      load();
    } catch (err) {
      toast.error(telephonyError(err));
    } finally {
      setSaving(false);
    }
  };

  const activeFlow = flows.find((f) => f.id === selectedFlowId);

  return (
    <div className="space-y-5 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A]">
            <GitBranch className="size-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Visual IVR Flow Builder</h1>
            <p className="text-sm text-slate-500">Design, validate, version, and publish multi-level incoming &amp; outgoing IVR call flows.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" disabled={saving} onClick={handleSaveDraft} className="rounded-xl">
            <Save className="mr-1.5 size-4" /> Save Draft
          </Button>
          <Button type="button" disabled={saving} onClick={handlePublish} className="rounded-xl bg-[#16A34A] text-white">
            <CheckCircle2 className="mr-1.5 size-4" /> Validate &amp; Publish
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center gap-3">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="IVR Flow Name" className="max-w-xs rounded-xl" />
            <select
              value={selectedFlowId || ''}
              onChange={(e) => {
                const f = flows.find((x) => x.id === Number(e.target.value));
                if (f) {
                  setSelectedFlowId(f.id);
                  setName(f.name);
                  const latest = f.versions?.[0];
                  if (latest) {
                    setNodes(latest.nodesJson || []);
                    setEdges(latest.edgesJson || []);
                  }
                }
              }}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="">New Flow</option>
              {flows.map((f) => (
                <option key={f.id} value={f.id}>{f.name} ({f.status})</option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3">
            <select value={newNodeType} onChange={(e) => setNewNodeType(e.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs">
              {NODE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <Input value={newNodeLabel} onChange={(e) => setNewNodeLabel(e.target.value)} placeholder="Node label" className="h-9 max-w-[200px] rounded-lg" />
            <Button type="button" onClick={addNode} className="h-9 rounded-lg bg-[#16A34A] px-3 text-xs text-white">
              <Plus className="mr-1 size-3.5" /> Add Node
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {nodes.map((node) => (
              <div key={node.id} className="rounded-xl border border-emerald-200 bg-emerald-50/30 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded bg-[#16A34A] px-2 py-0.5 text-[10px] font-bold text-white">{node.type}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setNodes((prev) => prev.filter((n) => n.id !== node.id));
                      setEdges((prev) => prev.filter((e) => e.source !== node.id && e.target !== node.id));
                    }}
                    className="text-rose-500"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
                <div className="mt-1.5 font-semibold text-slate-900">{node.label}</div>
                <div className="mt-0.5 text-[11px] text-slate-500">ID: {node.id}</div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 p-3.5">
            <h3 className="text-xs font-bold uppercase text-slate-500">Connections ({edges.length})</h3>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <select value={edgeFrom} onChange={(e) => setEdgeFrom(e.target.value)} className="h-9 rounded-lg border px-2 text-xs">
                {nodes.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}
              </select>
              <span className="text-xs text-slate-400">→</span>
              <select value={edgeTo} onChange={(e) => setEdgeTo(e.target.value)} className="h-9 rounded-lg border px-2 text-xs">
                {nodes.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}
              </select>
              <Input value={edgeLabel} onChange={(e) => setEdgeLabel(e.target.value)} placeholder="Condition (e.g. DTMF 1)" className="h-9 max-w-[140px] rounded-lg text-xs" />
              <Button type="button" variant="outline" onClick={addEdge} className="h-9 rounded-lg text-xs">Connect</Button>
            </div>
            <ul className="mt-2 space-y-1 text-xs text-slate-700">
              {edges.map((e) => (
                <li key={e.id} className="flex items-center justify-between rounded bg-slate-50 px-2.5 py-1">
                  <span>{e.source} → <b>{e.label}</b> → {e.target}</span>
                  <button type="button" onClick={() => setEdges((prev) => prev.filter((x) => x.id !== e.id))} className="text-rose-500">Remove</button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <History className="size-4 text-[#16A34A]" /> Version History &amp; Rollback
          </h2>
          <div className="mt-3 space-y-2">
            {(activeFlow?.versions || []).map((v) => (
              <div key={v.id} className="flex items-center justify-between rounded-xl border border-slate-100 p-2.5 text-xs">
                <div>
                  <div className="font-semibold">v{v.versionNumber} {v.isPublished ? '(Published)' : '(Draft)'}</div>
                  <div className="text-slate-400">{new Date(v.createdAt).toLocaleString('en-IN')}</div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => publishIvrFlow(activeFlow.id, v.id).then(() => { toast.success(`Rolled back to v${v.versionNumber}`); load(); })}
                  className="h-7 rounded-lg px-2 text-[11px]"
                >
                  Publish v{v.versionNumber}
                </Button>
              </div>
            ))}
            {!activeFlow?.versions?.length ? <p className="text-xs text-slate-400">Save a draft to track versions.</p> : null}
          </div>
        </div>
      </div>
    </div>
  );
}
