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
  detail?: ApplicationDetail;
  action?: {
    label: string;
    title: string;
    message: string;
  };
}
