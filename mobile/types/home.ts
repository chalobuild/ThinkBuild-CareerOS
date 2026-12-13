export type BadgeTone = 'emerald' | 'purple' | 'amber' | 'orange';

export interface HomeKpiItem {
  id: string;
  label: string;
  value: string;
  badgeText: string;
  badgeTone: BadgeTone;
  badgePosition?: 'inline' | 'below';
  subtitle: string;
  route?: string;
}

export interface ReadinessBreakdownItem {
  id: string;
  label: string;
  percentage: number;
  statusPill?: string;
  tone: 'purple' | 'amber';
}

export interface NextBestActionItem {
  id: string;
  step: number;
  badgeText: string;
  badgeTone: BadgeTone;
  title: string;
  subtitle: string;
  primaryLabel: string;
  primaryRoute?: string;
  secondaryLabel: string;
  secondaryInteractive?: boolean;
}

export interface UpcomingEventItem {
  id: string;
  badgeText: string;
  badgeTone: BadgeTone;
  dateLabel: string;
  title: string;
  subtitle: string;
  footerLinkLabel: string;
  route?: string;
}

export interface HomeState {
  batchStatus: string;
  greetingName: string;
  degree: string;
  collegeBatch: string;
  subtitle: string;
  kpis: HomeKpiItem[];
  readinessIndex: {
    verifiedBy: string;
    title: string;
    score: number;
    tierTitle: string;
    tierSubtitle: string;
    breakdown: ReadinessBreakdownItem[];
    footerLinkLabel: string;
  };
  matchedJobsCount: number;
  tacieCopilot: {
    title: string;
    subtitle: string;
    roleContext: string;
    focusTopic: string;
    liftText: string;
    primaryCta: string;
    secondaryCta: string;
  };
  nextBestActions: NextBestActionItem[];
  upcomingEvents: UpcomingEventItem[];
  fetchHome: () => Promise<void>;
}
