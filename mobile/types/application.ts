export type ApplicationStatus =
  | 'assessment-pending'
  | 'offer-received'
  | 'waiting';

export type ApplicationSection = 'action' | 'waiting';

export interface ApplicationDetail {
  prefix?: string;
  emphasis?: string;
  suffix?: string;
}

export interface Application {
  id: string;
  companyName: string;
  role: string;
  status: ApplicationStatus;
  section: ApplicationSection;
  isOffCampus?: boolean;
  rewardPoints?: number;
  verificationStatus?: 'Pending TPO' | 'Verified';
  detail?: ApplicationDetail;
  action?: {
    label: string;
    title: string;
    message: string;
  };
}

export type OffCampusSubmissionType =
  | 'Applied Off-Campus'
  | 'Share Job Lead'
  | 'Offer Received';

export type OffCampusRoleType = 'Full-Time' | 'Internship';

export interface AddOffCampusInput {
  companyName: string;
  roleTitle: string;
  roleType: OffCampusRoleType;
  submissionType: OffCampusSubmissionType;
  compensation?: string;
  jobUrl: string;
  hasProof: boolean;
  proofReference?: string;
}
