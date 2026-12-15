import {
  faChartPie,
  faFileCircleCheck,
  faFolderOpen,
  faFolderTree,
  faTrash,
  faUsers,
} from '@fortawesome/free-solid-svg-icons';

export const storageNavigation = [
  { name: 'My Files', href: '/admin/storage/my-files', icon: faFolderOpen },
  { name: 'Shared Files', href: '/admin/storage/shared-files', icon: faFileCircleCheck },
  { name: 'My Folders', href: '/admin/storage/my-folders', icon: faFolderTree },
  { name: 'Storage Overview', href: '/admin/storage/overview', icon: faChartPie },
  { name: 'Shared With Employees', href: '/admin/storage/shared-with-employees', icon: faUsers },
  { name: 'Recently Deleted', href: '/admin/storage/recently-deleted', icon: faTrash },
];
