import { faBell, faBug, faBuilding, faBullseye, faChartColumn, faClock, faCode, faDiagramProject, faGauge, faIndianRupeeSign, faListCheck, faLocationDot, faMugHot, faPeopleGroup, faPercent, faSackDollar, faTimeline, faUsers, faWallet } from '@fortawesome/free-solid-svg-icons';
import { faCalendar, faCalendarCheck, faCalendarXmark, faFileLines } from '@fortawesome/free-regular-svg-icons';
export const navigation = [
        {
            name: 'Dashboard',
            href: '/admin/hrm/dashboard',
            icon: faGauge,
            matchExact: true,
        },
        {
            name: 'Employees',
            href: '/admin/hrm/employees',
            icon: faUsers,
        },
        {
            name: 'Attendance',
            href: '/admin/hrm/attendance',
            icon: faCalendarCheck,
        },
        {
            name: 'Break Management',
            href: '/admin/hrm/break-management',
            icon: faMugHot,
        },
        {
            name: 'Overtime Management',
            href: '/admin/hrm/overtime',
            icon: faClock,
        },
        {
            name: 'Leave Management',
            href: '/admin/hrm/leaves',
            icon: faCalendarXmark,
        },
        {
            name: 'Hiring Form',
            href: '/admin/hrm/hiring',
            icon: faFileLines,
        },
        {
            name: 'Office Management',
            href: '/admin/sections/office-management',
            icon: faBuilding,
        },
        {
            name: 'Team Management',
            href: '/admin/sections/team-management',
            icon: faPeopleGroup,
        },
        {
            name: 'Remote Work',
            href: '/admin/hrm/remote-work',
            icon: faCalendar,
        },
        {
            name: 'Geo Tracking',
            href: '/admin/hrm/geo-tracking',
            icon: faLocationDot,
            tag: 'GEO_TRACKING',
        },
        {
            name: 'Payroll',
            href: '/admin/hrm/payroll',
            icon: faWallet,
            tag: 'PAYROLL',
            children: [
                { name: 'Salary Management', href: '/admin/hrm/payroll', icon: faWallet, matchExact: true },
                { name: 'Salary Slips', href: '/admin/hrm/salary-slips', icon: faFileLines },
                { name: 'Employee Penalty & Deductions', href: '/admin/hrm/deductions', icon: faIndianRupeeSign },
                { name: 'Expense Claims', href: '/admin/hrm/expense-claims', icon: faIndianRupeeSign },
                { name: 'Office Expenses', href: '/admin/hrm/office-expenses', icon: faIndianRupeeSign },
                { name: 'Target Salary', href: '/admin/hrm/salary-targets', icon: faBullseye },
                { name: 'Loans', href: '/admin/hrm/loans', icon: faSackDollar },
                { name: 'Shifts', href: '/admin/hrm/shifts', icon: faClock },
                { name: 'Commission', href: '/admin/hrm/commissions', icon: faPercent },
            ],
        },
        {
            name: 'Project Management',
            href: '/admin/hrm/projects',
            icon: faDiagramProject,
            children: [
                { name: 'Overview', href: '/admin/hrm/projects', icon: faGauge, matchExact: true },
                { name: 'Projects', href: '/admin/hrm/projects/all', icon: faCode },
                { name: 'Tasks', href: '/admin/hrm/projects/tasks', icon: faListCheck },
                { name: 'Issues & Bugs', href: '/admin/hrm/projects/issues', icon: faBug },
                { name: 'Team & Resources', href: '/admin/hrm/projects/resources', icon: faPeopleGroup },
                { name: 'Timeline', href: '/admin/hrm/projects/timeline', icon: faTimeline },
                { name: 'Expenses', href: '/admin/hrm/projects/expenses', icon: faIndianRupeeSign },
                { name: 'Deadlines & Alerts', href: '/admin/hrm/projects/expiry', icon: faBell },
                { name: 'Reports', href: '/admin/hrm/projects/reports', icon: faChartColumn },
            ],
        },
    ];
