import { inject, injectable } from "tsyringe";
import { LocalStorageService } from "./storage/LocalStorageService";
import QRCode from "qrcode";
import { BusinessLogicError } from "../../common/errors";
import { randomBytes } from "crypto";

@injectable()
export class StorageHelper {
  constructor(
    @inject(LocalStorageService) private storageService: LocalStorageService
  ) {}

  async generateAndSaveQRImage(
    qrCodeString: string,
    customFilename?: string
  ): Promise<string> {
    const qrCodeUrl = `${process.env.PUBLIC_WEB_URL}/scan/${qrCodeString}`;

    try {
      const qrImageBuffer = await QRCode.toBuffer(qrCodeUrl, {
        width: 300,
        margin: 2,
        color: {
          dark: "#2D1810",
          light: "#FFFFFF",
        },
        errorCorrectionLevel: "M",
      });

      const filename = customFilename || `qrcode_${qrCodeString}.png`;
      return await this.storageService.saveFile(qrImageBuffer, filename);
    } catch (error) {
      console.error("QR Generation failed:", {
        qrCodeString,
        customFilename,
        error: error instanceof Error ? error.message : "Unknown error",
      });
      throw new BusinessLogicError(
        `Failed to generate QR code image: ${
          error instanceof Error ? error.message : "Unknown error"
        }`
      );
    }
  }

  async batchGenerateQRImages(
    items: Array<{ qrCodeString: string; filename?: string }>
  ): Promise<
    Array<{ qrCodeString: string; imageUrl: string; success: boolean }>
  > {
    const results: Array<{
      qrCodeString: string;
      imageUrl: string;
      success: boolean;
    }> = [];
    const concurrencyLimit = 5; // Process 5 at a time

    for (let i = 0; i < items.length; i += concurrencyLimit) {
      const batch = items.slice(i, i + concurrencyLimit);

      const batchPromises = batch.map(async (item) => {
        try {
          const imageUrl = await this.generateAndSaveQRImage(
            item.qrCodeString,
            item.filename
          );
          return {
            qrCodeString: item.qrCodeString,
            imageUrl,
            success: true,
          };
        } catch (error) {
          console.error(
            `Failed to generate QR for ${item.qrCodeString}:`,
            error
          );
          return {
            qrCodeString: item.qrCodeString,
            imageUrl: "",
            success: false,
          };
        }
      });

      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults);
    }

    return results;
  }

  // FIXED: Generate unique QR code string WITHOUT table info
  generateUniqueQRCodeString(): string {
    const timestamp = Date.now();
    const randomSuffix = randomBytes(8).toString("hex"); // More entropy for uniqueness
    return `WC_${timestamp}_${randomSuffix}`;
  }

  extractFilename(imagePath: string): string {
    return imagePath.split("/").pop() || imagePath;
  }
}
