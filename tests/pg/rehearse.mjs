import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {validateNewBackup} from '../../server/backup-core.js';
const db=new PGlite('memory://');
try {
 for (const path of ['tests/pg/fixture.sql','db/feedback_compare_write.sql','db/feedback_backup_extended.sql','tests/pg/check.sql']) {
  const sql=readFileSync(path,'utf8');
  console.log('QA executing',path);
  await db.exec(path==='tests/pg/fixture.sql'?sql.replace("current_database() <> 'santhai_ephemeral_qa'","false"):sql);
  console.log('QA passed',path);
 }
 const data=(await db.query('select doc from saved')).rows[0].doc;
 const counts=validateNewBackup(data,true);
 console.log('QA manifest',Object.keys(counts).length,counts.audit_hygiene,counts.audit_bulk_requests);
} catch(err) {
 console.error('QA failed',err.code,err.message,err.where);
 process.exitCode=1;
} finally {await db.close()}
