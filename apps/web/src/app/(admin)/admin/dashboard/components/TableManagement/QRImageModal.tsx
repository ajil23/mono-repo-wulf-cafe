"use client";

import { X, Download } from "lucide-react";
import { QRCodeResponse } from "@wulfcafe/shared";
import Image from "next/image";

interface QRImageModalProps {
  isOpen: boolean;
  onClose: () => void;
  qrCode: QRCodeResponse | null;
  tableName?: string;
  onDownload: (imageUrl: string, tableName: string) => void;
}

export function QRImageModal({
  isOpen,
  onClose,
  qrCode,
  tableName,
  onDownload,
}: QRImageModalProps) {
  if (!isOpen || !qrCode) return null;

  const handleDownload = () => {
    if (qrCode.imageUrl) {
      onDownload(qrCode.imageUrl, tableName || `QR_${qrCode.id}`);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-md w-full"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">QR Code</h3>
            {tableName && <p className="text-sm text-gray-600">{tableName}</p>}
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* QR Code Image */}
          <div className="flex justify-center bg-gray-50 rounded-lg p-8">
            {qrCode.imageUrl ? (
              <Image
                src={qrCode.imageUrl}
                alt={`QR Code for ${tableName || qrCode.code}`}
                width={300}
                height={300}
                className="w-full max-w-[300px] h-auto"
              />
            ) : (
              <div className="w-64 h-64 bg-gray-200 rounded-lg flex items-center justify-center">
                <p className="text-gray-500">No image available</p>
              </div>
            )}
          </div>

          {/* QR Code Info */}
          <div className="bg-gray-50 rounded-lg p-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">QR Code ID:</span>
              <span className="font-medium text-gray-900">{qrCode.id}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Code:</span>
              <span className="font-mono text-xs text-gray-900">
                {qrCode.code}
              </span>
            </div>
            {tableName && (
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Table:</span>
                <span className="font-medium text-gray-900">{tableName}</span>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Close
            </button>
            {qrCode.imageUrl && (
              <button
                onClick={handleDownload}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-[#c17f54] text-white rounded-lg hover:bg-[#b57049] transition-colors"
              >
                <Download className="w-4 h-4" />
                Download
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
