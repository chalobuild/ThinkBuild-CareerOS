package artifacts

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"strings"
)

// Signer signs and verifies gateway-generated artifacts (reports, summaries) using HMAC-SHA256 with key IDs.
type Signer struct {
	activeKID string
	keys      map[string][]byte
}

// NewSigner creates a Signer. keys maps keyID -> secret; activeKID is used for new signatures.
func NewSigner(activeKID string, keys map[string]string) (*Signer, error) {
	if activeKID == "" || len(keys) == 0 {
		return nil, errors.New("active key ID and at least one signing key are required")
	}
	parsed := make(map[string][]byte, len(keys))
	for k, v := range keys {
		if k != "" && v != "" {
			parsed[k] = []byte(v)
		}
	}
	if _, ok := parsed[activeKID]; !ok {
		return nil, errors.New("active key ID not found in keys")
	}
	return &Signer{activeKID: activeKID, keys: parsed}, nil
}

// Sign computes "<kid>.<hex-hmac-sha256>" over the canonical JSON representation of payload.
func (s *Signer) Sign(payload any) (string, error) {
	raw, err := json.Marshal(payload)
	if err != nil {
		return "", err
	}
	mac := hmac.New(sha256.New, s.keys[s.activeKID])
	mac.Write(raw)
	return s.activeKID + "." + hex.EncodeToString(mac.Sum(nil)), nil
}

// Verify checks "<kid>.<hex-hmac-sha256>" against payload using constant-time comparison.
func (s *Signer) Verify(payload any, signature string) bool {
	if s == nil || signature == "" {
		return false
	}
	kid, sigHex, ok := strings.Cut(signature, ".")
	if !ok || kid == "" || sigHex == "" {
		return false
	}
	secret, exists := s.keys[kid]
	if !exists {
		return false
	}
	gotSig, err := hex.DecodeString(sigHex)
	if err != nil {
		return false
	}

	raw, err := json.Marshal(payload)
	if err != nil {
		return false
	}
	mac := hmac.New(sha256.New, secret)
	mac.Write(raw)
	return hmac.Equal(mac.Sum(nil), gotSig)
}
