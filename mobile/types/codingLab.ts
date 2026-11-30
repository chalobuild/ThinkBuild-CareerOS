export type CodingLabTab = 'practice' | 'assessments' | 'progress';

export type ProblemDifficulty = 'Easy' | 'Medium' | 'Hard';

export interface PrepChecklistStep {
  id: string;
  label: string;
  completed: boolean;
}

export interface PrepHeroCard {
  badgeLabel: string;
  scheduleLabel: string;
  stepsCompleted: number;
  stepsTotal: number;
  weakSpotsText: string;
  steps: PrepChecklistStep[];
  primaryCtaLabel: string;
  secondaryCtaLabel: string;
}

export interface RecommendedProblem {
  id: string;
  title: string;
  difficulty: ProblemDifficulty;
  topic: string;
  companyTag: string;
  statusText: string;
  actionLabel: string;
  actionVariant: 'primary' | 'outline';
}

export interface BrowseProblem {
  id: string;
  title: string;
  metaText: string;
  solved: boolean;
  actionLabel: string;
}

export interface AssessmentBanner {
  id: string;
  tone: 'purple' | 'amber';
  text: string;
}

export interface UpcomingAssessment {
  id: string;
  title: string;
  badgeLabel: string;
  metaLine: string;
  description: string;
  actionLabel: string;
}

export interface SkillTestItem {
  id: string;
  title: string;
  statusBadge: string;
  metaLine: string;
  description: string;
  actionLabel: string;
  actionVariant: 'primary' | 'outline';
}

export interface DifficultyStat {
  label: ProblemDifficulty;
  solved: number;
  total: number;
  color: string;
}

export interface TopicStrengthItem {
  id: string;
  name: string;
  percentage: number;
  statusLabel: string;
  tone: 'emerald' | 'purple' | 'amber';
}

export interface WeakestTopicCallout {
  eyebrow: string;
  description: string;
  actionLabel: string;
}

export interface StreakInfo {
  title: string;
  subtitle: string;
  toggleLabel: string;
  showBatchRank: boolean;
}

export interface HandoffStep {
  number: number;
  title: string;
  description: string;
}

export interface AssessmentHandoffData {
  screenTitle: string;
  heroTitle: string;
  heroDescription: string;
  schedulePill: string;
  howToTitle: string;
  steps: HandoffStep[];
  setupTitle: string;
  setupChecklist: string[];
  primaryButtonLabel: string;
  secondaryButtonLabel: string;
}

export interface CodingLabState {
  activeTab: CodingLabTab;
  prepHero: PrepHeroCard;
  recommendedHeading: string;
  recommendedBadge: string;
  recommendedProblems: RecommendedProblem[];
  browseTotalCount: number;
  browseSolvedCount: number;
  browseSearchQuery: string;
  browseProblems: BrowseProblem[];
  assessmentBanners: AssessmentBanner[];
  upcomingAssessment: UpcomingAssessment;
  skillTestsHeading: string;
  skillTestsSubheading: string;
  skillTests: SkillTestItem[];
  totalSolved: number;
  totalProblems: number;
  difficultyStats: DifficultyStat[];
  topicStrengthHeading: string;
  topicStrengthPeriod: string;
  topicStrengths: TopicStrengthItem[];
  weakestTopic: WeakestTopicCallout;
  streak: StreakInfo;
  handoff: AssessmentHandoffData;
}
