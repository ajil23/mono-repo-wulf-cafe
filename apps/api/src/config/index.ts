import dotenv from "dotenv";

dotenv.config();

type Environtment = "development" | "production";

interface Config {
  env: Environtment;
  serviceName: string;
  version: string;
  api: {
    port: number;
    host: string;
  };
  database: {
    uri: string;
  };
  socket: {
    path: string;
    cors: {
      origin: string;
      credentials: boolean;
    };
  };
  redis: {
    host: string;
    port: number;
    username: string;
    password: string;
    options: {
      maxRetriesPerRequest: number;
      retryDelayOnFailover: number;
      connectTimeout: number;
      commandTimeout: number;
    };
  };
  jwt: {
    secret: string;
    expiresIn: string;
    refreshExpiresIn: string;
  };
  cors: {
    origin: string;
    credentials: boolean;
  };
  security: {
    bcryptRounds: number;
    rateLimitWindow: number;
    rateLimitMax: number;
  };
}

// required env
const requiredVars = {
  development: [],
  production: ["DATABASE_URL", "JWT_SECRET_KEY"],
};

// Validation
const validateEnvironments = (): void => {
  const env = (process.env.NODE_ENV || "development") as Environtment;
  const required = requiredVars[env] || [];
  const missing = required.filter((varName) => !process.env[varName]);

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(" , ")}`
    );
  }

  if (
    env === "production" &&
    process.env.JWT_SECRET_KEY === "default-secret-key"
  ) {
    throw new Error("JWT_SECRET_KEY must not use default value in production");
  }
};

// safe number parsing
const parseNumber = (
  value: string | undefined,
  defaultValue: number
): number => {
  if (!value) return defaultValue;
  const parsed = parseInt(value, 10);
  return isNaN(parsed) ? defaultValue : parsed;
};

// get env with fallback
const getEnv = (key: string, defaultValue: string = ""): string => {
  return process.env[key] || defaultValue;
};

// validate sebelum membuat config
validateEnvironments();

const config: Config = {
  env: (process.env.NODE_ENV || "development") as Environtment,
  serviceName: getEnv("SERVICE_NAME", "wulfcafe_devcontainer-dev-1"),
  version: getEnv("APP_VERSION", "1.0.0"),

  api: {
    port: parseNumber(process.env.API_PORT, 3000),
    host: getEnv("API_HOST", "localhost"),
  },

  database: {
    uri: getEnv("DATABASE_URL"),
  },

  socket: {
    path: getEnv("SOCKET_PATH", "/socket.io"),
    cors: {
      origin: getEnv("SOCKET_CORS_ORIGIN", "http://localhost:3000"),
      credentials: true,
    },
  },

  redis: {
    host: getEnv("REDIS_HOST"),
    port: parseNumber(process.env.REDIS_PORT, 15480),
    username: getEnv("REDIS_USERNAME", "default"),
    password: getEnv("REDIS_PASSWORD"),

    options: {
      maxRetriesPerRequest: 3,
      retryDelayOnFailover: 100,
      connectTimeout: 10000,
      commandTimeout: 5000,
    },
  },

  jwt: {
    secret: getEnv("JWT_SECRET_KEY", "default-secret-key"),
    expiresIn: getEnv("JWT_EXPIRES_IN", "24h"),
    refreshExpiresIn: getEnv("JWT_REFRESH_EXPIRES_IN", "7d"),
  },

  cors: {
    origin: getEnv("CORS_ORIGIN", "http://localhost:3000"),
    credentials: true,
  },

  security: {
    bcryptRounds: parseNumber(process.env.BCRYPT_ROUNDS, 12),
    rateLimitWindow: 15 * 60 * 1000, // 15 minutes
    rateLimitMax: parseNumber(process.env.RATE_LIMIT_MAX, 100),
  },
};

export default config;
export type { Config, Environtment };
