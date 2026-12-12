'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import {
  dynamicFormsError,
  getDynamicForm,
} from '@/modules/dynamic-forms/dynamic-forms-api';
import FormBuilderWorkspace from '@/components/dynamic-forms/FormBuilderWorkspace';

export default function EditFormPage() {
  const params = useParams();
  const id = params?.id;
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    getDynamicForm(id)
      .then((res) => {
        if (active) setForm(res);
      })
      .catch((err) => {
        toast({
          title: 'Failed to load form',
          description: dynamicFormsError(err),
          variant: 'destructive',
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-600" />
        Loading Form Builder...
      </div>
    );
  }

  if (!form) {
    return <div className="p-6 text-sm text-rose-600">Form not found.</div>;
  }

  return (
    <div className="p-6">
      <FormBuilderWorkspace initialForm={form} onSaved={setForm} />
    </div>
  );
}
