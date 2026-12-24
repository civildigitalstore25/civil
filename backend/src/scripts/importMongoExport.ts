/**
 * One-time move of the MongoDB data into MySQL.
 *
 * Reads a folder of Extended JSON files (one document per line, <collection>.jsonl) as written by
 * the backup tool, and REPLACES the contents of the MySQL tables with it, in one transaction.
 *
 *   node dist/scripts/importMongoExport.js <export-folder>            # dry run: counts + checks only
 *   node dist/scripts/importMongoExport.js <export-folder> --replace  # wipe the tables and import
 *   node dist/scripts/importMongoExport.js <export-folder> --add-missing
 *       # catch-up after the switch: only adds documents (orders, users...) that MySQL does not have
 *
 * Only run --replace before the site switches to MySQL: afterwards MySQL holds the live data.
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { config } from '../config/index.js';
import { ALL_MODELS } from '../config/db.js';
import { connect, disconnect, ensureTables, getPool, type Model } from '../db/odm.js';

const [folder, flag] = process.argv.slice(2);
if (!folder || !fs.existsSync(folder)) {
  console.error('Usage: importMongoExport <export-folder> [--replace]');
  process.exit(1);
}
const replace = flag === '--replace';
const addMissing = flag === '--add-missing';

/** Canonical Extended JSON → plain JS values (ObjectId as hex string, dates as Date). */
const revive = (value: any): any => {
  if (Array.isArray(value)) return value.map(revive);
  if (!value || typeof value !== 'object') return value;
  const keys = Object.keys(value);
  if (keys.length === 1) {
    const [k] = keys as [string];
    const v = value[k];
    switch (k) {
      case '$oid':
        return String(v);
      case '$date':
        if (typeof v === 'object' && v && '$numberLong' in v) return new Date(Number(v.$numberLong));
        return new Date(v);
      case '$numberInt':
      case '$numberLong':
      case '$numberDouble':
      case '$numberDecimal':
        return Number(v);
      case '$undefined':
        return undefined;
      case '$regularExpression':
        return new RegExp(v.pattern, v.options);
      case '$timestamp':
        return new Date(v.t * 1000);
      case '$binary':
        return Buffer.from(v.base64, 'base64').toString('base64');
      default:
        break;
    }
  }
  const out: Record<string, any> = {};
  for (const key of keys) out[key] = revive(value[key]);
  return out;
};

const collectionFor = (m: Model<any>): string => `${m.modelName.toLowerCase()}s`;

const readJsonl = async (file: string): Promise<Record<string, any>[]> => {
  const docs: Record<string, any>[] = [];
  const rl = readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity });
  for await (const line of rl) {
    if (line.trim()) docs.push(revive(JSON.parse(line)));
  }
  return docs;
};

await connect(config.databaseUrl);
await ensureTables(ALL_MODELS);

const plan: { model: Model<any>; docs: Record<string, any>[] }[] = [];
const known = new Set(ALL_MODELS.map(collectionFor));
for (const file of fs.readdirSync(folder).filter((f) => f.endsWith('.jsonl'))) {
  const name = file.replace(/\.jsonl$/, '');
  if (!known.has(name)) console.log(`! collection "${name}" has no table here: skipped`);
}

let problems = 0;
for (const model of ALL_MODELS) {
  const file = path.join(folder, `${collectionFor(model)}.jsonl`);
  const docs = fs.existsSync(file) ? await readJsonl(file) : [];
  // Fields the old documents have that the schema does not (they were never visible through Mongoose).
  const fields = new Set([...Object.keys(model.def.fields), '_id', '__v', 'createdAt', 'updatedAt']);
  const extra = new Map<string, number>();
  for (const doc of docs) for (const key of Object.keys(doc)) if (!fields.has(key)) extra.set(key, (extra.get(key) ?? 0) + 1);
  // Long values in indexed text columns (VARCHAR(512)) would be rejected.
  for (const [name, def] of Object.entries(model.def.fields)) {
    if (def.type !== 'string' || !(def.unique || def.index)) continue;
    for (const doc of docs) {
      if (typeof doc[name] === 'string' && doc[name].length > 512) {
        problems++;
        console.log(`! ${collectionFor(model)} ${doc._id}: ${name} longer than 512 characters`);
      }
    }
  }
  // Every document must cast cleanly.
  for (const doc of docs) {
    try {
      new (model as any)(doc);
    } catch (error) {
      problems++;
      console.log(`! ${collectionFor(model)} ${doc._id}: ${(error as Error).message}`);
    }
  }
  console.log(
    `${collectionFor(model).padEnd(10)} ${String(docs.length).padStart(6)} docs` +
      (extra.size ? `   (fields not in schema, dropped: ${[...extra].map(([k, n]) => `${k}×${n}`).join(', ')})` : ''),
  );
  plan.push({ model, docs });
}

if (problems > 0) {
  console.log(`\n${problems} problem(s) found. Nothing was written.`);
  await disconnect();
  process.exit(1);
}

if (!replace && !addMissing) {
  console.log('\nDry run OK. Run again with --replace to import.');
  await disconnect();
  process.exit(0);
}

const conn = await getPool().getConnection();
try {
  await conn.beginTransaction();
  for (const { model, docs } of plan) {
    if (replace) await model.replaceAll(docs, conn);
    else console.log(`${model.def.table.padEnd(10)} added ${await model.insertMissing(docs, conn)}`);
  }
  await conn.commit();
} catch (error) {
  await conn.rollback();
  console.error('Import failed, nothing changed:', error);
  process.exit(1);
} finally {
  conn.release();
}

for (const { model, docs } of replace ? plan : []) {
  const count = await model.countDocuments();
  if (count !== docs.length) {
    console.error(`Count mismatch in ${model.def.table}: ${count} rows, ${docs.length} docs`);
    process.exit(1);
  }
}
console.log('\nIMPORT_OK');
await disconnect();
