export interface MockSupabaseServer {
  url: string;
  port: number;
  control: { setAnonymousEnabled: (value: boolean) => void };
  close: () => Promise<void>;
}

export interface MockSupabaseServerOptions {
  port?: number;
  anonymousEnabled?: boolean;
}

export declare const SEED_IDS: {
  programmeLicence: string;
  programmeEngineering: string;
  levelLicence1: string;
  levelIng2: string;
  candidateDupontA: string;
  candidateDupontB: string;
  candidateElodie: string;
  candidateZero: string;
  candidateUnavailable: string;
  candidateThird: string;
};

export declare function normalizeNameForSearch(name: string): string;
export declare function escapeIlikePattern(value: string): string;
export declare function startMockSupabaseServer(options?: MockSupabaseServerOptions): Promise<MockSupabaseServer>;
