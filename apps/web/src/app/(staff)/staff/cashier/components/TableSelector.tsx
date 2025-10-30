"use client";

import { useState, useMemo, useRef } from "react";
import {
  Users,
  X,
  Search,
  CheckCircle,
  AlertCircle,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
import type { CafeTable, TableStatus } from "@wulfcafe/shared";

interface TableSelectorProps {
  tables: CafeTable[];
  selectedTables: CafeTable[];
  onTableSelect: (tables: CafeTable[]) => void;
  maxSelection?: number;
  title?: string;
  isLoading?: boolean;
}

interface ZoneConfig {
  x: number;
  baseY: number;
  width: number;
  minHeight: number;
  cols: number;
  color: string;
  label: string;
}

const CELL_HEIGHT = 70;
const ZONE_PADDING = 20;

const BASE_ZONE_CONFIGS: Record<string, ZoneConfig> = {
  G: {
    x: 40,
    baseY: 40,
    width: 200,
    minHeight: 400,
    cols: 3,
    color: "#8b5cf6",
    label: "GYM",
  },
  I: {
    x: 260,
    baseY: 40,
    width: 380,
    minHeight: 200,
    cols: 4,
    color: "#3b82f6",
    label: "INDOOR",
  },
  S: {
    x: 780,
    baseY: 40,
    width: 380,
    minHeight: 200,
    cols: 4,
    color: "#f59e0b",
    label: "SEMI-OUTDOOR",
  },
  O: {
    x: 260,
    baseY: 260,
    width: 900,
    minHeight: 280,
    cols: 8,
    color: "#22c55e",
    label: "OUTDOOR",
  },
};

const BAR_CONFIG = {
  x: 650,
  baseY: 40,
  width: 120,
  height: 200,
};

//  NEW: Helper untuk check guest sessions (supports array)
const hasActiveGuestSessions = (table: CafeTable): boolean => {
  return (table.activeGuestSessions?.length || 0) > 0;
};

//  NEW: Get guest session count
const getGuestSessionCount = (table: CafeTable): number => {
  return table.activeGuestSessions?.length || 0;
};

const calculateDynamicZones = (
  tables: CafeTable[]
): {
  zones: Record<string, ZoneConfig & { actualHeight: number }>;
  canvasHeight: number;
} => {
  const zones: Record<string, ZoneConfig & { actualHeight: number }> = {};
  const tablesByZone: Record<string, CafeTable[]> = {
    G: [],
    I: [],
    S: [],
    O: [],
  };

  tables.forEach((table) => {
    const zoneMatch = table.label.match(/^([GISOgiso])(\d+)$/);
    const zone = zoneMatch ? zoneMatch[1].toUpperCase() : "O";
    if (tablesByZone[zone]) {
      tablesByZone[zone].push(table);
    }
  });

  let currentY = 40;

  // Row 1: Indoor, Bar, Semi
  const indoorTables = tablesByZone.I.length;
  const semiTables = tablesByZone.S.length;

  const indoorRows = Math.ceil(indoorTables / BASE_ZONE_CONFIGS.I.cols);
  const semiRows = Math.ceil(semiTables / BASE_ZONE_CONFIGS.S.cols);

  const indoorHeight = Math.max(
    BASE_ZONE_CONFIGS.I.minHeight,
    indoorRows * CELL_HEIGHT + ZONE_PADDING
  );
  const semiHeight = Math.max(
    BASE_ZONE_CONFIGS.S.minHeight,
    semiRows * CELL_HEIGHT + ZONE_PADDING
  );

  const row1Height = Math.max(indoorHeight, BAR_CONFIG.height, semiHeight);

  zones.I = {
    ...BASE_ZONE_CONFIGS.I,
    baseY: currentY,
    actualHeight: indoorHeight,
  };

  zones.S = {
    ...BASE_ZONE_CONFIGS.S,
    baseY: currentY,
    actualHeight: semiHeight,
  };

  currentY += row1Height + ZONE_PADDING;

  // Row 2: Outdoor
  const outdoorTables = tablesByZone.O.length;
  const outdoorRows = Math.ceil(outdoorTables / BASE_ZONE_CONFIGS.O.cols);
  const outdoorHeight = Math.max(
    BASE_ZONE_CONFIGS.O.minHeight,
    outdoorRows * CELL_HEIGHT + ZONE_PADDING
  );

  zones.O = {
    ...BASE_ZONE_CONFIGS.O,
    baseY: currentY,
    actualHeight: outdoorHeight,
  };

  // GYM: spans from top to bottom of Outdoor
  const gymTables = tablesByZone.G.length;
  const gymRows = Math.ceil(gymTables / BASE_ZONE_CONFIGS.G.cols);
  const gymCalculatedHeight = gymRows * CELL_HEIGHT + ZONE_PADDING;
  const gymHeight = Math.max(
    gymCalculatedHeight,
    row1Height + ZONE_PADDING + outdoorHeight
  );

  zones.G = {
    ...BASE_ZONE_CONFIGS.G,
    baseY: 40,
    actualHeight: gymHeight,
  };

  const canvasHeight = currentY + outdoorHeight + 40;

  return { zones, canvasHeight };
};

const generateTablePosition = (
  table: CafeTable,
  allTables: CafeTable[],
  dynamicZones: Record<string, ZoneConfig & { actualHeight: number }>
): { x: number; y: number; shape: string } => {
  const zoneMatch = table.label.match(/^([GISOgiso])(\d+)$/);
  const zone = zoneMatch ? zoneMatch[1].toUpperCase() : "O";

  const tablesInZone = allTables.filter((t) => {
    const match = t.label.match(/^([GISOgiso])(\d+)$/);
    const tZone = match ? match[1].toUpperCase() : "O";
    return tZone === zone;
  });

  tablesInZone.sort((a, b) => {
    const aNum = parseInt(a.label.match(/\d+$/)?.[0] || "999");
    const bNum = parseInt(b.label.match(/\d+$/)?.[0] || "999");
    return aNum - bNum;
  });

  const indexInZone = tablesInZone.findIndex((t) => t.id === table.id);
  const config = dynamicZones[zone];

  const col = indexInZone % config.cols;
  const row = Math.floor(indexInZone / config.cols);

  const cellWidth = config.width / config.cols;
  const margin = 10;

  const x = config.x + col * cellWidth + cellWidth / 2;
  const y = config.baseY + row * CELL_HEIGHT + CELL_HEIGHT / 2 + margin;

  const shape =
    table.seats > 4 ? "rectangle" : table.seats > 2 ? "square" : "circle";

  return { x, y, shape };
};

export default function TableSelector({
  tables,
  selectedTables,
  onTableSelect,
  maxSelection = 4,
  title = "Pilih Meja",
  isLoading = false,
}: TableSelectorProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "map">("map");
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: -220, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [startPos, setStartPos] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  const { zones: dynamicZones, canvasHeight } = useMemo(
    () => calculateDynamicZones(tables),
    [tables]
  );

  const positionedTables = useMemo(() => {
    return tables.map((table) => ({
      ...table,
      ...generateTablePosition(table, tables, dynamicZones),
    }));
  }, [tables, dynamicZones]);

  const filteredTables = positionedTables.filter((t) =>
    t.label.toLowerCase().includes(searchTerm.toLowerCase())
  );

  //  FIXED: Use helper function instead of direct access
  const tableStats = useMemo(() => {
    return {
      available: tables.filter(
        (t) => t.status === "AVAILABLE" && !hasActiveGuestSessions(t)
      ).length,
      guestSession: tables.filter((t) => hasActiveGuestSessions(t)).length,
      occupied: tables.filter((t) => t.status === "OCCUPIED").length,
      reserved: tables.filter((t) => t.status === "RESERVED").length,
      maintenance: tables.filter((t) => t.status === "MAINTENANCE").length,
    };
  }, [tables]);

  const handleTableClick = (table: CafeTable) => {
    if (table.status !== "AVAILABLE") {
      const statusMessages: Record<string, string> = {
        OCCUPIED: "terisi",
        RESERVED: "direservasi",
        MAINTENANCE: "dalam perbaikan",
      };
      toast.error(
        `Meja ${table.label} sedang ${
          statusMessages[table.status ?? ""] || "tidak tersedia"
        }`
      );
      return;
    }

    // FIXED: Use helper function
    if (hasActiveGuestSessions(table)) {
      const sessionCount = getGuestSessionCount(table);
      toast.error("Meja sedang digunakan", {
        description: `Meja ${table.label} sedang dalam sesi pelanggan (${sessionCount} aktif)`,
      });
      return;
    }

    const isSelected = selectedTables.some((t) => t.id === table.id);

    if (isSelected) {
      onTableSelect(selectedTables.filter((t) => t.id !== table.id));
    } else {
      if (selectedTables.length >= maxSelection) {
        toast.warning(`Maksimal ${maxSelection} meja`);
        return;
      }
      onTableSelect([...selectedTables, table]);
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    setIsDragging(true);
    setStartPos({
      x: touch.clientX - position.x,
      y: touch.clientY - position.y,
    });
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging) return;
    const touch = e.touches[0];
    setPosition({
      x: touch.clientX - startPos.x,
      y: touch.clientY - startPos.y,
    });
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setStartPos({
      x: e.clientX - position.x,
      y: e.clientY - position.y,
    });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPosition({
      x: e.clientX - startPos.x,
      y: e.clientY - startPos.y,
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const getTableColor = (
    status: TableStatus,
    selected: boolean,
    hasGuestSession: boolean
  ) => {
    if (selected)
      return "bg-gradient-to-br from-green-400 to-green-500 border-green-600 shadow-lg";

    switch (status) {
      case "OCCUPIED":
        return "bg-gradient-to-br from-red-100 to-red-200 border-red-300";
      case "RESERVED":
        return "bg-gradient-to-br from-amber-100 to-amber-200 border-amber-300";
      case "MAINTENANCE":
        return "bg-gradient-to-br from-gray-200 to-gray-300 border-gray-400";
      case "AVAILABLE":
        if (hasGuestSession) {
          return "bg-gradient-to-br from-purple-100 to-purple-200 border-purple-400";
        }
        return "bg-gradient-to-br from-blue-50 to-blue-100 border-blue-300 hover:border-blue-400";
      default:
        return "bg-gray-100 border-gray-300";
    }
  };

  const getTableSize = (seats: number, shape: string) => {
    const base = 40 + seats * 3;
    if (shape === "rectangle") return { w: base * 1.5, h: base * 0.8 };
    if (shape === "square") return { w: base, h: base };
    return { w: base, h: base };
  };

  const renderTable = (table: any, selected: boolean) => {
    const size = getTableSize(table.seats, table.shape);
    // FIXED: Use helper function
    const hasGuestSession = hasActiveGuestSessions(table);
    const available = table.status === "AVAILABLE" && !hasGuestSession;
    const showGuestIndicator = table.status === "AVAILABLE" && hasGuestSession;

    return (
      <div
        key={table.id}
        className={`absolute transition-all duration-300 flex items-center justify-center border-2 ${
          table.shape === "circle" ? "rounded-full" : "rounded-lg"
        } ${getTableColor(table.status, selected, hasGuestSession)} ${
          available ? "cursor-pointer hover:scale-110" : "cursor-not-allowed"
        } ${selected ? "scale-110 z-30 animate-pulse" : "z-10"}`}
        style={{
          left: `${table.x}px`,
          top: `${table.y}px`,
          width: `${size.w}px`,
          height: `${size.h}px`,
          transform: "translate(-50%, -50%)",
        }}
        onClick={() => handleTableClick(table)}
      >
        {selected && (
          <CheckCircle className="absolute -top-2 -right-2 w-5 h-5 text-white bg-green-600 rounded-full" />
        )}
        {showGuestIndicator && (
          <div
            className="absolute -top-1 -right-1 w-3 h-3 bg-purple-500 rounded-full animate-pulse"
            title={`${getGuestSessionCount(table)} customer sedang browsing`}
          />
        )}
        <div className="text-center">
          <div
            className={`font-bold text-xs ${
              selected ? "text-white" : "text-gray-900"
            }`}
          >
            {table.label}
          </div>
          <div
            className={`text-[10px] flex items-center justify-center gap-1 ${
              selected ? "text-white" : "text-gray-600"
            }`}
          >
            <Users className="w-2 h-2" />
            {table.seats}
          </div>
        </div>
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/3 mb-4"></div>
          <div className="h-96 bg-gray-200 rounded-xl"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-xl font-bold text-gray-900">{title}</h3>
          <p className="text-sm text-gray-500">
            {selectedTables.length} / {maxSelection} dipilih •{" "}
            {tableStats.available} tersedia
          </p>
        </div>
        <div className="flex bg-gray-100 rounded-lg p-1">
          <button
            onClick={() => setViewMode("grid")}
            className={`px-4 py-2 rounded-md text-sm font-medium ${
              viewMode === "grid"
                ? "bg-white text-[#c17f54] shadow"
                : "text-gray-600"
            }`}
          >
            Grid
          </button>
          <button
            onClick={() => setViewMode("map")}
            className={`px-4 py-2 rounded-md text-sm font-medium ${
              viewMode === "map"
                ? "bg-white text-[#c17f54] shadow"
                : "text-gray-600"
            }`}
          >
            Map
          </button>
        </div>
      </div>

      <div className="mb-4 relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
        <input
          type="text"
          placeholder="Cari meja..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-[#c17f54] text-black"
        />
      </div>

      {selectedTables.length > 0 && (
        <div className="mb-4 p-3 bg-orange-50 rounded-lg border border-[#c17f54]">
          <div className="flex flex-wrap gap-2">
            {selectedTables.map((t) => (
              <span
                key={t.id}
                className="flex items-center gap-1 bg-[#c17f54] text-white px-2 py-1 rounded text-sm"
              >
                {t.label}
                <X
                  className="w-3 h-3 cursor-pointer"
                  onClick={() => handleTableClick(t)}
                />
              </span>
            ))}
          </div>
        </div>
      )}

      {viewMode === "map" && (
        <div className="relative bg-gradient-to-br from-amber-50 to-orange-50 rounded-xl border overflow-hidden">
          <div className="absolute top-3 right-3 z-40 flex flex-col gap-1 bg-white/90 rounded-lg p-1 shadow">
            <button
              onClick={() => setScale((s) => Math.min(s + 0.2, 2))}
              className="p-2 hover:bg-gray-100 rounded"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              onClick={() => setScale((s) => Math.max(s - 0.2, 0.5))}
              className="p-2 hover:bg-gray-100 rounded"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                setScale(1);
                setPosition({ x: -220, y: 0 });
              }}
              className="p-2 hover:bg-gray-100 rounded"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          <div
            ref={containerRef}
            className="relative overflow-hidden"
            style={{
              height: "600px",
              cursor: isDragging ? "grabbing" : "grab",
              touchAction: "none",
            }}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            <div
              style={{
                transform: `scale(${scale}) translate(${position.x}px, ${position.y}px)`,
                width: "1200px",
                height: `${canvasHeight}px`,
                position: "relative",
                transformOrigin: "top left",
              }}
            >
              <svg
                className="absolute inset-0 pointer-events-none"
                width="1200"
                height={canvasHeight}
              >
                {Object.entries(dynamicZones).map(([key, config]) => {
                  const labelY =
                    key === "O" ? config.baseY + 20 : config.baseY - 10;

                  return (
                    <g key={key}>
                      <rect
                        x={config.x}
                        y={config.baseY}
                        width={config.width}
                        height={config.actualHeight}
                        fill={`${config.color}10`}
                        stroke={config.color}
                        strokeWidth="2"
                        strokeDasharray="5,5"
                        rx="8"
                      />
                      <text
                        x={config.x + config.width / 2}
                        y={labelY}
                        textAnchor="middle"
                        className="text-sm font-bold"
                        fill={config.color}
                      >
                        {config.label}
                      </text>
                    </g>
                  );
                })}

                <rect
                  x={BAR_CONFIG.x}
                  y={BAR_CONFIG.baseY}
                  width={BAR_CONFIG.width}
                  height={BAR_CONFIG.height}
                  fill="rgba(156,163,175,0.1)"
                  stroke="#9ca3af"
                  strokeWidth="2"
                  rx="8"
                />
                <rect
                  x={BAR_CONFIG.x + 5}
                  y={BAR_CONFIG.baseY + 10}
                  width={BAR_CONFIG.width - 10}
                  height="40"
                  fill="#e5e7eb"
                  stroke="#9ca3af"
                  rx="4"
                />
                <text
                  x={BAR_CONFIG.x + BAR_CONFIG.width / 2}
                  y={BAR_CONFIG.baseY + 35}
                  textAnchor="middle"
                  className="text-xs fill-gray-600"
                >
                  RESTROOM
                </text>
                <rect
                  x={BAR_CONFIG.x + 5}
                  y={BAR_CONFIG.baseY + 55}
                  width={BAR_CONFIG.width - 10}
                  height="140"
                  fill="#d1d5db"
                  stroke="#9ca3af"
                  rx="4"
                />
                <text
                  x={BAR_CONFIG.x + BAR_CONFIG.width / 2}
                  y={BAR_CONFIG.baseY + 130}
                  textAnchor="middle"
                  className="text-xs fill-gray-700"
                >
                  BAR
                </text>
              </svg>

              {filteredTables.map((t) =>
                renderTable(
                  t,
                  selectedTables.some((s) => s.id === t.id)
                )
              )}
            </div>
          </div>

          <div className="absolute bottom-3 left-3 z-40 bg-white/95 rounded-lg p-3 shadow text-xs">
            <div className="font-bold mb-2">Status:</div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1">
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 rounded-full bg-blue-100 border border-blue-300"></div>
                <span>Tersedia ({tableStats.available})</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 rounded-full bg-purple-200 border border-purple-400"></div>
                <span>Guest ({tableStats.guestSession})</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 rounded-full bg-red-200 border border-red-400"></div>
                <span>Terisi ({tableStats.occupied})</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 rounded-full bg-amber-200 border border-amber-400"></div>
                <span>Reservasi ({tableStats.reserved})</span>
              </div>
            </div>
          </div>

          <div className="absolute bottom-3 right-3 bg-black/70 text-white text-xs px-2 py-1 rounded">
            {Math.round(scale * 100)}%
          </div>
        </div>
      )}

      {viewMode === "grid" && (
        <div className="grid grid-cols-3 md:grid-cols-5 gap-3 max-h-96 overflow-y-auto">
          {filteredTables.map((t) => {
            const selected = selectedTables.some((s) => s.id === t.id);
            // FIXED: Use helper function
            const hasGuestSession = hasActiveGuestSessions(t);
            const available = t.status === "AVAILABLE" && !hasGuestSession;
            const isUnavailable = !available && !selected;
            const showGuestIndicator =
              t.status === "AVAILABLE" && hasGuestSession;

            return (
              <button
                key={t.id}
                onClick={() => handleTableClick(t)}
                disabled={isUnavailable}
                className={`p-4 rounded-xl border-2 transition-all relative ${
                  selected
                    ? "border-[#c17f54] bg-orange-50 scale-105 shadow-md"
                    : available
                    ? "border-gray-200 hover:border-[#c17f54] bg-white hover:shadow-md"
                    : t.status === "OCCUPIED"
                    ? "border-red-200 bg-red-50 cursor-not-allowed"
                    : t.status === "RESERVED"
                    ? "border-amber-200 bg-amber-50 cursor-not-allowed"
                    : showGuestIndicator
                    ? "border-purple-300 bg-purple-50 cursor-not-allowed"
                    : "border-gray-200 bg-gray-50 cursor-not-allowed opacity-60"
                }`}
              >
                {selected && (
                  <CheckCircle className="absolute top-2 right-2 w-4 h-4 text-[#c17f54]" />
                )}
                {showGuestIndicator && (
                  <div
                    className="absolute top-2 right-2 w-3 h-3 bg-purple-500 rounded-full animate-pulse"
                    title={`${getGuestSessionCount(
                      t
                    )} customer sedang browsing`}
                  />
                )}
                <div className="font-bold text-lg mb-1">{t.label}</div>
                <div className="text-xs text-gray-500 flex items-center justify-center gap-1 mb-2">
                  <Users className="w-3 h-3" />
                  {t.seats} kursi
                </div>

                <div className="text-[10px] font-medium">
                  {selected ? (
                    <span className="text-[#c17f54]">Dipilih</span>
                  ) : t.status === "OCCUPIED" ? (
                    <span className="text-red-600">Terisi</span>
                  ) : t.status === "RESERVED" ? (
                    <span className="text-amber-600">Reservasi</span>
                  ) : t.status === "MAINTENANCE" ? (
                    <span className="text-gray-600">Maintenance</span>
                  ) : showGuestIndicator ? (
                    <span className="text-purple-600">
                      {getGuestSessionCount(t)} Guest Browsing
                    </span>
                  ) : (
                    <span className="text-blue-600">Tersedia</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {filteredTables.length === 0 && (
        <div className="text-center py-8">
          <AlertCircle className="w-12 h-12 mx-auto mb-2 text-gray-400" />
          <p className="text-gray-600">Meja tidak ditemukan</p>
        </div>
      )}
    </div>
  );
}
