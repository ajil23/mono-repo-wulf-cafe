export interface ApiResponse<T = any> {
  success: boolean;
  data: T;
  message?: string;
  error?: string;
  meta?: {
    timestamp: string;
    requestId?: string;
    version?: string;
  };
}

export interface PaginatedResponse<T = any> {
  data: T[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

// Support untuk semua format error dari CustomErrors.ts backend

export interface ErrorResponse {
  success: false;
  error?: string | BackendCustomError;
  message?: string;
  statusCode?: number;
  details?: any;
  meta?: {
    timestamp: string;
    requestId?: string;
  };
}

// ✅ Backend Custom Error Structure (dari CustomErrors.ts)
export interface BackendCustomError {
  name: string; // ValidationError, NotFoundError, dll
  message: string; // Error message
  code: string; // VALIDATION_ERROR, NOT_FOUND_ERROR, dll
  statusCode: number; // HTTP status code
  details?: any; // Additional error details
  timestamp?: string; // ISO timestamp
  isOperational?: boolean;
}

// ✅ Frontend Custom Error (setelah diproses ApiClient)
export interface FrontendCustomError extends Error {
  name: string;
  message: string;
  code?: string;
  status?: number;
  statusCode?: number;
  details?: any;
  response?: {
    data: any;
    status: number;
    statusText: string;
  };
}

// Validation error response
export interface ValidationErrorResponse extends ErrorResponse {
  validationErrors?: ValidationErrorDetail[];
}

export interface ValidationErrorDetail {
  field: string;
  message: string;
  value?: any;
}

// ✅ ERROR CODE CONSTANTS
// Sesuai dengan backend CustomErrors.ts
export const ERROR_CODES = {
  // Generic
  APP_ERROR: "APP_ERROR",
  API_ERROR: "API_ERROR",

  // Validation (400)
  VALIDATION_ERROR: "VALIDATION_ERROR",
  SCHEMA_VALIDATION_ERROR: "SCHEMA_VALIDATION_ERROR",

  // Authentication (401)
  AUTHENTICATION_ERROR: "AUTHENTICATION_ERROR",
  TOKEN_EXPIRED_ERROR: "TOKEN_EXPIRED_ERROR",
  INVALID_TOKEN_ERROR: "INVALID_TOKEN_ERROR",

  // Authorization (403)
  AUTHORIZATION_ERROR: "AUTHORIZATION_ERROR",
  INSUFFICIENT_PERMISSION_ERROR: "INSUFFICIENT_PERMISSION_ERROR",

  // Not Found (404)
  NOT_FOUND_ERROR: "NOT_FOUND_ERROR",

  // Conflict (409)
  CONFLICT_ERROR: "CONFLICT_ERROR",
  DUPLICATE_ERROR: "DUPLICATE_ERROR",

  // Business Logic (422)
  BUSINESS_LOGIC_ERROR: "BUSINESS_LOGIC_ERROR",
  WORKFLOW_ERROR: "WORKFLOW_ERROR",
  INSUFFICIENT_FUNDS_ERROR: "INSUFFICIENT_FUNDS_ERROR",

  // Rate Limit (429)
  RATE_LIMIT_ERROR: "RATE_LIMIT_ERROR",

  // File Upload (413/415)
  FILE_UPLOAD_ERROR: "FILE_UPLOAD_ERROR",
  FILE_SIZE_ERROR: "FILE_SIZE_ERROR",
  FILE_TYPE_ERROR: "FILE_TYPE_ERROR",

  // Database (500)
  DATABASE_ERROR: "DATABASE_ERROR",
  CONNECTION_ERROR: "CONNECTION_ERROR",

  // External Services (502)
  EXTERNAL_SERVICE_ERROR: "EXTERNAL_SERVICE_ERROR",
  REDIS_ERROR: "REDIS_ERROR",
  MINIO_ERROR: "MINIO_ERROR",

  // Network
  NETWORK_ERROR: "NETWORK_ERROR",
  UNEXPECTED_ERROR: "UNEXPECTED_ERROR",
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

// ✅ ERROR NAME CONSTANTS
export const ERROR_NAMES = {
  // Generic
  Error: "Error",
  AppError: "AppError",

  // Validation
  ValidationError: "ValidationError",
  SchemaValidationError: "SchemaValidationError",

  // Authentication
  AuthenticationError: "AuthenticationError",
  TokenExpiredError: "TokenExpiredError",
  InvalidTokenError: "InvalidTokenError",

  // Authorization
  AuthorizationError: "AuthorizationError",
  InsufficientPermissionError: "InsufficientPermissionError",

  // Not Found
  NotFoundError: "NotFoundError",

  // Conflict
  ConflictError: "ConflictError",
  DuplicateError: "DuplicateError",

  // Business Logic
  BusinessLogicError: "BusinessLogicError",
  WorkflowError: "WorkflowError",
  InsufficientFundsError: "InsufficientFundsError",

  // Rate Limit
  RateLimitError: "RateLimitError",

  // File Upload
  FileUploadError: "FileUploadError",
  FileSizeError: "FileSizeError",
  FileTypeError: "FileTypeError",

  // Database
  DatabaseError: "DatabaseError",
  ConnectionError: "ConnectionError",

  // External Services
  ExternalServiceError: "ExternalServiceError",
  RedisError: "RedisError",
  MinioError: "MinioError",

  // Network
  NetworkError: "NetworkError",
  UnexpectedError: "UnexpectedError",
} as const;

export type ErrorName = (typeof ERROR_NAMES)[keyof typeof ERROR_NAMES];

// HELPER TYPE GUARDS
export function isValidationError(error: any): error is FrontendCustomError {
  return (
    error?.name === ERROR_NAMES.ValidationError ||
    error?.code === ERROR_CODES.VALIDATION_ERROR
  );
}

export function isAuthError(error: any): error is FrontendCustomError {
  return (
    error?.name === ERROR_NAMES.AuthenticationError || error?.statusCode === 401
  );
}

export function isNotFoundError(error: any): error is FrontendCustomError {
  return error?.name === ERROR_NAMES.NotFoundError || error?.statusCode === 404;
}

export function isBusinessLogicError(error: any): error is FrontendCustomError {
  return (
    error?.name === ERROR_NAMES.BusinessLogicError || error?.statusCode === 422
  );
}

// Socket event payload wrapper
export interface SocketEventPayload<T = any> {
  event: string;
  data: T;
  timestamp: string;
  room?: string;
}
