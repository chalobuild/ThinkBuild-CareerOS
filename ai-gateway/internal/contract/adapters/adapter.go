package adapters

import (
	"encoding/json"
	"fmt"

	v1 "github.com/thinkbuild/ai-gateway/internal/contract/v1"
)

type Adapter interface {
	ID() string
	DecodeRequest(raw []byte, policy v1.UnknownFieldPolicy) (v1.ChatTurnRequest, error)
	EncodeResponse(resp v1.ChatTurnResponse) (any, error)
}

type Registry struct {
	adapters map[string]Adapter
}

func NewRegistry() *Registry {
	r := &Registry{adapters: make(map[string]Adapter)}
	r.Register(&NativeAdapter{})
	r.Register(&OpenAIAdapter{})
	return r
}

func (r *Registry) Register(a Adapter) {
	r.adapters[a.ID()] = a
}

func (r *Registry) Get(id string) (Adapter, bool) {
	a, ok := r.adapters[id]
	return a, ok
}

type NativeAdapter struct{}

func (a *NativeAdapter) ID() string { return "native-v1" }

func (a *NativeAdapter) DecodeRequest(raw []byte, policy v1.UnknownFieldPolicy) (v1.ChatTurnRequest, error) {
	var req v1.ChatTurnRequest
	if err := v1.DecodeStrict(raw, &req, policy); err != nil {
		return v1.ChatTurnRequest{}, err
	}

	return req, nil
}

func (a *NativeAdapter) EncodeResponse(resp v1.ChatTurnResponse) (any, error) {
	return resp, nil
}

type OpenAIAdapter struct{}

func (a *OpenAIAdapter) ID() string { return "openai-chat" }

type openAIMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type openAIRequest struct {
	Model    string          `json:"model,omitempty"`
	Messages []openAIMessage `json:"messages"`
	Stream   bool            `json:"stream,omitempty"`
}

func (a *OpenAIAdapter) DecodeRequest(raw []byte, policy v1.UnknownFieldPolicy) (v1.ChatTurnRequest, error) {
	var in openAIRequest
	if err := v1.DecodeStrict(raw, &in, policy); err != nil {
		return v1.ChatTurnRequest{}, err
	}
	if len(in.Messages) == 0 {
		return v1.ChatTurnRequest{}, &v1.APIError{Code: v1.ErrCodeInvalidRequest, Message: "messages must not be empty"}
	}

	last := in.Messages[len(in.Messages)-1]
	history := make([]v1.HistoryMessage, 0, len(in.Messages)-1)
	for i, m := range in.Messages[:len(in.Messages)-1] {
		history = append(history, v1.HistoryMessage{
			Seq:     i + 1,
			Role:    m.Role,
			Content: m.Content,
		})
	}

	return v1.ChatTurnRequest{
		Message: v1.IncomingMessage{Content: last.Content},
		History: v1.HistoryInput{Source: "inline", Messages: history},
		Options: v1.TurnOptions{Stream: in.Stream},
	}, nil
}

func (a *OpenAIAdapter) EncodeResponse(resp v1.ChatTurnResponse) (any, error) {
	return map[string]any{
		"id":     resp.Meta.RequestID,
		"object": "chat.completion",
		"model":  resp.Usage.Model,
		"choices": []map[string]any{
			{
				"index":         0,
				"message":       map[string]string{"role": "assistant", "content": resp.Reply.Content},
				"finish_reason": "stop",
			},
		},
		"usage": map[string]int{
			"prompt_tokens":     resp.Usage.TokensIn,
			"completion_tokens": resp.Usage.TokensOut,
			"total_tokens":      resp.Usage.TokensIn + resp.Usage.TokensOut,
		},
	}, nil
}

// Helper for HTTP handlers to map APIError codes to status codes.
func HTTPStatusForError(err error) int {
	ae, ok := v1.IsAPIError(err)
	if !ok {
		return 400
	}
	switch ae.Code {
	case v1.ErrCodePayloadTooLarge:
		return 413
	case v1.ErrCodeContextTooLarge:
		return 422
	default:
		return 400
	}
}

var _ = fmt.Sprintf // keep fmt available if needed
var _ = json.Marshal
