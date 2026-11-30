export type OpportunityCategory =
  | 'All'
  | 'Campus'
  | 'Internships'
  | 'Full-Time'
  | 'Saved';

export type SortOptionId = 'match' | 'closing' | 'pay';

export type ShareRoleType = 'Internship' | 'Full-Time' | 'Campus Referral';

export interface FeaturedOpportunity {
  id: string;
  initial: string;
  badgeLeft: string;
  badgeRight: string;
  title: string;
  subtitle: string;
  matchLabel: string;
  eligibleText: string;
  gapText: string;
  isSaved: boolean;
  primaryCtaLabel: string;
  secondaryCtaLabel: string;
}

export interface CuratedOpportunity {
  id: string;
  initial: string;
  avatarBg: string;
  avatarText: string;
  title: string;
  subtitle: string;
  matchLabel: string;
  skillsText: string;
  category: Exclude<OpportunityCategory, 'All' | 'Saved'>;
  isSaved: boolean;
  isEligible: boolean;
  matchScore: number;
  payRank: number;
  closingRank: number;
}

export interface SortOption {
  id: SortOptionId;
  label: string;
}

export interface OpportunitiesState {
  searchQuery: string;
  activeCategory: OpportunityCategory;
  categories: OpportunityCategory[];

  featured: FeaturedOpportunity;
  curated: CuratedOpportunity[];

  // Filters & Sort
  sortOptions: SortOption[];
  selectedSort: SortOptionId;
  draftSort: SortOptionId;
  onlyEligible: boolean;
  draftOnlyEligible: boolean;

  // Contribute Role
  shareBannerText: string;
  shareRoleTypes: ShareRoleType[];
  shareRoleType: ShareRoleType;
  shareCompanyTitle: string;
  shareApplicationLink: string;
}
