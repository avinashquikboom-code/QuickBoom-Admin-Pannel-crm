import {
  Archive,
  BarChart3,
  ClipboardList,
  FilePlus2,
  Files,
  LayoutTemplate,
} from 'lucide-react';

export const formsNavigation = [
  { name: 'All Forms', href: '/admin/forms/all', icon: Files },
  { name: 'Create New Form', href: '/admin/forms/create', icon: FilePlus2 },
  { name: 'Form Templates', href: '/admin/forms/templates', icon: LayoutTemplate },
  { name: 'Form Submissions', href: '/admin/forms/submissions', icon: ClipboardList },
  { name: 'Form Analytics', href: '/admin/forms/analytics', icon: BarChart3 },
  { name: 'Archived Forms', href: '/admin/forms/archived', icon: Archive },
];
