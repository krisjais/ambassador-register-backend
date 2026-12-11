import QRCode from 'qrcode';
import { env } from '../config/env';
import { sanitizeString } from '../utils/sanitize';

export interface QrGenerationOptions {
  campaign?: string;
  medium?: string;
  width?: number;
}

export function buildRegistrationQrUrl(options: QrGenerationOptions = {}): string {
  const campaign =
    sanitizeString(options.campaign || 'campus_poster_2026').replace(
      /[^a-zA-Z0-9_-]/g,
      '_'
    ) || 'campus_poster_2026';
  const medium =
    sanitizeString(options.medium || 'poster').replace(/[^a-zA-Z0-9_-]/g, '_') ||
    'poster';

  const url = new URL(`${env.publicAppUrl}/register`);
  url.searchParams.set('source', 'qr');
  url.searchParams.set('utm_source', 'qr');
  url.searchParams.set('utm_medium', medium);
  url.searchParams.set('utm_campaign', campaign);
  return url.toString();
}

export async function generateQrPreviewData(options: QrGenerationOptions = {}): Promise<{
  targetUrl: string;
  svg: string;
  pngDataUrl: string;
}> {
  const targetUrl = buildRegistrationQrUrl(options);
  const [svg, pngDataUrl] = await Promise.all([
    QRCode.toString(targetUrl, {
      type: 'svg',
      errorCorrectionLevel: 'H',
      margin: 2,
      color: {
        dark: '#0f1f3d',
        light: '#ffffff',
      },
    }),
    QRCode.toDataURL(targetUrl, {
      errorCorrectionLevel: 'H',
      width: 640,
      margin: 2,
      color: {
        dark: '#0f1f3d',
        light: '#ffffff',
      },
    }),
  ]);

  return { targetUrl, svg, pngDataUrl };
}

export async function generateHighResQrPng(
  options: QrGenerationOptions = {}
): Promise<{ buffer: Buffer; targetUrl: string }> {
  const targetUrl = buildRegistrationQrUrl(options);
  const width = Math.min(Math.max(options.width || 2048, 512), 4096);
  const buffer = await QRCode.toBuffer(targetUrl, {
    type: 'png',
    errorCorrectionLevel: 'H',
    width,
    margin: 3,
    color: {
      dark: '#0f1f3d',
      light: '#ffffff',
    },
  });

  return { buffer, targetUrl };
}

export async function generateQrSvg(
  options: QrGenerationOptions = {}
): Promise<{ svg: string; targetUrl: string }> {
  const targetUrl = buildRegistrationQrUrl(options);
  const svg = await QRCode.toString(targetUrl, {
    type: 'svg',
    errorCorrectionLevel: 'H',
    margin: 3,
    color: {
      dark: '#0f1f3d',
      light: '#ffffff',
    },
  });

  return { svg, targetUrl };
}
