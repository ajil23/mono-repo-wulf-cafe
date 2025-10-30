"use client";

import { X, Printer, CheckCircle, XCircle, Loader2 } from "lucide-react";
import { usePrintQueue } from "@/lib/hooks/printQueue/usePrintQueue";

interface PrinterSettingsProps {
  isOpen: boolean;
  onClose: () => void;
}

export function PrinterSettings({ isOpen, onClose }: PrinterSettingsProps) {
  const {
    isEnabled,
    isTestMode,
    togglePrinter,
    enableTestMode,
    disableTestMode,
    testPrint,
    queue,
    getStatus,
    clearCompleted,
  } = usePrintQueue();

  const status = getStatus();

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/50 z-[100]" onClick={onClose} />

      {/* Modal */}
      <div className="fixed inset-0 z-[101] flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto">
          {/* Header */}
          <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between rounded-t-2xl">
            <div className="flex items-center gap-3">
              <Printer className="w-6 h-6 text-[#c17f54]" />
              <h2 className="text-xl font-bold text-gray-900">
                Printer Settings
              </h2>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <X className="w-5 h-5 text-gray-500" />
            </button>
          </div>

          {/* Content */}
          <div className="p-6 space-y-6">
            {/* Auto-Print Toggle */}
            <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  {isEnabled ? (
                    <CheckCircle className="w-5 h-5 text-green-600" />
                  ) : (
                    <XCircle className="w-5 h-5 text-gray-400" />
                  )}
                  <div>
                    <h3 className="font-semibold text-gray-900">
                      Auto-Print Receipts
                    </h3>
                    <p className="text-sm text-gray-600">
                      {isEnabled
                        ? "Enabled - receipts will print automatically"
                        : "Disabled - no auto-printing"}
                    </p>
                  </div>
                </div>
              </div>

              <button
                onClick={togglePrinter}
                className={`w-full py-2.5 px-4 rounded-lg font-semibold transition-colors ${
                  isEnabled
                    ? "bg-red-600 hover:bg-red-700 text-white"
                    : "bg-[#c17f54] hover:bg-[#a56a42] text-white"
                }`}
              >
                {isEnabled ? "Disable Auto-Print" : "Enable Auto-Print"}
              </button>
            </div>

            {/* Test Mode */}
            {isEnabled && (
              <div className="bg-blue-50 rounded-xl p-4 border border-blue-200">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="font-semibold text-gray-900">Test Mode</h3>
                    <p className="text-sm text-gray-600">
                      {isTestMode
                        ? "Show notifications instead of printing"
                        : "Print receipts normally"}
                    </p>
                  </div>
                </div>

                <button
                  onClick={isTestMode ? disableTestMode : enableTestMode}
                  className="w-full py-2 px-4 rounded-lg font-medium bg-blue-600 hover:bg-blue-700 text-white transition-colors"
                >
                  {isTestMode ? "Disable Test Mode" : "Enable Test Mode"}
                </button>
              </div>
            )}

            {/* Test Print Button */}
            <div className="bg-green-50 rounded-xl p-4 border border-green-200">
              <h3 className="font-semibold text-gray-900 mb-3">Test Print</h3>
              <button
                onClick={testPrint}
                disabled={!isEnabled}
                className="w-full py-2.5 px-4 rounded-lg font-semibold bg-green-600 hover:bg-green-700 text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Print Test Receipt
              </button>
              {!isEnabled && (
                <p className="text-xs text-gray-600 mt-2 text-center">
                  Enable auto-print first to test
                </p>
              )}
            </div>

            {/* Queue Status */}
            <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
              <h3 className="font-semibold text-gray-900 mb-3">
                Print Queue Status
              </h3>

              <div className="grid grid-cols-2 gap-3 mb-3">
                <div className="bg-white rounded-lg p-3 text-center border border-gray-200">
                  <div className="text-2xl font-bold text-gray-900">
                    {status.queueLength}
                  </div>
                  <div className="text-xs text-gray-600">In Queue</div>
                </div>

                <div className="bg-white rounded-lg p-3 text-center border border-gray-200">
                  <div className="text-2xl font-bold text-blue-600">
                    {status.pendingJobs}
                  </div>
                  <div className="text-xs text-gray-600">Pending</div>
                </div>

                <div className="bg-white rounded-lg p-3 text-center border border-gray-200">
                  <div className="flex items-center justify-center gap-1">
                    {status.processing && (
                      <Loader2 className="w-4 h-4 animate-spin text-yellow-600" />
                    )}
                    <div className="text-2xl font-bold text-yellow-600">
                      {status.processing ? "Yes" : "No"}
                    </div>
                  </div>
                  <div className="text-xs text-gray-600">Processing</div>
                </div>

                <div className="bg-white rounded-lg p-3 text-center border border-gray-200">
                  <div className="text-2xl font-bold text-red-600">
                    {status.failedJobs}
                  </div>
                  <div className="text-xs text-gray-600">Failed</div>
                </div>
              </div>

              {queue.length > 0 && (
                <button
                  onClick={clearCompleted}
                  className="w-full py-2 px-4 rounded-lg text-sm font-medium bg-gray-200 hover:bg-gray-300 text-gray-700 transition-colors"
                >
                  Clear Completed Jobs
                </button>
              )}
            </div>

            {/* Info */}
            <div className="bg-amber-50 rounded-xl p-4 border border-amber-200">
              <h3 className="font-semibold text-amber-900 mb-2 text-sm">
                ℹ️ Important Notes
              </h3>
              <ul className="text-xs text-amber-800 space-y-1">
                <li>• Only this device will auto-print receipts</li>
                <li>• Other devices (mobile/tablet) won't be affected</li>
                <li>• Use Chrome/Edge in kiosk mode for best results</li>
                <li>• Thermal printer (58mm/80mm) recommended</li>
              </ul>
            </div>
          </div>

          {/* Footer */}
          <div className="sticky bottom-0 bg-gray-50 border-t border-gray-200 px-6 py-4 rounded-b-2xl">
            <button
              onClick={onClose}
              className="w-full py-2.5 px-4 rounded-lg font-semibold bg-gray-700 hover:bg-gray-800 text-white transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
