package artifacts

import "testing"

func TestSignerAndRotation(t *testing.T) {
	// Simulate key rotation: k2 is active, k1 is still accepted for verification.
	signer, err := NewSigner("k2", map[string]string{
		"k1": "old-secret-1",
		"k2": "new-secret-2",
	})
	if err != nil {
		t.Fatalf("NewSigner: %v", err)
	}

	payload := map[string]any{"final_score": 82, "version": "v1"}
	sig, err := signer.Sign(payload)
	if err != nil {
		t.Fatalf("Sign: %v", err)
	}
	if !signer.Verify(payload, sig) {
		t.Fatal("expected signature to verify")
	}

	// Tampered payload must fail verification.
	tampered := map[string]any{"final_score": 99, "version": "v1"}
	if signer.Verify(tampered, sig) {
		t.Fatal("tampered payload should not verify")
	}

	// Signature from older key k1 still verifies during rotation window.
	oldSigner, _ := NewSigner("k1", map[string]string{"k1": "old-secret-1"})
	oldSig, _ := oldSigner.Sign(payload)
	if !signer.Verify(payload, oldSig) {
		t.Fatal("expected old key signature to verify during rotation")
	}
}
