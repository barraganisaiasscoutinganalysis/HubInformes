// Módulos del dashboard (../Claude_Dash/src) que se reusan tal cual: alias @dash en vite.config.ts
declare module '@dash/utils/footballLogos' {
  export function getClubCrestUrl(rawClubName?: string, countryHint?: string): string | null;
}
declare module '@dash/utils/crestCatalogSearch' {
  export function listCrestCandidates(query: string, preferredCountries?: string[], limit?: number): { country: string; slug: string; name: string; url: string }[];
  export function subscribeLiveCrests(listener: () => void): () => void;
  export function getLiveCrestsVersion(): number;
}
