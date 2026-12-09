import {
  BarChart3,
  Clock,
  GitBranch,
  Headphones,
  Mic,
  PhoneCall,
  PhoneIncoming,
  PhoneOutgoing,
  ServerCog,
  Users,
} from 'lucide-react';

export const telephonyNavigation = [
  { name: 'Call Dashboard', href: '/admin/telephony/dashboard', icon: PhoneCall },
  { name: 'IVR Flow Builder', href: '/admin/telephony/ivr-builder', icon: GitBranch },
  { name: 'Incoming Calls', href: '/admin/telephony/incoming', icon: PhoneIncoming },
  { name: 'Outgoing Calls', href: '/admin/telephony/outgoing', icon: PhoneOutgoing },
  { name: 'Extensions & Employees', href: '/admin/telephony/extensions', icon: Users },
  { name: 'Call Queues', href: '/admin/telephony/queues', icon: Headphones },
  { name: 'Voice & Recordings', href: '/admin/telephony/recordings', icon: Mic },
  { name: 'Business Hours', href: '/admin/telephony/business-hours', icon: Clock },
  { name: 'SIP & PBX Settings', href: '/admin/telephony/sip-settings', icon: ServerCog },
  { name: 'Call Reports', href: '/admin/telephony/reports', icon: BarChart3 },
];
