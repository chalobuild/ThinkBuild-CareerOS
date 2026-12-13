package authn

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"strings"
	"time"
)

// Claims represents a short-lived signed token payload for frontend callers.
type Claims struct {
	TenantID  string `json:"tenant_id"`
	UserID    string `json:"user_id"`
	ExpiresAt int64  `json:"exp"`
}

// TokenAuthority issues and verifies short-lived HMAC-SHA256 bearer tokens.
type TokenAuthority struct {
	secret []byte
	now    func() time.Time
}

func NewTokenAuthority(secret string) (*TokenAuthority, error) {
	if strings.TrimSpace(secret) == "" {
		return nil, errors.New("token secret is required")
	}
	return &TokenAuthority{secret: []byte(secret), now: time.Now}, nil
}

func (a *TokenAuthority) Issue(tenantID, userID string, ttl time.Duration) (string, error) {
	if tenantID == "" || userID == "" {
		return "", errors.New("tenantID and userID are required")
	}
	if ttl <= 0 {
		ttl = 15 * time.Minute
	}
	payload, err := json.Marshal(Claims{
		TenantID:  tenantID,
		UserID:    userID,
		ExpiresAt: a.now().Add(ttl).Unix(),
	})
	if err != nil {
		return "", err
	}
	encoded := base64.RawURLEncoding.EncodeToString(payload)
	sig := a.sign(encoded)
	return encoded + "." + sig, nil
}

func (a *TokenAuthority) Verify(token string) (Claims, error) {
	encoded, sig, ok := strings.Cut(token, ".")
	if !ok || encoded == "" || sig == "" {
		return Claims{}, errors.New("malformed token")
	}
	expected := a.sign(encoded)
	if !hmac.Equal([]byte(expected), []byte(sig)) {
		return Claims{}, errors.New("invalid token signature")
	}
	raw, err := base64.RawURLEncoding.DecodeString(encoded)
	if err != nil {
		return Claims{}, err
	}
	var c Claims
	if err := json.Unmarshal(raw, &c); err != nil {
		return Claims{}, err
	}
	if a.now().Unix() > c.ExpiresAt {
		return Claims{}, errors.New("token expired")
	}
	return c, nil
}

func (a *TokenAuthority) sign(data string) string {
	mac := hmac.New(sha256.New, a.secret)
	mac.Write([]byte(data))
	return base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}
