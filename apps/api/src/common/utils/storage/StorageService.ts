export interface StorageService {
  saveFile(buffer: Buffer, filename: string, folder?: string): Promise<string>;
  getFileUrl(filename: string, folder?: string): string;
  deleteFile(filename: string, folder?: string): Promise<void>;
}
