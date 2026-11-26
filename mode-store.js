import { randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, mkdir, open, rename, unlink, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, resolve } from 'node:path';

export const modes = Object.freeze(['automatic', 'integrated', 'discrete']);
export const isMode = (value) => modes.includes(value);

export function isIntelMac(platform = process.platform, arch = process.arch) {
  return platform === 'darwin' && arch === 'x64';
}

/** Resolve the same plain-text handoff path as the external launcher. */
export function modePath(env = process.env, home = env.HOME || homedir()) {
  return resolve(env.DSH_HOME || resolve(home, '.dsh'), 'plugin-data', 'dsh-intel-mac-gpu-switch', 'mode');
}

export class InvalidModeFile extends Error {
  constructor() { super('Invalid saved GPU preference; save a mode again.'); }
}

/** Missing means Automatic; a present file must match the launcher’s format. */
export async function readMode(path) {
  let file;
  try {
    file = await open(path, constants.O_RDONLY | constants.O_NONBLOCK);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    try {
      await lstat(path);
    } catch (statError) {
      if (statError.code === 'ENOENT') return 'automatic';
      throw statError;
    }
    throw new InvalidModeFile();
  }
  try {
    if (!(await file.stat()).isFile()) throw new InvalidModeFile();
    const bytes = Buffer.alloc(12);
    let offset = 0;
    while (offset < bytes.length) {
      const { bytesRead } = await file.read(bytes, offset, bytes.length - offset, null);
      if (bytesRead === 0) break;
      offset += bytesRead;
    }
    if (offset === bytes.length) throw new InvalidModeFile();
    const text = bytes.toString('utf8', 0, offset);
    const mode = text.endsWith('\n') ? text.slice(0, -1) : text;
    if (!isMode(mode)) throw new InvalidModeFile();
    return mode;
  } finally {
    await file.close();
  }
}

/** Atomically replace the handoff file; never call a launcher or set OS policy. */
export async function writeMode(path, mode) {
  if (!isMode(mode)) throw new TypeError('Invalid GPU preference');
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  const temp = `${path}.${randomUUID()}.tmp`;
  try {
    await writeFile(temp, `${mode}\n`, { flag: 'wx', mode: 0o600 });
    await rename(temp, path);
  } catch (error) {
    await unlink(temp).catch(() => { /* Preserve the original write error. */ });
    throw error;
  }
  return mode;
}
