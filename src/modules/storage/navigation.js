import {
  FileCheck2,
  FolderOpen,
  FolderTree,
  PieChart,
  Trash2,
  Users,
} from 'lucide-react';

export const storageNavigation = [
  { name: 'My Files', href: '/admin/storage/my-files', icon: FolderOpen },
  { name: 'Shared Files', href: '/admin/storage/shared-files', icon: FileCheck2 },
  { name: 'My Folders', href: '/admin/storage/my-folders', icon: FolderTree },
  { name: 'Storage Overview', href: '/admin/storage/overview', icon: PieChart },
  { name: 'Shared With Employees', href: '/admin/storage/shared-with-employees', icon: Users },
  { name: 'Recently Deleted', href: '/admin/storage/recently-deleted', icon: Trash2 },
];
