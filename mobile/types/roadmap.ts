export interface TargetRoleOption {
  id: string;
  label: string;
}

export interface CompanyBenchmarkOption {
  id: string;
  title: string;
  shortLabel: string;
  drivesBadge: string;
  description: string;
}

export interface CompletedMilestone {
  id: string;
  title: string;
  percentage: number;
}

export interface RoadmapTopic {
  id: string;
  title: string;
  verified: boolean;
  pendingLabel?: string;
}

export interface ActiveStageInfo {
  stageBadge: string;
  stageOfTotalLabel: string;
  title: string;
  whyMattersText: string;
  checklistHeading: string;
  topics: RoadmapTopic[];
  checkButtonLabel: string;
}

export interface RecommendedNextCard {
  badgeText: string;
  title: string;
  description: string;
  ctaLabel: string;
}

export interface OverallReadinessInfo {
  label: string;
  percentage: number;
  statusBadge: string;
  subtitle: string;
}

export interface RoadmapState {
  roles: TargetRoleOption[];
  selectedRoleId: string;
  draftRoleId: string;

  benchmarks: CompanyBenchmarkOption[];
  selectedBenchmarkId: string;
  draftBenchmarkId: string;

  readiness: OverallReadinessInfo;
  recommendedNext: RecommendedNextCard;

  completedCollapsed: boolean;
  completedSummaryLabel: string;
  completedMilestones: CompletedMilestone[];

  activeStage: ActiveStageInfo;
}
