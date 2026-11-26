import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { isIntelMac } from './mode-store.js';

const run = promisify(execFile);
const limits = { encoding: 'utf8', timeout: 2000, maxBuffer: 64 * 1024, env: { LC_ALL: 'C' } };

/** Read-only hardware check matching the launcher’s native Intel and gpuswitch checks. */
export async function supportsGpuSwitch({ platform, arch, command = run } = {}) {
  if (!isIntelMac(platform, arch)) return false;
  const sysctl = async (key) => {
    try {
      return (await command('/usr/sbin/sysctl', ['-n', key], limits)).stdout.trim();
    } catch (error) {
      // These optional keys can be absent on Intel macOS.
      if (error.code === 1 && /unknown oid/i.test(String(error.stderr))) return '0';
      throw error;
    }
  };
  try {
    if (await sysctl('hw.optional.arm64') !== '0' || await sysctl('sysctl.proc_translated') !== '0') return false;
    const { stdout } = await command('/usr/bin/pmset', ['-g', 'custom'], limits);
    return /^[\t ]*gpuswitch(?:[\t ]|$)/m.test(stdout);
  } catch {
    return false;
  }
}
