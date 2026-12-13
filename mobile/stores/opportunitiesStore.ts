import { create } from 'zustand';
import { useAuthStore } from './authStore';
import { mobileJobsApi } from '../utils/api';
import { SHOW_MOCK } from '../utils/env';
import type {
  OpportunitiesState,
  OpportunityCategory,
  ShareRoleType,
  SortOptionId,
} from '../types/opportunities';

interface OpportunitiesActions {
  fetchJobs: () => Promise<void>;
  setSearchQuery: (query: string) => void;
  setActiveCategory: (category: OpportunityCategory) => void;
  toggleFeaturedSaved: () => void;
  toggleCuratedSaved: (id: string) => void;

  initDraftFilters: () => void;
  setDraftSort: (sort: SortOptionId) => void;
  toggleDraftEligible: () => void;
  resetDraftFilters: () => void;
  applyFilters: () => void;

  setShareRoleType: (roleType: ShareRoleType) => void;
  setShareCompanyTitle: (text: string) => void;
  setShareApplicationLink: (text: string) => void;
  submitSharedOpportunity: () => void;
}

export const useOpportunitiesStore = create<OpportunitiesState & OpportunitiesActions>(
  (set) => ({
    searchQuery: '',
    activeCategory: 'All',
    categories: ['All', 'Campus', 'Internships', 'Full-Time', 'Saved'],

    featured: {
      id: 'feat-google-intern',
      initial: 'G',
      badgeLeft: 'CAMPUS SPECIAL',
      badgeRight: 'Closes in 3d',
      title: 'Software Engineer Intern',
      subtitle: 'Google · ₹80,000/mo · Bengaluru',
      matchLabel: '92% Match',
      eligibleText: 'Eligible (7/8 skills)',
      gapText: '1 gap: Docker',
      isSaved: true,
      primaryCtaLabel: '1-Click Apply',
      secondaryCtaLabel: 'View Details',
    },

    curated: SHOW_MOCK
      ? [
          {
            id: 'cur-amazon',
            initial: 'AM',
            avatarBg: 'bg-amber-50',
            avatarText: 'text-amber-700',
            title: 'Software Development Engineer',
            subtitle: 'Amazon · ₹18.5 LPA · Pune (Hybrid)',
            matchLabel: '94% Match',
            skillsText: 'DSA • Java • AWS',
            category: 'Full-Time',
            isSaved: false,
            isEligible: true,
            matchScore: 94,
            payRank: 2,
            closingRank: 1,
          },
          {
            id: 'cur-microsoft',
            initial: 'MS',
            avatarBg: 'bg-sky-50',
            avatarText: 'text-sky-700',
            title: 'Cloud Solutions Engineer Intern',
            subtitle: 'Microsoft · ₹75,000/mo · Hyderabad',
            matchLabel: '89% Match',
            skillsText: 'Azure • Python • REST APIs',
            category: 'Internships',
            isSaved: true,
            isEligible: true,
            matchScore: 89,
            payRank: 3,
            closingRank: 2,
          },
          {
            id: 'cur-atlassian',
            initial: 'AT',
            avatarBg: 'bg-indigo-50',
            avatarText: 'text-indigo-700',
            title: 'Full-Stack Associate Engineer',
            subtitle: 'Atlassian · ₹22 LPA · Bengaluru',
            matchLabel: '86% Match',
            skillsText: 'React • TypeScript • Node.js',
            category: 'Campus',
            isSaved: false,
            isEligible: true,
            matchScore: 86,
            payRank: 1,
            closingRank: 3,
          },
        ]
      : [],

    sortOptions: [
      { id: 'match', label: 'Match %' },
      { id: 'closing', label: 'Closing Soon' },
      { id: 'pay', label: 'Highest Pay' },
    ],
    selectedSort: 'match',
    draftSort: 'match',
    onlyEligible: true,
    draftOnlyEligible: true,

    shareBannerText:
      'Verified leads shared by SITRC students appear in the feed with a Student + TPO badge.',
    shareRoleTypes: ['Internship', 'Full-Time', 'Campus Referral'],
    shareRoleType: 'Internship',
    shareCompanyTitle: '',
    shareApplicationLink: '',

    /* ───── Actions ───── */
    fetchJobs: async () => {
      if (!useAuthStore.getState().isAuthenticated) return;
      try {
        const res = await mobileJobsApi.listJobs();
        const jobs = res?.data?.jobs;
        if (!Array.isArray(jobs) || jobs.length === 0) return;

        const mapped = jobs.map((j: any, idx: number) => {
          const initials = (j.companyName || 'CO').slice(0, 2).toUpperCase();
          const bgs = ['bg-amber-50', 'bg-sky-50', 'bg-indigo-50'];
          const texts = ['text-amber-700', 'text-sky-700', 'text-indigo-700'];
          const cat: 'Full-Time' | 'Campus' | 'Internships' =
            j.category === 'Internships' || j.category === 'Full-Time' || j.category === 'Campus'
              ? j.category
              : 'Full-Time';
          return {
            id: j.id,
            initial: initials,
            avatarBg: bgs[idx % bgs.length],
            avatarText: texts[idx % texts.length],
            title: j.title,
            subtitle: `${j.companyName}${j.compensation ? ` · ${j.compensation}` : ''}${j.location ? ` · ${j.location}` : ''}`,
            matchLabel: `${j.matchPercent ?? 85}% Match`,
            skillsText:
              Array.isArray(j.requiredSkills) && j.requiredSkills.length > 0
                ? j.requiredSkills.join(' • ')
                : 'DSA • Backend',
            category: cat,
            isSaved: Boolean(j.isSaved),
            isEligible: Boolean(j.isEligible),
            matchScore: Number(j.matchPercent ?? 85),
            payRank: idx + 1,
            closingRank: idx + 1,
          };
        });

        set({ curated: mapped });
      } catch {
        // Keep fallback data if backend or tenant tables are not yet seeded
      }
    },

    setSearchQuery: (query) => set({ searchQuery: query }),

    setActiveCategory: (category) => set({ activeCategory: category }),

    toggleFeaturedSaved: () =>
      set((state) => ({
        featured: { ...state.featured, isSaved: !state.featured.isSaved },
      })),

    toggleCuratedSaved: (id) =>
      set((state) => ({
        curated: state.curated.map((c) =>
          c.id === id ? { ...c, isSaved: !c.isSaved } : c,
        ),
      })),

    initDraftFilters: () =>
      set((state) => ({
        draftSort: state.selectedSort,
        draftOnlyEligible: state.onlyEligible,
      })),

    setDraftSort: (sort) => set({ draftSort: sort }),

    toggleDraftEligible: () =>
      set((state) => ({ draftOnlyEligible: !state.draftOnlyEligible })),

    resetDraftFilters: () =>
      set({ draftSort: 'match', draftOnlyEligible: false }),

    applyFilters: () =>
      set((state) => ({
        selectedSort: state.draftSort,
        onlyEligible: state.draftOnlyEligible,
      })),

    setShareRoleType: (roleType) => set({ shareRoleType: roleType }),

    setShareCompanyTitle: (text) => set({ shareCompanyTitle: text }),

    setShareApplicationLink: (text) => set({ shareApplicationLink: text }),

    submitSharedOpportunity: () =>
      set((state) => {
        const title = state.shareCompanyTitle.trim();
        if (!title) return state;

        const parts = title.split(/[-•·]/).map((s) => s.trim());
        const company = parts[0] || 'Campus Lead';
        const role = parts[1] || title;
        const category =
          state.shareRoleType === 'Internship'
            ? ('Internships' as const)
            : state.shareRoleType === 'Full-Time'
              ? ('Full-Time' as const)
              : ('Campus' as const);

        const created = {
          id: `cur-shared-${Date.now()}`,
          initial: company.slice(0, 2).toUpperCase(),
          avatarBg: 'bg-purple-50',
          avatarText: 'text-brand',
          title: role,
          subtitle: `${company} · Student + TPO Lead`,
          matchLabel: '85% Match',
          skillsText: state.shareRoleType,
          category,
          isSaved: false,
          isEligible: true,
          matchScore: 85,
          payRank: 4,
          closingRank: 4,
        };

        return {
          curated: [created, ...state.curated],
          shareCompanyTitle: '',
          shareApplicationLink: '',
        };
      }),
  }),
);
