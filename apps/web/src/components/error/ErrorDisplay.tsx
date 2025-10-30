"use client";

import { useRouter } from "next/navigation";
import { getErrorUIConfig, extractErrorDetails } from "@/lib/utils/error";
import { useStaffStore } from "@/lib/stores/staff.store";

// VARIANT TYPES
type ErrorDisplayVariant =
  | "fullpage" // Full page dengan card di tengah
  | "inline" // Inline di dalam container
  | "toast" // Toast-like notification
  | "banner" // Banner di atas page
  | "card" // Card dengan border
  | "minimal"; // Minimal text only

interface BaseErrorDisplayProps {
  error: any;
  onRetry?: () => void;
  onDismiss?: () => void;
  variant?: ErrorDisplayVariant;
  homeUrl?: string;
  secondaryUrl?: string;
  secondaryButtonText?: string;
  className?: string;
  showDebug?: boolean;
}

// MAIN ERROR DISPLAY COMPONENT
export function ErrorDisplay({
  error,
  onRetry,
  onDismiss,
  variant = "fullpage",
  homeUrl = "/",
  className = "",
  showDebug = process.env.NODE_ENV === "development",
}: BaseErrorDisplayProps) {
  const errorInfo = extractErrorDetails(error);
  const config = getErrorUIConfig(error);

  // Route based on variant
  switch (variant) {
    case "fullpage":
      return (
        <FullPageError
          errorInfo={errorInfo}
          config={config}
          onRetry={onRetry}
          homeUrl={homeUrl}
          showDebug={showDebug}
          className={className}
        />
      );

    case "inline":
      return (
        <InlineError
          errorInfo={errorInfo}
          config={config}
          onRetry={onRetry}
          onDismiss={onDismiss}
          showDebug={showDebug}
          className={className}
        />
      );

    case "toast":
      return (
        <ToastError
          errorInfo={errorInfo}
          config={config}
          onDismiss={onDismiss}
          className={className}
        />
      );

    case "banner":
      return (
        <BannerError
          errorInfo={errorInfo}
          config={config}
          onRetry={onRetry}
          onDismiss={onDismiss}
          className={className}
        />
      );

    case "card":
      return (
        <CardError
          errorInfo={errorInfo}
          config={config}
          onRetry={onRetry}
          showDebug={showDebug}
          className={className}
        />
      );

    case "minimal":
      return (
        <MinimalError
          errorInfo={errorInfo}
          config={config}
          onRetry={onRetry}
          className={className}
        />
      );

    default:
      return null;
  }
}

// 1. FULL PAGE ERROR (Original - untuk scan QR, auth, dll)
function FullPageError({
  errorInfo,
  config,
  onRetry,
  homeUrl,
  secondaryUrl,
  secondaryButtonText,
  showDebug,
  className,
}: any) {
  const router = useRouter();
  const { user } = useStaffStore();
  const Icon = config.icon;

  const handlePrimaryAction = () => {
    if (config.showRetryButton && onRetry) {
      onRetry();
    } else if (config.showRetryButton && !onRetry) {
      window.location.reload();
    } else {
      // Determine redirect URL based on user role
      if (user?.role?.name) {
        const role = user.role.name;
        switch (role) {
          case "ADMIN":
            router.push("/admin/dashboard");
            break;
          case "HEADCHEF":
            router.push("/staff/kitchen");
            break;
          case "CHEF":
            router.push("/staff/kitchen");
            break;
          case "CASHIER":
            router.push("/staff/cashier");
            break;
          case "WAITER":
            router.push("/staff/floor");
            break;
          default:
            router.push(homeUrl);
        }
      } else {
        // Fallback to homeUrl if no user role is available
        router.push(homeUrl);
      }
    }
  };

  return (
    <div
      className={`min-h-screen flex items-center justify-center bg-zinc-50 p-4 ${className}`}
    >
      <div className="bg-white rounded-xl p-8 shadow-lg max-w-md w-full">
        <div
          className={`w-16 h-16 ${config.iconBg} rounded-full flex items-center justify-center mx-auto mb-4`}
        >
          <Icon className={`w-8 h-8 ${config.iconColor}`} />
        </div>

        <h1 className="text-xl font-bold text-zinc-900 mb-2 text-center">
          {config.title}
        </h1>

        <p className="text-zinc-600 mb-6 text-center leading-relaxed">
          {errorInfo.message}
        </p>

        {errorInfo.details && <ErrorDetails details={errorInfo.details} />}

        {showDebug && <DebugInfo errorInfo={errorInfo} />}

        <div className="space-y-3">
          <button
            onClick={handlePrimaryAction}
            className="w-full bg-amber-700 hover:bg-amber-800 text-white font-semibold py-3 rounded-lg transition-colors"
          >
            {config.actionText ||
              (config.showRetryButton ? "Coba Lagi" : "Kembali ke Beranda")}
          </button>
        </div>
      </div>
    </div>
  );
}

// 2. INLINE ERROR (untuk form, list, dll)
function InlineError({
  errorInfo,
  config,
  onRetry,
  onDismiss,
  showDebug,
  className,
}: any) {
  const Icon = config.icon;

  return (
    <div
      className={`p-4 rounded-lg border border-zinc-200 bg-white ${className}`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`w-10 h-10 ${config.iconBg} rounded-full flex items-center justify-center flex-shrink-0`}
        >
          <Icon className={`w-5 h-5 ${config.iconColor}`} />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-semibold text-zinc-900 mb-1">
                {config.title}
              </h3>
              <p className="text-sm text-zinc-600">{errorInfo.message}</p>
            </div>

            {onDismiss && (
              <button
                onClick={onDismiss}
                className="text-zinc-400 hover:text-zinc-600 transition-colors"
                aria-label="Close"
              >
                ×
              </button>
            )}
          </div>

          {errorInfo.details && (
            <ErrorDetails details={errorInfo.details} compact />
          )}

          {showDebug && <DebugInfo errorInfo={errorInfo} compact />}

          {onRetry && config.showRetryButton && (
            <button
              onClick={onRetry}
              className="mt-3 text-sm text-amber-700 hover:text-amber-800 font-medium"
            >
              Coba Lagi
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// 3. TOAST ERROR (untuk notifikasi kecil)
function ToastError({ errorInfo, config, onDismiss, className }: any) {
  const Icon = config.icon;

  return (
    <div
      className={`fixed top-4 right-4 max-w-md bg-white rounded-lg shadow-xl border-l-4 ${config.iconColor.replace(
        "text-",
        "border-"
      )} p-4 z-50 animate-slide-in ${className}`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`w-8 h-8 ${config.iconBg} rounded-full flex items-center justify-center flex-shrink-0`}
        >
          <Icon className={`w-4 h-4 ${config.iconColor}`} />
        </div>

        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-sm text-zinc-900">
            {config.title}
          </h3>
          <p className="text-xs text-zinc-600 mt-1">{errorInfo.message}</p>
        </div>

        {onDismiss && (
          <button
            onClick={onDismiss}
            className="text-zinc-400 hover:text-zinc-600 transition-colors text-xl leading-none"
            aria-label="Close"
          >
            ×
          </button>
        )}
      </div>
    </div>
  );
}

// 4. BANNER ERROR (untuk top of page)
function BannerError({
  errorInfo,
  config,
  onRetry,
  onDismiss,
  className,
}: any) {
  const Icon = config.icon;

  return (
    <div
      className={`w-full ${config.iconBg} border-b-2 ${config.iconColor.replace(
        "text-",
        "border-"
      )} ${className}`}
    >
      <div className="container mx-auto px-4 py-3">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1">
            <Icon className={`w-5 h-5 ${config.iconColor} flex-shrink-0`} />
            <div>
              <span className={`font-semibold ${config.iconColor}`}>
                {config.title}:
              </span>
              <span className="text-zinc-700 ml-2">{errorInfo.message}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onRetry && config.showRetryButton && (
              <button
                onClick={onRetry}
                className={`text-sm font-medium ${config.iconColor} hover:underline`}
              >
                Coba Lagi
              </button>
            )}

            {onDismiss && (
              <button
                onClick={onDismiss}
                className="text-zinc-600 hover:text-zinc-900 transition-colors"
                aria-label="Close"
              >
                ×
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// 5. CARD ERROR (untuk dalam card/section)
function CardError({ errorInfo, config, onRetry, showDebug, className }: any) {
  const Icon = config.icon;

  return (
    <div
      className={`bg-white rounded-lg border-2 ${config.iconColor.replace(
        "text-",
        "border-"
      )} p-6 ${className}`}
    >
      <div className="text-center">
        <div
          className={`w-12 h-12 ${config.iconBg} rounded-full flex items-center justify-center mx-auto mb-3`}
        >
          <Icon className={`w-6 h-6 ${config.iconColor}`} />
        </div>

        <h3 className="font-bold text-zinc-900 mb-2">{config.title}</h3>
        <p className="text-sm text-zinc-600 mb-4">{errorInfo.message}</p>

        {errorInfo.details && (
          <ErrorDetails details={errorInfo.details} compact />
        )}

        {showDebug && <DebugInfo errorInfo={errorInfo} compact />}

        {onRetry && config.showRetryButton && (
          <button
            onClick={onRetry}
            className="mt-4 px-4 py-2 bg-amber-700 hover:bg-amber-800 text-white text-sm font-medium rounded-lg transition-colors"
          >
            Coba Lagi
          </button>
        )}
      </div>
    </div>
  );
}

// 6. MINIMAL ERROR (text only)
function MinimalError({ errorInfo, config, onRetry, className }: any) {
  const Icon = config.icon;

  return (
    <div className={`flex items-center gap-2 text-sm ${className}`}>
      <Icon className={`w-4 h-4 ${config.iconColor} flex-shrink-0`} />
      <span className="text-zinc-700">{errorInfo.message}</span>
      {onRetry && config.showRetryButton && (
        <button
          onClick={onRetry}
          className={`ml-2 font-medium ${config.iconColor} hover:underline`}
        >
          Coba lagi
        </button>
      )}
    </div>
  );
}

// HELPER COMPONENTS
function ErrorDetails({
  details,
  compact = false,
}: {
  details: any;
  compact?: boolean;
}) {
  if (!details) return null;

  const containerClass = compact
    ? "mt-2 p-2 bg-zinc-50 rounded text-xs text-zinc-700"
    : "mb-6 p-3 bg-zinc-50 rounded-lg text-sm text-zinc-700";

  return (
    <div className={containerClass}>
      {typeof details === "string" ? (
        <p>{details}</p>
      ) : (
        <div className="space-y-1">
          {Object.entries(details).map(([key, value]) => (
            <div key={key}>
              <span className="font-medium capitalize">{key}:</span>{" "}
              {String(value)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function DebugInfo({
  errorInfo,
  compact = false,
}: {
  errorInfo: any;
  compact?: boolean;
}) {
  const containerClass = compact
    ? "mt-2 p-2 bg-zinc-100 rounded text-xs font-mono text-zinc-700"
    : "mb-6 p-3 bg-zinc-100 rounded text-xs font-mono text-zinc-700";

  return (
    <div className={containerClass}>
      <div className="font-semibold mb-1">Debug Info:</div>
      <div>Name: {errorInfo.name}</div>
      {errorInfo.code && <div>Code: {errorInfo.code}</div>}
      {errorInfo.status && <div>Status: {errorInfo.status}</div>}
    </div>
  );
}
