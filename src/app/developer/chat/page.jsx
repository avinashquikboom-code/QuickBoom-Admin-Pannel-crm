'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, MessageSquare, Users } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { Avatar, Card, CardHeader, EmptyState, LoadingState, Page, PageHeader } from '@/components/developer/ui';
import { devApiGet } from '@/lib/api/developer-client';

export default function DeveloperChatPage() {
  const [conversations, setConversations] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      devApiGet('/dev-app/chat/conversations').catch(() => ({ items: [] })),
      devApiGet('/dev-app/chat/team-members').catch(() => ({ items: [] })),
    ])
      .then(([convRes, memRes]) => {
        setConversations(
          Array.isArray(convRes?.items)
            ? convRes.items
            : Array.isArray(convRes)
              ? convRes
              : [],
        );
        setMembers(
          Array.isArray(memRes?.items)
            ? memRes.items
            : Array.isArray(memRes)
              ? memRes
              : [],
        );
      })
      .catch((err) => toast.error(err?.message || 'Failed to load team chat'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState label="Loading team chat…" />;

  const nameOf = (m) => [m.firstName, m.lastName].filter(Boolean).join(' ') || m.name || m.email || 'Member';

  return (
    <Page>
      <PageHeader eyebrow="Team Chat" title="Team Chat" subtitle="Conversations and the people in your development team." />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader icon={MessageSquare} title="Conversations" subtitle={`${conversations.length} total`} />
          {conversations.length === 0 ? (
            <EmptyState icon={MessageSquare} title="No conversations yet" text="Start chatting with your team from the mobile app." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {conversations.map((c) => {
                const title = c.title || c.otherParticipant?.name || `Conversation #${c.id}`;
                return (
                  <li key={c.id} className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-slate-50/70 sm:px-5">
                    <Avatar name={title} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900">{title}</p>
                      <p className="truncate text-xs text-slate-500">{c.lastMessage?.content || c.type || 'Direct / Group'}</p>
                    </div>
                    {c.unreadCount > 0 && (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-600 px-1.5 text-[11px] font-bold text-white">
                        {c.unreadCount}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader icon={Users} title="Development Team" subtitle={`${members.length} member${members.length === 1 ? '' : 's'}`} />
          {members.length === 0 ? (
            <EmptyState icon={Users} title="No team members found" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {members.map((m) => (
                <li key={m.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <Avatar name={nameOf(m)} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">{nameOf(m)}</p>
                    <p className="truncate text-xs text-slate-500">
                      {m.designation?.name || m.designation || 'Developer'}
                      {m.employeeCode ? ` · ${m.employeeCode}` : ''}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </Page>
  );
}
