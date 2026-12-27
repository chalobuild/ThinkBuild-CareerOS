import crypto from "node:crypto";
import type { CorsOptions } from "cors";
import type { CookieOptions, NextFunction, Request, Response } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { config } from "../config/config";

export const TENANT_ACCESS_COOKIE = "careeros_tenant_access";
export const TENANT_REFRESH_COOKIE = "careeros_tenant_refresh";
export const SUPER_ADMIN_ACCESS_COOKIE = "careeros_sa_access";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const CSRF_EXEMPT_PATHS = new Set([
  "/auth/sso/oidc/callback",
]);

export function requestIdMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const incoming = req.get("x-request-id");
  const isValidIncoming =
    typeof incoming === "string" &&
    /^[a-zA-Z0-9._-]{8,64}$/.test(incoming);
  const requestId = isValidIncoming ? incoming : crypto.randomUUID();
  (req as Request & { requestId?: string }).requestId = requestId;
  res.setHeader("X-Request-Id", requestId);
  next();
}

export const securityHeaders = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'none'"],
      frameAncestors: ["'none'"],
      baseUri: ["'none'"],
      formAction: ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: "same-site" },
  frameguard: { action: "deny" },
  hsts: config.COOKIE_SECURE
    ? { maxAge: 31536000, includeSubDomains: true, preload: true }
    : false,
  noSniff: true,
  referrerPolicy: { policy: "strict-origin-when-cross-origin" },
});

export const corsOptions: CorsOptions = {
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "X-Requested-With",
    "X-Request-Id",
  ],
  exposedHeaders: ["X-Request-Id"],
  origin(origin, callback) {
    // Allow non-browser requests (no Origin header, e.g., curl / mobile / server-to-server)
    if (!origin) {
      return callback(null, true);
    }
    if (config.ALLOWED_ORIGINS.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error("Origin not allowed by CORS policy"));
  },
};

export function csrfProtection(
  req: Request,
  res: Response,
  next: NextFunction
) {
  if (SAFE_METHODS.has(req.method.toUpperCase())) {
    return next();
  }
  if (CSRF_EXEMPT_PATHS.has(req.path)) {
    return next();
  }

  // If the client authenticates solely via Authorization: Bearer (mobile/API clients)
  // and does not send auth cookies, skip CSRF header check.
  const hasAuthCookie = Boolean(
    req.cookies?.[TENANT_ACCESS_COOKIE] ||
      req.cookies?.[TENANT_REFRESH_COOKIE] ||
      req.cookies?.[SUPER_ADMIN_ACCESS_COOKIE]
  );
  const hasBearer = Boolean(req.headers.authorization?.startsWith("Bearer "));

  if (!hasAuthCookie && hasBearer) {
    return next();
  }

  const origin = req.get("origin");
  if (origin && !config.ALLOWED_ORIGINS.includes(origin)) {
    return res.status(403).json({
      success: false,
      error: "Cross-origin state-changing request rejected",
    });
  }

  // Require custom header on cookie-authenticated or browser-originated mutations.
  if (hasAuthCookie || origin) {
    const requestedWith = req.get("x-requested-with");
    if (requestedWith !== "careeros") {
      return res.status(403).json({
        success: false,
        error: "Missing or invalid CSRF protection header (X-Requested-With)",
      });
    }
  }

  return next();
}

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    error: "Too many authentication attempts. Please try again later.",
  },
});

export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 180,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    error: "Rate limit exceeded. Please slow down.",
  },
});

export function buildAuthCookieOptions(maxAgeMs: number, path = "/"): CookieOptions {
  return {
    httpOnly: true,
    secure: config.COOKIE_SECURE,
    sameSite: "lax",
    path,
    maxAge: maxAgeMs,
  };
}

export function setTenantAuthCookies(
  res: Response,
  accessToken: string,
  refreshToken?: string
) {
  res.cookie(
    TENANT_ACCESS_COOKIE,
    accessToken,
    buildAuthCookieOptions(2 * 60 * 60 * 1000, "/")
  );
  if (refreshToken) {
    res.cookie(
      TENANT_REFRESH_COOKIE,
      refreshToken,
      buildAuthCookieOptions(30 * 24 * 60 * 60 * 1000, "/auth")
    );
  }
}

export function clearTenantAuthCookies(res: Response) {
  res.clearCookie(TENANT_ACCESS_COOKIE, buildAuthCookieOptions(0, "/"));
  res.clearCookie(TENANT_REFRESH_COOKIE, buildAuthCookieOptions(0, "/auth"));
}

export function setSuperAdminAuthCookie(res: Response, accessToken: string) {
  res.cookie(
    SUPER_ADMIN_ACCESS_COOKIE,
    accessToken,
    buildAuthCookieOptions(4 * 60 * 60 * 1000, "/")
  );
}

export function clearSuperAdminAuthCookie(res: Response) {
  res.clearCookie(SUPER_ADMIN_ACCESS_COOKIE, buildAuthCookieOptions(0, "/"));
}
