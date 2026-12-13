package operations

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"log/slog"
	"strings"
	"time"

	"github.com/thinkbuild/ai-gateway/internal/artifacts"
	"github.com/thinkbuild/ai-gateway/internal/contextengine"
	v1 "github.com/thinkbuild/ai-gateway/internal/contract/v1"
	"github.com/thinkbuild/ai-gateway/internal/gateway"
	"github.com/thinkbuild/ai-gateway/internal/tenantcfg"
	"github.com/thinkbuild/ai-gateway/internal/tools"
	"github.com/thinkbuild/ai-gateway/internal/verify"
	"github.com/thinkbuild/ai-gateway/internal/workflows"
)

// IdempotencyStore caches chat turn responses by (tenant, idempotencyKey) for a short TTL.
type IdempotencyStore interface {
	Get(ctx context.Context, key string) ([]byte, bool, error)
	Set(ctx context.Context, key string, value []byte, ttl time.Duration) error
}

// ChatService orchestrates a stateless chat turn: config -> context -> LLM -> response.
type ChatService struct {
	provider gateway.Provider
	resolver *tenantcfg.Resolver
	builder  *contextengine.Builder
	idemp    IdempotencyStore
	signer   *artifacts.Signer
	verifier *verify.Pipeline
}

func NewChatService(provider gateway.Provider, resolver *tenantcfg.Resolver, builder *contextengine.Builder, idemp IdempotencyStore) *ChatService {
	if resolver == nil {
		resolver = tenantcfg.NewResolver(nil, time.Minute, nil)
	}
	if builder == nil {
		builder = contextengine.NewBuilder(nil)
	}
	return &ChatService{
		provider: provider,
		resolver: resolver,
		builder:  builder,
		idemp:    idemp,
		verifier: verify.DefaultPipeline(),
	}
}

func (s *ChatService) WithSigner(signer *artifacts.Signer) *ChatService {
	s.signer = signer
	return s
}

func (s *ChatService) ExecuteTurn(ctx context.Context, tenantID, idempotencyKey string, req v1.ChatTurnRequest) (v1.ChatTurnResponse, error) {
	var degraded []string

	// 1. Idempotency check (fail open if Redis is down)
	idempKey := ""
	if idempotencyKey != "" && s.idemp != nil {
		idempKey = "idemp:chat:" + tenantID + ":" + idempotencyKey
		if raw, hit, err := s.idemp.Get(ctx, idempKey); err != nil {
			slog.Warn("idempotency lookup failed, continuing", "tenant", tenantID, "error", err)
			degraded = append(degraded, "redis_unavailable")
		} else if hit {
			var prev v1.ChatTurnResponse
			if uErr := json.Unmarshal(raw, &prev); uErr == nil {
				return prev, nil
			}
		}
	}

	// 2. Resolve layered tenant config
	resolved, err := s.resolver.ResolveForTenant(ctx, tenantID, req.Options.Overrides)
	if err != nil {
		return v1.ChatTurnResponse{}, err
	}
	if resolved.Stale {
		degraded = append(degraded, "config_stale")
	}

	// 3. Validate request against resolved tenant bounds
	if err := req.Validate(v1.ValidationLimits{
		MaxMessageChars:    resolved.Config.MaxMessageChars,
		MaxHistoryMessages: 100,
		MaxResumeChars:     64000,
	}); err != nil {
		return v1.ChatTurnResponse{}, err
	}

	// 4. Handle workflow actions ("analyze") against pinned resume without re-uploading
	if req.Options.Action == "analyze" {
		if req.Pinned.Resume == nil || strings.TrimSpace(req.Pinned.Resume.Text) == "" {
			return v1.ChatTurnResponse{}, &v1.APIError{Code: v1.ErrCodeInvalidRequest, Message: "pinned.resume.text is required for action=analyze"}
		}
		jd := ""
		if req.Pinned.JobDescription != nil {
			jd = req.Pinned.JobDescription.Text
		}
		det := tools.RunATSChecks(req.Pinned.Resume.Text, jd)
		redacted := tools.RedactPII(req.Pinned.Resume.Text)
		llmRes, genResp, err := workflows.ScoreResumeTextWithJD(ctx, s.provider, redacted, jd)
		if err != nil {
			return v1.ChatTurnResponse{}, err
		}
		llmAvg := (llmRes.BulletQualityScore + llmRes.ClarityScore) / 2
		finalScore := (det.Score*40 + llmAvg*60) / 100

		reportPayload := map[string]any{
			"final_score":   finalScore,
			"deterministic": det,
			"llm":           llmRes,
		}
		sig := ""
		if s.signer != nil {
			sig, _ = s.signer.Sign(reportPayload)
		}

		resp := v1.ChatTurnResponse{
			Reply: v1.ReplyPayload{
				Content: fmt.Sprintf("ATS analysis complete. Score: %d/100. %s", finalScore, llmRes.Summary),
				ID:      newID("msg_"),
			},
			Usage:        v1.UsageInfo{Model: genResp.Model, TokensIn: genResp.TokensIn, TokensOut: genResp.TokensOut},
			Verification: v1.VerifyInfo{Passed: true},
			StoreHints: v1.StoreHints{
				CandidateFacts: []v1.FactInput{},
				ArtifactsToStore: []map[string]any{
					{
						"kind":               "review_report",
						"for_resume_version": req.Pinned.Resume.VersionID,
						"payload":            reportPayload,
						"signature":          sig,
					},
				},
			},
			Meta: v1.ResponseMeta{
				RequestID:       newID("req_"),
				ConfigVersion:   resolved.Version,
				ContractVersion: v1.ContractVersion,
				Degraded:        degraded,
			},
		}
		if idempKey != "" && s.idemp != nil {
			if raw, mErr := json.Marshal(resp); mErr == nil {
				_ = s.idemp.Set(ctx, idempKey, raw, 10*time.Minute)
			}
		}
		return resp, nil
	}

	// 5. Build budgeted, PII-redacted context
	built, err := s.builder.Build(req, resolved.Config.MaxContextTokens, resolved.Config.RecentWindowMessages)
	if err != nil {
		return v1.ChatTurnResponse{}, err
	}

	// 5. Call stateless gateway (SkipCache = true for chat)
	genResp, err := s.provider.Generate(ctx, gateway.GenerateRequest{
		Model:        resolved.Config.ChatModel,
		SystemPrompt: built.SystemPrompt,
		Messages:     built.Messages,
		Temperature:  0.2,
		MaxTokens:    1536,
		TenantID:     tenantID,
		SkipCache:    true,
	})
	if err != nil {
		return v1.ChatTurnResponse{}, err
	}

	// 6. Verify output against pinned resume, facts, and verified report (retry once on failure)
	verifyInfo := v1.VerifyInfo{Passed: true}
	if s.verifier != nil && resolved.Config.Features["verify"] {
		resumeText := ""
		if req.Pinned.Resume != nil {
			resumeText = req.Pinned.Resume.Text
		}
		var verifiedReport map[string]any
		if req.Pinned.Report != nil && (s.signer == nil || s.signer.Verify(req.Pinned.Report.Payload, req.Pinned.Report.Signature)) {
			verifiedReport = req.Pinned.Report.Payload
		}

		vIn := verify.Input{
			Reply:          genResp.Text,
			ResumeText:     resumeText,
			Facts:          req.Facts,
			VerifiedReport: verifiedReport,
		}
		var failures []string
		verifyInfo, failures = s.verifier.Run(ctx, vIn)
		if !verifyInfo.Passed {
			// Retry once with explicit correction feedback
			retryMsgs := append(built.Messages,
				gateway.Message{Role: "assistant", Text: genResp.Text},
				gateway.Message{Role: "user", Text: "Your previous reply failed grounding verification: " + strings.Join(failures, "; ") + ". Please rewrite strictly using only facts, quotes, and scores from the pinned resume and verified report."},
			)
			if retryResp, rErr := s.provider.Generate(ctx, gateway.GenerateRequest{
				Model:        resolved.Config.ChatModel,
				SystemPrompt: built.SystemPrompt,
				Messages:     retryMsgs,
				Temperature:  0.1,
				MaxTokens:    1536,
				TenantID:     tenantID,
				SkipCache:    true,
			}); rErr == nil {
				genResp.TokensIn += retryResp.TokensIn
				genResp.TokensOut += retryResp.TokensOut
				vIn.Reply = retryResp.Text
				verifyInfo, _ = s.verifier.Run(ctx, vIn)
				if verifyInfo.Passed {
					genResp.Text = retryResp.Text
				} else {
					genResp.Text = "I could not verify that response against your pinned resume and report. Please check your resume details or rephrase your question."
					degraded = append(degraded, "verification_fallback")
				}
			}
		}
	}

	resp := v1.ChatTurnResponse{
		Reply: v1.ReplyPayload{
			Content: genResp.Text,
			ID:      newID("msg_"),
		},
		Usage: v1.UsageInfo{
			Model:     genResp.Model,
			TokensIn:  genResp.TokensIn,
			TokensOut: genResp.TokensOut,
		},
		Verification: verifyInfo,
		ContextStats: built.Stats,
		StoreHints: v1.StoreHints{
			SummaryRecommended: built.Stats.UsedTokens > (resolved.Config.MaxContextTokens/2),
			CandidateFacts:     []v1.FactInput{},
			ArtifactsToStore:   []map[string]any{},
		},
		Meta: v1.ResponseMeta{
			RequestID:       newID("req_"),
			ConfigVersion:   resolved.Version,
			ContractVersion: v1.ContractVersion,
			Degraded:        degraded,
		},
	}

	// 6. Store idempotency result (best-effort)
	if idempKey != "" && s.idemp != nil {
		if raw, mErr := json.Marshal(resp); mErr == nil {
			_ = s.idemp.Set(ctx, idempKey, raw, 10*time.Minute)
		}
	}

	return resp, nil
}

func newID(prefix string) string {
	var b [8]byte
	_, _ = rand.Read(b[:])
	return prefix + hex.EncodeToString(b[:])
}
