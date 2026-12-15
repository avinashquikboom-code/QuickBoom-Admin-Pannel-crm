'use client';

import { ScrollArea } from '@/components/ui/scroll-area';
import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
    faBriefcase,
    faBullhorn,
    faBullseye,
    faCartShopping,
    faChartBar,
    faChevronDown,
    faClipboardList,
    faClone,
    faDatabase,
    faFileLines,
    faGauge,
    faGear,
    faHardDrive,
    faPhone,
    faRightFromBracket,
    faStar,
    faUser,
    faVideo,
    faBolt,
    faIndustry,
    faArrowTrendUp,
    faDiagramProject,
} from '@fortawesome/free-solid-svg-icons';
import { navigation as crm } from '@/modules/crm/navigation';
import { navigation as hrm, projectNavigation } from '@/modules/hrm/navigation';
import { navigation as customer } from '@/modules/customer/navigation';
import { storageNavigation } from '@/modules/storage/navigation';
import { telephonyNavigation } from '@/modules/telephony/navigation';
import { formsNavigation } from '@/modules/dynamic-forms/navigation';
import {
    aiSocialNavigation,
    businessGrowthNavigation,
    contentNavigation,
    dataCaptureNavigation,
    emailMarketingNavigation,
    influencerNavigation,
    marketingNavigation,
    masterNavigation,
    posNavigation,
    settingsNavigation,
    whatsAppMarketingNavigation,
} from '@/modules/sidebar/extra-navigation';
import { FontAwesomeIcon } from '@/components/icons/FontAwesomeIcon';
import { useSidebarStore } from '@/hooks/use-sidebar-store';
import { toast } from '@/hooks/use-toast';
import { logoutAdmin } from '@/lib/auth/admin-login';
import { useSuperAdminAccess } from '@/lib/auth/super-admin';
import { cn } from '@/lib/utils';

const groups = [
    { name: 'Dashboard', icon: faGauge, href: '/admin/dashboard', matchExact: true },
    { name: 'Master', icon: faDatabase, items: masterNavigation },
    { name: 'HRM', icon: faBriefcase, items: hrm },
    { name: 'Project', icon: faDiagramProject, items: projectNavigation },
    { name: 'Data Capture', icon: faBullseye, items: dataCaptureNavigation },
    { name: 'CRM', icon: faUser, items: crm },
    { name: 'Point of Sale', icon: faCartShopping, items: posNavigation },
    { name: 'Customers', icon: faFileLines, items: customer },
    { name: 'Marketing', icon: faBullhorn, items: marketingNavigation },
    { name: 'Influencer Management', icon: faBullhorn, items: influencerNavigation },
    { name: 'AI & Social', icon: faStar, items: aiSocialNavigation },
    { name: 'File Manager', icon: faHardDrive, items: storageNavigation },
    // { name: 'Voice & IVR', icon: faPhone, items: telephonyNavigation },
    { name: 'Reports', icon: faChartBar, href: '/admin/reports' },
    { name: 'Settings', icon: faGear, items: settingsNavigation },
];

// Drops entries marked superAdminOnly unless the signed-in user is a strict Super Admin.
function filterNavItems(items, isSuperAdmin) {
    return items
        .filter((item) => !item.superAdminOnly || isSuperAdmin)
        .map((item) => (item.children ? { ...item, children: filterNavItems(item.children, isSuperAdmin) } : item));
}

function isActive(item, pathname, currentSearch = '') {
    if (!item?.href) return false;
    if (item.href.includes('?')) {
        const [itemPath, itemQuery] = item.href.split('?');
        if (pathname !== itemPath) return false;
        if (!currentSearch) {
            return itemQuery.includes('overview') || itemQuery === 'tab=overview';
        }
        return currentSearch === itemQuery || currentSearch.includes(itemQuery);
    }
    if (item.matchExact) return pathname === item.href;
    return pathname === item.href || pathname.startsWith(item.href + '/');
}

function itemActive(item, pathname, currentSearch = '') {
    if (item.children) return item.children.some((child) => isActive(child, pathname, currentSearch));
    return isActive(item, pathname, currentSearch);
}

function handleSidebarNavigation(event, href, onNavigate, router) {
    if (!onNavigate || (event.button !== undefined && event.button !== 0) || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
    }

    // Start App Router navigation before closing the mobile drawer. Closing the
    // Sheet can unmount its Link during the click and otherwise swallow the route.
    event.preventDefault();
    router.push(href);
    onNavigate();
}

function SidebarIcon({ icon, size = 16, className }) {
    if (!icon) return null;
    if (typeof icon === 'object' && icon.prefix && icon.iconName) {
        return <FontAwesomeIcon icon={icon} size={size} className={className} />;
    }
    const IconComponent = icon;
    return <IconComponent size={size} className={cn('shrink-0', className)} />;
}

function NavLink({ item, pathname, currentSearch = '', collapsed, onNavigate }) {
    const router = useRouter();
    const active = isActive(item, pathname, currentSearch);
    return (
        <Link
            href={item.href}
            onClick={(event) => handleSidebarNavigation(event, item.href, onNavigate, router)}
            aria-current={active ? 'page' : undefined}
            title={collapsed ? item.name : undefined}
            className={cn(
                'group flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand cursor-pointer select-none',
                collapsed && 'justify-center px-0',
                active
                    ? 'bg-brand-light text-brand-dark font-semibold'
                    : 'text-slate-600 hover:bg-brand-light/80'
            )}
        >
            {item.icon && (
                <SidebarIcon
                    icon={item.icon}
                    size={16}
                    className={cn('shrink-0 transition-colors pointer-events-none', active ? 'text-brand-dark' : 'text-slate-400 group-hover:text-slate-600')}
                />
            )}
            {!collapsed && <span className="min-w-0 flex-1 truncate pointer-events-none">{item.name}</span>}
            {!collapsed && item.tag && (
                <span className={cn('shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-bold tracking-wide pointer-events-none', active ? 'bg-white/70 text-brand-dark' : 'bg-slate-100 text-slate-400')}>
                    {item.tag}
                </span>
            )}
            {!collapsed && item.badge && !item.tag && (
                <span className={cn('shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold pointer-events-none', active ? 'bg-white/70 text-brand-dark' : 'bg-amber-100 text-amber-700')}>
                    {item.badge}
                </span>
            )}
        </Link>
    );
}

function NavExpandableItem({ item, pathname, currentSearch = '', collapsed, onNavigate }) {
    const childActive = item.children.some((child) => isActive(child, pathname, currentSearch));
    const parentActive = item.href ? isActive(item, pathname, currentSearch) : childActive;
    const [open, setOpen] = React.useState(parentActive || childActive);
    const contentId = React.useId();

    React.useEffect(() => {
        if (childActive || parentActive) setOpen(true);
    }, [pathname, currentSearch, childActive, parentActive]);

    if (collapsed) {
        return (
            <NavLink
                item={{ ...item, href: item.href || item.children[0]?.href }}
                pathname={pathname}
                currentSearch={currentSearch}
                collapsed
                onNavigate={onNavigate}
            />
        );
    }

    return (
        <div className="space-y-0.5">
            <button
                type="button"
                onClick={() => setOpen((value) => !value)}
                aria-expanded={open}
                aria-controls={contentId}
                className={cn(
                    'flex min-h-10 w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand cursor-pointer select-none',
                    parentActive ? 'bg-brand-light/70 text-brand-dark font-semibold' : 'text-slate-700 hover:bg-slate-50',
                )}
            >
                {item.icon ? (
                    <span
                        className={cn(
                            'flex size-7 shrink-0 items-center justify-center rounded-lg transition-colors pointer-events-none',
                            parentActive ? 'bg-brand text-primary-foreground' : 'bg-slate-100 text-slate-500'
                        )}
                    >
                        <SidebarIcon icon={item.icon} size={14} className="shrink-0 pointer-events-none" />
                    </span>
                ) : null}
                <span className="min-w-0 flex-1 truncate pointer-events-none">{item.name}</span>
                <FontAwesomeIcon icon={faChevronDown} className={cn('size-3 text-slate-400 transition-transform duration-200 pointer-events-none', open && 'rotate-180')} />
            </button>
            <div
                id={contentId}
                hidden={!open}
                className={cn('ml-3 space-y-0.5 border-l border-slate-200 py-1 pl-2', !open && 'hidden')}
            >
                {item.children.map((child) => (
                    <NavLink key={child.href} item={child} pathname={pathname} currentSearch={currentSearch} collapsed={false} onNavigate={onNavigate} />
                ))}
            </div>
        </div>
    );
}

function NavItems({ items, pathname, currentSearch = '', collapsed, onNavigate }) {
    return items.map((item) =>
        item.children ? (
            <NavExpandableItem key={item.name} item={item} pathname={pathname} currentSearch={currentSearch} collapsed={collapsed} onNavigate={onNavigate} />
        ) : (
            <NavLink key={item.href} item={item} pathname={pathname} currentSearch={currentSearch} collapsed={collapsed} onNavigate={onNavigate} />
        )
    );
}
function FlatLink({ group, pathname, currentSearch = '', collapsed, onNavigate }) {
    const router = useRouter();
    const active = isActive(group, pathname, currentSearch);
    return (
        <Link
            href={group.href}
            onClick={(event) => handleSidebarNavigation(event, group.href, onNavigate, router)}
            aria-current={active ? 'page' : undefined}
            title={collapsed ? group.name : undefined}
            className={cn(
                'flex min-h-11 items-center gap-3 rounded-xl p-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand cursor-pointer select-none',
                collapsed && 'justify-center px-0',
                active ? 'bg-brand text-primary-foreground' : 'text-slate-600 hover:bg-brand-light/80'
            )}
        >
            <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg pointer-events-none', active ? 'bg-white/15 text-primary-foreground' : 'bg-slate-100 text-slate-500')}>
                <SidebarIcon icon={group.icon} size={14} />
            </span>
            {!collapsed && (
                <span className="min-w-0 flex-1 truncate text-[13px] font-semibold pointer-events-none">
                    {group.name}
                </span>
            )}
        </Link>
    );
}

function NavGroup({ group, pathname, currentSearch = '', collapsed, onNavigate }) {
    const containsActive = group.items.some((item) => itemActive(item, pathname, currentSearch));
    const [open, setOpen] = React.useState(containsActive);
    const contentId = React.useId();

    React.useEffect(() => {
        if (containsActive) setOpen(true);
    }, [pathname, currentSearch, containsActive]);

    if (collapsed) {
        return (
            <div className="space-y-1 border-t border-slate-100 pt-2">
                <NavItems items={group.items} pathname={pathname} currentSearch={currentSearch} collapsed onNavigate={onNavigate} />
            </div>
        );
    }

    return (
        <section className="space-y-1">
            <button
                type="button"
                onClick={() => setOpen((value) => !value)}
                aria-expanded={open}
                aria-controls={contentId}
                className={cn(
                    'flex min-h-11 w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-brand-light/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand cursor-pointer select-none',
                    containsActive ? 'text-brand-dark' : 'text-slate-600'
                )}
            >
                <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg pointer-events-none', containsActive ? 'bg-brand text-primary-foreground' : 'bg-slate-100 text-slate-500')}>
                    <SidebarIcon icon={group.icon} size={14} />
                </span>
                <span className="min-w-0 flex-1 truncate text-[13px] font-semibold pointer-events-none">
                    {group.name}
                </span>
                <FontAwesomeIcon icon={faChevronDown} className={cn('size-3 text-slate-400 transition-transform duration-200 pointer-events-none', open && 'rotate-180')} />
            </button>
            <div
                id={contentId}
                hidden={!open}
                className={cn('ml-6 space-y-0.5 border-l border-slate-200 py-1 pl-3', !open && 'hidden')}
            >
                <NavItems items={group.items} pathname={pathname} currentSearch={currentSearch} collapsed={false} onNavigate={onNavigate} />
            </div>
        </section>
    );
}

export function Sidebar(props) {
    return (
        <React.Suspense fallback={<aside className={cn('flex h-full shrink-0 flex-col border-r border-slate-200 bg-white text-slate-800 transition-[width] duration-300 motion-reduce:transition-none w-20 lg:w-72', props.className)} />}>
            <SidebarContent {...props} />
        </React.Suspense>
    );
}

function SidebarContent({ className = '', onNavigate }) {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const currentSearch = searchParams ? searchParams.toString() : '';
    const router = useRouter();
    const [mounted, setMounted] = React.useState(false);
    const { collapsed, setCollapsed } = useSidebarStore();
    const isCollapsed = mounted && collapsed && !onNavigate;
    const { isSuperAdmin } = useSuperAdminAccess();
    const visibleGroups = React.useMemo(
        () => groups.map((group) => (group.items ? { ...group, items: filterNavItems(group.items, isSuperAdmin) } : group)),
        [isSuperAdmin]
    );

    React.useEffect(() => {
        setMounted(true);
    }, []);

    React.useEffect(() => {
        if (onNavigate) return;
        if (typeof window === 'undefined' || !window.matchMedia) return;
        const tablet = window.matchMedia('(min-width: 768px) and (max-width: 1023px)');
        const update = () => { if (tablet.matches) setCollapsed(true); };
        update();
        if (tablet.addEventListener) {
            tablet.addEventListener('change', update);
            return () => tablet.removeEventListener('change', update);
        } else if (tablet.addListener) {
            tablet.addListener(update);
            return () => tablet.removeListener(update);
        }
    }, [setCollapsed, onNavigate]);

    return (
        <aside
            className={cn(
                'flex h-full shrink-0 flex-col border-r border-slate-200 bg-white text-slate-800 transition-[width] duration-300 motion-reduce:transition-none',
                isCollapsed ? 'w-20' : 'w-72',
                className
            )}
        >
            <Link
                href="/admin/dashboard"
                onClick={(event) => handleSidebarNavigation(event, '/admin/dashboard', onNavigate, router)}
                aria-label="Quik dashboard"
                className={cn(
                    'flex w-full items-center border-b border-slate-100 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand select-none',
                    isCollapsed ? 'min-h-[90px] justify-center px-0' : cn('min-h-[90px] justify-start px-3.5 sm:px-4', onNavigate && 'pr-12')
                )}
            >
                {isCollapsed ? (
                    <div className="flex size-[70px] shrink-0 items-center justify-center">
                        <Image
                            src="/app_logo.png"
                            alt="Quik symbol"
                            width={70}
                            height={70}
                            style={{ width: '70px', height: '70px', objectFit: 'contain' }}
                            className="size-[70px] shrink-0 rounded-xl object-contain object-center"
                            priority
                        />
                    </div>
                ) : (
                    <Image
                        src="/logo.png"
                        alt="Quik Logo"
                        width={260}
                        height={148}
                        className={cn(
                            'h-auto object-contain',
                            onNavigate ? 'w-[175px] max-w-[175px]' : 'w-full max-w-[260px]'
                        )}
                        style={{ objectPosition: 'left center' }}
                        priority
                    />
                )}
            </Link>

            {!isCollapsed && (
                <div className="flex items-center justify-between px-5 pb-2 pt-5">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">Workspace</p>
                    <span className="rounded-md bg-brand-light px-2 py-1 text-[10px] font-semibold text-brand-dark">Super Admin</span>
                </div>
            )}
            <ScrollArea className="min-h-0 flex-1">
                <nav aria-label="Main navigation" className={cn('space-y-1 p-3', isCollapsed && 'px-2')}>
                    {visibleGroups.map((group) =>
                        group.href ? (
                            <FlatLink
                                key={group.name}
                                group={group}
                                pathname={pathname}
                                currentSearch={currentSearch}
                                collapsed={isCollapsed}
                                onNavigate={onNavigate}
                            />
                        ) : (
                            <NavGroup
                                key={group.name}
                                group={group}
                                pathname={pathname}
                                currentSearch={currentSearch}
                                collapsed={isCollapsed}
                                onNavigate={onNavigate}
                            />
                        )
                    )}
                </nav>
            </ScrollArea>
            <div className="shrink-0 border-t border-slate-100 bg-slate-50/70 p-3">
                    <SidebarLogoutButton isCollapsed={isCollapsed} onNavigate={onNavigate} />
            </div>
        </aside>
    );
}

function SidebarLogoutButton({ isCollapsed, onNavigate }) {
    const router = useRouter();
    const [loggingOut, setLoggingOut] = React.useState(false);

    return (
        <button
            type="button"
            aria-label="Logout"
            disabled={loggingOut}
            title={isCollapsed ? 'Logout' : undefined}
            onClick={async () => {
                if (loggingOut) return;
                setLoggingOut(true);
                onNavigate?.();
                try {
                    const result = await logoutAdmin();
                    if (result?.revoked) {
                        toast.success('Signed out successfully');
                    } else {
                        toast.success('Signed out successfully');
                    }
                } finally {
                    router.replace('/login');
                    router.refresh();
                }
            }}
            className={cn(
                'flex min-h-11 w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400',
                loggingOut && 'opacity-50 cursor-not-allowed',
                isCollapsed && 'justify-center px-0'
            )}
        >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-500">
                <FontAwesomeIcon icon={faRightFromBracket} size={14} />
            </span>
            {!isCollapsed && (
                <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-slate-600">
                    {loggingOut ? 'Signing out…' : 'Logout'}
                </span>
            )}
        </button>
    );
}
