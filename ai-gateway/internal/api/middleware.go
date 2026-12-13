package api

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"time"
)

type contextKey string

const tenantContextKey contextKey = "tenant_id"

// TenantFromContext extracts the authenticated tenant/app ID from request context.
func TenantFromContext(ctx context.Context) string {
	if v, ok := ctx.Value(tenantContextKey).(string); ok && v != "" {
		return v
	}
	return "anonymous"
}

// HashAPIKey returns the SHA-256 hex digest of an API key so plaintext keys are never stored.
func HashAPIKey(rawKey string) string {
	sum := sha256.Sum256([]byte(rawKey))
	return hex.EncodeToString(sum[:])
}

// ParseAPIKeys parses "tenant1:secret1,tenant2:secret2" into a map[hashedKey]tenantID.
func ParseAPIKeys(envVal string) map[string]string {
	out := make(map[string]string)
	for _, entry := range strings.Split(envVal, ",") {
		entry = strings.TrimSpace(entry)
		if entry == "" {
			continue
		}
		tenant, rawKey, ok := strings.Cut(entry, ":")
		tenant = strings.TrimSpace(tenant)
		rawKey = strings.TrimSpace(rawKey)
		if !ok || tenant == "" || rawKey == "" {
			continue
		}
		out[HashAPIKey(rawKey)] = tenant
	}
	return out
}

// APIKeyAuth enforces per-app API key authentication via X-API-Key or Bearer token.
// If keyHashes is empty (local dev), it allows requests under "dev-tenant".
func APIKeyAuth(keyHashes map[string]string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if len(keyHashes) == 0 {
				ctx := context.WithValue(r.Context(), tenantContextKey, "dev-tenant")
				next.ServeHTTP(w, r.WithContext(ctx))
				return
			}

			rawKey := extractKey(r)
			if rawKey == "" {
				writeErrorJSON(w, http.StatusUnauthorized, "missing api key")
				return
			}

			tenant, ok := keyHashes[HashAPIKey(rawKey)]
			if !ok {
				writeErrorJSON(w, http.StatusUnauthorized, "invalid api key")
				return
			}

			ctx := context.WithValue(r.Context(), tenantContextKey, tenant)
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}

func extractKey(r *http.Request) string {
	if k := strings.TrimSpace(r.Header.Get("X-API-Key")); k != "" {
		return k
	}
	auth := strings.TrimSpace(r.Header.Get("Authorization"))
	if strings.HasPrefix(strings.ToLower(auth), "bearer ") {
		return strings.TrimSpace(auth[7:])
	}
	return ""
}

// RateLimiter checks whether a tenant/key is within its request quota.
type RateLimiter interface {
	Allow(ctx context.Context, key string, limit int, window time.Duration) (allowed bool, remaining int, err error)
}

// RateLimit enforces per-tenant request limits and fails open if the limiter backend errors.
func RateLimit(limiter RateLimiter, limit int, window time.Duration) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if limiter == nil || limit <= 0 {
				next.ServeHTTP(w, r)
				return
			}

			tenant := TenantFromContext(r.Context())
			allowed, remaining, err := limiter.Allow(r.Context(), "ratelimit:"+tenant, limit, window)
			if err != nil {
				// Fail open on Redis outage.
				slog.Warn("rate limiter failed, allowing request", "tenant", tenant, "error", err)
				next.ServeHTTP(w, r)
				return
			}

			w.Header().Set("X-RateLimit-Remaining", strconv.Itoa(remaining))
			if !allowed {
				writeErrorJSON(w, http.StatusTooManyRequests, "rate limit exceeded")
				return
			}

			next.ServeHTTP(w, r)
		})
	}
}

func writeErrorJSON(w http.ResponseWriter, status int, msg string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]string{"error": msg})
}
