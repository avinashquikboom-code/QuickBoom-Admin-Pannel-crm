'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, MessageSquare, Users } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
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

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#04913c]" />
        Loading Team Chat...
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-7xl grid-cols-1 gap-5 lg:grid-cols-12">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
          <MessageSquare className="h-4 w-4 text-[#04913c]" />
          Recent Conversations ({conversations.length})
        </h2>
        {conversations.length === 0 ? (
          <p className="text-xs text-slate-500">No conversations yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {conversations.map((c) => (
              <div key={c.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <div className="font-semibold text-slate-900">
                    {c.title || c.otherParticipant?.name || `Conversation #${c.id}`}
                  </div>
                  <div className="text-xs text-slate-500">
                    {c.lastMessage?.content || c.type || 'Direct / Group'}
                  </div>
                </div>
                {c.unreadCount > 0 && (
                  <span className="rounded-full bg-[#04913c] px-2 py-0.5 text-[11px] font-bold text-white">
                    {c.unreadCount}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
          <Users className="h-4 w-4 text-[#04913c]" />
          Development Team ({members.length})
        </h2>
        {members.length === 0 ? (
          <p className="text-xs text-slate-500">No team members found.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {members.map((m) => (
              <div key={m.id} className="py-2.5 text-sm">
                <div className="font-semibold text-slate-900">
                  {[m.firstName, m.lastName].filter(Boolean).join(' ') || m.name || m.email}
                </div>
                <div className="text-xs text-slate-500">
                  {m.designation?.name || m.designation || 'Developer'} • {m.employeeCode || ''}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
