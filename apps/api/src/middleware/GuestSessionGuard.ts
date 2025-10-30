import { Request, Response, NextFunction } from "express";
import { container } from "tsyringe";
import { GuestSessionRepository } from "../common/db/GuestSessionRepository";
import type { GuestSession } from "../../prisma/generated/prisma";

declare global {
  namespace Express {
    interface Request {
      session?: GuestSession;
    }
  }
}

export async function guestSessionGuard(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // req.headers pada Express bertipe Record<string, string | string[] | undefined>
    const sessionId = req.headers["x-session-id"] as string | undefined;
    const deviceId = req.headers["x-device-id"] as string | undefined;

    if (!sessionId || !deviceId) {
      res.status(401).json({ message: "Missing session or device ID" });
      return;
    }

    const repo = container.resolve(GuestSessionRepository);
    const session = await repo.findById(sessionId);

    if (!session || session.deviceId !== deviceId) {
      res.status(440).json({ message: "Session expired or invalid" });
      return;
    }

    // expired tapi belum sempat dihapus worker
    if (session.expiresAt && new Date(session.expiresAt) < new Date()) {
      res.status(440).json({ message: "Session expired" });
      return;
    }

    // attach ke request agar bisa diakses di route handler
    req.session = session;
    next();
  } catch (err) {
    console.error("Guest session guard error:", err);
    res.status(500).json({ message: "Internal server error" });
  }
}
