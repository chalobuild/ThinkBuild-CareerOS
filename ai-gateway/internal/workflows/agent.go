package workflows

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/thinkbuild/ai-gateway/internal/gateway"
	"github.com/thinkbuild/ai-gateway/internal/tools"
)

// AgentRequest is the input to the tool-calling ResumeAgent workflow.
type AgentRequest struct {
	Query string `json:"query"`
}

// AgentResponse is the final answer + usage from a tool-calling run.
type AgentResponse struct {
	Answer string       `json:"answer"`
	Steps  int          `json:"steps"`
	Usage  UsageSummary `json:"usage"`
}

// ResumeAgent runs a bounded tool-calling loop using Gemini + ToolRegistry.
type ResumeAgent struct {
	provider gateway.Provider
	registry *tools.ToolRegistry
	maxSteps int
}

// NewResumeAgent creates a ResumeAgent capped at maxSteps (default 5).
func NewResumeAgent(provider gateway.Provider, registry *tools.ToolRegistry, maxSteps int) *ResumeAgent {
	if maxSteps < 1 {
		maxSteps = 5
	}
	return &ResumeAgent{
		provider: provider,
		registry: registry,
		maxSteps: maxSteps,
	}
}

func (a *ResumeAgent) Run(ctx context.Context, req AgentRequest) (AgentResponse, error) {
	if strings.TrimSpace(req.Query) == "" {
		return AgentResponse{}, errors.New("query is required")
	}

	toolSpecs := make([]gateway.ToolSpec, 0)
	for _, decl := range a.registry.GeminiFunctionDeclarations() {
		name, _ := decl["name"].(string)
		desc, _ := decl["description"].(string)
		params, _ := decl["parameters"].(map[string]any)
		toolSpecs = append(toolSpecs, gateway.ToolSpec{
			Name:        name,
			Description: desc,
			Parameters:  params,
		})
	}

	messages := []gateway.Message{
		{Role: "user", Text: req.Query},
	}

	var totalIn, totalOut int
	var lastModel string

	for step := 1; step <= a.maxSteps; step++ {
		resp, err := a.provider.Generate(ctx, gateway.GenerateRequest{
			SystemPrompt: "You are a helpful career coach. Use the analyze_resume tool whenever the user asks to review or inspect a resume URI/filename. Never fabricate resume experience or numbers.",
			Messages:     messages,
			Tools:        toolSpecs,
			Temperature:  0.2,
			MaxTokens:    1536,
		})
		if err != nil {
			return AgentResponse{}, fmt.Errorf("agent step %d: %w", step, err)
		}

		totalIn += resp.TokensIn
		totalOut += resp.TokensOut
		lastModel = resp.Model

		if len(resp.ToolCalls) == 0 {
			return AgentResponse{
				Answer: resp.Text,
				Steps:  step,
				Usage: UsageSummary{
					Model:     lastModel,
					TokensIn:  totalIn,
					TokensOut: totalOut,
				},
			}, nil
		}

		messages = append(messages, gateway.Message{
			Role:      "model",
			Text:      resp.Text,
			ToolCalls: resp.ToolCalls,
		})

		for _, tc := range resp.ToolCalls {
			tool, ok := a.registry.Get(tc.Name)
			if !ok {
				messages = append(messages, gateway.Message{
					Role:       "tool",
					ToolResult: &gateway.ToolResult{Name: tc.Name, Error: "unknown tool"},
				})
				continue
			}

			out, callErr := tool.Call(ctx, tc.Args)
			if callErr != nil {
				messages = append(messages, gateway.Message{
					Role:       "tool",
					ToolResult: &gateway.ToolResult{Name: tc.Name, Error: callErr.Error()},
				})
				continue
			}

			messages = append(messages, gateway.Message{
				Role:       "tool",
				ToolResult: &gateway.ToolResult{Name: tc.Name, Result: out},
			})
		}
	}

	return AgentResponse{}, fmt.Errorf("agent exceeded max steps (%d)", a.maxSteps)
}
