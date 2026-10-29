import releaseManifestRaw from '../data/release-manifest.json';
import corpusManifestRaw from '../data/corpus-manifest.json';
import { LEGAL_AREA_INFO, type LegalArea, type ByokProvider } from './legal-areas';

export interface ReleaseManifest {
  schemaVersion: number;
  sitePhase: 0 | 1;
  channel: 'pilot' | 'candidate' | 'stable';
  distribution?: 'microsoft-store' | 'direct';
  storeId?: string | null;
  storeUrl?: string | null;
  /** Estado de la app en Microsoft Store: gobierna la descarga y el lanzamiento. */
  storeStatus: 'certifying' | 'published';
  version: string;
  publishedAt: string;
  sourceSha: string;
  installer: {
    fileName: string;
    url: string | null;
    bytes: number;
    sha256: string;
    signed: boolean;
    signer: string | null;
    thumbprint: string | null;
  };
  requirements: {
    os: string;
    arch: string;
    ramGb: number;
    diskGb: number;
    admin: boolean;
  };
  corpus: {
    version: string;
    laws: number;
    provisions: number;
    cutoffDate: string;
    manifestSha256: string;
  };
  byokProviders: ByokProvider[];
  supportStatus: string;
}

export interface CorpusLawEntry {
  code: string;
  name: string;
  module: LegalArea;
  jurisdiction: string;
  corpusFile: string;
  source: {
    authority: string;
    type: string;
    url: string;
    provenance: string;
    verificationStatus: string;
    effectiveFrom: string | null;
    effectiveTo: string | null;
    officialLastCheckedAt: string;
  };
  file: {
    exists: boolean;
    bytes: number;
    sha256: string;
  };
  structure: {
    entries: number;
    uniqueProvisionKeys: number;
  };
}

export interface CorpusManifest {
  schemaVersion: number;
  corpusVersion: string;
  jurisdiction: string;
  embeddingModel: string;
  summary: {
    configuredLaws: number;
    corpusEntries: number;
    uniqueProvisionKeys: number;
  };
  vectorStore: {
    engine: string;
    table: string;
    totalBytes: number;
    sha256: string;
  };
  laws: CorpusLawEntry[];
  artifactSha256: string;
}

export const releaseManifest = releaseManifestRaw as ReleaseManifest;
export const corpusManifest = corpusManifestRaw as CorpusManifest;

const numberFormatter = new Intl.NumberFormat('es-MX');

export function formatCount(value: number): string {
  return numberFormatter.format(value);
}

export function formatMegabytes(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(0)} MB`;
}

/** Primera y última fecha (AAAA-MM-DD) en que se revisaron las leyes contra su publicación oficial. */
export function getOfficialReviewRange(): { from: string; to: string } {
  const dates = corpusManifest.laws.map((law) => law.source.officialLastCheckedAt).sort();
  return { from: dates[0], to: dates[dates.length - 1] };
}

export function getLawsByArea(): Array<{
  area: (typeof LEGAL_AREA_INFO)[LegalArea];
  laws: CorpusLawEntry[];
  totalProvisions: number;
}> {
  const areas: LegalArea[] = ['mercantil', 'fiscal', 'aduanal', 'comercio_exterior', 'laboral'];
  return areas.map((areaKey) => {
    const laws = corpusManifest.laws.filter((law) => law.module === areaKey);
    const totalProvisions = laws.reduce((acc, law) => acc + law.structure.entries, 0);
    return {
      area: LEGAL_AREA_INFO[areaKey],
      laws,
      totalProvisions,
    };
  });
}
