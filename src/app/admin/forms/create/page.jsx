'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import FormBuilderWorkspace from '@/components/dynamic-forms/FormBuilderWorkspace';

export default function CreateFormPage() {
  const router = useRouter();
  return (
    <div className="p-6">
      <FormBuilderWorkspace
        onSaved={(saved) => {
          if (saved?.id) {
            router.replace(`/admin/forms/${saved.id}/edit`);
          }
        }}
      />
    </div>
  );
}
