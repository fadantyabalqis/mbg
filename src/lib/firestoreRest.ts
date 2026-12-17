import { auth, FIRESTORE_DOC_ROOT } from './firebase';

type FirestoreValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { timestampValue: string }
  | { nullValue: null }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } };

interface FirestoreDocumentRaw {
  name: string;
  fields?: Record<string, FirestoreValue>;
  createTime?: string;
  updateTime?: string;
}

export interface FieldTransform {
  fieldPath: string;
  setToServerValue?: 'REQUEST_TIME';
  increment?: { integerValue: string } | { doubleValue: number };
}

export interface CommitWrite {
  currentDocument?: { exists: boolean };
  update?: {
    name: string;
    fields: Record<string, FirestoreValue>;
  };
  updateMask?: {
    fieldPaths: string[];
  };
  updateTransforms?: FieldTransform[];
  transform?: {
    document: string;
    fieldTransforms: FieldTransform[];
  };
}

export function encodeFirestoreValue(value: unknown): FirestoreValue | undefined {
  if (value === undefined) return undefined;
  if (value === null) return { nullValue: null };
  if (typeof value === 'string') return { stringValue: value };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return undefined;
    return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  }
  if (value instanceof Date) {
    return { timestampValue: value.toISOString() };
  }
  if (Array.isArray(value)) {
    const encoded = value
      .map((item) => encodeFirestoreValue(item))
      .filter((item): item is FirestoreValue => item !== undefined);
    return encoded.length > 0 ? { arrayValue: { values: encoded } } : { arrayValue: {} };
  }
  if (typeof value === 'object') {
    return { mapValue: { fields: encodeFirestoreFields(value as Record<string, unknown>) } };
  }
  return undefined;
}

export function encodeFirestoreFields(obj: Record<string, unknown>): Record<string, FirestoreValue> {
  const fields: Record<string, FirestoreValue> = {};
  for (const [k, v] of Object.entries(obj)) {
    const encoded = encodeFirestoreValue(v);
    if (encoded !== undefined) {
      fields[k] = encoded;
    }
  }
  return fields;
}

export function decodeFirestoreValue(val: FirestoreValue): unknown {
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    return (val.arrayValue.values || []).map((item) => decodeFirestoreValue(item));
  }
  if ('mapValue' in val) {
    return decodeFirestoreFields(val.mapValue.fields || {});
  }
  return null;
}

export function decodeFirestoreFields(
  fields: Record<string, FirestoreValue> | undefined,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!fields) return out;
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeFirestoreValue(v);
  }
  return out;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const token = await auth.currentUser?.getIdToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // Public callers proceed without Bearer token
  }
  return headers;
}

async function parseErrorMessage(res: Response): Promise<string> {
  try {
    const payload = (await res.json()) as
      | { error?: { message?: string; status?: string } }
      | Array<{ error?: { message?: string; status?: string } }>;
    const errObj = Array.isArray(payload) ? payload[0]?.error : payload?.error;
    if (errObj?.message) {
      return errObj.status ? `${errObj.status}: ${errObj.message}` : errObj.message;
    }
  } catch {
    // ignore JSON parse error
  }
  return `Permintaan Firestore gagal (${res.status}).`;
}

export function docResourceName(collectionPath: string, docId: string): string {
  return `${FIRESTORE_DOC_ROOT}/${collectionPath}/${docId}`;
}

export function buildSetWrite(
  collectionPath: string,
  docId: string,
  data: Record<string, unknown>,
  serverTimeFields: string[] = [],
  existsCondition?: boolean,
): CommitWrite {
  return {
    ...(existsCondition !== undefined ? { currentDocument: { exists: existsCondition } } : {}),
    update: {
      name: docResourceName(collectionPath, docId),
      fields: encodeFirestoreFields(data),
    },
    ...(serverTimeFields.length > 0
      ? {
          updateTransforms: serverTimeFields.map((fieldPath) => ({
            fieldPath,
            setToServerValue: 'REQUEST_TIME',
          })),
        }
      : {}),
  };
}

export function buildUpdateWrite(
  collectionPath: string,
  docId: string,
  data: Record<string, unknown>,
  updateMaskFields: string[],
  serverTimeFields: string[] = [],
): CommitWrite {
  return {
    currentDocument: { exists: true },
    update: {
      name: docResourceName(collectionPath, docId),
      fields: encodeFirestoreFields(data),
    },
    updateMask: { fieldPaths: updateMaskFields },
    ...(serverTimeFields.length > 0
      ? {
          updateTransforms: serverTimeFields.map((fieldPath) => ({
            fieldPath,
            setToServerValue: 'REQUEST_TIME',
          })),
        }
      : {}),
  };
}

export function buildTransformWrite(
  collectionPath: string,
  docId: string,
  fieldTransforms: FieldTransform[],
): CommitWrite {
  return {
    currentDocument: { exists: true },
    transform: {
      document: docResourceName(collectionPath, docId),
      fieldTransforms,
    },
  };
}

export async function fsGetDoc<T>(
  collectionPath: string,
  docId: string,
): Promise<(T & { id: string }) | null> {
  const headers = await getAuthHeaders();
  const res = await fetch(
    `/api/fs/documents/${encodeURIComponent(collectionPath)}/${encodeURIComponent(docId)}`,
    { method: 'GET', headers, cache: 'no-store' },
  );
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  const raw = (await res.json()) as FirestoreDocumentRaw;
  const id = raw.name.split('/').pop() || docId;
  return { id, ...(decodeFirestoreFields(raw.fields) as T) };
}

export async function fsRunQuery<T>(options: {
  collectionId: string;
  whereField?: string;
  whereStringValue?: string;
  limit?: number;
}): Promise<Array<T & { id: string }>> {
  const headers = await getAuthHeaders();
  const structuredQuery: Record<string, unknown> = {
    from: [{ collectionId: options.collectionId }],
    limit: options.limit ?? 50,
  };
  if (options.whereField && options.whereStringValue !== undefined) {
    structuredQuery.where = {
      fieldFilter: {
        field: { fieldPath: options.whereField },
        op: 'EQUAL',
        value: { stringValue: options.whereStringValue },
      },
    };
  }

  const res = await fetch('/api/fs/documents:runQuery', {
    method: 'POST',
    headers,
    body: JSON.stringify({ structuredQuery }),
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }

  const rows = (await res.json()) as Array<{ document?: FirestoreDocumentRaw }>;
  const results: Array<T & { id: string }> = [];
  for (const row of rows) {
    if (!row.document) continue;
    const id = row.document.name.split('/').pop() || '';
    results.push({ id, ...(decodeFirestoreFields(row.document.fields) as T) });
  }
  return results;
}

export async function fsCommit(writes: CommitWrite[]): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/fs/documents:commit', {
    method: 'POST',
    headers,
    body: JSON.stringify({ writes }),
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
}

export async function fsDeleteDoc(collectionPath: string, docId: string): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch(
    `/api/fs/documents/${encodeURIComponent(collectionPath)}/${encodeURIComponent(docId)}`,
    { method: 'DELETE', headers, cache: 'no-store' },
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
}
