package workflows

import (
	"context"
	"encoding/json"
	"testing"

	"github.com/thinkbuild/ai-gateway/internal/gateway"
	"github.com/thinkbuild/ai-gateway/internal/tools"
)

type toolLoopFakeProvider struct {
	step int
}

func (f *toolLoopFakeProvider) Generate(_ context.Context, req gateway.GenerateRequest) (gateway.GenerateResponse, error) {
	f.step++
	if f.step == 1 {
		return gateway.GenerateResponse{
			Model:    "gemini-3.8-flash",
			TokensIn: 30,
			ToolCalls: []gateway.ToolCall{
				{
					Name: "analyze_resume",
					Args: json.RawMessage(`{"resume_uri":"sample_resume.txt"}`),
				},
			},
		}, nil
	}
	return gateway.GenerateResponse{
		Text:      "Your resume scored well on Go skills; consider adding metrics.",
		Model:     "gemini-3.8-flash",
		TokensIn:  60,
		TokensOut: 25,
	}, nil
}

func TestResumeAgentToolCalling(t *testing.T) {
	toolReg := tools.NewToolRegistry()
	_ = toolReg.Register(tools.NewResumeAnalyzerTool(&fakeFetcher{
		content: "Alice\nalice@example.edu\nEducation: B.Tech\nExperience: Go Intern\nProjects: AI Gateway\nSkills: Go",
	}))

	agent := NewResumeAgent(&toolLoopFakeProvider{}, toolReg, 5)
	res, err := agent.Run(context.Background(), AgentRequest{
		Query: "Please review sample_resume.txt",
	})
	if err != nil {
		t.Fatalf("ResumeAgent.Run failed: %v", err)
	}
	if res.Steps != 2 || res.Answer == "" {
		t.Fatalf("unexpected agent response: %+v", res)
	}
	if res.Usage.TokensIn != 90 || res.Usage.TokensOut != 25 {
		t.Fatalf("unexpected usage: %+v", res.Usage)
	}
}
