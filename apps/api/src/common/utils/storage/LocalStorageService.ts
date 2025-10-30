import fs from "fs/promises";
import path from "path";
import { StorageService } from "./StorageService";

export class LocalStorageService implements StorageService {
  private basePath: string;

  constructor() {
    // Simpan di folder public agar bisa diakses via URL
    this.basePath = path.join(process.cwd(), "public");
  }

  async saveFile(
    buffer: Buffer,
    filename: string,
    folder: string = "qrcodes"
  ): Promise<string> {
    const folderPath = path.join(this.basePath, folder);

    // Pastikan folder exists
    try {
      await fs.access(folderPath);
    } catch {
      await fs.mkdir(folderPath, { recursive: true });
    }

    const filePath = path.join(folderPath, filename);
    await fs.writeFile(filePath, buffer);

    return this.getFileUrl(filename, folder);
  }

  getFileUrl(filename: string, folder: string = "qrcodes"): string {
    const baseUrl = process.env.PUBLIC_API_URL || "http://localhost:3000";
    return `${baseUrl}/public/${folder}/${filename}`;
  }

  async deleteFile(
    filename: string,
    folder: string = "qrcodes"
  ): Promise<void> {
    const filePath = path.join(this.basePath, folder, filename);
    try {
      await fs.unlink(filePath);
    } catch (error) {
      // File mungkin tidak ada, tidak perlu throw error
      console.warn(`Failed to delete file: ${filePath}`, error);
    }
  }

  async renameFile(
    oldFilename: string,
    newFilename: string,
    folder: string = "qrcodes"
  ): Promise<string> {
    const oldPath = path.join(this.basePath, folder, oldFilename);
    const newPath = path.join(this.basePath, folder, newFilename);

    await fs.rename(oldPath, newPath);

    const baseUrl = process.env.PUBLIC_API_URL || "http://localhost:3000";
    return `${baseUrl}/public/${folder}/${newFilename}`;
  }
}
