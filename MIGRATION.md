# Vault migration

1. Open the updated studio in the same browser profile and origin as the previous installation. Close older tabs. Keep enough free space for a second copy of the library. Do not clear site data.
2. Declare DOB once and enter the current passphrase. Older passphrases shorter than 12 characters remain valid. The legacy verifier and original random salt are used before any data copy. A failed or underage attempt cannot complete migration.
3. Records move from `spicyforge-v1` to `anaaar-akhroot-v1`. Each encrypted row is read back before the migration flag is committed. The old database is scheduled for deletion only after success. A blocked deletion may wait for older tabs to close. Failed migrations can resume by unlocking again. Old prompt snippets are intentionally discarded and expired audit records are not imported. Existing assets remain accessible for playback and local edits. They are not trusted as synthetic references.
4. Check Gallery, Characters and saved providers. The vault opens with Zero-cost mode enabled. Existing Spicy preferences are retained. DOB is never stored.

## Transfer to a new domain or profile

While the old URL is available, choose Settings → Export encrypted vault. Save the .vault file securely. It includes credentials, encrypted media and private records. On the new domain, use Restore encrypted backup on the first screen before creating a new vault. Enter DOB and the existing passphrase. Unlock again after restore and verify your library before deleting any copy. Restore does not overwrite an existing vault. Large archives require memory and temporary storage. Do not accept untrusted backups. Losing the passphrase means losing access.
