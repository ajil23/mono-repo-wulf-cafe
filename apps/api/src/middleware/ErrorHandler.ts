import { Request, Response, NextFunction } from "express";
import logger from "../common/utils/logger";
import config from "../config/index";
import {
  AppError,
  ValidationError,
  RateLimitError,
  ConflictError,
  InvalidTokenError,
  TokenExpiredError,
  FileSizeError,
  FileUploadError,
  NotFoundError,
} from "../common/errors/index";

// Extend Express Request interface for custom properties
declare global {
  namespace Express {
    interface Request {
      id?: string;
      user?: {
        id: string;
        role: string;
      };
    }
  }
}

/**
 * Global Error Handler Middleware
 * Handles all types of errors and provides consistent responses
 */
const errorHandler = (
  err: any,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  let error = err;

  // Handle Mongoose Validation Errors
  if (err.name === "ValidationError" && err.errors) {
    const details = Object.values(err.errors).map((error: any) => ({
      field: error.path,
      message: error.message,
      value: error.value,
    }));
    error = new ValidationError("Mongoose validation failed", details);
  }

  // Handle Mongoose Cast Error (invalid ObjectId)
  if (err.name === "CastError") {
    error = new ValidationError(`Invalid ${err.path}: ${err.value}`);
  }

  // Handle Mongoose Duplicate Key Error
  if (err.code === 11000 && err.keyValue) {
    const field = Object.keys(err.keyValue)[0];
    const value = err.keyValue[field];
    error = new ConflictError(`${field} '${value}' already exists`);
  }

  // Handle JWT Errors
  if (err.name === "JsonWebTokenError") {
    error = new InvalidTokenError("Invalid token");
  }

  if (err.name === "TokenExpiredError") {
    error = new TokenExpiredError("Token has expired");
  }

  // Handle Multer File Upload Errors
  if (err.code === "LIMIT_FILE_SIZE") {
    error = new FileSizeError(err.limit, err.fileSize || "unknown");
  }

  if (err.code === "LIMIT_UNEXPECTED_FILE") {
    error = new FileUploadError("Unexpected file field");
  }

  // Handle Rate Limit Errors
  if (err.statusCode === 429) {
    error = new RateLimitError(err.limit, err.windowMs, err.retryAfter);
  }

  // Convert non-operational errors to AppError
  if (!(error instanceof AppError) || !error.isOperational) {
    const message =
      config.env === "production" ? "Something went wrong" : error.message;

    const originalError = error;
    error = new AppError(message, 500, "INTERNAL_SERVER_ERROR", {
      originalMessage: originalError.message,
    });
    error.stack = originalError.stack;
  }

  // Create detailed log object
  const errorLog = {
    name: error.name,
    code: error.code,
    message: error.message,
    statusCode: error.statusCode,
    details: error.details,
    isOperational: error.isOperational,
    requestId: req.id,
    path: req.originalUrl,
    method: req.method,
    ip: req.ip,
    user: req.user ? { id: req.user.id, role: req.user.role } : null,
    stack: error.stack,
  };

  // Log based on severity
  if (!error.isOperational || error.statusCode >= 500) {
    logger.error("Server Error:", errorLog);
  } else {
    logger.warn("Client Error:", errorLog);
  }

  // Prepare error response
  const errorResponse = {
    success: false,
    error: {
      message: error.message,
      code: error.code || "UNKNOWN_ERROR",
      ...(error.details && { details: error.details }),
      ...(req.id && { requestId: req.id }),
    },
    timestamp: new Date().toISOString(),
  };

  // Add stack trace in development
  if (config.env === "development" && error.stack) {
    (errorResponse.error as any).stack = error.stack;
  }

  // Add retry-after header for rate limit errors
  if (error instanceof RateLimitError && error.details?.retryAfter) {
    res.set(
      "Retry-After",
      Math.ceil(error.details.retryAfter / 1000).toString()
    );
  }

  // Send error response
  res.status(error.statusCode || 500).json(errorResponse);
};

/**
 * Async error wrapper to catch Promise rejections
 */
export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

/**
 * 404 Not Found handler for undefined routes
 */
export const notFoundHandler = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const error = new NotFoundError("Route", req.originalUrl);
  next(error);
};

export default errorHandler;
