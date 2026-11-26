import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const KEY_FILE = path.join(DATA_DIR, '.vault.key');
const SECRETS_FILE = path.join(DATA_DIR, 'secrets.enc.json');

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function getMasterKey(): Buffer {
  ensureDataDir();
  if (process.env.COMMAND_OS_SECRET) {
    return crypto.createHash('sha256').update(process.env.COMMAND_OS_SECRET).digest();
  }
  if (fs.existsSync(KEY_FILE)) {
    const hex = fs.readFileSync(KEY_FILE, 'utf8').trim();
    if (hex.length === 64) {
      return Buffer.from(hex, 'hex');
    }
  }
  const key = crypto.randomBytes(32);
  fs.writeFileSync(KEY_FILE, key.toString('hex'), { mode: 0o600 });
  return key;
}

interface EncryptedEntry {
  iv: string;
  tag: string;
  data: string;
  hint: string;
  updatedAt: string;
}

function readSecretsMap(): Record<string, EncryptedEntry> {
  ensureDataDir();
  if (!fs.existsSync(SECRETS_FILE)) return {};
  try {
    return JSON.parse(fs.readFileSync(SECRETS_FILE, 'utf8'));
  } catch {
    return {};
  }
}

function writeSecretsMap(map: Record<string, EncryptedEntry>): void {
  ensureDataDir();
  const tmp = `${SECRETS_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(map, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, SECRETS_FILE);
}

export function saveSecret(integrationId: string, plaintext: string): string {
  const key = getMasterKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  const hint = plaintext.length > 4 ? `••••${plaintext.slice(-4)}` : '••••';

  const map = readSecretsMap();
  map[integrationId] = {
    iv: iv.toString('hex'),
    tag: tag.toString('hex'),
    data: encrypted.toString('hex'),
    hint,
    updatedAt: new Date().toISOString(),
  };
  writeSecretsMap(map);
  return hint;
}

export function getSecret(integrationId: string): string | null {
  const map = readSecretsMap();
  const entry = map[integrationId];
  if (!entry) return null;
  try {
    const key = getMasterKey();
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(entry.iv, 'hex')
    );
    decipher.setAuthTag(Buffer.from(entry.tag, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(entry.data, 'hex')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return null;
  }
}

export function deleteSecret(integrationId: string): void {
  const map = readSecretsMap();
  if (map[integrationId]) {
    delete map[integrationId];
    writeSecretsMap(map);
  }
}

export function hasStoredSecret(integrationId: string): { hasSecret: boolean; hint?: string } {
  const map = readSecretsMap();
  const entry = map[integrationId];
  if (!entry) return { hasSecret: false };
  return { hasSecret: true, hint: entry.hint };
}
