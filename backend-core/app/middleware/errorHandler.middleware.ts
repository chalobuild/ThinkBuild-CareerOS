import { Request, Response, NextFunction } from "express";
import multer from "multer";
import { ZodError } from "zod";
import { config } from "../config/config";

export function notFoundHandler(req: Request, res: Response) {
  return res.status(404).json({
    success: false,
    error: `Route ${req.method} ${req.originalUrl} not found`,
  });
}

export function globalErrorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
) {
  const requestId = (req as Request & { requestId?: string }).requestId;

  if (err instanceof ZodError) {
    return res.status(422).json({
      success: false,
      error: "Validation failed",
      requestId,
      details: err.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  if (err instanceof multer.MulterError) {
    return res.status(400).json({
      success: false,
      error: `File upload error: ${err.message}`,
      requestId,
    });
  }

  const isCorsError =
    err instanceof Error && err.message === "Origin not allowed by CORS policy";

  const statusCode = isCorsError
    ? 403
    : typeof err === "object" &&
        err !== null &&
        "statusCode" in err &&
        typeof (err as { statusCode: unknown }).statusCode === "number"
      ? (err as { statusCode: number }).statusCode
      : 500;

  const message =
    err instanceof Error ? err.message : "Internal server error";

  if (config.NODE_ENV !== "test") {
    console.error(`[ErrorHandler][${requestId ?? "no-id"}]`, err);
  }

  return res.status(statusCode).json({
    success: false,
    error:
      config.NODE_ENV === "production" && statusCode >= 500
        ? "Internal server error"
        : message,
    requestId,
  });
}