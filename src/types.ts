export const INTEGRATION_MODES = ["standalone", "roadmap"] as const;

export type IntegrationMode = (typeof INTEGRATION_MODES)[number];

export interface TemplateContext {
  packageName: string;
  roadmapIntegration: boolean;
  standalone: boolean;
}

export interface TemplateDescriptor {
  templatePath: string;
  targetPath: string;
  guardOnly?: boolean;
}

export interface ManagedFileRecord {
  path: string;
  checksum: string;
}

export interface InstallLock {
  schemaVersion: 1;
  packageVersion: string;
  integrationMode: IntegrationMode;
  guardProfile: boolean;
  files: ManagedFileRecord[];
  agentsBlockChecksum: string;
  codexBlockChecksum?: string;
}

export interface InstallOptions {
  targetPath: string;
  integrationMode: IntegrationMode;
  guardProfile: boolean;
  force: boolean;
  dryRun: boolean;
}

export interface InstallResult {
  root: string;
  integrationMode: IntegrationMode;
  guardProfile: boolean;
  dryRun: boolean;
  created: string[];
  updated: string[];
  unchanged: string[];
  deleted: string[];
}

export type VerificationStatus = "ok" | "missing" | "modified";

export interface VerificationItem {
  path: string;
  status: VerificationStatus;
  details?: string;
}

export interface VerificationResult {
  root: string;
  isValid: boolean;
  items: VerificationItem[];
}
