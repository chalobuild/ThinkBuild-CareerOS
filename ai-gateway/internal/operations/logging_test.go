package operations

import (
	"bytes"
	"context"
	"log/slog"
	"strings"
	"testing"

	v1 "github.com/thinkbuild/ai-gateway/internal/contract/v1"
)

func TestNoContentLoggedDuringChatTurn(t *testing.T) {
	var logBuf bytes.Buffer
	orig := slog.Default()
	slog.SetDefault(slog.New(slog.NewTextHandler(&logBuf, nil)))
	defer slog.SetDefault(orig)

	secretResume := "CONFIDENTIAL_RESUME_CONTENT_XYZ"
	secretMsg := "SECRET_STUDENT_QUESTION_ABC"

	svc := NewChatService(&fakeChatProvider{}, nil, nil, nil)
	_, err := svc.ExecuteTurn(context.Background(), "careeros", "idem-1", v1.ChatTurnRequest{
		Message: v1.IncomingMessage{Content: secretMsg},
		Pinned: v1.PinnedState{
			Resume: &v1.PinnedResume{VersionID: "v1", Text: secretResume},
		},
	})
	if err != nil {
		t.Fatalf("ExecuteTurn: %v", err)
	}

	logs := logBuf.String()
	if strings.Contains(logs, secretResume) || strings.Contains(logs, secretMsg) {
		t.Fatalf("sensitive resume or message content leaked into logs: %s", logs)
	}
}
