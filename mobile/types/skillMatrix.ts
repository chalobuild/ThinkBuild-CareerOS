export type SkillLevel = 'Advanced' | 'Intermediate' | 'Beginner';

export type SkillStatus = 'verified' | 'not-assessed';

export interface SkillGap {
  id: string;
  title: string;
  requiredScore: number;
  actionLabel: string;
}

export interface VerifiedSkill {
  id: string;
  title: string;
  level: SkillLevel;
  score: number;
  requiredScore: number;
  source: string;
  vsReqLabel: string;
}

export interface RoleTarget {
  id: string;
  label: string;
  matchPercentage: number;
  skillsMet: number;
  skillsTotal: number;
  assessmentsToClose: number;
  summaryLine: string;
}

export interface LegendItem {
  color: string;
  label: string;
}

export interface SkillMatrixState {
  roles: RoleTarget[];
  selectedRoleId: string;
  legend: LegendItem[];
  gaps: SkillGap[];
  readySkills: VerifiedSkill[];
}
