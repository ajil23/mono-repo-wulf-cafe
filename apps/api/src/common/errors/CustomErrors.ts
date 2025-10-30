export class AppError extends Error {
  public statusCode: number;
  public code: string;
  public details?: any;
  public isOperational: boolean;
  public timestamp: string;

  constructor(
    message: string,
    statusCode: number = 500,
    code: string = "APP_ERROR",
    details?: any
  ) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
    this.timestamp = new Date().toISOString();

    // Capture stack trace
    Error.captureStackTrace(this, this.constructor);
  }

  toJSON() {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      statusCode: this.statusCode,
      details: this.details,
      timestamp: this.timestamp,
    };
  }
}

// Validation Errors (400)
export class ValidationError extends AppError {
  constructor(message: string = "Validation failed", details?: any) {
    super(message, 400, "VALIDATION_ERROR", details);
  }
}

export class SchemaValidationError extends ValidationError {
  constructor(joiError: any) {
    const details = joiError.details?.map((detail: any) => ({
      field: detail.path?.join("."),
      message: detail.message,
      value: detail.context?.value,
    }));

    super("Input validation failed", details);
    this.code = "SCHEMA_VALIDATION_ERROR";
  }
}

// Authentication Errors (401)
export class AuthenticationError extends AppError {
  constructor(message: string = "Authentication failed") {
    super(message, 401, "AUTHENTICATION_ERROR");
  }
}

export class TokenExpiredError extends AuthenticationError {
  constructor(message: string = "Token has expired") {
    super(message);
    this.code = "TOKEN_EXPIRED_ERROR";
  }
}

export class InvalidTokenError extends AuthenticationError {
  constructor(message: string = "Invalid token provided") {
    super(message);
    this.code = "INVALID_TOKEN_ERROR";
  }
}

// Authorization Errors (403)
export class AuthorizationError extends AppError {
  constructor(message: string = "Access forbidden", requiredRole?: string) {
    super(message, 403, "AUTHORIZATION_ERROR", { requiredRole });
  }
}

export class InsufficientPermissionError extends AuthorizationError {
  constructor(action: string, resource: string) {
    super(`Insufficient permissions to ${action} ${resource}`);
    this.code = "INSUFFICIENT_PERMISSION_ERROR";
    this.details = { action, resource };
  }
}

// Not Found Errors (404)
export class NotFoundError extends AppError {
  constructor(resource: string = "Resource", id?: string | number) {
    const message = id
      ? `${resource} with id '${id}' not found`
      : `${resource} not found`;
    super(message, 404, "NOT_FOUND_ERROR", { resource, id });
  }
}

// Conflict Errors (409)
export class ConflictError extends AppError {
  constructor(message: string = "Resource conflict", details?: any) {
    super(message, 409, "CONFLICT_ERROR", details);
  }
}

export class DuplicateError extends ConflictError {
  constructor(field: string, value: any) {
    super(`${field} '${value}' already exists`);
    this.code = "DUPLICATE_ERROR";
    this.details = { field, value };
  }
}

// Database Errors (500)
export class DatabaseError extends AppError {
  constructor(
    message: string = "Database operation failed",
    originalError?: any
  ) {
    super(message, 500, "DATABASE_ERROR");
    this.details = { originalError: originalError?.message || originalError };
  }
}

export class ConnectionError extends DatabaseError {
  constructor(service: string = "Database", originalError?: any) {
    super(`${service} connection failed`, originalError);
    this.code = "CONNECTION_ERROR";
    this.details = { service, originalError: originalError?.message };
  }
}

// External Service Errors (502)
export class ExternalServiceError extends AppError {
  constructor(
    service: string = "External service",
    message: string = "Service unavailable"
  ) {
    super(`${service}: ${message}`, 502, "EXTERNAL_SERVICE_ERROR", { service });
  }
}

export class RedisError extends ExternalServiceError {
  constructor(operation: string, originalError?: any) {
    super("Redis", `${operation} operation failed`);
    this.code = "REDIS_ERROR";
    this.details = { operation, originalError: originalError?.message };
  }
}

export class MinioError extends ExternalServiceError {
  constructor(operation: string, originalError?: any) {
    super("MinIO", `${operation} operation failed`);
    this.code = "MINIO_ERROR";
    this.details = { operation, originalError: originalError?.message };
  }
}

// Business Logic Errors (422)
export class BusinessLogicError extends AppError {
  constructor(message: string = "Business rule violation", details?: any) {
    super(message, 422, "BUSINESS_LOGIC_ERROR", details);
  }
}

export class WorkflowError extends BusinessLogicError {
  constructor(currentState: string, attemptedAction: string) {
    super(`Cannot ${attemptedAction} in current state: ${currentState}`);
    this.code = "WORKFLOW_ERROR";
    this.details = { currentState, attemptedAction };
  }
}

export class InsufficientFundsError extends BusinessLogicError {
  constructor(available: number, required: number) {
    super(`Insufficient funds: available ${available}, required ${required}`);
    this.code = "INSUFFICIENT_FUNDS_ERROR";
    this.details = { available, required, deficit: required - available };
  }
}

// Rate Limiting (429)
export class RateLimitError extends AppError {
  constructor(limit: number, windowMs: number, retryAfter?: number) {
    super(
      `Rate limit exceeded: ${limit} requests per ${windowMs}ms`,
      429,
      "RATE_LIMIT_ERROR"
    );
    this.details = { limit, windowMs, retryAfter };
  }
}

// File Upload Errors (413/415)
export class FileUploadError extends AppError {
  constructor(
    message: string = "File upload failed",
    statusCode: number = 400
  ) {
    super(message, statusCode, "FILE_UPLOAD_ERROR");
  }
}

export class FileSizeError extends FileUploadError {
  constructor(maxSize: number, actualSize: number | string) {
    super(`File too large: ${actualSize} bytes (max: ${maxSize} bytes)`, 413);
    this.code = "FILE_SIZE_ERROR";
    this.details = { maxSize, actualSize };
  }
}

export class FileTypeError extends FileUploadError {
  constructor(allowedTypes: string[], actualType: string) {
    super(
      `Invalid file type: ${actualType} (allowed: ${allowedTypes.join(", ")})`,
      415
    );
    this.code = "FILE_TYPE_ERROR";
    this.details = { allowedTypes, actualType };
  }
}
