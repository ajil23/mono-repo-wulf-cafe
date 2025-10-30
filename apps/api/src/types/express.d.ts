import { StaffPayload } from "../middleware/StaffMiddleware";

declare global {
  namespace Express {
    interface Request {
      staff?: StaffPayload;
      token?: string;
    }
  }
}
