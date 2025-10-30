import { getOrCreateDeviceId } from "../utils/device";
import { apiClient } from "./client";
import type {
  BatchCleanupResponse,
  CafeTable,
  QRCodeScanResponse,
  TableListResponse,
  CreateTableDTO,
  UpdateTableDTO,
  QRCodeResponse,
  QRCodeListResponse,
  QRCodeWithImageDTO,
  AssignQRCodeDTO,
} from "@wulfcafe/shared/";

export const tableApi = {
  // ========================================
  // PUBLIC ROUTES - Customer Entry
  // ========================================

  /**
   * Scan QR Code - Primary entry point for customers
   * GET /api/table/scan/:qrCodeString
   */
  async scanQRCode(qrCodeString: string): Promise<QRCodeScanResponse> {
    const deviceId = getOrCreateDeviceId();

    const response = await apiClient.get<QRCodeScanResponse>(
      `/table/scan/${qrCodeString}`,
      { useCache: false, params: { deviceId } }
    );

    return response.data;
  },

  /**
   * Get available tables - For reservation flow
   * GET /api/table/available?seats=2
   */
  async getAvailableTables(seats?: number): Promise<CafeTable[]> {
    const response = await apiClient.get<CafeTable[]>("/table/available", {
      params: seats ? { seats } : undefined,
      useCache: true,
    });

    return response.data;
  },

  // ========================================
  // TABLE MANAGEMENT (Admin/Staff)
  // ========================================

  /**
   * Get All Tables with filters
   * GET /api/table?status=OCCUPIED&page=1&limit=10
   */
  async getAllTables(params?: {
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<TableListResponse> {
    const response = await apiClient.get<TableListResponse>("/table", {
      params: {
        page: params?.page || 1,
        limit: params?.limit || 10,
        ...(params?.status && { status: params.status }),
      },
      useCache: false,
    });

    return response.data;
  },

  /**
   * Get table by ID
   * GET /api/table/:tableId
   */
  async getTableById(tableId: number): Promise<CafeTable> {
    const response = await apiClient.get<CafeTable>(`/table/${tableId}`, {
      useCache: false,
    });

    return response.data;
  },

  /**
   * Create table only (without QR)
   * POST /api/table/create
   */
  async createTableOnly(data: CreateTableDTO): Promise<CafeTable> {
    const response = await apiClient.post<CafeTable>("/table/create", data);
    return response.data;
  },

  /**
   * Create table with QR code
   * POST /api/table/createTableQR
   */
  async createTableWithQR(data: CreateTableDTO): Promise<{
    table: CafeTable;
    qrCode: QRCodeWithImageDTO;
  }> {
    const response = await apiClient.post<{
      table: CafeTable;
      qrCode: QRCodeWithImageDTO;
    }>("/table/createTableQR", data);
    return response.data;
  },

  /**
   * Update table
   * PUT /api/table/:tableId
   */
  async updateTable(tableId: number, data: UpdateTableDTO): Promise<CafeTable> {
    const response = await apiClient.put<CafeTable>(`/table/${tableId}`, data);
    return response.data;
  },

  /**
   * Delete table (soft delete to MAINTENANCE)
   * DELETE /api/table/:tableId
   */
  async deleteTable(tableId: number): Promise<CafeTable> {
    const response = await apiClient.delete<CafeTable>(`/table/${tableId}`);
    return response.data;
  },

  /**
   * Get tables by status
   * GET /api/table/status/:status
   */
  async getTablesByStatus(status: string): Promise<CafeTable[]> {
    const response = await apiClient.get<CafeTable[]>(
      `/table/status/${status}`,
      { useCache: false }
    );
    return response.data;
  },

  /**
   * Cleanup multiple tables (for reservation tables only)
   * POST /api/table/cleanup/batch
   */
  async cleanupTables(
    tableIds: number[],
    cleanedByStaffId: number
  ): Promise<BatchCleanupResponse> {
    const response = await apiClient.post<BatchCleanupResponse>(
      "/table/cleanup/batch",
      {
        tableIds,
        cleanedByStaffId,
      }
    );

    return response.data;
  },

  // ========================================
  // QR CODE MANAGEMENT
  // ========================================

  /**
   * Get all QR codes with pagination
   * GET /api/table/qr/all?page=1&limit=20&includeAssigned=true
   */
  async getAllQRCodes(params?: {
    page?: number;
    limit?: number;
    includeAssigned?: boolean;
  }): Promise<QRCodeListResponse> {
    const response = await apiClient.get<QRCodeListResponse>("/table/qr/all", {
      params: {
        page: params?.page || 1,
        limit: params?.limit || 20,
        includeAssigned: params?.includeAssigned ?? true,
      },
      useCache: false,
    });

    return response.data;
  },

  /**
   * Get unassigned QR codes
   * GET /api/table/qr/unassigned?limit=50
   */
  async getUnassignedQRCodes(limit: number = 50): Promise<QRCodeResponse[]> {
    const response = await apiClient.get<QRCodeResponse[]>(
      "/table/qr/unassigned",
      {
        params: { limit },
        useCache: false,
      }
    );

    return response.data;
  },

  /**
   * Batch create QR codes
   * POST /api/table/qr/batch-create
   */
  async batchCreateQRCodes(count: number): Promise<QRCodeWithImageDTO[]> {
    const response = await apiClient.post<QRCodeWithImageDTO[]>(
      "/table/qr/batch-create",
      { count }
    );

    return response.data;
  },

  /**
   * Assign QR code to table
   * POST /api/table/assignQR
   */
  async assignQRToTable(data: AssignQRCodeDTO): Promise<CafeTable> {
    const response = await apiClient.post<CafeTable>("/table/assignQR", data);
    return response.data;
  },

  /**
   * Unassign QR code from table
   * DELETE /api/table/:tableId/qr
   */
  async unassignQRFromTable(tableId: number): Promise<CafeTable> {
    const response = await apiClient.delete<CafeTable>(`/table/${tableId}/qr`);
    return response.data;
  },

  /**
   * Regenerate QR code image
   * POST /api/table/qr/:qrCodeId/regenerate
   */
  async regenerateQRImage(qrCodeId: number): Promise<QRCodeWithImageDTO> {
    const response = await apiClient.post<QRCodeWithImageDTO>(
      `/table/qr/${qrCodeId}/regenerate`
    );
    return response.data;
  },

  /**
   * Download QR code image (helper function)
   */
  downloadQRImage(imageUrl: string, tableName: string): void {
    const link = document.createElement("a");
    link.href = imageUrl;
    link.download = `QR_${tableName}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  },
};

export default tableApi;
