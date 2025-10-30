import {
  FrontendCustomError,
  ERROR_CODES,
  ERROR_NAMES,
} from "@wulfcafe/shared";
import {
  LucideIcon,
  AlertCircle,
  XCircle,
  ShieldAlert,
  Clock,
  Lock,
  Ban,
} from "lucide-react";

// ERROR UI CONFIGURATION
export interface ErrorUIConfig {
  icon: LucideIcon;
  iconBg: string;
  iconColor: string;
  title: string;
  showTableButton: boolean;
  showRetryButton: boolean;
  actionText?: string;
}

const ERROR_CONFIG_MAP: Record<string, Partial<ErrorUIConfig>> = {
  // Validation Errors (400)
  [ERROR_NAMES.ValidationError]: {
    icon: AlertCircle,
    iconBg: "bg-amber-100",
    iconColor: "text-amber-600",
    title: "Data Tidak Valid",
    showTableButton: true,
    showRetryButton: false,
  },
  [ERROR_CODES.VALIDATION_ERROR]: {
    icon: AlertCircle,
    iconBg: "bg-amber-100",
    iconColor: "text-amber-600",
    title: "Data Tidak Valid",
    showTableButton: true,
    showRetryButton: false,
  },
  [ERROR_CODES.SCHEMA_VALIDATION_ERROR]: {
    icon: AlertCircle,
    iconBg: "bg-orange-100",
    iconColor: "text-orange-600",
    title: "Format Data Salah",
    showTableButton: false,
    showRetryButton: false,
  },

  // Authentication Errors (401)
  [ERROR_NAMES.AuthenticationError]: {
    icon: Lock,
    iconBg: "bg-blue-100",
    iconColor: "text-blue-600",
    title: "Autentikasi Diperlukan",
    showTableButton: false,
    showRetryButton: false,
    actionText: "Login",
  },
  [ERROR_CODES.TOKEN_EXPIRED_ERROR]: {
    icon: Clock,
    iconBg: "bg-purple-100",
    iconColor: "text-purple-600",
    title: "Sesi Berakhir",
    showTableButton: false,
    showRetryButton: true,
  },
  [ERROR_CODES.INVALID_TOKEN_ERROR]: {
    icon: Lock,
    iconBg: "bg-blue-100",
    iconColor: "text-blue-600",
    title: "Token Tidak Valid",
    showTableButton: false,
    showRetryButton: false,
  },

  // Authorization Errors (403)
  [ERROR_NAMES.AuthorizationError]: {
    icon: ShieldAlert,
    iconBg: "bg-rose-100",
    iconColor: "text-rose-600",
    title: "Akses Ditolak",
    showTableButton: false,
    showRetryButton: false,
  },
  [ERROR_CODES.INSUFFICIENT_PERMISSION_ERROR]: {
    icon: ShieldAlert,
    iconBg: "bg-rose-100",
    iconColor: "text-rose-600",
    title: "Izin Tidak Mencukupi",
    showTableButton: false,
    showRetryButton: false,
  },

  // Not Found Errors (404)
  [ERROR_NAMES.NotFoundError]: {
    icon: AlertCircle,
    iconBg: "bg-blue-100",
    iconColor: "text-blue-600",
    title: "Tidak Ditemukan",
    showTableButton: true,
    showRetryButton: false,
  },

  // Conflict Errors (409)
  [ERROR_NAMES.ConflictError]: {
    icon: Ban,
    iconBg: "bg-yellow-100",
    iconColor: "text-yellow-600",
    title: "Konflik Data",
    showTableButton: true,
    showRetryButton: false,
  },
  [ERROR_CODES.DUPLICATE_ERROR]: {
    icon: AlertCircle,
    iconBg: "bg-yellow-100",
    iconColor: "text-yellow-600",
    title: "Data Sudah Ada",
    showTableButton: false,
    showRetryButton: false,
  },

  // Business Logic Errors (422)
  [ERROR_NAMES.BusinessLogicError]: {
    icon: AlertCircle,
    iconBg: "bg-orange-100",
    iconColor: "text-orange-600",
    title: "Operasi Tidak Valid",
    showTableButton: true,
    showRetryButton: false,
  },
  [ERROR_CODES.WORKFLOW_ERROR]: {
    icon: AlertCircle,
    iconBg: "bg-orange-100",
    iconColor: "text-orange-600",
    title: "Status Tidak Sesuai",
    showTableButton: false,
    showRetryButton: false,
  },
  [ERROR_CODES.INSUFFICIENT_FUNDS_ERROR]: {
    icon: AlertCircle,
    iconBg: "bg-red-100",
    iconColor: "text-red-600",
    title: "Saldo Tidak Cukup",
    showTableButton: false,
    showRetryButton: false,
  },

  // Rate Limit (429)
  [ERROR_CODES.RATE_LIMIT_ERROR]: {
    icon: Clock,
    iconBg: "bg-indigo-100",
    iconColor: "text-indigo-600",
    title: "Terlalu Banyak Permintaan",
    showTableButton: false,
    showRetryButton: true,
  },

  // File Upload Errors
  [ERROR_CODES.FILE_SIZE_ERROR]: {
    icon: AlertCircle,
    iconBg: "bg-orange-100",
    iconColor: "text-orange-600",
    title: "File Terlalu Besar",
    showTableButton: false,
    showRetryButton: false,
  },
  [ERROR_CODES.FILE_TYPE_ERROR]: {
    icon: AlertCircle,
    iconBg: "bg-orange-100",
    iconColor: "text-orange-600",
    title: "Tipe File Tidak Valid",
    showTableButton: false,
    showRetryButton: false,
  },

  // Database Errors (500)
  [ERROR_NAMES.DatabaseError]: {
    icon: XCircle,
    iconBg: "bg-red-100",
    iconColor: "text-red-600",
    title: "Database Error",
    showTableButton: false,
    showRetryButton: true,
  },
  [ERROR_CODES.CONNECTION_ERROR]: {
    icon: XCircle,
    iconBg: "bg-red-100",
    iconColor: "text-red-600",
    title: "Koneksi Terputus",
    showTableButton: false,
    showRetryButton: true,
  },

  // External Service Errors
  [ERROR_CODES.EXTERNAL_SERVICE_ERROR]: {
    icon: XCircle,
    iconBg: "bg-red-100",
    iconColor: "text-red-600",
    title: "Layanan Eksternal Error",
    showTableButton: false,
    showRetryButton: true,
  },

  // Network Errors
  [ERROR_CODES.NETWORK_ERROR]: {
    icon: XCircle,
    iconBg: "bg-red-100",
    iconColor: "text-red-600",
    title: "Koneksi Gagal",
    showTableButton: false,
    showRetryButton: true,
  },
};

const DEFAULT_ERROR_CONFIG: ErrorUIConfig = {
  icon: XCircle,
  iconBg: "bg-red-100",
  iconColor: "text-red-600",
  title: "Terjadi Kesalahan",
  showTableButton: false,
  showRetryButton: false,
};

export function getErrorUIConfig(error: any): ErrorUIConfig {
  const err = error as FrontendCustomError;

  const errorName = err?.name;
  const errorCode = err?.code;
  const errorStatus = err?.status || err?.statusCode;

  // Priority 1: Cek by error name
  if (errorName && ERROR_CONFIG_MAP[errorName]) {
    return { ...DEFAULT_ERROR_CONFIG, ...ERROR_CONFIG_MAP[errorName] };
  }

  // Priority 2: Cek by error code
  if (errorCode && ERROR_CONFIG_MAP[errorCode]) {
    return { ...DEFAULT_ERROR_CONFIG, ...ERROR_CONFIG_MAP[errorCode] };
  }

  // Priority 3: Fallback by HTTP status code
  if (errorStatus) {
    if (errorStatus === 401) {
      return {
        ...DEFAULT_ERROR_CONFIG,
        ...ERROR_CONFIG_MAP[ERROR_NAMES.AuthenticationError],
      };
    }
    if (errorStatus === 403) {
      return {
        ...DEFAULT_ERROR_CONFIG,
        ...ERROR_CONFIG_MAP[ERROR_NAMES.AuthorizationError],
      };
    }
    if (errorStatus === 404) {
      return {
        ...DEFAULT_ERROR_CONFIG,
        ...ERROR_CONFIG_MAP[ERROR_NAMES.NotFoundError],
      };
    }
    if (errorStatus === 422) {
      return {
        ...DEFAULT_ERROR_CONFIG,
        ...ERROR_CONFIG_MAP[ERROR_NAMES.BusinessLogicError],
      };
    }
    if (errorStatus === 429) {
      return {
        ...DEFAULT_ERROR_CONFIG,
        ...ERROR_CONFIG_MAP[ERROR_CODES.RATE_LIMIT_ERROR],
      };
    }
    if (errorStatus >= 500) {
      return {
        ...DEFAULT_ERROR_CONFIG,
        icon: XCircle,
        iconBg: "bg-red-100",
        iconColor: "text-red-600",
        title: "Server Error",
        showRetryButton: true,
      };
    }
  }

  // Default fallback
  return DEFAULT_ERROR_CONFIG;
}

export function extractErrorDetails(error: any) {
  const err = error as FrontendCustomError;

  return {
    message: err?.message || "Terjadi kesalahan tak terduga.",
    name: err?.name || "Error",
    code: err?.code,
    status: err?.status || err?.statusCode,
    details: err?.details,
  };
}

export function isValidationError(error: any): boolean {
  return (
    error?.name === ERROR_NAMES.ValidationError ||
    error?.code === ERROR_CODES.VALIDATION_ERROR
  );
}

export function isAuthError(error: any): boolean {
  return (
    error?.name === ERROR_NAMES.AuthenticationError || error?.statusCode === 401
  );
}

export function isNotFoundError(error: any): boolean {
  return error?.name === ERROR_NAMES.NotFoundError || error?.statusCode === 404;
}

export function isBusinessLogicError(error: any): boolean {
  return (
    error?.name === ERROR_NAMES.BusinessLogicError || error?.statusCode === 422
  );
}

export function isServerError(error: any): boolean {
  const status = error?.status || error?.statusCode;
  return status && status >= 500;
}
