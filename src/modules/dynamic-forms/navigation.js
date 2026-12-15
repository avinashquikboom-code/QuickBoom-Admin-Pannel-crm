import {
  faBoxArchive,
  faChartColumn,
  faClipboardList,
  faCopy,
  faFileCirclePlus,
  faLayerGroup,
} from '@fortawesome/free-solid-svg-icons';

export const formsNavigation = [
  { name: 'All Forms', href: '/admin/forms/all', icon: faCopy },
  { name: 'Create New Form', href: '/admin/forms/create', icon: faFileCirclePlus },
  { name: 'Form Templates', href: '/admin/forms/templates', icon: faLayerGroup },
  { name: 'Form Submissions', href: '/admin/forms/submissions', icon: faClipboardList },
  { name: 'Form Analytics', href: '/admin/forms/analytics', icon: faChartColumn },
  { name: 'Archived Forms', href: '/admin/forms/archived', icon: faBoxArchive },
];
