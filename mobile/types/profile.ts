export interface ProfileUser {
  name: string;
  initials: string;
  degree: string;
  college: string;
  graduationYear: number;
  tierLabel: string;
  tierPercentile: string;
}

export interface ProfileReadiness {
  percentage: number;
  nextStepLabel: string;
  nextStepAction: string;
}

export interface ProfileStat {
  value: string;
  label: string;
}

export interface ProfileVerification {
  label: string;
  isVerified: boolean;
}

export interface FocusSkill {
  title: string;
  description: string;
  actionLabel: string;
}

export interface ProfileMenuItem {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
}

export interface ProfileState {
  user: ProfileUser;
  readiness: ProfileReadiness;
  stats: ProfileStat[];
  verification: ProfileVerification;
  focusSkill: FocusSkill;
  menuItems: ProfileMenuItem[];
  fetchProfile: () => Promise<void>;
}
