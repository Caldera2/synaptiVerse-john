import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

function asBool(value: string | undefined, fallback: boolean): boolean {
  if (!value) {
    return fallback;
  }

  return value.toLowerCase() === "true";
}

function asInt(value: string | undefined, fallback: number): number {
  if (!value) {
    return fallback;
  }

  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
}

export type AppConfig = {
  host: string;
  port: number;
  debug: boolean;
  environment: string;
  coordinatorSeed: string;
  advisorSeed: string;
  mettaKnowledgePath: string;
  mettaMaxFacts: number;
  corsOrigins: string[];
  storePhi: boolean;
  logLevel: string;
  secretKey: string;
};

export class Config {
  private static readonly BASE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

  static loadEnvFile(envFile = ".env"): void {
    const envPath = path.resolve(Config.BASE_DIR, envFile);

    if (!fs.existsSync(envPath)) {
      console.warn(`Warning: ${envFile} not found. Using default configuration.`);
      return;
    }

    const content = fs.readFileSync(envPath, "utf8");
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#") || !line.includes("=")) {
        continue;
      }

      const [key, ...rest] = line.split("=");
      const value = rest.join("=").trim();
      if (key && !process.env[key]) {
        process.env[key] = value;
      }
    }
  }

  static get(): AppConfig {
    return {
      host: process.env.HOST ?? "0.0.0.0",
      port: asInt(process.env.PORT, 8000),
      debug: asBool(process.env.DEBUG, false),
      environment: process.env.ENVIRONMENT ?? "development",
      coordinatorSeed: process.env.COORDINATOR_SEED ?? "synaptiverse_coordinator_default",
      advisorSeed: process.env.ADVISOR_SEED ?? "synaptiverse_advisor_default",
      mettaKnowledgePath:
        process.env.METTA_KNOWLEDGE_PATH ?? "src/metta/knowledge_graphs/medical_facts.metta",
      mettaMaxFacts: asInt(process.env.METTA_MAX_FACTS, 1000),
      corsOrigins: (process.env.CORS_ORIGINS ?? "http://localhost:8000").split(","),
      storePhi: asBool(process.env.STORE_PHI, false),
      logLevel: process.env.LOG_LEVEL ?? "INFO",
      secretKey: process.env.SECRET_KEY ?? "insecure_default_key_change_in_production",
    };
  }

  static validate(config: AppConfig): boolean {
    const errors: string[] = [];

    if (config.environment === "production") {
      if (config.secretKey === "insecure_default_key_change_in_production") {
        errors.push("SECRET_KEY must be changed in production");
      }

      if (config.debug) {
        errors.push("DEBUG should be false in production");
      }

      if (config.corsOrigins.some((origin) => origin.includes("localhost"))) {
        errors.push("CORS_ORIGINS should not include localhost in production");
      }
    }

    if (config.storePhi) {
      errors.push("STORE_PHI must stay false to maintain privacy-first architecture");
    }

    if (errors.length > 0) {
      console.error("Configuration validation failed:");
      for (const error of errors) {
        console.error(`- ${error}`);
      }
      return false;
    }

    return true;
  }
}

Config.loadEnvFile();
