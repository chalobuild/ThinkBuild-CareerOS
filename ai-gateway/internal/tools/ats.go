package tools

import (
	"regexp"
	"sort"
	"strings"
)

var (
	emailRegex = regexp.MustCompile(`(?i)[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}`)
	phoneRegex = regexp.MustCompile(`(\+?\d{1,3}[\s\-.]?)?(\(?\d{3}\)?[\s\-.]?)\d{3}[\s\-.]?\d{4}`)
	wordRegex  = regexp.MustCompile(`[a-z0-9][a-z0-9+#.\-]*`)
)

// Common English stopwords to ignore when extracting JD keywords.
var stopWords = map[string]struct{}{
	"and": {}, "the": {}, "for": {}, "with": {}, "that": {}, "this": {},
	"you": {}, "are": {}, "our": {}, "your": {}, "will": {}, "have": {},
	"from": {}, "into": {}, "work": {}, "team": {}, "role": {}, "years": {},
	"experience": {}, "strong": {}, "using": {}, "build": {}, "looking": {},
}

// ATSCheckReport holds deterministic, zero-LLM-cost resume diagnostics.
type ATSCheckReport struct {
	Score           int      `json:"score"`
	WordCount       int      `json:"word_count"`
	SectionsFound   []string `json:"sections_found"`
	SectionsMissing []string `json:"sections_missing"`
	HasEmail        bool     `json:"has_email"`
	HasPhone        bool     `json:"has_phone"`
	HasProfileLink  bool     `json:"has_profile_link"`
	KeywordMatchPct *int     `json:"keyword_match_pct,omitempty"`
	MatchedKeywords []string `json:"matched_keywords,omitempty"`
	MissingKeywords []string `json:"missing_keywords,omitempty"`
	Warnings        []string `json:"warnings,omitempty"`
}

// RedactPII masks email addresses and phone numbers before sending text to external LLMs.
func RedactPII(text string) string {
	redacted := emailRegex.ReplaceAllString(text, "[EMAIL]")
	return phoneRegex.ReplaceAllString(redacted, "[PHONE]")
}

// RunATSChecks performs deterministic ATS formatting, section, contact, and JD keyword checks.
func RunATSChecks(resumeText, jobDescription string) ATSCheckReport {
	lower := strings.ToLower(resumeText)
	words := strings.Fields(resumeText)
	wordCount := len(words)

	report := ATSCheckReport{
		WordCount:      wordCount,
		HasEmail:       emailRegex.MatchString(resumeText),
		HasPhone:       phoneRegex.MatchString(resumeText),
		HasProfileLink: strings.Contains(lower, "github.com") || strings.Contains(lower, "linkedin.com"),
	}

	// 1. Standard student-friendly ATS sections (40 pts)
	expectedSections := []string{"experience", "education", "skills", "projects"}
	for _, sec := range expectedSections {
		if strings.Contains(lower, sec) {
			report.SectionsFound = append(report.SectionsFound, sec)
		} else {
			report.SectionsMissing = append(report.SectionsMissing, sec)
		}
	}

	// 2. Length & formatting warnings
	if wordCount < 150 {
		report.Warnings = append(report.Warnings, "resume is very short (<150 words); add project or internship details")
	} else if wordCount > 1000 {
		report.Warnings = append(report.Warnings, "resume is long (>1000 words); consider trimming to 1 page for student roles")
	}
	if strings.ContainsRune(resumeText, '\uFFFD') {
		report.Warnings = append(report.Warnings, "detected unreadable characters (possible multi-column or font encoding issue)")
	}
	if !report.HasEmail {
		report.Warnings = append(report.Warnings, "no email address detected")
	}

	// 3. Base deterministic score (0-100)
	sectionScore := (len(report.SectionsFound) * 40) / len(expectedSections) // up to 40
	contactScore := 0
	if report.HasEmail {
		contactScore += 10
	}
	if report.HasPhone {
		contactScore += 5
	}
	if report.HasProfileLink {
		contactScore += 5
	}
	lengthScore := 20
	if wordCount < 150 || wordCount > 1000 {
		lengthScore = 10
	}
	baseScore := sectionScore + contactScore + lengthScore // max 80 without JD

	// 4. Optional JD keyword overlap (20 pts if JD provided; otherwise scale baseScore to 100)
	if strings.TrimSpace(jobDescription) != "" {
		matched, missing := compareKeywords(lower, strings.ToLower(jobDescription))
		report.MatchedKeywords = matched
		report.MissingKeywords = missing

		total := len(matched) + len(missing)
		pct := 0
		if total > 0 {
			pct = (len(matched) * 100) / total
		}
		report.KeywordMatchPct = &pct
		report.Score = baseScore + (pct*20)/100
	} else {
		report.Score = (baseScore * 100) / 80
	}

	return report
}

func compareKeywords(resumeLower, jdLower string) (matched, missing []string) {
	resumeTokens := tokenSet(resumeLower)
	jdTokens := tokenSet(jdLower)

	for tok := range jdTokens {
		if _, ok := resumeTokens[tok]; ok {
			matched = append(matched, tok)
		} else {
			missing = append(missing, tok)
		}
	}
	// Sort for deterministic output (Go map iteration order is randomized).
	sort.Strings(matched)
	sort.Strings(missing)
	return matched, missing
}

func tokenSet(text string) map[string]struct{} {
	set := make(map[string]struct{})
	for _, tok := range wordRegex.FindAllString(text, -1) {
		if len(tok) < 2 {
			continue
		}
		if _, skip := stopWords[tok]; skip {
			continue
		}
		set[tok] = struct{}{}
	}
	return set
}
