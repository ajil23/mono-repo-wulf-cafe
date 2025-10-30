import axios, { AxiosInstance, AxiosRequestConfig, AxiosError } from "axios";
import type { ApiResponse, ErrorResponse } from "@wulfcafe/shared";
import { getOrCreateDeviceId } from "../utils/device";

class ApiClient {
  private client: AxiosInstance;
  private requestCache = new Map<string, { data: any; timestamp: number }>();
  private readonly CACHE_TTL = 5 * 60 * 1000; // 5 minutes

  constructor() {
    this.client = axios.create({
      baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001",
      timeout: 30000,
      headers: {
        "Content-Type": "application/json",
      },
    });

    this.setupInterceptors();
  }

  private setupInterceptors() {
    // Request interceptor
    this.client.interceptors.request.use(
      (config) => {
        const token = this.getAuthToken();
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        config.headers["X-Request-ID"] = this.generateRequestId();

        const deviceId = getOrCreateDeviceId();
        if (deviceId) {
          config.headers["X-Device-ID"] = deviceId;
        }

        const sessionId = getSessionIdSafely();
        if (sessionId) {
          config.headers["X-Session-ID"] = sessionId;
        }

        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor
    this.client.interceptors.response.use(
      (response) => response,
      async (error: AxiosError<ErrorResponse>) => {
        if (error.response) {
          const { status, data } = error.response;

          let errorMessage = "Terjadi kesalahan saat memproses permintaan.";
          let errorName = "Error";
          let errorCode: string | undefined;
          let errorDetails: any;

          // Format 1: Direct message di response
          if (data?.message && typeof data.message === "string") {
            errorMessage = data.message;
          }

          // Format 2: Error sebagai string
          if (data?.error && typeof data.error === "string") {
            errorMessage = data.error;
          }

          // Format 3: Error sebagai object (dari CustomErrors.ts)
          // Ini yang paling sering dari backend Anda
          if (typeof data?.error === "object" && data.error !== null) {
            const errorObj = data.error as any;

            // Extract name (ValidationError, NotFoundError, dll)
            if (errorObj.name) {
              errorName = errorObj.name;
            }

            // Extract message (prioritas tertinggi jika ada)
            if (errorObj.message) {
              errorMessage = errorObj.message;
            }

            // Extract code (VALIDATION_ERROR, NOT_FOUND_ERROR, dll)
            if (errorObj.code) {
              errorCode = errorObj.code;
            }

            // Extract details (field, value, dll)
            if (errorObj.details) {
              errorDetails = errorObj.details;
            }
          }

          // Format 4: Root level properties (backup)
          if (!errorCode && (data as any)?.code) {
            errorCode = (data as any).code;
          }

          if (!errorDetails && (data as any)?.details) {
            errorDetails = (data as any).details;
          }

          // LOG UNTUK DEBUGGING (production-safe)
          if (process.env.NODE_ENV === "development") {
            console.warn(`[API Error ${status}]`, {
              name: errorName,
              code: errorCode,
              message: errorMessage,
              details: errorDetails,
              rawData: data,
            });
          } else {
            console.warn(`API Error [${status}]: ${errorMessage}`);
          }

          // HANDLE SPECIFIC STATUS CODES
          switch (status) {
            case 401:
              if (error.config?.url?.includes("/staff/login")) {
                break; // skip redirect
              }

              this.clearAuth();
              if (typeof window !== "undefined") {
                window.location.href = "/";
              }
              break;
            case 403:
              console.error("Access forbidden:", errorMessage);
              break;
            case 404:
              console.error("Resource not found:", errorMessage);
              break;
            case 440:
              console.warn("Session expired:", data.message);
              const cart = localStorage.getItem("wulfcafe-cart");
              if (cart) {
                const parsed = JSON.parse(cart);
                if (parsed?.state?.items?.length > 0) {
                  // Ada cart → show modal "Session expired, retry?"
                  // JANGAN clear otomatis
                  throw new Error("SESSION_EXPIRED_WITH_CART");
                }
              }
              // Kalau cart kosong, baru boleh clear
              window.location.href = "/";
              break;
            case 500:
              console.error("Server error:", errorMessage);
              break;
            default:
              break;
          }

          // CREATE RICH CUSTOM ERROR
          // Error object yang kompatibel dengan semua CustomErrors backend
          const customError = new Error(errorMessage);
          customError.name = errorName;

          // Attach semua properties penting
          (customError as any).status = status;
          (customError as any).statusCode = data?.statusCode || status;
          (customError as any).code = errorCode || "API_ERROR";
          (customError as any).details = errorDetails;

          // Attach full response data untuk advanced handling
          (customError as any).response = {
            data,
            status,
            statusText: error.response.statusText,
          };

          return Promise.reject(customError);
        }

        // Network error
        if (error.request) {
          console.error("Network error - no response received");
          const networkError = new Error("Tidak dapat terhubung ke server.");
          networkError.name = "NetworkError";
          (networkError as any).code = "NETWORK_ERROR";
          return Promise.reject(networkError);
        }

        // Unexpected error
        const unexpectedError = new Error("Terjadi kesalahan tak terduga.");
        unexpectedError.name = "UnexpectedError";
        (unexpectedError as any).code = "UNEXPECTED_ERROR";
        return Promise.reject(unexpectedError);
      }
    );
  }

  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  private getAuthToken(): string | null {
    if (typeof window === "undefined") return null;
    return localStorage.getItem("auth_token");
  }

  private clearAuth(): void {
    if (typeof window === "undefined") return;
    localStorage.removeItem("auth_token");
  }

  private getCacheKey(url: string, params?: any): string {
    return `${url}${params ? JSON.stringify(params) : ""}`;
  }

  private getFromCache(key: string): any | null {
    const cached = this.requestCache.get(key);
    if (!cached) return null;

    const isExpired = Date.now() - cached.timestamp > this.CACHE_TTL;
    if (isExpired) {
      this.requestCache.delete(key);
      return null;
    }

    return cached.data;
  }

  private setCache(key: string, data: any): void {
    this.requestCache.set(key, {
      data,
      timestamp: Date.now(),
    });
  }

  public clearCache(pattern?: string): void {
    if (!pattern) {
      this.requestCache.clear();
      return;
    }

    for (const key of this.requestCache.keys()) {
      if (key.includes(pattern)) {
        this.requestCache.delete(key);
      }
    }
  }

  async get<T>(
    url: string,
    config?: AxiosRequestConfig & { useCache?: boolean }
  ): Promise<ApiResponse<T>> {
    const useCache = config?.useCache ?? true;
    const cacheKey = this.getCacheKey(url, config?.params);

    if (useCache) {
      const cached = this.getFromCache(cacheKey);
      if (cached) {
        return cached;
      }
    }

    const response = await this.client.get<ApiResponse<T>>(url, config);

    if (useCache && response.data.success) {
      this.setCache(cacheKey, response.data);
    }

    return response.data;
  }

  async post<T>(
    url: string,
    data?: any,
    config?: AxiosRequestConfig
  ): Promise<ApiResponse<T>> {
    const response = await this.client.post<ApiResponse<T>>(url, data, config);
    this.clearCache(url);
    return response.data;
  }

  async put<T>(
    url: string,
    data?: any,
    config?: AxiosRequestConfig
  ): Promise<ApiResponse<T>> {
    const response = await this.client.put<ApiResponse<T>>(url, data, config);
    this.clearCache(url);
    return response.data;
  }

  async patch<T>(
    url: string,
    data?: any,
    config?: AxiosRequestConfig
  ): Promise<ApiResponse<T>> {
    const response = await this.client.patch<ApiResponse<T>>(url, data, config);
    this.clearCache(url);
    return response.data;
  }

  async delete<T>(
    url: string,
    config?: AxiosRequestConfig
  ): Promise<ApiResponse<T>> {
    const response = await this.client.delete<ApiResponse<T>>(url, config);
    this.clearCache(url);
    return response.data;
  }
}

function getSessionIdSafely(): string | null {
  try {
    if (typeof window === "undefined") return null;
    const raw = localStorage.getItem("wulfcafe-cart");
    if (!raw) return null;

    const parsed = JSON.parse(raw);

    const state = parsed.state || parsed;
    return state?.sessionId || null;
  } catch (error) {
    console.error("Failed to get sessionId:", error);
    return null;
  }
}

export const apiClient = new ApiClient();
export default apiClient;
