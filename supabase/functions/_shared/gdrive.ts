// Shared Server-Side Google Drive API v3 Client
// Reads OAuth credentials strictly from Deno.env (Supabase Secrets). Never exposes or logs credentials.

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';
const OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const FOLDER_MIME = 'application/vnd.google-apps.folder';

export interface DriveFileMeta {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  md5Checksum?: string;
  parents?: string[];
  trashed?: boolean;
  modifiedTime?: string;
}

export interface HeavenRootFolders {
  heavenId: string;
  appId: string;
  types: Record<'apps' | 'games' | 'books' | 'assets', string>;
}

export interface ProductDriveFolders {
  productFolderId: string;
  versionsFolderId: string;
  publicFolderId: string;
  iconFolderId: string;
  screenshotsFolderId: string;
  previewsFolderId: string;
  promotionalFolderId: string;
}

let cachedAccessToken: string | null = null;
let cachedTokenExpiresAt = 0;

function escapeDriveQueryValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function getOAuthCredentials(): {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
} {
  const clientId = Deno.env.get('GOOGLE_CLIENT_ID') ?? '';
  const clientSecret = Deno.env.get('GOOGLE_CLIENT_SECRET') ?? '';
  const refreshToken = Deno.env.get('GOOGLE_REFRESH_TOKEN') ?? '';

  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error('Google Drive OAuth credentials are not configured in server secrets.');
  }

  return { clientId, clientSecret, refreshToken };
}

export async function getGoogleDriveAccessToken(forceRefresh = false): Promise<string> {
  const now = Date.now();
  if (!forceRefresh && cachedAccessToken && now < cachedTokenExpiresAt - 60_000) {
    return cachedAccessToken;
  }

  const { clientId, clientSecret, refreshToken } = getOAuthCredentials();
  const res = await fetch(OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });

  if (!res.ok) {
    cachedAccessToken = null;
    cachedTokenExpiresAt = 0;
    const errJson = (await res.json().catch(() => ({}))) as { error?: string; error_description?: string };
    const reason = errJson.error_description || errJson.error || `HTTP ${res.status}`;
    throw new Error(`Google OAuth token refresh failed: ${reason}`);
  }

  const data = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) {
    throw new Error('Google OAuth endpoint did not return an access token.');
  }

  cachedAccessToken = data.access_token;
  cachedTokenExpiresAt = now + (data.expires_in ?? 3600) * 1000;
  return cachedAccessToken;
}

async function driveFetch(
  url: string,
  init: RequestInit = {},
  options: { rawResponse?: boolean; maxRetries?: number } = {}
): Promise<Response> {
  const maxRetries = options.maxRetries ?? 3;
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const token = await getGoogleDriveAccessToken(attempt > 0);
    const headers = new Headers(init.headers ?? {});
    headers.set('Authorization', `Bearer ${token}`);

    try {
      const res = await fetch(url, { ...init, headers });

      if (res.status === 401 && attempt < maxRetries) {
        cachedAccessToken = null;
        cachedTokenExpiresAt = 0;
        continue;
      }

      if ((res.status === 429 || res.status >= 500) && attempt < maxRetries) {
        const delayMs = Math.min(4000, 350 * Math.pow(2, attempt)) + Math.floor(Math.random() * 150);
        await new Promise((r) => setTimeout(r, delayMs));
        continue;
      }

      if (options.rawResponse || res.ok) {
        return res;
      }

      const errPayload = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      const msg = errPayload.error?.message || `Google Drive request failed (HTTP ${res.status})`;
      throw new Error(msg);
    } catch (err) {
      lastError = err instanceof Error ? err : new Error('Network error communicating with Google Drive');
      if (attempt < maxRetries) {
        const delayMs = Math.min(4000, 350 * Math.pow(2, attempt));
        await new Promise((r) => setTimeout(r, delayMs));
        continue;
      }
    }
  }

  throw lastError ?? new Error('Google Drive request failed after retries.');
}

export async function verifyDriveConnectivity(): Promise<{
  emailAddress: string | null;
  displayName: string | null;
  roots: HeavenRootFolders;
}> {
  const aboutRes = await driveFetch(`${DRIVE_API_BASE}/about?fields=user(emailAddress,displayName)`);
  const about = (await aboutRes.json()) as {
    user?: { emailAddress?: string; displayName?: string };
  };
  const roots = await resolveHeavenRoots();
  return {
    emailAddress: about.user?.emailAddress ?? null,
    displayName: about.user?.displayName ?? null,
    roots,
  };
}

export async function findFolderByName(
  name: string,
  parentId?: string
): Promise<DriveFileMeta | null> {
  const escapedName = escapeDriveQueryValue(name);
  const clauses = [
    `mimeType = '${FOLDER_MIME}'`,
    `name = '${escapedName}'`,
    'trashed = false',
  ];
  if (parentId) {
    clauses.push(`'${escapeDriveQueryValue(parentId)}' in parents`);
  }
  const q = encodeURIComponent(clauses.join(' and '));
  const res = await driveFetch(
    `${DRIVE_API_BASE}/files?q=${q}&fields=files(id,name,mimeType,parents,trashed,modifiedTime)&orderBy=createdTime asc&pageSize=10`
  );
  const data = (await res.json()) as { files?: DriveFileMeta[] };
  return data.files && data.files.length > 0 ? data.files[0] : null;
}

export async function getFileMetadata(fileId: string): Promise<DriveFileMeta | null> {
  const res = await driveFetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?fields=id,name,mimeType,size,md5Checksum,parents,trashed,modifiedTime`,
    {},
    { rawResponse: true }
  );
  if (res.status === 404) return null;
  if (!res.ok) {
    const payload = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new Error(payload.error?.message || `Failed to inspect Drive file ${fileId}`);
  }
  const meta = (await res.json()) as DriveFileMeta;
  if (meta.trashed) return null;
  return meta;
}

export async function listFolderChildren(folderId: string): Promise<DriveFileMeta[]> {
  const items: DriveFileMeta[] = [];
  let pageToken = '';
  const escapedParent = escapeDriveQueryValue(folderId);

  do {
    const q = encodeURIComponent(`'${escapedParent}' in parents and trashed = false`);
    const tokenParam = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '';
    const res = await driveFetch(
      `${DRIVE_API_BASE}/files?q=${q}&fields=nextPageToken,files(id,name,mimeType,size,md5Checksum,parents,modifiedTime)&pageSize=200${tokenParam}`
    );
    const data = (await res.json()) as { files?: DriveFileMeta[]; nextPageToken?: string };
    if (data.files) items.push(...data.files);
    pageToken = data.nextPageToken ?? '';
  } while (pageToken);

  return items;
}

export async function createFolder(name: string, parentId?: string): Promise<DriveFileMeta> {
  const metadata: Record<string, unknown> = {
    name,
    mimeType: FOLDER_MIME,
  };
  if (parentId) {
    metadata.parents = [parentId];
  }
  const res = await driveFetch(`${DRIVE_API_BASE}/files?fields=id,name,mimeType,parents`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(metadata),
  });
  return (await res.json()) as DriveFileMeta;
}

export async function ensureFolder(
  name: string,
  parentId?: string,
  knownFolderId?: string | null
): Promise<DriveFileMeta> {
  if (knownFolderId) {
    const existingById = await getFileMetadata(knownFolderId);
    if (existingById && existingById.mimeType === FOLDER_MIME) {
      return existingById;
    }
  }
  const existingByName = await findFolderByName(name, parentId);
  if (existingByName) {
    return existingByName;
  }
  return await createFolder(name, parentId);
}

export async function resolveHeavenRoots(): Promise<HeavenRootFolders> {
  // Reuse existing HEAVEN folder at root (or anywhere accessible if already created)
  let heavenFolder = await findFolderByName('HEAVEN', 'root');
  if (!heavenFolder) {
    heavenFolder = await findFolderByName('HEAVEN');
  }
  if (!heavenFolder) {
    heavenFolder = await createFolder('HEAVEN', 'root');
  }

  const appFolder = await ensureFolder('App', heavenFolder.id);
  const [appsFolder, gamesFolder, booksFolder, assetsFolder] = await Promise.all([
    ensureFolder('Apps', appFolder.id),
    ensureFolder('Games', appFolder.id),
    ensureFolder('Books', appFolder.id),
    ensureFolder('Assets', appFolder.id),
  ]);

  return {
    heavenId: heavenFolder.id,
    appId: appFolder.id,
    types: {
      apps: appsFolder.id,
      games: gamesFolder.id,
      books: booksFolder.id,
      assets: assetsFolder.id,
    },
  };
}

export async function ensureProductDriveTree(params: {
  productId: string;
  categoryFolderId: string;
  existingProductFolderId?: string | null;
}): Promise<ProductDriveFolders> {
  const productFolder = await ensureFolder(
    params.productId,
    params.categoryFolderId,
    params.existingProductFolderId
  );

  const [versionsFolder, publicFolder] = await Promise.all([
    ensureFolder('Versions', productFolder.id),
    ensureFolder('Public', productFolder.id),
  ]);

  const [iconFolder, screenshotsFolder, previewsFolder, promotionalFolder] = await Promise.all([
    ensureFolder('Icon', publicFolder.id),
    ensureFolder('Screenshots', publicFolder.id),
    ensureFolder('Previews', publicFolder.id),
    ensureFolder('Promotional', publicFolder.id),
  ]);

  return {
    productFolderId: productFolder.id,
    versionsFolderId: versionsFolder.id,
    publicFolderId: publicFolder.id,
    iconFolderId: iconFolder.id,
    screenshotsFolderId: screenshotsFolder.id,
    previewsFolderId: previewsFolder.id,
    promotionalFolderId: promotionalFolder.id,
  };
}

export async function findFileByName(
  name: string,
  parentId: string
): Promise<DriveFileMeta | null> {
  const q = encodeURIComponent(
    `name = '${escapeDriveQueryValue(name)}' and '${escapeDriveQueryValue(parentId)}' in parents and trashed = false`
  );
  const res = await driveFetch(
    `${DRIVE_API_BASE}/files?q=${q}&fields=files(id,name,mimeType,size,md5Checksum,parents,modifiedTime)&pageSize=5`
  );
  const data = (await res.json()) as { files?: DriveFileMeta[] };
  return data.files && data.files.length > 0 ? data.files[0] : null;
}

export async function findDuplicateInFolder(
  parentId: string,
  fileName: string,
  md5Hex?: string
): Promise<DriveFileMeta | null> {
  const children = await listFolderChildren(parentId);
  if (md5Hex) {
    const checksumMatch = children.find(
      (f) => f.md5Checksum && f.md5Checksum.toLowerCase() === md5Hex.toLowerCase()
    );
    if (checksumMatch) return checksumMatch;
  }
  return children.find((f) => f.name === fileName) ?? null;
}

function buildMultipartBody(
  metadata: Record<string, unknown>,
  contentBytes: Uint8Array,
  mimeType: string
): { boundary: string; body: Uint8Array } {
  const boundary = `heaven_boundary_${crypto.randomUUID().replace(/-/g, '')}`;
  const encoder = new TextEncoder();
  const preamble = encoder.encode(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(
      metadata
    )}\r\n--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`
  );
  const epilogue = encoder.encode(`\r\n--${boundary}--`);

  const body = new Uint8Array(preamble.length + contentBytes.length + epilogue.length);
  body.set(preamble, 0);
  body.set(contentBytes, preamble.length);
  body.set(epilogue, preamble.length + contentBytes.length);
  return { boundary, body };
}

export async function uploadSmallDriveFile(params: {
  parentId: string;
  fileName: string;
  mimeType: string;
  bytes: Uint8Array;
  existingFileId?: string | null;
}): Promise<DriveFileMeta> {
  let targetFileId = params.existingFileId ?? null;
  if (targetFileId) {
    const meta = await getFileMetadata(targetFileId);
    if (!meta) targetFileId = null;
  }
  if (!targetFileId) {
    const existingByName = await findFileByName(params.fileName, params.parentId);
    if (existingByName) targetFileId = existingByName.id;
  }

  const metadata: Record<string, unknown> = {
    name: params.fileName,
    mimeType: params.mimeType,
  };
  if (!targetFileId) {
    metadata.parents = [params.parentId];
  }

  const { boundary, body } = buildMultipartBody(metadata, params.bytes, params.mimeType);
  const endpoint = targetFileId
    ? `${DRIVE_UPLOAD_BASE}/files/${encodeURIComponent(
        targetFileId
      )}?uploadType=multipart&fields=id,name,mimeType,size,md5Checksum,parents,modifiedTime`
    : `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,mimeType,size,md5Checksum,parents,modifiedTime`;

  const res = await driveFetch(endpoint, {
    method: targetFileId ? 'PATCH' : 'POST',
    headers: {
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: body as unknown as BodyInit,
  });

  return (await res.json()) as DriveFileMeta;
}

export async function upsertJsonDriveFile(params: {
  parentId: string;
  fileName: string;
  data: unknown;
  existingFileId?: string | null;
}): Promise<DriveFileMeta> {
  const bytes = new TextEncoder().encode(JSON.stringify(params.data, null, 2));
  return await uploadSmallDriveFile({
    parentId: params.parentId,
    fileName: params.fileName,
    mimeType: 'application/json',
    bytes,
    existingFileId: params.existingFileId,
  });
}

export async function initResumableDriveUpload(params: {
  parentId: string;
  fileName: string;
  mimeType: string;
  totalBytes: number;
  existingFileId?: string | null;
}): Promise<string> {
  let targetFileId = params.existingFileId ?? null;
  if (targetFileId) {
    const existing = await getFileMetadata(targetFileId);
    if (!existing) targetFileId = null;
  }

  const metadata: Record<string, unknown> = {
    name: params.fileName,
    mimeType: params.mimeType,
  };
  if (!targetFileId) {
    metadata.parents = [params.parentId];
  }

  const endpoint = targetFileId
    ? `${DRIVE_UPLOAD_BASE}/files/${encodeURIComponent(
        targetFileId
      )}?uploadType=resumable&fields=id,name,mimeType,size,md5Checksum,parents,modifiedTime`
    : `${DRIVE_UPLOAD_BASE}/files?uploadType=resumable&fields=id,name,mimeType,size,md5Checksum,parents,modifiedTime`;

  const res = await driveFetch(endpoint, {
    method: targetFileId ? 'PATCH' : 'POST',
    headers: {
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Type': params.mimeType,
      'X-Upload-Content-Length': String(params.totalBytes),
    },
    body: JSON.stringify(metadata),
  });

  const location = res.headers.get('Location') || res.headers.get('location');
  if (!location) {
    throw new Error('Google Drive did not return a resumable upload session URI.');
  }
  return location;
}

async function queryResumableDriveOffset(
  sessionUri: string,
  totalBytes: number,
  token: string
): Promise<
  | { state: 'incomplete'; nextOffset: number }
  | { state: 'completed'; file: DriveFileMeta }
  | { state: 'unknown' }
> {
  const res = await fetch(sessionUri, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Length': '0',
      'Content-Range': `bytes */${totalBytes}`,
    },
  });
  if (res.status === 200 || res.status === 201) {
    const file = (await res.json()) as DriveFileMeta;
    return { state: 'completed', file };
  }
  if (res.status === 308) {
    const rangeHeader = res.headers.get('Range') || res.headers.get('range');
    if (!rangeHeader) return { state: 'incomplete', nextOffset: 0 };
    const match = rangeHeader.match(/bytes=0-(\d+)/i);
    return { state: 'incomplete', nextOffset: match ? Number(match[1]) + 1 : 0 };
  }
  return { state: 'unknown' };
}

export async function uploadResumableDriveChunk(params: {
  sessionUri: string;
  startByte: number;
  totalBytes: number;
  chunkBytes: Uint8Array;
  mimeType: string;
}): Promise<
  | { completed: false; nextOffset: number }
  | { completed: true; file: DriveFileMeta }
> {
  const endByte = params.startByte + params.chunkBytes.length - 1;
  const contentRange = `bytes ${params.startByte}-${endByte}/${params.totalBytes}`;

  for (let attempt = 0; attempt < 3; attempt++) {
    const token = await getGoogleDriveAccessToken(attempt > 0);

    // On retries, ask Google Drive for the authoritative received offset first so partial chunks resume cleanly
    if (attempt > 0) {
      try {
        const status = await queryResumableDriveOffset(params.sessionUri, params.totalBytes, token);
        if (status.state === 'completed') {
          return { completed: true, file: status.file };
        }
        if (status.state === 'incomplete' && status.nextOffset > params.startByte) {
          return { completed: false, nextOffset: status.nextOffset };
        }
      } catch {
        // Proceed with standard chunk PUT retry
      }
    }

    let res: Response;
    try {
      res = await fetch(params.sessionUri, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': params.mimeType,
          'Content-Range': contentRange,
        },
        body: params.chunkBytes as unknown as BodyInit,
      });
    } catch (networkErr) {
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
        continue;
      }
      throw networkErr instanceof Error
        ? networkErr
        : new Error('Network interruption while sending chunk to Google Drive.');
    }

    if (res.status === 308) {
      const rangeHeader = res.headers.get('Range') || res.headers.get('range');
      let nextOffset = endByte + 1;
      if (rangeHeader) {
        const match = rangeHeader.match(/bytes=0-(\d+)/i);
        if (match) nextOffset = Number(match[1]) + 1;
      }
      return { completed: false, nextOffset };
    }

    if (res.status === 200 || res.status === 201) {
      const file = (await res.json()) as DriveFileMeta;
      return { completed: true, file };
    }

    if (res.status === 404 || res.status === 410) {
      throw new Error('Google Drive upload session expired. Please retry the upload.');
    }

    if ((res.status === 429 || res.status >= 500 || res.status === 401) && attempt < 2) {
      if (res.status === 401) {
        cachedAccessToken = null;
        cachedTokenExpiresAt = 0;
      }
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      continue;
    }

    if (res.status === 400 && attempt < 2) {
      // Recover from Content-Range mismatch if Google Drive already advanced past startByte
      const status = await queryResumableDriveOffset(params.sessionUri, params.totalBytes, token).catch(
        () => ({ state: 'unknown' as const })
      );
      if (status.state === 'completed') {
        return { completed: true, file: status.file };
      }
      if (status.state === 'incomplete' && status.nextOffset !== params.startByte) {
        return { completed: false, nextOffset: status.nextOffset };
      }
    }

    const errPayload = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new Error(
      errPayload.error?.message || `Chunk upload failed with HTTP ${res.status}`
    );
  }

  throw new Error('Chunk upload exhausted retries.');
}

export async function downloadDriveFileStream(
  fileId: string,
  rangeHeader?: string | null
): Promise<Response> {
  const headers: Record<string, string> = {};
  if (rangeHeader) {
    headers.Range = rangeHeader;
  }
  return await driveFetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?alt=media`,
    { method: 'GET', headers },
    { rawResponse: true, maxRetries: 2 }
  );
}

export async function deleteDriveFile(fileId: string): Promise<void> {
  const res = await driveFetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}`,
    { method: 'DELETE' },
    { rawResponse: true }
  );
  if (!res.ok && res.status !== 404) {
    const errPayload = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new Error(errPayload.error?.message || `Failed to delete Drive file ${fileId}`);
  }
}
