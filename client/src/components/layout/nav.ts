import {
  Award, BarChart3, Bell, Bookmark, Briefcase, Building2, CalendarDays, ClipboardList, FileText, GraduationCap, Handshake, LayoutDashboard, Library, Megaphone,
  MessagesSquare, ScrollText, CalendarCheck, SlidersHorizontal, KeyRound, Search, Settings, ShieldCheck, Sparkles, UserCircle, Users, Wallet, type LucideIcon,
} from 'lucide-react';
import type { Role } from '@/store/auth';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  section?: string;
  badge?: string;
}

export interface NavGroup {
  section: string;
  items: NavItem[];
}

export const NAV_SECTIONS: Record<Role, NavGroup[]> = {
  STUDENT: [
    {
      section: 'Career Workspace',
      items: [
        { to: '/student', label: 'Overview', icon: LayoutDashboard, end: true },
        { to: '/student/opportunities', label: 'Opportunities', icon: Briefcase },
        { to: '/student/applications', label: 'My Applications', icon: ClipboardList },
        { to: '/student/drives', label: 'Drives & Updates', icon: CalendarDays },
      ],
    },
    {
      section: 'Profile & Growth',
      items: [
        { to: '/student/profile', label: 'Profile & Resume', icon: UserCircle },
        { to: '/student/ai', label: 'AI Career Coach', icon: Sparkles },
        { to: '/student/learning', label: 'Learning Center', icon: Library },
      ],
    },
    {
      section: 'Campus Network',
      items: [
        { to: '/student/network', label: 'Mentors & Referrals', icon: Handshake },
        { to: '/student/events', label: 'Events & Talks', icon: CalendarCheck },
        { to: '/student/community', label: 'Student Community', icon: MessagesSquare },
      ],
    },
  ],
  TPO: [
    {
      section: 'Placement Command',
      items: [
        { to: '/tpo', label: 'Overview', icon: BarChart3, end: true },
        { to: '/tpo/students', label: 'Student Directory', icon: GraduationCap },
        { to: '/tpo/opportunities', label: 'Opportunities', icon: Briefcase },
        { to: '/tpo/drives', label: 'Placement Drives', icon: CalendarDays },
        { to: '/tpo/off-campus', label: 'Off-Campus Verifications', icon: ShieldCheck },
      ],
    },
    {
      section: 'Relations & Network',
      items: [
        { to: '/tpo/companies', label: 'Corporate Partners', icon: Building2 },
        { to: '/tpo/alumni', label: 'Alumni Network', icon: Award },
        { to: '/tpo/events', label: 'Events & Talks', icon: CalendarCheck },
        { to: '/tpo/resources', label: 'Learning Resources', icon: Library },
        { to: '/tpo/announcements', label: 'Announcements', icon: Megaphone },
      ],
    },
    {
      section: 'Administration',
      items: [
        { to: '/tpo/community', label: 'Community Moderation', icon: MessagesSquare },
        { to: '/tpo/flagged-connections', label: 'Flagged Connections', icon: ShieldCheck },
        { to: '/tpo/settings', label: 'Institution Settings', icon: Settings },
      ],
    },
  ],
  RECRUITER: [
    {
      section: 'Recruitment Hub',
      items: [
        { to: '/recruiter', label: 'Pipeline Overview', icon: LayoutDashboard, end: true },
        { to: '/recruiter/opportunities', label: 'Job & Internship Postings', icon: Briefcase },
        { to: '/recruiter/candidates', label: 'Candidate Search', icon: Search },
      ],
    },
    {
      section: 'Organization',
      items: [
        { to: '/recruiter/company', label: 'Company Profile', icon: Building2 },
      ],
    },
  ],
  ALUMNI: [
    {
      section: 'Alumni Hub',
      items: [
        { to: '/alumni', label: 'Professional Profile', icon: UserCircle, end: true },
        { to: '/alumni/mentorship', label: 'Mentorship Requests', icon: Handshake },
        { to: '/alumni/referrals', label: 'Post Referrals', icon: Bookmark },
      ],
    },
    {
      section: 'Campus Connection',
      items: [
        { to: '/alumni/directory', label: 'Alumni Directory', icon: Users },
        { to: '/alumni/events', label: 'Events', icon: CalendarCheck },
        { to: '/alumni/updates', label: 'Campus Announcements', icon: Megaphone },
        { to: '/alumni/community', label: 'Community Forum', icon: MessagesSquare },
      ],
    },
  ],
  SUPER_ADMIN: [
    {
      section: 'Platform Operations',
      items: [
        { to: '/admin', label: 'Platform Overview', icon: BarChart3, end: true },
        { to: '/admin/colleges', label: 'Institutions', icon: Building2 },
        { to: '/admin/users', label: 'User Directory', icon: Users },
        { to: '/admin/plans', label: 'Plans & Revenue', icon: Wallet },
      ],
    },
    {
      section: 'Governance & Security',
      items: [
        { to: '/admin/permissions', label: 'Roles & Permissions', icon: KeyRound },
        { to: '/admin/settings', label: 'System Configuration', icon: SlidersHorizontal },
        { to: '/admin/announcements', label: 'Platform Broadcasts', icon: Megaphone },
        { to: '/admin/moderation', label: 'Global Moderation', icon: ShieldCheck },
        { to: '/admin/audit', label: 'Audit Trail', icon: ScrollText },
      ],
    },
  ],
};

// Flattened backward-compatible list for existing lookups
export const NAV: Record<Role, NavItem[]> = {
  STUDENT: NAV_SECTIONS.STUDENT.flatMap((g) => g.items),
  TPO: NAV_SECTIONS.TPO.flatMap((g) => g.items),
  RECRUITER: NAV_SECTIONS.RECRUITER.flatMap((g) => g.items),
  ALUMNI: NAV_SECTIONS.ALUMNI.flatMap((g) => g.items),
  SUPER_ADMIN: NAV_SECTIONS.SUPER_ADMIN.flatMap((g) => g.items),
};

export const ROLE_LABEL: Record<Role, string> = {
  STUDENT: 'Student',
  TPO: 'Training & Placement Officer',
  RECRUITER: 'Corporate Recruiter',
  ALUMNI: 'Alumni Mentor',
  SUPER_ADMIN: 'System Administrator',
};

export function getBreadcrumb(role: Role, pathname: string): { label: string; to: string }[] {
  const groups = NAV_SECTIONS[role] ?? [];
  for (const group of groups) {
    for (const item of group.items) {
      if (item.end ? pathname === item.to : pathname.startsWith(item.to)) {
        if (pathname === item.to) {
          return [
            { label: group.section, to: item.to },
            { label: item.label, to: item.to },
          ];
        }
        // Sub-page
        return [
          { label: group.section, to: item.to },
          { label: item.label, to: item.to },
        ];
      }
    }
  }
  return [{ label: 'CareerOS', to: '/' }];
}

void [Bell, FileText];
