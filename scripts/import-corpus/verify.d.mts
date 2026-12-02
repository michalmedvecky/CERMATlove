export const SUPPORTED_SCORE_RULES: string[];
export const KNOWN_POLICIES: string[];
export interface VerifyResult {
  ok: boolean;
  errors: string[];
  manifestSha256?: string;
  counts?: { rows: number; importable: number; excluded: number; manifestApproved?: number };
  items: any[];
  excluded: { id: string; reasons: string[] }[];
}
export function verifyCorpus(dir: string, opts?: { full?: boolean; requireDocuments?: boolean }): VerifyResult;
