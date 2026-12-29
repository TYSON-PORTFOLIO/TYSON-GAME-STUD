# Backup and Restore Guide — DEVELOP WITH AMAN Business OS

## Creating Verified Backups
1. **Via Admin Control Panel:** Sign in as Business Owner/Admin, open `/admin` → **Staff, Security & Backups**, and click **Create & Verify Backup**.
   - This runs SQLite `VACUUM INTO` into `storage/backups/backup-<timestamp>.db`, immediately opens the snapshot read-only to verify `PRAGMA integrity_check` returns `ok`, and writes an AES-256-GCM encrypted copy (`*.db.enc`) using `BACKUP_ENCRYPTION_KEY`.
2. **Via CLI / Pre-Upgrade Checkpoint:**
   - Copy `./data/aman_business_os.db` and `./storage/private/` together to off-server encrypted storage.

## Restoring from Backup
1. Stop the running Node.js server process cleanly (`pm2 stop` or `Ctrl+C`).
2. Keep a safety copy of the current `./data/aman_business_os.db` before replacing it.
3. Replace `./data/aman_business_os.db` with the verified `.db` backup file (removing stale `-wal` / `-shm` sidecars from the broken DB).
4. Verify integrity before starting:
   ```bash
   node -e "const {DatabaseSync}=require('node:sqlite'); const db=new DatabaseSync('./data/aman_business_os.db'); console.log(db.prepare('PRAGMA integrity_check').get());"
   ```
5. Start the server (`npm start`) and check `GET /api/health`.
