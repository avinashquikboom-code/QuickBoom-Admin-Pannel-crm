import { MessageSquare, Mail, Layers, PlusCircle, Megaphone, FileText, Video, Gift } from 'lucide-react';
import { faWhatsapp } from '@fortawesome/free-brands-svg-icons';
import { faCalendar } from '@fortawesome/free-regular-svg-icons';
import {
    faBell,
    faBolt,
    faBoxesStacked,
    faBullhorn,
    faCartShopping,
    faChartBar,
    faClock,
    faClockRotateLeft,
    faCreditCard,
    faDatabase,
    faDiagramProject,
    faEnvelope,
    faFileLines,
    faGear,
    faIdBadge,
    faImage,
    faIndustry,
    faLayerGroup,
    faLocationDot,
    faListCheck,
    faMessage,
    faMoneyBill,
    faPlus,
    faRectangleAd,
    faShieldHalved,
    faArrowTrendUp,
    faStore,
    faCheckCircle,
    faShareNodes,
    faStar,
    faTags,
    faTrash,
    faUsers,
    faVideo,
} from '@fortawesome/free-solid-svg-icons';

export const dataCaptureNavigation = [
    { name: 'Data Capture', href: '/admin/data-capture', icon: faDatabase, matchExact: true },
    { name: 'Usage & Quota', href: '/admin/data-capture/usage', icon: faChartBar },
    { name: 'Capture History', href: '/admin/data-capture/history', icon: faClockRotateLeft },
];

export const masterNavigation = [
    { name: 'Departments', href: '/admin/sections/departments', icon: faLayerGroup },
    { name: 'Stage Management', href: '/admin/sections/stage-management', icon: faDiagramProject },
    { name: 'Designations', href: '/admin/sections/designations', icon: faIdBadge },
    { name: 'Employee Types', href: '/admin/sections/employee-types', icon: faUsers },
    { name: 'Leave Types', href: '/admin/sections/leave-types', icon: faCalendar },
    { name: 'Leave Policies', href: '/admin/sections/leave-policies', icon: faFileLines },
    { name: 'Work Types', href: '/admin/sections/work-types', icon: faListCheck },
    { name: 'Task Status', href: '/admin/sections/task-status', icon: faListCheck },
    { name: 'Subscription Plans', href: '/admin/sections/subscription-plans', icon: faLayerGroup },
    { name: 'Point of Sale', href: '/admin/master/point-of-sale', icon: faCartShopping },
    { name: 'Expense Categories', href: '/admin/sections/expense-categories', icon: faTags },
    { name: 'Loan Types', href: '/admin/sections/loan-types', icon: faMoneyBill },
    { name: 'Payment Methods', href: '/admin/sections/payment-methods', icon: faCreditCard },
];

export const operationsNavigation = [
    { name: 'Tasks', href: '/admin/sections/tasks', icon: faListCheck },
    { name: 'Projects', href: '/admin/sections/projects', icon: faDiagramProject },
    { name: 'Production', href: '/admin/production/dashboard', icon: faIndustry },
    { name: 'Inventory', href: '/admin/sections/inventory', icon: faBoxesStacked },
    { name: 'Orders', href: '/admin/sections/orders', icon: faCartShopping },
];

export const whatsAppMarketingNavigation = [
    { name: 'All Templates', href: '/admin/sections/meta-templates', icon: Layers, matchExact: true },
    { name: 'Inbox', href: '/admin/sections/meta-inbox', icon: MessageSquare },
    { name: 'Add Single Template', href: '/admin/sections/meta-templates/create', icon: PlusCircle },
    { name: 'Campaigns', href: '/admin/sections/meta-templates/campaigns', icon: Megaphone },
    { name: 'Delivery Status', href: '/admin/sections/meta-templates/deliveries', icon: Layers },
];

export const emailMarketingNavigation = [
    { name: 'Email Templates', href: '/admin/sections/email-templates', icon: FileText },
];

export const contentNavigation = [
    { name: 'Home Banners', href: '/admin/content/banners', icon: faImage },
    { name: 'Marketing Videos', href: '/admin/content/videos', icon: faVideo },
    { name: 'Trending Content', href: '/admin/content/trending', icon: faChartBar },
];

export const businessGrowthNavigation = [
    { name: 'Overview', href: '/admin/business-growth?tab=overview', icon: faLayerGroup, matchExact: true },
    { name: 'Google Ads', href: '/admin/business-growth?tab=google-ads', icon: faBullhorn },
    { name: 'Business Profile', href: '/admin/business-growth?tab=business-profile', icon: faStore },
    { name: 'Reviews & Ratings', href: '/admin/business-growth?tab=reviews', icon: faStar },
    { name: 'Analytics', href: '/admin/business-growth?tab=analytics', icon: faChartBar },
    { name: 'Settings', href: '/admin/business-growth?tab=settings', icon: faGear },
];

/** @deprecated Alias for backwards compatibility */
export const businessAdsNavigation = businessGrowthNavigation;

export const marketingNavigation = [
    {
        name: "In App Ad's",
        icon: Video,
        href: '/admin/content/trending',
        children: contentNavigation,
    },
    {
        name: 'WhatsApp Marketing',
        icon: MessageSquare,
        href: '/admin/sections/meta-templates',
        children: whatsAppMarketingNavigation,
    },
    {
        name: 'Email Marketing',
        icon: Mail,
        href: '/admin/sections/email-templates',
        children: emailMarketingNavigation,
    },
    {
        name: 'Notifications', icon: faBell, href: '/admin/settings/notifications',
        children: [
            { name: 'Campaigns', href: '/admin/settings/notifications?tab=campaigns', icon: faBullhorn },
            { name: 'Announcements', href: '/admin/settings/notifications?tab=announcements', icon: faBell },
            { name: 'Delivery settings', href: '/admin/settings/notifications?tab=delivery', icon: faGear },
            { name: 'History', href: '/admin/settings/notifications?tab=history', icon: faClockRotateLeft },
        ],
    },
    {
        name: 'Gift Coupons',
        icon: Gift,
        href: '/admin/marketing/hopkid-coupons',
    },
];

/** @deprecated Replaced by whatsAppMarketingNavigation and emailMarketingNavigation */
export const templatesNavigation = [
    ...emailMarketingNavigation,
    {
        name: 'Meta Templates',
        href: '/admin/sections/meta-templates',
        icon: MessageSquare,
        children: whatsAppMarketingNavigation,
    },
];

export const aiSocialNavigation = [
    { name: 'AI Studio & Social', href: '/admin/ai-studio', icon: faStar },
    { name: 'AI Credits Management', href: '/admin/ai-credits', icon: faCreditCard },
];

export const influencerNavigation = [
    { name: 'Influencer Hub', href: '/admin/influencers', icon: faIdBadge },
    { name: 'Influencer Applications', href: '/admin/influencers/applications', icon: faUsers },
    { name: 'Influencer Bookings', href: '/admin/influencers/bookings', icon: faClock },
];

export const settingsNavigation = [
    { name: 'General Settings', href: '/admin/settings', icon: faGear, matchExact: true },
    { name: 'Integrations', href: '/admin/settings/integrations', icon: faBolt },
    { name: 'Meta Billing & Payments', href: '/admin/settings/integrations/meta-billing', icon: faCreditCard },
    // superAdminOnly: the sidebar hides this entry unless the user is a strict Super Admin.
    { name: 'IAP Settings', href: '/admin/settings/payment-verification', icon: faShieldHalved, superAdminOnly: true },
    { name: 'Google Maps Management', href: '/admin/settings/google-maps', icon: faLocationDot },
    { name: 'Data Management', href: '/admin/settings/data-management', icon: faTrash },
    { name: 'Activity Logs', href: '/admin/settings/activity-logs', icon: faChartBar },
];
