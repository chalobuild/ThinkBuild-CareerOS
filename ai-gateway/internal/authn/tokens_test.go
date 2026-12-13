package authn

import (
	"testing"
	"time"
)

func TestTokenAuthority(t *testing.T) {
	auth, err := NewTokenAuthority("super-secret")
	if err != nil {
		t.Fatalf("NewTokenAuthority: %v", err)
	}
	now := time.Now()
	auth.now = func() time.Time { return now }

	tok, err := auth.Issue("careeros", "user-42", 5*time.Minute)
	if err != nil {
		t.Fatalf("Issue: %v", err)
	}

	claims, err := auth.Verify(tok)
	if err != nil || claims.TenantID != "careeros" || claims.UserID != "user-42" {
		t.Fatalf("Verify failed: %+v err=%v", claims, err)
	}

	// Expired token must fail
	now = now.Add(6 * time.Minute)
	if _, err := auth.Verify(tok); err == nil {
		t.Fatal("expected expired token error")
	}
}
