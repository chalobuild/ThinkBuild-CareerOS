export interface EligibilityRules {
  minCgpa?: number | null;
  maxBacklogs?: number | null;
  eligibleDepartmentIds?: string[];
  eligibleGradYears?: number[];
}
export interface StudentFacts {
  cgpa?: number | null;
  backlogs: number;
  departmentId?: string | null;
  graduationYear: number;
}
export interface EligibilityResult {
  eligible: boolean;
  reasons: string[];
}

/** Pure function so the same logic powers the eligibility checker UI and the apply endpoint. */
export function checkEligibility(rules: EligibilityRules, s: StudentFacts): EligibilityResult {
  const reasons: string[] = [];
  if (rules.minCgpa != null && (s.cgpa ?? 0) < rules.minCgpa)
    reasons.push(`Minimum CGPA is ${rules.minCgpa}; yours is ${s.cgpa ?? 'not set'}`);
  if (rules.maxBacklogs != null && s.backlogs > rules.maxBacklogs)
    reasons.push(`Maximum ${rules.maxBacklogs} active backlogs allowed; you have ${s.backlogs}`);
  if (rules.eligibleDepartmentIds?.length && (!s.departmentId || !rules.eligibleDepartmentIds.includes(s.departmentId)))
    reasons.push('Your department is not eligible');
  if (rules.eligibleGradYears?.length && !rules.eligibleGradYears.includes(s.graduationYear))
    reasons.push(`Open to graduation years ${rules.eligibleGradYears.join(', ')}`);
  return { eligible: reasons.length === 0, reasons };
}
