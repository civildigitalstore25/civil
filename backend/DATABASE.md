# Database: MySQL (MariaDB)

The backend moved from MongoDB (Mongoose) to MySQL in December 2026.

* `src/db/odm.ts` is a small layer that keeps the Mongoose-style API the controllers use
  (`find`, `findOne`, `save`, `populate`, `findOneAndUpdate` with `$set` / `$inc` / `$push` ...),
  but stores the data in normal MySQL tables: one column per field, JSON columns for lists and
  nested objects, ids kept as the original 24-character ids.
* `src/models/*.ts` define the tables. Missing tables and columns are created on start-up.
* Updates lock the matching rows in a transaction, so conditional updates (payment Pending → Paid,
  coupon usage counts, view counters) stay atomic.

## Moving data from MongoDB

```
npm run build
node dist/scripts/importMongoExport.js <export-folder>              # dry run, checks only
node dist/scripts/importMongoExport.js <export-folder> --replace    # replace all tables
node dist/scripts/importMongoExport.js <export-folder> --add-missing # catch-up: add only new docs
```

`<export-folder>` holds one `<collection>.jsonl` file of canonical Extended JSON per collection.

## Tests

`scripts/odm-selftest.ts` checks the data layer against a scratch database:
`DATABASE_URL=mysql://... npx tsx scripts/odm-selftest.ts`

## Settings (`.env.local`)

Replace `MONGO_URI` with:

```
DATABASE_URL=mysql://civil:password@127.0.0.1:3306/civil
# optional
HOST=127.0.0.1
FRONTEND_INDEX_HTML=/var/www/civildigitalstore.com/index.html   # used for social share previews
```
