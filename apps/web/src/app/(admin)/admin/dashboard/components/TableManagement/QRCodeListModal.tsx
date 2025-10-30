"use client";

import { useState } from "react";
import { X, QrCode, Link2, Unlink, Download } from "lucide-react";
import { QRCodeResponse, CafeTable } from "@wulfcafe/shared";

interface QRCodeListModalProps {
  isOpen: boolean;
  onClose: () => void;
  qrCodes: QRCodeResponse[];
  tables: CafeTable[];
  onAssign: (qrCodeId: number, tableId: number) => void;
  onUnassign: (tableId: number) => void;
  onViewQR: (qrCode: QRCodeResponse) => void;
  onBatchCreate: (count: number) => void;
}

export function QRCodeListModal({
  isOpen,
  onClose,
  qrCodes,
  tables,
  onAssign,
  onUnassign,
  onViewQR,
  onBatchCreate,
}: QRCodeListModalProps) {
  const [filter, setFilter] = useState<"all" | "assigned" | "unassigned">(
    "all"
  );
  const [batchCount, setBatchCount] = useState("5");
  const [selectedQR, setSelectedQR] = useState<number | null>(null);
  const [selectedTable, setSelectedTable] = useState<number | null>(null);

  const filteredQRCodes = qrCodes.filter((qr) => {
    if (filter === "assigned") return qr.tableId !== undefined;
    if (filter === "unassigned") return qr.tableId === undefined;
    return true;
  });

  const handleAssignClick = () => {
    if (selectedQR && selectedTable) {
      onAssign(selectedQR, selectedTable);
      setSelectedQR(null);
      setSelectedTable(null);
    }
  };

  const handleBatchCreate = () => {
    const count = parseInt(batchCount);
    if (count > 0 && count <= 50) {
      onBatchCreate(count);
      setBatchCount("5");
    }
  };

  const getTableName = (tableId?: number) => {
    if (!tableId) return null;
    const table = tables.find((t) => t.id === tableId);
    return table?.label || `Table ${tableId}`;
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">
            QR Code Management
          </h3>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[calc(90vh-180px)] overflow-y-auto">
          {/* Batch Create Section */}
          <div className="bg-blue-50 rounded-lg p-4">
            <h4 className="font-semibold text-gray-900 mb-3">
              Batch Generate QR Codes
            </h4>
            <div className="flex gap-2">
              <input
                type="number"
                min="1"
                max="50"
                value={batchCount}
                onChange={(e) => setBatchCount(e.target.value)}
                className="w-24 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
              />
              <button
                onClick={handleBatchCreate}
                disabled={!batchCount || parseInt(batchCount) <= 0}
                className="px-4 py-2 bg-[#c17f54] text-white rounded-lg hover:bg-[#b57049] transition-colors disabled:opacity-50"
              >
                Generate QR Codes
              </button>
              <span className="flex items-center text-sm text-gray-600">
                (Max 50 at once)
              </span>
            </div>
          </div>

          {/* Assign Section */}
          <div className="bg-green-50 rounded-lg p-4">
            <h4 className="font-semibold text-gray-900 mb-3">
              Assign QR to Table
            </h4>
            <div className="flex gap-2">
              <select
                value={selectedQR || ""}
                onChange={(e) => setSelectedQR(parseInt(e.target.value))}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
              >
                <option value="">Select QR Code...</option>
                {qrCodes
                  .filter((qr) => !qr.tableId)
                  .map((qr) => (
                    <option key={qr.id} value={qr.id}>
                      QR #{qr.id} - {qr.code.substring(0, 8)}...
                    </option>
                  ))}
              </select>
              <select
                value={selectedTable || ""}
                onChange={(e) => setSelectedTable(parseInt(e.target.value))}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
              >
                <option value="">Select Table...</option>
                {tables
                  .filter((t) => !t.qrcode)
                  .map((table) => (
                    <option key={table.id} value={table.id}>
                      {table.label}
                    </option>
                  ))}
              </select>
              <button
                onClick={handleAssignClick}
                disabled={!selectedQR || !selectedTable}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
              >
                <Link2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Filter Tabs */}
          <div className="flex gap-2 border-b border-gray-200">
            <button
              onClick={() => setFilter("all")}
              className={`px-4 py-2 font-medium text-sm border-b-2 transition-colors ${
                filter === "all"
                  ? "border-[#c17f54] text-[#c17f54]"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              All ({qrCodes.length})
            </button>
            <button
              onClick={() => setFilter("assigned")}
              className={`px-4 py-2 font-medium text-sm border-b-2 transition-colors ${
                filter === "assigned"
                  ? "border-[#c17f54] text-[#c17f54]"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              Assigned ({qrCodes.filter((q) => q.tableId).length})
            </button>
            <button
              onClick={() => setFilter("unassigned")}
              className={`px-4 py-2 font-medium text-sm border-b-2 transition-colors ${
                filter === "unassigned"
                  ? "border-[#c17f54] text-[#c17f54]"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              Unassigned ({qrCodes.filter((q) => !q.tableId).length})
            </button>
          </div>

          {/* QR Code List */}
          <div className="space-y-2">
            {filteredQRCodes.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                No QR codes found
              </div>
            ) : (
              filteredQRCodes.map((qr) => {
                const tableName = getTableName(qr.tableId);

                return (
                  <div
                    key={qr.id}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <QrCode className="w-5 h-5 text-gray-600" />
                      <div>
                        <p className="font-medium text-gray-900">QR #{qr.id}</p>
                        <p className="text-xs text-gray-500 font-mono">
                          {qr.code}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {tableName ? (
                        <>
                          <span className="text-sm text-gray-600 px-2 py-1 bg-white rounded">
                            {tableName}
                          </span>
                          <button
                            onClick={() => onUnassign(qr.tableId!)}
                            className="p-2 text-orange-600 hover:bg-orange-50 rounded transition-colors"
                            title="Unassign from table"
                          >
                            <Unlink className="w-4 h-4" />
                          </button>
                        </>
                      ) : (
                        <span className="text-sm text-gray-400 px-2 py-1">
                          Not assigned
                        </span>
                      )}

                      {qr.imageUrl && (
                        <button
                          onClick={() => onViewQR(qr)}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                          title="View QR Code"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
