export type DriveDetailTab = 'overview' | 'eligibility' | 'process' | 'company';

export interface DriveKeyDate {
  id: string;
  label: string;
  value: string;
}

export interface DriveSummary {
  companyInitial: string;
  companyName: string;
  shortTitle: string;
  driveTag: string;
  deadlineBadge: string;
  roleTitle: string;
  locationLine: string;
  stipendLabel: string;
  stipendValue: string;
  durationLabel: string;
  durationValue: string;
  matchPercentage: number;
  skillsVerifiedCount: number;
  skillsTotalCount: number;
  gapSummaryText: string;
}

export interface DriveTabContent {
  summaryText: string;
  responsibilitiesHeading: string;
  responsibilities: string[];
  eligibilityItems: string[];
  processSteps: string[];
  companyDescription: string;
}

export interface DriveMatchDetails {
  scoreLabel: string;
  scorePercentage: number;
  matchTierBadge: string;
  comparisonText: string;
  gapTitle: string;
  gapPrepTime: string;
  gapDescription: string;
  gapActionLabel: string;
  verifiedHeading: string;
  verifiedScoreBadge: string;
  verifiedSkills: string[];
}

export interface DriveResumeOption {
  id: string;
  fileName: string;
  subtitle: string;
}

export interface DriveApplyData {
  resumes: DriveResumeOption[];
  selectedResumeId: string;
  githubLabel: string;
  githubUrl: string;
  includeGithub: boolean;
  verifications: string[];
}

export interface DriveState {
  isBookmarked: boolean;
  activeDetailTab: DriveDetailTab;
  summary: DriveSummary;
  keyDates: DriveKeyDate[];
  tabContent: DriveTabContent;
  matchDetails: DriveMatchDetails;
  applyData: DriveApplyData;
}
