import bcrypt from "bcryptjs";
import jwt, { SignOptions } from "jsonwebtoken";
import { Request, Response, NextFunction } from "express";
import config from "../config";
import logger from "../common/utils/logger";
import RedisService from "../config/redis";
import { container } from "tsyringe";
import {
  AuthenticationError,
  AuthorizationError,
  InvalidTokenError,
  TokenExpiredError,
} from "../common/errors";

const redis = container.resolve(RedisService);

// interfaces
export interface StaffPayload {
  id: number;
  email: string;
  username: string;
  role: {
    id: number;
    name: string;
  };
}

export interface JWTPayload extends StaffPayload {
  exp: number;
  iat?: number;
}

/**
 * Extract JWT token from request headers
 */
const extractToken = (req: Request): string | null => {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return null;
  }

  if (authHeader.startsWith("Bearer ")) {
    return authHeader.substring(7);
  }

  return null;
};

/**
 * Verify JWT token and extract staff info
 */
const verifyToken = async (token: string): Promise<JWTPayload> => {
  try {
    const decoded = jwt.verify(token, config.jwt.secret) as JWTPayload;

    // Check if token is blacklisted (for logout functionality)
    const isBlacklisted = await redis.exists(`blacklist:${token}`);
    if (isBlacklisted) {
      throw new InvalidTokenError("Token has been revoked");
    }

    return decoded;
  } catch (error) {
    logger.logError(error as Error, {
      context: "token_verification",
      tokenExists: !!token,
    });

    if ((error as any).name === "TokenExpiredError") {
      throw new TokenExpiredError();
    }
    if ((error as any).name === "JsonWebTokenError") {
      throw new InvalidTokenError();
    }
    throw error;
  }
};

/**
 * Main authentication middleware for staff
 */
export const authenticate = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = extractToken(req);

    if (!token) {
      throw new AuthenticationError("Access token required");
    }

    const decoded = await verifyToken(token);

    // Attach staff info to request using any to avoid type conflicts
    (req as any).staff = decoded;
    (req as any).token = token;

    logger.info("Staff authenticated successfully", {
      staffId: decoded.id,
      roleName: decoded.role.name,
      requestId: (req as any).id,
    });

    next();
  } catch (error) {
    logger.logError(error as Error, {
      context: "staff_authentication",
      requestId: (req as any).id,
    });
    next(error);
  }
};

/**
 * Role-based authorization middleware
 */
export const authorize = (...allowedRoles: string[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const staff = (req as any).staff as StaffPayload | undefined;

    if (!staff) {
      logger.warn("Authorization failed: No authenticated staff", {
        requestId: (req as any).id,
      });
      return next(new AuthenticationError("Authentication required"));
    }

    const staffRole = staff.role.name;
    if (!allowedRoles.includes(staffRole)) {
      logger.warn("Authorization failed: Insufficient role", {
        staffRole,
        allowedRoles,
        staffId: staff.id,
        requestId: (req as any).id,
      });
      return next(
        new AuthorizationError(
          `Access denied. Required roles: ${allowedRoles.join(", ")}`
        )
      );
    }

    logger.info("Authorization successful", {
      staffRole,
      allowedRoles,
      staffId: staff.id,
      requestId: (req as any).id,
    });

    next();
  };
};

/**
 * Helper function to get staff from request
 */
export const getStaffFromRequest = (req: Request): StaffPayload | null => {
  return (req as any).staff || null;
};

/**
 * Helper function to get token from request
 */
export const getTokenFromRequest = (req: Request): string | null => {
  return (req as any).token || null;
};

/**
 * Handle password hashing
 */
export const hashPassword = async (password: string): Promise<string> => {
  try {
    const hashedPassword = await bcrypt.hash(
      password,
      config.security.bcryptRounds
    );
    logger.info("Password hashed successfully");
    return hashedPassword;
  } catch (error) {
    logger.logError(error as Error, { context: "password_hashing" });
    throw error;
  }
};

/**
 * Compare password with hash
 */
export const comparePassword = async (
  password: string,
  hashedPassword: string
): Promise<boolean> => {
  try {
    const isMatch = await bcrypt.compare(password, hashedPassword);
    return isMatch;
  } catch (error) {
    logger.logError(error as Error, { context: "password_comparison" });
    throw error;
  }
};

/**
 * Generate JWT token for staff
 */
export const generateToken = (
  payload: Omit<JWTPayload, "exp" | "iat">,
  expiresIn: string = config.jwt.expiresIn
): string => {
  try {
    const token = jwt.sign(
      payload,
      config.jwt.secret as jwt.Secret,
      { expiresIn } as SignOptions
    );

    logger.info("JWT token generated successfully", {
      staffId: payload.id,
      expiresIn,
    });
    return token;
  } catch (error) {
    logger.logError(error as Error, {
      context: "token_generation",
      staffId: payload?.id,
    });
    throw error;
  }
};

/**
 * Generate refresh token for staff
 */

export const generateRefreshToken = (
  payload: Omit<JWTPayload, "exp" | "iat">
): string => {
  try {
    const refreshToken = jwt.sign(
      payload,
      config.jwt.secret as jwt.Secret,
      { expiresIn: config.jwt.refreshExpiresIn } as SignOptions
    );

    logger.info("Refresh token generated successfully", {
      staffId: payload.id,
    });
    return refreshToken;
  } catch (error) {
    logger.logError(error as Error, {
      context: "refresh_token_generation",
      staffId: payload?.id,
    });
    throw error;
  }
};

/**
 * Blacklist token (for logout functionality)
 */
export const blacklistToken = async (token: string): Promise<void> => {
  try {
    const decoded = jwt.decode(token) as JWTPayload;
    if (decoded && decoded.exp) {
      const ttl = decoded.exp - Math.floor(Date.now() / 1000);
      if (ttl > 0) {
        await redis.set(`blacklist:${token}`, true, ttl);
        logger.info("Token blacklisted successfully", {
          staffId: decoded.id,
          ttl,
        });
      }
    }
  } catch (error) {
    logger.warn("Failed to blacklist token", {
      error: (error as Error).message,
    });
  }
};
