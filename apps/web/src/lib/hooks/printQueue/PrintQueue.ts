/**
 * Print Queue Manager
 *
 * Handles sequential printing with:
 * - Queue management
 * - Retry on failure
 * - Error handling
 * - Status tracking
 */

export interface PrintJob {
  id: string;
  receiptData: KitchenReceiptData;
  status: "pending" | "printing" | "success" | "failed";
  attempts: number;
  createdAt: Date;
  error?: string;
}

export interface KitchenReceiptData {
  ticketId: string;
  orderId: number;
  tableLabels: string[];
  customerName?: string;
  orderItems: Array<{
    menuItemName: string;
    qty: number;
    notes?: string;
    ingredients?: Array<{
      ingredientName: string;
      qty: number;
    }>;
  }>;
  notes?: string;
  timestamp: Date;
}

type PrintQueueListener = (jobs: PrintJob[]) => void;

class PrintQueueManager {
  private queue: PrintJob[] = [];
  private processing: boolean = false;
  private maxRetries: number = 3;
  private listeners: Set<PrintQueueListener> = new Set();

  /**
   * Add receipt to print queue
   */
  enqueue(receiptData: KitchenReceiptData): string {
    const job: PrintJob = {
      id: `print-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      receiptData,
      status: "pending",
      attempts: 0,
      createdAt: new Date(),
    };

    this.queue.push(job);
    this.notifyListeners();

    console.log("[PrintQueue] Job enqueued:", job.id);

    // Start processing if not already processing
    if (!this.processing) {
      this.processQueue();
    }

    return job.id;
  }

  /**
   * Process queue sequentially
   */
  private async processQueue(): Promise<void> {
    if (this.processing) {
      console.log("[PrintQueue] Already processing, skipping...");
      return;
    }

    if (this.queue.length === 0) {
      console.log("[PrintQueue] Queue empty");
      return;
    }

    this.processing = true;

    while (this.queue.length > 0) {
      const job = this.queue[0];

      // Skip if already successful
      if (job.status === "success") {
        this.queue.shift();
        continue;
      }

      // Skip if max retries exceeded
      if (job.attempts >= this.maxRetries) {
        console.error("[PrintQueue] Max retries exceeded:", job.id);
        job.status = "failed";
        job.error = "Max retries exceeded";
        this.queue.shift();
        this.notifyListeners();
        continue;
      }

      // Attempt to print
      try {
        console.log(
          `[PrintQueue] Processing job ${job.id} (attempt ${job.attempts + 1})`
        );

        job.status = "printing";
        job.attempts += 1;
        this.notifyListeners();

        await this.printReceipt(job.receiptData);

        // Success
        job.status = "success";
        console.log("[PrintQueue] Job completed:", job.id);

        // Remove from queue
        this.queue.shift();
        this.notifyListeners();

        // Small delay between prints
        await this.delay(500);
      } catch (error) {
        console.error("[PrintQueue] Print failed:", error);

        job.status = "failed";
        job.error = error instanceof Error ? error.message : "Unknown error";

        // Retry logic
        if (job.attempts < this.maxRetries) {
          console.log(`[PrintQueue] Retrying job ${job.id} in 2s...`);
          job.status = "pending";
          await this.delay(2000);
        } else {
          // Max retries - remove from queue
          this.queue.shift();
        }

        this.notifyListeners();
      }
    }

    this.processing = false;
    console.log("[PrintQueue] Queue processing completed");
  }

  /**
   * Print receipt using browser print API
   * Fixed: Race condition prevention and robust cleanup
   */
  private async printReceipt(data: KitchenReceiptData): Promise<void> {
    return new Promise((resolve, reject) => {
      let iframe: HTMLIFrameElement | null = null;
      let isCleanedUp = false;
      let timeoutId: NodeJS.Timeout | null = null;

      const cleanup = (success: boolean, error?: Error) => {
        if (isCleanedUp) return;
        isCleanedUp = true;

        // Clear timeout
        if (timeoutId) {
          clearTimeout(timeoutId);
          timeoutId = null;
        }

        // Remove iframe safely
        if (iframe && document.body.contains(iframe)) {
          try {
            document.body.removeChild(iframe);
          } catch (err) {
            console.warn("[PrintQueue] Iframe removal warning:", err);
          }
        }

        iframe = null;

        // Resolve or reject
        if (success) {
          resolve();
        } else {
          reject(error || new Error("Print failed"));
        }
      };

      try {
        // Create hidden iframe
        iframe = document.createElement("iframe");
        iframe.style.position = "fixed";
        iframe.style.top = "-9999px";
        iframe.style.left = "-9999px";
        iframe.style.width = "80mm";
        iframe.style.height = "0";

        document.body.appendChild(iframe);

        const iframeDoc =
          iframe.contentDocument || iframe.contentWindow?.document;
        if (!iframeDoc) {
          throw new Error("Cannot access iframe document");
        }

        // Generate receipt HTML
        const receiptHTML = this.generateReceiptHTML(data);

        // Write to iframe
        iframeDoc.open();
        iframeDoc.write(receiptHTML);
        iframeDoc.close();

        // Wait for content to load
        iframe.onload = () => {
          if (isCleanedUp) return;

          try {
            // Trigger print
            iframe?.contentWindow?.focus();
            iframe?.contentWindow?.print();

            // Cleanup after print (give time for print dialog)
            setTimeout(() => {
              cleanup(true);
            }, 1000);
          } catch (printError) {
            cleanup(false, printError as Error);
          }
        };

        // Timeout fallback (reduced to 5 seconds)
        timeoutId = setTimeout(() => {
          if (!isCleanedUp) {
            cleanup(false, new Error("Print timeout after 5 seconds"));
          }
        }, 5000);
      } catch (error) {
        cleanup(false, error as Error);
      }
    });
  }

  /**
   * Generate thermal receipt HTML
   */
  private generateReceiptHTML(data: KitchenReceiptData): string {
    const formatTime = (date: Date) => {
      return new Date(date).toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
    };

    const formatDate = (date: Date) => {
      return new Date(date).toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    };

    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    @page {
      size: 80mm auto;
      margin: 0;
    }
    
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    
    body {
      width: 80mm;
      font-family: 'Courier New', monospace;
      font-size: 12px;
      line-height: 1.4;
      padding: 10px;
      background: white;
    }
    
    .header {
      text-align: center;
      border-bottom: 2px dashed #000;
      padding-bottom: 10px;
      margin-bottom: 10px;
    }
    
    .header h1 {
      font-size: 20px;
      font-weight: bold;
      margin-bottom: 5px;
    }
    
    .header .subtitle {
      font-size: 14px;
      font-weight: bold;
    }
    
    .info {
      margin-bottom: 10px;
      border-bottom: 1px dashed #000;
      padding-bottom: 10px;
    }
    
    .info-row {
      display: flex;
      justify-content: space-between;
      margin-bottom: 3px;
    }
    
    .info-row .label {
      font-weight: bold;
    }
    
    .items {
      margin-bottom: 10px;
    }
    
    .item {
      margin-bottom: 8px;
      padding-bottom: 8px;
      border-bottom: 1px dotted #ccc;
    }
    
    .item:last-child {
      border-bottom: none;
    }
    
    .item-name {
      font-weight: bold;
      font-size: 13px;
      margin-bottom: 3px;
    }
    
    .item-qty {
      font-size: 12px;
      margin-left: 10px;
      color: #333;
    }
    
    .item-note {
      font-size: 11px;
      margin-left: 10px;
      font-style: italic;
      color: #555;
    }
    
    .ingredients {
      font-size: 10px;
      margin-left: 10px;
      margin-top: 3px;
      color: #666;
    }
    
    .ingredient {
      margin-left: 5px;
    }
    
    .notes {
      background: #f5f5f5;
      padding: 8px;
      margin-bottom: 10px;
      border: 1px solid #ddd;
      border-radius: 3px;
    }
    
    .notes-label {
      font-weight: bold;
      margin-bottom: 3px;
    }
    
    .footer {
      text-align: center;
      border-top: 2px dashed #000;
      padding-top: 10px;
      margin-top: 10px;
      font-size: 11px;
    }
    
    .priority {
      text-align: center;
      background: #000;
      color: #fff;
      padding: 8px;
      margin-bottom: 10px;
      font-size: 16px;
      font-weight: bold;
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>WULF CAFE</h1>
    <div class="subtitle">KITCHEN ORDER</div>
  </div>

  <div class="priority">
    TABLE ${data.tableLabels.join(", ") || "N/A"}
  </div>

  <div class="info">
    <div class="info-row">
      <span class="label">Order:</span>
      <span>#${data.orderId}</span>
    </div>
    <div class="info-row">
      <span class="label">Ticket:</span>
      <span>${data.ticketId}</span>
    </div>
    <div class="info-row">
      <span class="label">Time:</span>
      <span>${formatTime(data.timestamp)}</span>
    </div>
    <div class="info-row">
      <span class="label">Date:</span>
      <span>${formatDate(data.timestamp)}</span>
    </div>
    ${
      data.customerName
        ? `
    <div class="info-row">
      <span class="label">Customer:</span>
      <span>${data.customerName}</span>
    </div>
    `
        : ""
    }
  </div>

  ${
    data.notes
      ? `
  <div class="notes">
    <div class="notes-label">ORDER NOTES:</div>
    <div>${data.notes}</div>
  </div>
  `
      : ""
  }

  <div class="items">
    ${data.orderItems
      .map(
        (item) => `
      <div class="item">
        <div class="item-name">${item.menuItemName}</div>
        <div class="item-qty">Qty: ${item.qty}</div>
        ${item.notes ? `<div class="item-note">Note: ${item.notes}</div>` : ""}
        ${
          item.ingredients && item.ingredients.length > 0
            ? `
          <div class="ingredients">
            Ingredients:
            ${item.ingredients
              .map(
                (ing) => `
              <div class="ingredient">• ${ing.ingredientName} (${ing.qty})</div>
            `
              )
              .join("")}
          </div>
        `
            : ""
        }
      </div>
    `
      )
      .join("")}
  </div>

  <div class="footer">
    <div>Total Items: ${data.orderItems.reduce(
      (sum, item) => sum + item.qty,
      0
    )}</div>
    <div>Printed: ${formatTime(new Date())} ${formatDate(new Date())}</div>
  </div>
</body>
</html>
    `;
  }

  /**
   * Get current queue
   */
  getQueue(): PrintJob[] {
    return [...this.queue];
  }

  /**
   * Get queue status
   */
  getStatus(): {
    queueLength: number;
    processing: boolean;
    pendingJobs: number;
    failedJobs: number;
  } {
    return {
      queueLength: this.queue.length,
      processing: this.processing,
      pendingJobs: this.queue.filter((j) => j.status === "pending").length,
      failedJobs: this.queue.filter((j) => j.status === "failed").length,
    };
  }

  /**
   * Clear completed jobs
   */
  clearCompleted(): void {
    this.queue = this.queue.filter((j) => j.status !== "success");
    this.notifyListeners();
  }

  /**
   * Subscribe to queue changes
   */
  subscribe(listener: PrintQueueListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Notify listeners
   */
  private notifyListeners(): void {
    const queue = this.getQueue();
    this.listeners.forEach((listener) => listener(queue));
  }

  /**
   * Utility: delay
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

// Singleton instance
export const printQueue = new PrintQueueManager();
