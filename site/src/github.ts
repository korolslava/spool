export interface LatestReleaseInfo {
  version: string;
  releaseUrl: string;
  setupUrl: string;
  portableUrl: string;
}

const FALLBACK_VERSION = '1.3.0';
const REPO = 'korolslava/spool';

export const FALLBACK_RELEASE: LatestReleaseInfo = {
  version: FALLBACK_VERSION,
  releaseUrl: `https://github.com/${REPO}/releases/latest`,
  setupUrl: `https://github.com/${REPO}/releases/download/v${FALLBACK_VERSION}/Spool-${FALLBACK_VERSION}-setup-win-x64.exe`,
  portableUrl: `https://github.com/${REPO}/releases/download/v${FALLBACK_VERSION}/Spool-${FALLBACK_VERSION}-portable-win-x64.exe`,
};

export async function fetchLatestSpoolRelease(): Promise<LatestReleaseInfo> {
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) return FALLBACK_RELEASE;

    const data = (await res.json()) as {
      tag_name?: string;
      html_url?: string;
      assets?: Array<{ name: string; browser_download_url: string }>;
    };

    const version = (data.tag_name ?? FALLBACK_VERSION).replace(/^v/i, '');
    const assets = Array.isArray(data.assets) ? data.assets : [];
    const setupAsset = assets.find((a) => /setup.*\.exe$/i.test(a.name));
    const portableAsset = assets.find((a) => /portable.*\.exe$/i.test(a.name));

    return {
      version,
      releaseUrl: data.html_url || FALLBACK_RELEASE.releaseUrl,
      setupUrl: setupAsset?.browser_download_url || FALLBACK_RELEASE.setupUrl,
      portableUrl: portableAsset?.browser_download_url || FALLBACK_RELEASE.portableUrl,
    };
  } catch {
    return FALLBACK_RELEASE;
  }
}
