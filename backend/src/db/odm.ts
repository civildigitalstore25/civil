/**
 * A small, Mongoose-compatible document layer on top of MySQL / MariaDB.
 *
 * The store was written against Mongoose. Rather than rewrite every controller (and risk changing
 * behaviour of a live shop), each model keeps the Mongoose-style API the controllers already use
 * (find / findOne / findById / create / save / populate / findOneAndUpdate / $set / $inc / $push ...),
 * but the data lives in normal MySQL tables: one column per field, JSON columns for arrays and nested
 * objects, ids kept as the original 24-character ObjectId hex strings.
 *
 * Only the query features this codebase uses are implemented. Anything else throws, so a missing
 * feature fails loudly in tests instead of silently matching the wrong rows.
 */
import { randomBytes } from 'node:crypto';
import mysql, { type Pool, type PoolConnection, type RowDataPacket, type ResultSetHeader } from 'mysql2/promise';

/* ------------------------------------------------------------------ ObjectId */

let oidCounter = randomBytes(3).readUIntBE(0, 3);
const oidProcess = randomBytes(5);
const OID_RE = /^[0-9a-fA-F]{24}$/;

export class ObjectId {
  private readonly hex: string;

  constructor(value?: string | ObjectId | null) {
    if (value === undefined || value === null) {
      const buf = Buffer.alloc(12);
      buf.writeUInt32BE(Math.floor(Date.now() / 1000), 0);
      oidProcess.copy(buf, 4);
      oidCounter = (oidCounter + 1) % 0xffffff;
      buf.writeUIntBE(oidCounter, 9, 3);
      this.hex = buf.toString('hex');
      return;
    }
    const str = String(value);
    if (!OID_RE.test(str)) throw new CastError('ObjectId', value, '_id');
    this.hex = str.toLowerCase();
  }

  static isValid(value: unknown): boolean {
    if (value instanceof ObjectId) return true;
    return typeof value === 'string' && OID_RE.test(value);
  }

  toString(): string {
    return this.hex;
  }

  toHexString(): string {
    return this.hex;
  }

  toJSON(): string {
    return this.hex;
  }

  equals(other: unknown): boolean {
    if (other === null || other === undefined) return false;
    const otherId = typeof other === 'object' && other !== null && '_id' in other && !(other instanceof ObjectId)
      ? (other as { _id: unknown })._id
      : other;
    return String(otherId).toLowerCase() === this.hex;
  }

  getTimestamp(): Date {
    return new Date(parseInt(this.hex.slice(0, 8), 16) * 1000);
  }

  [Symbol.for('nodejs.util.inspect.custom')](): string {
    return `ObjectId('${this.hex}')`;
  }
}

export const isValidObjectId = (value: unknown): boolean => ObjectId.isValid(value);

/* -------------------------------------------------------------------- errors */

export class CastError extends Error {
  kind: string;
  value: unknown;
  path: string;

  constructor(kind: string, value: unknown, path: string) {
    super(`Cast to ${kind} failed for value "${String(value)}" (type ${typeof value}) at path "${path}"`);
    this.name = 'CastError';
    this.kind = kind;
    this.value = value;
    this.path = path;
  }
}

export class ValidationError extends Error {
  errors: Record<string, { message: string; path: string; kind: string }>;

  constructor(modelName: string, errors: Record<string, { message: string; path: string; kind: string }>) {
    const detail = Object.values(errors)
      .map((e) => `${e.path}: ${e.message}`)
      .join(', ');
    super(`${modelName} validation failed: ${detail}`);
    this.name = 'ValidationError';
    this.errors = errors;
  }
}

/** Duplicate key errors look like MongoDB's (code 11000) so existing handlers keep working. */
const translateDbError = (error: unknown): unknown => {
  const err = error as { code?: string; errno?: number; sqlMessage?: string; message?: string };
  if (err?.code === 'ER_DUP_ENTRY' || err?.errno === 1062) {
    const dup = new Error(`E11000 duplicate key error: ${err.sqlMessage || err.message || ''}`) as Error & {
      code: number;
    };
    dup.name = 'MongoServerError';
    dup.code = 11000;
    return dup;
  }
  return error;
};

/* -------------------------------------------------------------------- schema */

export type ScalarType = 'string' | 'number' | 'boolean' | 'date' | 'objectId';

export interface FieldDef {
  type: ScalarType | 'array' | 'subdocs' | 'object' | 'mixed';
  /** array: element type ('string' or 'mixed'). */
  of?: 'string' | 'mixed';
  /** subdocs / object: nested fields. */
  fields?: Record<string, FieldDef>;
  /** subdocs: give every element its own _id (Mongoose default for sub-schemas). */
  subId?: boolean;
  default?: unknown | (() => unknown);
  required?: boolean;
  enum?: readonly string[];
  min?: number;
  max?: number;
  minlength?: number;
  maxlength?: number;
  trim?: boolean;
  lowercase?: boolean;
  uppercase?: boolean;
  /** Excluded from query results unless selected with "+field". */
  select?: false;
  unique?: boolean;
  /** Plain index on this column. */
  index?: boolean;
  /** Mongoose model name this objectId refers to (for populate). */
  ref?: string;
  validate?: { validator: (value: any) => boolean; message: string };
  /** Long text column (descriptions). */
  long?: boolean;
}

export interface ModelDef {
  name: string;
  table: string;
  fields: Record<string, FieldDef>;
  timestamps?: boolean;
  /** Extra composite indexes: column lists. */
  indexes?: { columns: string[]; unique?: boolean }[];
  methods?: Record<string, (this: any, ...args: any[]) => unknown>;
  preSave?: (doc: any) => Promise<void> | void;
}

/* -------------------------------------------------------------- connection */

let pool: Pool | undefined;

export const connect = async (uri: string): Promise<Pool> => {
  if (!pool) {
    pool = mysql.createPool({
      uri,
      connectionLimit: 10,
      timezone: 'Z', // DATETIME values are stored and read as UTC
      charset: 'utf8mb4',
      dateStrings: false,
      supportBigNumbers: true,
      multipleStatements: false,
    });
  }
  await pool.query('SELECT 1');
  return pool;
};

export const getPool = (): Pool => {
  if (!pool) throw new Error('Database is not connected yet');
  return pool;
};

export const disconnect = async (): Promise<void> => {
  await pool?.end();
  pool = undefined;
};

type Runner = Pick<Pool, 'query'> | PoolConnection;

const run = async <T = RowDataPacket[]>(db: Runner, sql: string, params: unknown[] = []): Promise<T> => {
  try {
    const [result] = await db.query(sql, params);
    return result as T;
  } catch (error) {
    throw translateDbError(error);
  }
};

export const withTransaction = async <T>(fn: (conn: PoolConnection) => Promise<T>): Promise<T> => {
  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (error) {
    await conn.rollback().catch(() => undefined);
    throw error;
  } finally {
    conn.release();
  }
};

/* --------------------------------------------------------------- utilities */

const q = (name: string): string => `\`${name.replace(/`/g, '')}\``;

const isPlainObject = (value: unknown): value is Record<string, any> =>
  Boolean(value) &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  !(value instanceof Date) &&
  !(value instanceof ObjectId) &&
  !(value instanceof RegExp) &&
  !Buffer.isBuffer(value);

/** Deep copy that keeps Date and ObjectId instances. */
const clone = <T>(value: T): T => {
  if (value instanceof Date) return new Date(value.getTime()) as unknown as T;
  if (value instanceof ObjectId) return value;
  if (Array.isArray(value)) return value.map((v) => clone(v)) as unknown as T;
  if (value && typeof value === 'object' && typeof (value as any).toObject === 'function') {
    return (value as any).toObject();
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = clone(v);
    return out as T;
  }
  return value;
};

/** Stable comparison key for change detection. */
const fingerprint = (value: unknown): string =>
  JSON.stringify(value, (_k, v) => (v === undefined ? '__undefined__' : v)) ?? 'undefined';

const resolveDefault = (def: FieldDef): unknown => {
  const d = typeof def.default === 'function' ? (def.default as () => unknown)() : def.default;
  return clone(d);
};

const isJsonField = (def: FieldDef): boolean =>
  def.type === 'array' || def.type === 'subdocs' || def.type === 'object' || def.type === 'mixed';

/* ----------------------------------------------------------------- casting */

const castScalar = (type: ScalarType, value: unknown, path: string, def?: FieldDef): unknown => {
  if (value === null || value === undefined) return value;
  switch (type) {
    case 'string': {
      if (typeof value === 'object' && !(value instanceof ObjectId) && !(value instanceof Date)) {
        if (Array.isArray(value) && value.length === 1 && typeof value[0] !== 'object') {
          value = value[0];
        } else {
          throw new CastError('string', value, path);
        }
      }
      let str = value instanceof Date ? value.toISOString() : String(value);
      if (def?.trim) str = str.trim();
      if (def?.lowercase) str = str.toLowerCase();
      if (def?.uppercase) str = str.toUpperCase();
      return str;
    }
    case 'number': {
      if (typeof value === 'number') {
        if (Number.isNaN(value)) throw new CastError('Number', value, path);
        return value;
      }
      if (typeof value === 'boolean') return value ? 1 : 0;
      if (typeof value === 'string') {
        if (value.trim() === '') return null;
        const n = Number(value);
        if (Number.isNaN(n)) throw new CastError('Number', value, path);
        return n;
      }
      throw new CastError('Number', value, path);
    }
    case 'boolean': {
      if (value === true || value === 'true' || value === 1 || value === '1' || value === 'yes') return true;
      if (value === false || value === 'false' || value === 0 || value === '0' || value === 'no') return false;
      throw new CastError('Boolean', value, path);
    }
    case 'date': {
      if (value instanceof Date) {
        if (Number.isNaN(value.getTime())) throw new CastError('date', value, path);
        return value;
      }
      if (typeof value === 'string' || typeof value === 'number') {
        if (value === '') return null;
        const d = new Date(value);
        if (Number.isNaN(d.getTime())) throw new CastError('date', value, path);
        return d;
      }
      throw new CastError('date', value, path);
    }
    case 'objectId': {
      if (value instanceof ObjectId) return value;
      if (typeof value === 'object' && value !== null && '_id' in value) {
        return castScalar('objectId', (value as any)._id, path);
      }
      if (typeof value === 'string' && OID_RE.test(value)) return new ObjectId(value);
      throw new CastError('ObjectId', value, path);
    }
    default:
      return value;
  }
};

const castField = (def: FieldDef, value: unknown, path: string): unknown => {
  if (value === undefined) return undefined;
  switch (def.type) {
    case 'mixed':
      return clone(value);
    case 'array': {
      if (value === null) return null;
      const list = Array.isArray(value) ? value : [value];
      if (def.of === 'string') return list.map((v, i) => castScalar('string', v, `${path}.${i}`, def));
      return list.map((v) => clone(v));
    }
    case 'subdocs': {
      if (value === null) return null;
      const list = Array.isArray(value) ? value : [value];
      return list.map((item, i) => castSubdoc(def, item, `${path}.${i}`));
    }
    case 'object': {
      if (value === null) return null;
      if (!isPlainObject(value)) throw new CastError('Object', value, path);
      const out: Record<string, unknown> = {};
      for (const [key, sub] of Object.entries(def.fields || {})) {
        const v = (value as any)[key];
        out[key] = v === undefined ? resolveDefault(sub) : castField(sub, v, `${path}.${key}`);
      }
      return out;
    }
    default:
      return castScalar(def.type, value, path, def);
  }
};

const castSubdoc = (def: FieldDef, item: unknown, path: string): Record<string, unknown> => {
  const src = item && typeof item === 'object' && typeof (item as any).toObject === 'function'
    ? (item as any).toObject()
    : item;
  if (!isPlainObject(src)) throw new CastError('Embedded', item, path);
  const out: Record<string, unknown> = {};
  if (def.subId) {
    out._id = src._id ? castScalar('objectId', src._id, `${path}._id`) : new ObjectId();
  }
  for (const [key, sub] of Object.entries(def.fields || {})) {
    const v = src[key];
    if (v === undefined) {
      const d = resolveDefault(sub);
      if (d !== undefined) out[key] = d;
    } else {
      out[key] = castField(sub, v, `${path}.${key}`);
    }
  }
  return out;
};

/* -------------------------------------------------------------- validation */

const validateValue = (
  def: FieldDef,
  value: unknown,
  path: string,
  errors: Record<string, { message: string; path: string; kind: string }>,
) => {
  const missing = value === null || value === undefined || (def.type === 'string' && value === '');
  if (def.required && missing) {
    errors[path] = { path, kind: 'required', message: `Path \`${path}\` is required.` };
    return;
  }
  if (value === null || value === undefined) return;
  if (def.enum && !def.enum.includes(value as string)) {
    errors[path] = {
      path,
      kind: 'enum',
      message: `\`${String(value)}\` is not a valid enum value for path \`${path}\`.`,
    };
    return;
  }
  if (typeof value === 'number') {
    if (def.min !== undefined && value < def.min) {
      errors[path] = { path, kind: 'min', message: `Path \`${path}\` (${value}) is less than minimum allowed value (${def.min}).` };
      return;
    }
    if (def.max !== undefined && value > def.max) {
      errors[path] = { path, kind: 'max', message: `Path \`${path}\` (${value}) is more than maximum allowed value (${def.max}).` };
      return;
    }
  }
  if (typeof value === 'string') {
    if (def.minlength !== undefined && value.length < def.minlength) {
      errors[path] = { path, kind: 'minlength', message: `Path \`${path}\` is shorter than the minimum allowed length (${def.minlength}).` };
      return;
    }
    if (def.maxlength !== undefined && value.length > def.maxlength) {
      errors[path] = { path, kind: 'maxlength', message: `Path \`${path}\` is longer than the maximum allowed length (${def.maxlength}).` };
      return;
    }
  }
  if (def.validate && !def.validate.validator(value)) {
    errors[path] = { path, kind: 'user defined', message: def.validate.message };
    return;
  }
  if (def.type === 'subdocs' && Array.isArray(value)) {
    value.forEach((item, i) => {
      for (const [key, sub] of Object.entries(def.fields || {})) {
        validateValue(sub, (item as any)?.[key], `${path}.${i}.${key}`, errors);
      }
    });
  }
};

/* ------------------------------------------------------------ SQL columns */

const columnSql = (name: string, def: FieldDef): string => {
  let type: string;
  switch (def.type) {
    case 'string':
      type = def.unique || def.index ? 'VARCHAR(512)' : def.long ? 'MEDIUMTEXT' : 'TEXT';
      break;
    case 'number':
      type = 'DOUBLE';
      break;
    case 'boolean':
      type = 'TINYINT(1)';
      break;
    case 'date':
      type = 'DATETIME(3)';
      break;
    case 'objectId':
      type = 'CHAR(24) CHARACTER SET ascii COLLATE ascii_bin';
      break;
    default:
      type = 'LONGTEXT';
  }
  const check = isJsonField(def) ? ` CHECK (${q(name)} IS NULL OR JSON_VALID(${q(name)}))` : '';
  return `${q(name)} ${type} NULL${check}`;
};

/** Converts a JS value into what is stored in the column. */
const toDb = (def: FieldDef, value: unknown): unknown => {
  if (value === undefined || value === null) return null;
  if (isJsonField(def)) return JSON.stringify(value);
  if (def.type === 'boolean') return value ? 1 : 0;
  if (def.type === 'objectId') return String(value);
  return value;
};

/** Converts a column value into the JS value a Mongoose document would hold. */
const fromDb = (def: FieldDef, raw: unknown): unknown => {
  if (raw === null || raw === undefined) return raw;
  switch (def.type) {
    case 'boolean':
      return Boolean(Number(raw));
    case 'number':
      return Number(raw);
    case 'date':
      return raw instanceof Date ? raw : new Date(String(raw));
    case 'objectId':
      return new ObjectId(String(raw));
    case 'string':
      return Buffer.isBuffer(raw) ? raw.toString('utf8') : String(raw);
    default: {
      const text = Buffer.isBuffer(raw) ? raw.toString('utf8') : String(raw);
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        return resolveDefault(def);
      }
      return reviveJson(def, parsed);
    }
  }
};

/** Restores ObjectId / Date instances inside JSON columns. */
const reviveJson = (def: FieldDef, value: unknown): unknown => {
  if (value === null || value === undefined) return value;
  if (def.type === 'subdocs' && Array.isArray(value)) {
    return value.map((item) => {
      if (!isPlainObject(item)) return item;
      const out: Record<string, unknown> = { ...item };
      if (def.subId && typeof item._id === 'string' && OID_RE.test(item._id)) out._id = new ObjectId(item._id);
      for (const [key, sub] of Object.entries(def.fields || {})) {
        if (out[key] !== undefined) out[key] = reviveJson(sub, out[key]);
      }
      return out;
    });
  }
  if (def.type === 'object' && isPlainObject(value)) {
    const out: Record<string, unknown> = { ...value };
    for (const [key, sub] of Object.entries(def.fields || {})) {
      if (out[key] === undefined) out[key] = resolveDefault(sub);
      else out[key] = reviveJson(sub, out[key]);
    }
    return out;
  }
  if (def.type === 'date' && typeof value === 'string') return new Date(value);
  if (def.type === 'objectId' && typeof value === 'string' && OID_RE.test(value)) return new ObjectId(value);
  return value;
};

/* ---------------------------------------------------------- filter → SQL */

interface Compiled {
  sql: string;
  params: unknown[];
}

const OPS = new Set(['$eq', '$ne', '$gt', '$gte', '$lt', '$lte', '$in', '$nin', '$exists', '$regex', '$options']);

const regexSql = (expr: string, re: RegExp | string, options = ''): Compiled => {
  const source = re instanceof RegExp ? re.source : re;
  const flags = re instanceof RegExp ? re.flags : options;
  const prefix = flags.includes('i') ? '(?i)' : '';
  return { sql: `${expr} REGEXP ?`, params: [prefix + source] };
};

/** Builds the SQL for one value condition against an SQL expression holding a scalar. */
const scalarCondition = (
  expr: string,
  cond: unknown,
  cast: (v: unknown) => unknown,
): Compiled => {
  if (cond instanceof RegExp) return regexSql(expr, cond);
  if (isPlainObject(cond) && Object.keys(cond).some((k) => k.startsWith('$'))) {
    const parts: string[] = [];
    const params: unknown[] = [];
    for (const [op, raw] of Object.entries(cond)) {
      if (!OPS.has(op)) throw new Error(`Unsupported query operator ${op}`);
      switch (op) {
        case '$eq':
        case '$ne': {
          const inner = scalarCondition(expr, raw, cast);
          parts.push(op === '$eq' ? inner.sql : `NOT ((${inner.sql}) <=> TRUE)`);
          params.push(...inner.params);
          break;
        }
        case '$gt':
        case '$gte':
        case '$lt':
        case '$lte': {
          const sym = { $gt: '>', $gte: '>=', $lt: '<', $lte: '<=' }[op];
          parts.push(`${expr} ${sym} ?`);
          params.push(cast(raw));
          break;
        }
        case '$in':
        case '$nin': {
          const list = Array.isArray(raw) ? raw : [];
          const alts: string[] = [];
          for (const item of list) {
            const inner = scalarCondition(expr, item, cast);
            alts.push(inner.sql);
            params.push(...inner.params);
          }
          const any = alts.length ? `(${alts.join(' OR ')})` : 'FALSE';
          parts.push(op === '$in' ? any : `NOT ((${any}) <=> TRUE)`);
          break;
        }
        case '$exists':
          parts.push(raw ? `${expr} IS NOT NULL` : `${expr} IS NULL`);
          break;
        case '$regex': {
          const inner = regexSql(expr, raw as RegExp | string, String((cond as any).$options || ''));
          parts.push(inner.sql);
          params.push(...inner.params);
          break;
        }
        case '$options':
          break;
      }
    }
    return { sql: parts.length ? parts.map((p) => `(${p})`).join(' AND ') : 'TRUE', params };
  }
  if (cond === null || cond === undefined) return { sql: `${expr} IS NULL`, params: [] };
  return { sql: `${expr} = ?`, params: [cast(cond)] };
};

const jsonElementCondition = (col: string, subPath: string, cond: unknown, cast: (v: unknown) => unknown): Compiled => {
  const path = subPath ? `$.${subPath}` : '$';
  const inner = scalarCondition('jt.v', cond, cast);
  return {
    sql: `EXISTS (SELECT 1 FROM JSON_TABLE(${col}, '$[*]' COLUMNS (v LONGTEXT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin PATH '${path}')) jt WHERE ${inner.sql})`,
    params: inner.params,
  };
};

const toParam = (v: unknown): unknown => {
  if (v instanceof ObjectId) return v.toString();
  if (typeof v === 'boolean') return v ? 1 : 0;
  return v;
};

const compileFilter = (model: ModelClass, filter: Record<string, any> | undefined, alias = 't'): Compiled => {
  if (!filter || Object.keys(filter).length === 0) return { sql: 'TRUE', params: [] };
  const parts: string[] = [];
  const params: unknown[] = [];

  for (const [key, cond] of Object.entries(filter)) {
    if (key === '$or' || key === '$and' || key === '$nor') {
      const list = Array.isArray(cond) ? cond : [];
      const subs = list.map((f) => compileFilter(model, f, alias));
      if (subs.length === 0) {
        parts.push(key === '$or' ? 'FALSE' : 'TRUE');
        continue;
      }
      const joined = subs.map((s) => `(${s.sql})`).join(key === '$or' ? ' OR ' : ' AND ');
      parts.push(key === '$nor' ? `NOT (${joined})` : joined);
      for (const s of subs) params.push(...s.params);
      continue;
    }
    if (key.startsWith('$')) throw new Error(`Unsupported top-level operator ${key}`);

    const [top, ...rest] = key.split('.');
    const def = top === '_id' ? ({ type: 'objectId' } as FieldDef) : model.def.fields[top!];
    if (!def && top !== 'createdAt' && top !== 'updatedAt') {
      throw new Error(`${model.def.name}: unknown field "${key}" in query`);
    }
    const fieldDef: FieldDef = def ?? { type: 'date' };
    const col = `${alias}.${q(top!)}`;
    const subPath = rest.join('.');

    let compiled: Compiled;
    if (fieldDef.type === 'array' || fieldDef.type === 'subdocs') {
      if (subPath && /^\d+$/.test(subPath)) {
        // 'items.0': { $exists: true }  → array has at least N+1 elements
        const n = Number(subPath);
        const wantExists = isPlainObject(cond) && '$exists' in cond ? Boolean(cond.$exists) : true;
        compiled = {
          sql: wantExists ? `COALESCE(JSON_LENGTH(${col}), 0) > ${n}` : `COALESCE(JSON_LENGTH(${col}), 0) <= ${n}`,
          params: [],
        };
      } else {
        const elemDef = fieldDef.type === 'subdocs' ? fieldDef.fields?.[subPath] : undefined;
        const cast = (v: unknown) => toParam(elemDef && elemDef.type !== 'objectId' ? v : v);
        if (isPlainObject(cond) && ('$ne' in cond || '$nin' in cond) && Object.keys(cond).length === 1) {
          const positive = '$ne' in cond ? { $eq: cond.$ne } : { $in: cond.$nin };
          const inner = jsonElementCondition(col, subPath, positive, cast);
          compiled = { sql: `NOT ${inner.sql}`, params: inner.params };
        } else if (isPlainObject(cond) && '$exists' in cond && Object.keys(cond).length === 1) {
          compiled = { sql: cond.$exists ? `${col} IS NOT NULL` : `${col} IS NULL`, params: [] };
        } else {
          compiled = jsonElementCondition(col, subPath, cond, cast);
        }
      }
    } else if (fieldDef.type === 'object' || fieldDef.type === 'mixed') {
      const sub = fieldDef.fields?.[subPath];
      const expr = `JSON_UNQUOTE(JSON_EXTRACT(${col}, '$.${subPath}'))`;
      compiled = scalarCondition(expr, cond, (v) => toParam(sub ? castScalar(sub.type as ScalarType, v, key) : v));
    } else {
      const cast = (v: unknown): unknown => {
        if (v instanceof RegExp) return v;
        if (fieldDef.type === 'objectId') {
          return v instanceof ObjectId ? v.toString() : typeof v === 'object' && v && '_id' in v ? String((v as any)._id) : String(v);
        }
        try {
          return toParam(castScalar(fieldDef.type as ScalarType, v, key));
        } catch {
          return toParam(v);
        }
      };
      compiled = scalarCondition(col, cond, cast);
    }
    parts.push(compiled.sql);
    params.push(...compiled.params);
  }

  return { sql: parts.map((p) => `(${p})`).join(' AND '), params };
};

/* ---------------------------------------------------------------- selection */

interface Selection {
  include?: Set<string>;
  exclude: Set<string>;
  plus: Set<string>;
}

const parseSelect = (select: unknown): Selection | undefined => {
  if (!select) return undefined;
  const sel: Selection = { exclude: new Set(), plus: new Set() };
  const add = (name: string, mode: 'inc' | 'exc' | 'plus') => {
    if (mode === 'plus') sel.plus.add(name);
    else if (mode === 'exc') sel.exclude.add(name);
    else (sel.include ??= new Set()).add(name);
  };
  if (typeof select === 'string') {
    for (const token of select.split(/\s+/).filter(Boolean)) {
      if (token.startsWith('+')) add(token.slice(1), 'plus');
      else if (token.startsWith('-')) add(token.slice(1), 'exc');
      else add(token, 'inc');
    }
  } else if (isPlainObject(select)) {
    for (const [k, v] of Object.entries(select)) add(k, v ? 'inc' : 'exc');
  }
  return sel;
};

const selectedFields = (model: ModelClass, sel: Selection | undefined): string[] => {
  const all = Object.keys(model.def.fields);
  const base = model.def.timestamps ? [...all, 'createdAt', 'updatedAt'] : all;
  if (sel?.include && sel.include.size > 0) {
    return base.filter((f) => sel.include!.has(f) && !sel.exclude.has(f));
  }
  return base.filter((f) => {
    if (sel?.exclude.has(f)) return false;
    const def = model.def.fields[f];
    if (def?.select === false && !sel?.plus.has(f)) return false;
    return true;
  });
};

/* ---------------------------------------------------------------- documents */

const INTERNAL = Symbol('odm');

interface Internal {
  isNew: boolean;
  snapshot: Map<string, string>;
  loaded: Set<string>;
  marked: Set<string>;
  /** Paths replaced by populate(): not written back on save. */
  populated: Set<string>;
}

const internals = (doc: any): Internal => doc[INTERNAL];

const timestampDef: FieldDef = { type: 'date' };

const fieldDefOf = (model: ModelClass, name: string): FieldDef | undefined => {
  if (model.def.fields[name]) return model.def.fields[name];
  if (model.def.timestamps && (name === 'createdAt' || name === 'updatedAt')) return timestampDef;
  return undefined;
};

export type PopulateSpec = string | { path: string; select?: string } | Array<string | { path: string; select?: string }>;

const normalizePopulate = (spec: PopulateSpec, select?: string): { path: string; select?: string }[] => {
  if (Array.isArray(spec)) return spec.flatMap((s) => normalizePopulate(s));
  if (typeof spec === 'string') {
    return spec
      .split(/\s+/)
      .filter(Boolean)
      .map((path) => (select ? { path, select } : { path }));
  }
  return [spec];
};

export interface ModelClass {
  new (data?: Record<string, any>): any;
  def: ModelDef;
  modelName: string;
  hydrate(row: Record<string, any>, fields: string[]): any;
  [key: string]: any;
}

const registry = new Map<string, ModelClass>();

/* ------------------------------------------------------------------ queries */

type Executor = (q: Query) => Promise<any>;

/** Thenable query, like Mongoose's: chain .sort/.skip/.limit/.select/.lean/.populate, then await. */
export class Query<T = any> implements PromiseLike<T> {
  _sort?: Record<string, 1 | -1> | undefined;
  _skip?: number | undefined;
  _limit?: number | undefined;
  _select?: Selection | undefined;
  _lean = false;
  _populate: { path: string; select?: string }[] = [];

  constructor(
    readonly model: ModelClass,
    private readonly executor: Executor,
  ) {}

  sort(spec: Record<string, 1 | -1 | 'asc' | 'desc'> | string): this {
    const out: Record<string, 1 | -1> = {};
    if (typeof spec === 'string') {
      for (const token of spec.split(/\s+/).filter(Boolean)) {
        if (token.startsWith('-')) out[token.slice(1)] = -1;
        else out[token] = 1;
      }
    } else {
      for (const [k, v] of Object.entries(spec)) out[k] = v === -1 || v === 'desc' ? -1 : 1;
    }
    this._sort = out;
    return this;
  }

  skip(n: number): this {
    this._skip = Math.max(0, Math.floor(Number(n) || 0));
    return this;
  }

  limit(n: number): this {
    const v = Math.floor(Number(n) || 0);
    this._limit = v > 0 ? v : undefined;
    return this;
  }

  select(spec: unknown): this {
    this._select = parseSelect(spec);
    return this;
  }

  lean(value = true): this {
    this._lean = value;
    return this;
  }

  populate(spec: PopulateSpec, select?: string): this {
    this._populate.push(...normalizePopulate(spec, select));
    return this;
  }

  exec(): Promise<T> {
    return this.executor(this);
  }

  then<R1 = T, R2 = never>(
    onFulfilled?: ((value: T) => R1 | PromiseLike<R1>) | null,
    onRejected?: ((reason: unknown) => R2 | PromiseLike<R2>) | null,
  ): Promise<R1 | R2> {
    return this.exec().then(onFulfilled, onRejected);
  }

  catch<R = never>(onRejected?: ((reason: unknown) => R | PromiseLike<R>) | null): Promise<T | R> {
    return this.exec().catch(onRejected);
  }
}

/* --------------------------------------------------------------- populate */

const applyPopulate = async (
  model: ModelClass,
  docs: any[],
  specs: { path: string; select?: string }[],
  lean: boolean,
): Promise<void> => {
  for (const spec of specs) {
    const def = model.def.fields[spec.path];
    if (!def || def.type !== 'objectId' || !def.ref) throw new Error(`${model.modelName}: cannot populate "${spec.path}"`);
    const refModel = registry.get(def.ref);
    if (!refModel) throw new Error(`Unknown model ${def.ref}`);
    const ids = new Set<string>();
    for (const doc of docs) {
      const v = doc?.[spec.path];
      if (v instanceof ObjectId) ids.add(v.toString());
      else if (v && typeof v === 'object' && v._id) ids.add(String(v._id));
    }
    const found = new Map<string, any>();
    if (ids.size > 0) {
      const sel = parseSelect(spec.select);
      const fields = selectedFields(refModel, sel);
      const rows = await run<RowDataPacket[]>(
        getPool(),
        `SELECT ${['_id', ...fields].map(q).join(', ')} FROM ${q(refModel.def.table)} WHERE _id IN (?)`,
        [[...ids]],
      );
      for (const row of rows) {
        const hydrated = refModel.hydrate(row, fields);
        found.set(String(row._id), lean ? hydrated.toObject() : hydrated);
      }
    }
    for (const doc of docs) {
      const v = doc?.[spec.path];
      if (!v) continue;
      const id = v instanceof ObjectId ? v.toString() : String(v._id ?? v);
      const target = found.get(id) ?? null;
      if (lean) doc[spec.path] = target;
      else {
        doc[spec.path] = target;
        internals(doc).populated.add(spec.path);
      }
    }
  }
};

/* ------------------------------------------------------------ model factory */

/** What every stored document offers (the Mongoose document API used by this codebase). */
export interface Document {
  _id: ObjectId;
  readonly id: string;
  readonly isNew: boolean;
  createdAt?: Date;
  updatedAt?: Date;
  save(options?: { validateBeforeSave?: boolean }): Promise<this>;
  toObject(): Record<string, any>;
  toJSON(): Record<string, any>;
  populate(spec: PopulateSpec, select?: string): Promise<this>;
  deleteOne(): Promise<{ deletedCount: number }>;
  set(path: string | Record<string, unknown>, value?: unknown): this;
  get(path: string): unknown;
  isModified(path?: string): boolean;
  markModified(path: string): void;
  validate(): Promise<void>;
}

type Filter = Record<string, any>;
type UpdateResult = { acknowledged: boolean; matchedCount: number; modifiedCount: number; upsertedCount: number };

export interface Model<D> {
  new (data?: Record<string, any>): D;
  readonly def: ModelDef;
  readonly modelName: string;
  find(filter?: Filter, projection?: unknown): Query<D[]>;
  findOne(filter?: Filter, projection?: unknown): Query<D | null>;
  findById(id: unknown, projection?: unknown): Query<D | null>;
  findOneAndUpdate(filter: Filter, update: Filter, options?: Filter): Query<D | null>;
  findByIdAndUpdate(id: unknown, update: Filter, options?: Filter): Query<D | null>;
  findOneAndDelete(filter: Filter): Query<D | null>;
  findByIdAndDelete(id: unknown): Query<D | null>;
  create(data: Record<string, any>): Promise<D>;
  insertMany(list: Record<string, any>[]): Promise<D[]>;
  countDocuments(filter?: Filter): Promise<number>;
  countBy(filter: Filter, groupFields: string[]): Promise<{ key: Record<string, any>; count: number }[]>;
  exists(filter: Filter): Promise<{ _id: ObjectId } | null>;
  deleteMany(filter?: Filter): Promise<{ deletedCount: number }>;
  deleteOne(filter?: Filter): Promise<{ deletedCount: number }>;
  updateOne(filter: Filter, update: Filter, options?: Filter): Promise<UpdateResult>;
  updateMany(filter: Filter, update: Filter, options?: Filter): Promise<UpdateResult>;
  collection: { updateOne(filter: Filter, update: Filter): Promise<{ acknowledged: boolean; matchedCount: number; modifiedCount: number }> };
  hydrate(row: Record<string, any>, fields: string[]): D;
  createTableSql(): string[];
  syncColumns(): Promise<void>;
  replaceAll(list: Record<string, any>[], conn: PoolConnection): Promise<number>;
  insertMissing(list: Record<string, any>[], conn: PoolConnection): Promise<number>;
}

export const model = <D = any>(def: ModelDef): Model<D> => {
  const fieldNames = Object.keys(def.fields);
  const allColumns = def.timestamps ? [...fieldNames, 'createdAt', 'updatedAt'] : fieldNames;

  class Doc {
    declare _id: ObjectId;
    declare [INTERNAL]: Internal;

    static def = def;
    static modelName = def.name;

    constructor(data: Record<string, any> = {}) {
      Object.defineProperty(this, INTERNAL, {
        value: { isNew: true, snapshot: new Map(), loaded: new Set(allColumns), marked: new Set(), populated: new Set() } as Internal,
        enumerable: false,
        writable: true,
      });
      const src = data && typeof data.toObject === 'function' ? data.toObject() : data || {};
      (this as any)._id = src._id && ObjectId.isValid(src._id) ? new ObjectId(String(src._id)) : new ObjectId();
      for (const name of fieldNames) {
        const fdef = def.fields[name]!;
        const v = src[name];
        (this as any)[name] = v === undefined ? resolveDefault(fdef) : castField(fdef, v, name);
        if ((this as any)[name] === undefined) delete (this as any)[name];
      }
      if (def.timestamps) {
        if (src.createdAt) (this as any).createdAt = castScalar('date', src.createdAt, 'createdAt');
        if (src.updatedAt) (this as any).updatedAt = castScalar('date', src.updatedAt, 'updatedAt');
      }
    }

    static hydrate(row: Record<string, any>, fields: string[]): any {
      const doc = Object.create(Doc.prototype);
      Object.defineProperty(doc, INTERNAL, {
        value: { isNew: false, snapshot: new Map(), loaded: new Set(fields), marked: new Set(), populated: new Set() } as Internal,
        enumerable: false,
        writable: true,
      });
      doc._id = new ObjectId(String(row._id));
      for (const name of fields) {
        const fdef = fieldDefOf(Doc as any, name)!;
        let value = fromDb(fdef, row[name]);
        if (value === null || value === undefined) {
          const d = def.fields[name] ? resolveDefault(fdef) : undefined;
          value = d !== undefined ? d : value === null && def.fields[name]?.default === null ? null : undefined;
        }
        if (value !== undefined) doc[name] = value;
        internals(doc).snapshot.set(name, fingerprint(value));
      }
      return doc;
    }

    get id(): string {
      return this._id.toString();
    }

    get isNew(): boolean {
      return internals(this).isNew;
    }

    get(path: string): unknown {
      return (this as any)[path];
    }

    set(path: string | Record<string, unknown>, value?: unknown): this {
      if (typeof path === 'object') {
        for (const [k, v] of Object.entries(path)) this.set(k, v);
        return this;
      }
      const fdef = fieldDefOf(Doc as any, path);
      if (!fdef) return this;
      if (value === undefined) delete (this as any)[path];
      else (this as any)[path] = castField(fdef, value, path);
      internals(this).loaded.add(path);
      return this;
    }

    markModified(path: string): void {
      internals(this).marked.add(path.split('.')[0]!);
    }

    modifiedPaths(): string[] {
      const st = internals(this);
      const populated = st.populated;
      const names = new Set<string>([...st.loaded, ...fieldNames.filter((n) => Object.hasOwn(this, n))]);
      const out: string[] = [];
      for (const name of names) {
        if (populated.has(name)) continue;
        if (name === 'createdAt' || name === 'updatedAt') continue;
        if (!fieldDefOf(Doc as any, name)) continue;
        const now = fingerprint((this as any)[name]);
        if (st.isNew || st.marked.has(name) || st.snapshot.get(name) !== now) out.push(name);
      }
      return out;
    }

    isModified(path?: string): boolean {
      const paths = this.modifiedPaths();
      if (!path) return paths.length > 0;
      return paths.includes(path.split('.')[0]!);
    }

    validateSync(): ValidationError | undefined {
      const errors: Record<string, { message: string; path: string; kind: string }> = {};
      for (const name of fieldNames) {
        const st = internals(this);
        if (!st.isNew && !st.loaded.has(name)) continue;
        validateValue(def.fields[name]!, (this as any)[name], name, errors);
      }
      return Object.keys(errors).length ? new ValidationError(def.name, errors) : undefined;
    }

    async validate(): Promise<void> {
      const err = this.validateSync();
      if (err) throw err;
    }

    async save(options: { validateBeforeSave?: boolean } = {}): Promise<this> {
      const st = internals(this);
      // Re-cast assigned values (controllers assign raw request values, like with Mongoose).
      for (const name of fieldNames) {
        if (!Object.hasOwn(this, name)) continue;
        if (st.populated.has(name)) continue;
        (this as any)[name] = castField(def.fields[name]!, (this as any)[name], name);
      }
      if (def.preSave) await def.preSave(this);
      if (options.validateBeforeSave !== false) await this.validate();

      const now = new Date();
      if (st.isNew) {
        if (def.timestamps) {
          (this as any).createdAt ??= now;
          (this as any).updatedAt ??= (this as any).createdAt;
        }
        const cols = ['_id', ...allColumns.filter((c) => (this as any)[c] !== undefined)];
        const values = cols.map((c) => (c === '_id' ? this._id.toString() : toDb(fieldDefOf(Doc as any, c)!, (this as any)[c])));
        await run<ResultSetHeader>(
          getPool(),
          `INSERT INTO ${q(def.table)} (${cols.map(q).join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
          values,
        );
        st.isNew = false;
        st.loaded = new Set(allColumns);
      } else {
        const changed = this.modifiedPaths();
        if (changed.length === 0) return this;
        if (def.timestamps) {
          (this as any).updatedAt = now;
          changed.push('updatedAt');
        }
        const sets = changed.map((c) => `${q(c)} = ?`).join(', ');
        const values = changed.map((c) => toDb(fieldDefOf(Doc as any, c)!, (this as any)[c]));
        await run<ResultSetHeader>(getPool(), `UPDATE ${q(def.table)} SET ${sets} WHERE _id = ?`, [...values, this._id.toString()]);
      }
      st.marked.clear();
      for (const name of allColumns) {
        if (st.loaded.has(name) || Object.hasOwn(this, name)) {
          st.loaded.add(name);
          st.snapshot.set(name, fingerprint((this as any)[name]));
        }
      }
      return this;
    }

    async deleteOne(): Promise<{ deletedCount: number }> {
      const res = await run<ResultSetHeader>(getPool(), `DELETE FROM ${q(def.table)} WHERE _id = ?`, [this._id.toString()]);
      return { deletedCount: res.affectedRows };
    }

    async populate(spec: PopulateSpec, select?: string): Promise<this> {
      await applyPopulate(Doc as any, [this], normalizePopulate(spec, select), false);
      return this;
    }

    toObject(): Record<string, any> {
      const out: Record<string, any> = { _id: this._id };
      for (const name of allColumns) {
        if (Object.hasOwn(this, name) && (this as any)[name] !== undefined) out[name] = clone((this as any)[name]);
      }
      out.__v = 0;
      return out;
    }

    toJSON(): Record<string, any> {
      return this.toObject();
    }

    /* ----------------------------------------------------------- statics */

    static find(filter: Record<string, any> = {}, projection?: unknown): Query<any[]> {
      const query = new Query<any[]>(Doc as any, async (qy) => Doc._findMany(filter, qy));
      if (projection) query.select(projection);
      return query;
    }

    static findOne(filter: Record<string, any> = {}, projection?: unknown): Query<any> {
      const query = new Query<any>(Doc as any, async (qy) => {
        qy._limit = 1;
        const rows = await Doc._findMany(filter, qy);
        return rows[0] ?? null;
      });
      if (projection) query.select(projection);
      return query;
    }

    static findById(id: unknown, projection?: unknown): Query<any> {
      return Doc.findOne(Doc._idFilter(id), projection);
    }

    static _idFilter(id: unknown): Record<string, any> {
      if (id instanceof ObjectId) return { _id: id };
      if (id && typeof id === 'object' && '_id' in (id as any)) return { _id: String((id as any)._id) };
      if (typeof id === 'string' && OID_RE.test(id)) return { _id: id };
      // Invalid ids match nothing (Mongoose would throw a CastError).
      return { _id: null };
    }

    static async _findMany(filter: Record<string, any>, qy: Query): Promise<any[]> {
      const fields = selectedFields(Doc as any, qy._select);
      const where = compileFilter(Doc as any, filter);
      let sql = `SELECT ${['_id', ...fields].map((f) => `t.${q(f)}`).join(', ')} FROM ${q(def.table)} t WHERE ${where.sql}`;
      if (qy._sort && Object.keys(qy._sort).length) {
        sql += ` ORDER BY ${Object.entries(qy._sort)
          .map(([k, v]) => `t.${q(k === 'id' ? '_id' : k)} ${v === -1 ? 'DESC' : 'ASC'}`)
          .join(', ')}`;
      }
      if (qy._limit !== undefined || qy._skip) {
        sql += ` LIMIT ${qy._limit ?? 18446744073709551615n} OFFSET ${qy._skip ?? 0}`;
      }
      const rows = await run<RowDataPacket[]>(getPool(), sql, where.params);
      const docs = rows.map((row) => Doc.hydrate(row, fields));
      if (qy._populate.length) await applyPopulate(Doc as any, docs, qy._populate, qy._lean);
      return qy._lean ? docs.map((d) => leanCopy(d)) : docs;
    }

    static async countDocuments(filter: Record<string, any> = {}): Promise<number> {
      const where = compileFilter(Doc as any, filter);
      const rows = await run<RowDataPacket[]>(getPool(), `SELECT COUNT(*) AS c FROM ${q(def.table)} t WHERE ${where.sql}`, where.params);
      return Number(rows[0]?.c ?? 0);
    }

    static async estimatedDocumentCount(): Promise<number> {
      return Doc.countDocuments({});
    }

    /** GROUP BY helper (replaces the few Mongo aggregations): rows of { _id: {field: value}, count }. */
    static async countBy(filter: Record<string, any>, groupFields: string[]): Promise<{ key: Record<string, any>; count: number }[]> {
      const where = compileFilter(Doc as any, filter);
      const cols = groupFields.map((f) => `t.${q(f)}`).join(', ');
      const rows = await run<RowDataPacket[]>(
        getPool(),
        `SELECT ${cols}, COUNT(*) AS c FROM ${q(def.table)} t WHERE ${where.sql} GROUP BY ${cols}`,
        where.params,
      );
      return rows.map((row) => {
        const key: Record<string, any> = {};
        for (const f of groupFields) key[f] = fromDb(fieldDefOf(Doc as any, f)!, row[f]);
        return { key, count: Number(row.c) };
      });
    }

    static async exists(filter: Record<string, any>): Promise<{ _id: ObjectId } | null> {
      const where = compileFilter(Doc as any, filter);
      const rows = await run<RowDataPacket[]>(getPool(), `SELECT t._id FROM ${q(def.table)} t WHERE ${where.sql} LIMIT 1`, where.params);
      return rows[0] ? { _id: new ObjectId(String(rows[0]._id)) } : null;
    }

    static async create(data: any): Promise<any> {
      if (Array.isArray(data)) return Promise.all(data.map((d) => Doc.create(d)));
      const doc = new Doc(data);
      await doc.save();
      return doc;
    }

    static async insertMany(list: any[]): Promise<any[]> {
      const docs = list.map((d) => new Doc(d));
      for (const doc of docs) {
        if (def.preSave) await def.preSave(doc);
        await doc.validate();
      }
      await withTransaction(async (conn) => {
        const now = new Date();
        for (const doc of docs as any[]) {
          if (def.timestamps) {
            doc.createdAt ??= now;
            doc.updatedAt ??= doc.createdAt;
          }
          const cols = ['_id', ...allColumns.filter((c) => doc[c] !== undefined)];
          const values = cols.map((c) => (c === '_id' ? doc._id.toString() : toDb(fieldDefOf(Doc as any, c)!, doc[c])));
          await run(conn, `INSERT INTO ${q(def.table)} (${cols.map(q).join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`, values);
        }
      });
      for (const doc of docs as any[]) {
        const st = internals(doc);
        st.isNew = false;
        for (const name of allColumns) st.snapshot.set(name, fingerprint(doc[name]));
      }
      return docs;
    }

    static async deleteMany(filter: Record<string, any> = {}): Promise<{ deletedCount: number }> {
      const where = compileFilter(Doc as any, filter);
      const res = await run<ResultSetHeader>(getPool(), `DELETE t FROM ${q(def.table)} t WHERE ${where.sql}`, where.params);
      return { deletedCount: res.affectedRows };
    }

    static async deleteOne(filter: Record<string, any> = {}): Promise<{ deletedCount: number }> {
      const doc = await Doc.findOne(filter).select('_id');
      if (!doc) return { deletedCount: 0 };
      return doc.deleteOne();
    }

    static findOneAndDelete(filter: Record<string, any>): Query<any> {
      return new Query<any>(Doc as any, async (qy) => {
        const doc = await Doc.findOne(filter);
        if (!doc) return null;
        await doc.deleteOne();
        return qy._lean ? leanCopy(doc) : doc;
      });
    }

    static findByIdAndDelete(id: unknown): Query<any> {
      return Doc.findOneAndDelete(Doc._idFilter(id));
    }

    /**
     * Update engine. Matching rows are locked (SELECT ... FOR UPDATE) inside a transaction, the update
     * operators are applied in JavaScript with the same casting as a save, then written back. That keeps
     * conditional updates such as "{ _id, paymentStatus: 'Pending' } → Paid" atomic, like in MongoDB.
     */
    static async _update(
      filter: Record<string, any>,
      update: Record<string, any>,
      opts: { multi?: boolean; upsert?: boolean; runValidators?: boolean; returnAfter?: boolean; timestamps?: boolean; raw?: boolean },
    ): Promise<{ matched: number; modified: number; upserted?: any; before?: any; after?: any }> {
      const ops = normalizeUpdate(update);
      const attempt = () =>
        withTransaction(async (conn) => {
          const fields = selectedFields(Doc as any, { exclude: new Set(), plus: new Set(fieldNames) });
          const where = compileFilter(Doc as any, filter);
          const rows = await run<RowDataPacket[]>(
            conn,
            `SELECT ${['_id', ...fields].map((f) => `t.${q(f)}`).join(', ')} FROM ${q(def.table)} t WHERE ${where.sql}${
              opts.multi ? '' : ' LIMIT 1'
            } FOR UPDATE`,
            where.params,
          );

          if (rows.length === 0) {
            if (!opts.upsert) return { matched: 0, modified: 0 };
            const seed: Record<string, any> = {};
            for (const [k, v] of Object.entries(filter)) {
              if (!k.startsWith('$') && !k.includes('.') && !(isPlainObject(v) || v instanceof RegExp)) seed[k] = v;
            }
            const doc: any = new Doc(seed);
            applyOps(Doc as any, doc, ops, true);
            if (def.preSave) await def.preSave(doc);
            await doc.validate();
            const now = new Date();
            if (def.timestamps) {
              doc.createdAt ??= now;
              doc.updatedAt = now;
            }
            const cols = ['_id', ...allColumns.filter((c) => doc[c] !== undefined)];
            const values = cols.map((c) => (c === '_id' ? doc._id.toString() : toDb(fieldDefOf(Doc as any, c)!, doc[c])));
            await run(conn, `INSERT INTO ${q(def.table)} (${cols.map(q).join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`, values);
            const st = internals(doc);
            st.isNew = false;
            for (const name of allColumns) st.snapshot.set(name, fingerprint(doc[name]));
            return { matched: 0, modified: 0, upserted: doc, before: null, after: doc };
          }

          let modified = 0;
          let before: any;
          let after: any;
          for (const row of rows) {
            const doc: any = Doc.hydrate(row, fields);
            if (!before) before = Doc.hydrate(row, fields);
            applyOps(Doc as any, doc, ops, false, opts.raw);
            if (opts.runValidators) await doc.validate();
            const changed = doc.modifiedPaths() as string[];
            if (opts.raw) {
              for (const ts of ['createdAt', 'updatedAt']) {
                if (internals(doc).snapshot.get(ts) !== fingerprint(doc[ts]) && !changed.includes(ts)) changed.push(ts);
              }
            }
            if (changed.length > 0 || opts.timestamps !== false) {
              if (def.timestamps && opts.timestamps !== false) {
                doc.updatedAt = new Date();
                changed.push('updatedAt');
              }
              if (changed.length > 0) {
                const sets = changed.map((c) => `${q(c)} = ?`).join(', ');
                const values = changed.map((c) => toDb(fieldDefOf(Doc as any, c)!, doc[c]));
                await run(conn, `UPDATE ${q(def.table)} SET ${sets} WHERE _id = ?`, [...values, doc._id.toString()]);
                modified += 1;
              }
            }
            const st = internals(doc);
            for (const name of allColumns) st.snapshot.set(name, fingerprint(doc[name]));
            if (!after) after = doc;
          }
          return { matched: rows.length, modified, before, after };
        });
      try {
        return await attempt();
      } catch (error) {
        // Two concurrent upserts on a unique key: the loser retries as an update, like MongoDB does.
        if (opts.upsert && (error as any)?.code === 11000) return attempt();
        throw error;
      }
    }

    static findOneAndUpdate(filter: Record<string, any>, update: Record<string, any>, options: Record<string, any> = {}): Query<any> {
      const query = new Query<any>(Doc as any, async (qy) => {
        const returnAfter = options.new === true || options.returnDocument === 'after' || options.returnOriginal === false;
        const res = await Doc._update(filter, update, {
          upsert: Boolean(options.upsert),
          runValidators: Boolean(options.runValidators),
          returnAfter,
          timestamps: options.timestamps,
        });
        let doc = returnAfter ? (res.after ?? null) : (res.before ?? null);
        if (!doc) return null;
        const sel = qy._select ?? parseSelect(options.select ?? options.projection);
        if (sel) {
          const keep = new Set(selectedFields(Doc as any, sel));
          for (const name of allColumns) if (!keep.has(name)) delete doc[name];
        } else {
          for (const name of fieldNames) if (def.fields[name]!.select === false) delete doc[name];
        }
        if (qy._populate.length) await applyPopulate(Doc as any, [doc], qy._populate, qy._lean);
        return qy._lean ? leanCopy(doc) : doc;
      });
      return query;
    }

    static findByIdAndUpdate(id: unknown, update: Record<string, any>, options: Record<string, any> = {}): Query<any> {
      return Doc.findOneAndUpdate(Doc._idFilter(id), update, options);
    }

    static async updateOne(filter: Record<string, any>, update: Record<string, any>, options: Record<string, any> = {}) {
      const res = await Doc._update(filter, update, { upsert: Boolean(options.upsert), runValidators: Boolean(options.runValidators) });
      return { acknowledged: true, matchedCount: res.matched, modifiedCount: res.modified, upsertedCount: res.upserted ? 1 : 0 };
    }

    static async updateMany(filter: Record<string, any>, update: Record<string, any>, options: Record<string, any> = {}) {
      const res = await Doc._update(filter, update, { multi: true, upsert: Boolean(options.upsert), runValidators: Boolean(options.runValidators) });
      return { acknowledged: true, matchedCount: res.matched, modifiedCount: res.modified, upsertedCount: res.upserted ? 1 : 0 };
    }

    /**
     * Data import: replaces every row with the given documents inside the caller's transaction.
     * Values are cast and defaulted like a save, but hooks and validators do not run (passwords
     * are already hashed, and old documents must be kept as they are).
     */
    static async replaceAll(list: Record<string, any>[], conn: PoolConnection): Promise<number> {
      await run(conn, `DELETE FROM ${q(def.table)}`);
      for (const data of list) {
        const doc: any = new Doc(data);
        if (def.timestamps) {
          doc.createdAt ??= doc._id.getTimestamp();
          doc.updatedAt ??= doc.createdAt;
        }
        const cols = ['_id', ...allColumns.filter((c) => doc[c] !== undefined)];
        const values = cols.map((c) => (c === '_id' ? doc._id.toString() : toDb(fieldDefOf(Doc as any, c)!, doc[c])));
        await run(conn, `INSERT INTO ${q(def.table)} (${cols.map(q).join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`, values);
      }
      return list.length;
    }

    /** Data import, catch-up mode: inserts only documents whose _id is not stored yet. */
    static async insertMissing(list: Record<string, any>[], conn: PoolConnection): Promise<number> {
      let added = 0;
      for (const data of list) {
        const doc: any = new Doc(data);
        if (def.timestamps) {
          doc.createdAt ??= doc._id.getTimestamp();
          doc.updatedAt ??= doc.createdAt;
        }
        const cols = ['_id', ...allColumns.filter((c) => doc[c] !== undefined)];
        const values = cols.map((c) => (c === '_id' ? doc._id.toString() : toDb(fieldDefOf(Doc as any, c)!, doc[c])));
        const res = await run<ResultSetHeader>(
          conn,
          `INSERT IGNORE INTO ${q(def.table)} (${cols.map(q).join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
          values,
        );
        added += res.affectedRows;
      }
      return added;
    }

    /** Raw writes that skip timestamps (Mongoose's Model.collection). */
    static collection = {
      updateOne: async (filter: Record<string, any>, update: Record<string, any>) => {
        const res = await Doc._update(filter, update, { timestamps: false, raw: true });
        return { acknowledged: true, matchedCount: res.matched, modifiedCount: res.modified };
      },
    };

    /* ------------------------------------------------------------- schema */

    static createTableSql(): string[] {
      const cols = [`${q('_id')} CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL`];
      for (const name of fieldNames) cols.push(columnSql(name, def.fields[name]!));
      if (def.timestamps) {
        cols.push(`${q('createdAt')} DATETIME(3) NULL`, `${q('updatedAt')} DATETIME(3) NULL`);
      }
      cols.push(`PRIMARY KEY (${q('_id')})`);
      for (const name of fieldNames) {
        const f = def.fields[name]!;
        if (f.unique) cols.push(`UNIQUE KEY ${q(`uq_${name}`)} (${q(name)})`);
        else if (f.index) cols.push(`KEY ${q(`ix_${name}`)} (${q(name)})`);
      }
      for (const idx of def.indexes || []) {
        const name = `${idx.unique ? 'uq' : 'ix'}_${idx.columns.join('_')}`;
        cols.push(`${idx.unique ? 'UNIQUE KEY' : 'KEY'} ${q(name)} (${idx.columns.map(q).join(', ')})`);
      }
      return [
        `CREATE TABLE IF NOT EXISTS ${q(def.table)} (\n  ${cols.join(',\n  ')}\n) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin`,
      ];
    }

    /** Adds columns that a newer schema defines but an existing table lacks. */
    static async syncColumns(): Promise<void> {
      const rows = await run<RowDataPacket[]>(
        getPool(),
        'SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?',
        [def.table],
      );
      const have = new Set(rows.map((r) => String(r.name)));
      for (const name of fieldNames) {
        if (!have.has(name)) {
          await run(getPool(), `ALTER TABLE ${q(def.table)} ADD COLUMN ${columnSql(name, def.fields[name]!)}`);
        }
      }
    }
  }

  for (const [name, fn] of Object.entries(def.methods || {})) {
    Object.defineProperty(Doc.prototype, name, { value: fn, enumerable: false, writable: true });
  }
  for (const name of ['save', 'toObject', 'toJSON', 'populate', 'deleteOne', 'set', 'get', 'isModified', 'markModified', 'modifiedPaths', 'validate', 'validateSync']) {
    Object.defineProperty(Doc.prototype, name, { enumerable: false });
  }

  Object.defineProperty(Doc, 'name', { value: def.name });
  registry.set(def.name, Doc as unknown as ModelClass);
  return Doc as unknown as Model<D>;
};

/** Plain-object copy of a document (what .lean() returns). */
const leanCopy = (doc: any): Record<string, any> => {
  const out: Record<string, any> = { _id: doc._id };
  for (const key of Object.keys(doc)) {
    const v = doc[key];
    if (v === undefined) continue;
    out[key] = v && typeof v === 'object' && typeof v.toObject === 'function' ? v.toObject() : clone(v);
  }
  out.__v = 0;
  return out;
};

/* ------------------------------------------------------------ update ops */

const IMMUTABLE = new Set(['_id', '__v', 'createdAt', 'updatedAt', 'id']);

const normalizeUpdate = (update: Record<string, any>): Record<string, Record<string, any>> => {
  const ops: Record<string, Record<string, any>> = {};
  const plain: Record<string, any> = {};
  for (const [k, v] of Object.entries(update || {})) {
    if (k.startsWith('$')) ops[k] = { ...(ops[k] || {}), ...(v as object) };
    else plain[k] = v;
  }
  if (Object.keys(plain).length) ops.$set = { ...plain, ...(ops.$set || {}) };
  for (const op of Object.keys(ops)) {
    if (!['$set', '$unset', '$inc', '$push', '$pull', '$addToSet', '$setOnInsert'].includes(op)) {
      throw new Error(`Unsupported update operator ${op}`);
    }
  }
  return ops;
};

const applyOps = (
  Model: ModelClass,
  doc: any,
  ops: Record<string, Record<string, any>>,
  inserting: boolean,
  raw = false,
): void => {
  const fieldFor = (path: string): FieldDef | undefined => Model.def.fields[path.split('.')[0]!];
  const setPath = (path: string, value: unknown) => {
    const [top, ...rest] = path.split('.');
    // Raw collection writes may set timestamps directly (used to back-date admin reviews).
    if (raw && Model.def.timestamps && rest.length === 0 && (top === 'createdAt' || top === 'updatedAt')) {
      doc[top] = castScalar('date', value, top);
      return;
    }
    const def = fieldFor(path);
    if (!def || IMMUTABLE.has(top!)) return; // unknown keys are dropped (strict schema)
    if (rest.length === 0) {
      if (value === undefined) delete doc[top!];
      else doc[top!] = castField(def, value, top!);
      return;
    }
    if (def.type === 'object' || def.type === 'mixed') {
      const target = isPlainObject(doc[top!]) ? clone(doc[top!]) : {};
      let cursor: any = target;
      for (let i = 0; i < rest.length - 1; i += 1) {
        cursor[rest[i]!] = isPlainObject(cursor[rest[i]!]) ? cursor[rest[i]!] : {};
        cursor = cursor[rest[i]!];
      }
      const leaf = rest[rest.length - 1]!;
      const subDef = def.fields?.[leaf];
      cursor[leaf] = subDef ? castField(subDef, value, path) : value;
      doc[top!] = target;
      return;
    }
    throw new Error(`Unsupported nested update path ${path}`);
  };

  // Like Mongoose, undefined values in $set are ignored.
  for (const [path, value] of Object.entries(ops.$set || {})) if (value !== undefined) setPath(path, value);
  if (inserting) {
    for (const [path, value] of Object.entries(ops.$setOnInsert || {})) if (value !== undefined) setPath(path, value);
  }
  for (const path of Object.keys(ops.$unset || {})) setPath(path, undefined);
  for (const [path, by] of Object.entries(ops.$inc || {})) {
    const def = fieldFor(path);
    if (!def || def.type !== 'number') throw new Error(`Cannot $inc non-number path ${path}`);
    const current = Number(doc[path] ?? 0);
    doc[path] = current + Number(by);
  }
  for (const [path, raw] of Object.entries(ops.$push || {})) {
    const def = fieldFor(path);
    if (!def || (def.type !== 'array' && def.type !== 'subdocs')) throw new Error(`Cannot $push to ${path}`);
    const list: unknown[] = Array.isArray(doc[path]) ? [...doc[path]] : [];
    const spec = isPlainObject(raw) && '$each' in raw ? raw : { $each: [raw] };
    const items = castField(def, spec.$each, path) as unknown[];
    list.push(...items);
    let next = list;
    if (typeof spec.$slice === 'number') {
      next = spec.$slice < 0 ? list.slice(spec.$slice) : list.slice(0, spec.$slice);
    }
    doc[path] = next;
  }
  for (const [path, raw] of Object.entries(ops.$addToSet || {})) {
    const def = fieldFor(path);
    if (!def || def.type !== 'array') throw new Error(`Cannot $addToSet to ${path}`);
    const list: unknown[] = Array.isArray(doc[path]) ? [...doc[path]] : [];
    const items = isPlainObject(raw) && '$each' in raw ? raw.$each : [raw];
    for (const item of castField(def, items, path) as unknown[]) {
      if (!list.some((x) => fingerprint(x) === fingerprint(item))) list.push(item);
    }
    doc[path] = list;
  }
  for (const [path, raw] of Object.entries(ops.$pull || {})) {
    const def = fieldFor(path);
    if (!def || def.type !== 'array') throw new Error(`Cannot $pull from ${path}`);
    const list: unknown[] = Array.isArray(doc[path]) ? doc[path] : [];
    const drop = isPlainObject(raw) && '$in' in raw ? (raw.$in as unknown[]) : [raw];
    doc[path] = list.filter((x) => !drop.some((d) => fingerprint(d) === fingerprint(x)));
  }
};

/* -------------------------------------------------------------- schema sync */

export const ensureTables = async (models: Array<Model<any>>): Promise<void> => {
  for (const m of models) {
    for (const sql of m.createTableSql()) await run(getPool(), sql);
    await m.syncColumns();
  }
};

export const registeredModels = (): ModelClass[] => [...registry.values()];
