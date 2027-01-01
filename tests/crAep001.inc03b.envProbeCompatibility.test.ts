/**
 * ARFF CORE — CR-AEP-001 Increment 03B
 * Companion Environment Probe Compatibility Tests (ENV-001..ENV-012)
 *
 * Covers: absent, read-only (v1/hybrid), delegated (unverified fail-closed & verified),
 * unknown/error states, path-traversal guard, attestation-spoof immunity, and live host probe.
 * Does NOT modify frozen tests (ISO-026 / ISO-027 remain strictly intact).
 * Zero New Dependencies · USD 0 · Non-Production Synthetic Only.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  assessCgroupCapabilities,
  probeRuntimeIsolationCapabilities,
  type CgroupProbeFs,
} from '../server/services/parserIsolationService.ts';

function makeErrno(code: string): Error & { code: string } {
  const err = new Error(`Simulated filesystem error: ${code}`) as Error & { code: string };
  err.code = code;
  return err;
}

interface MockFsSpec {
  readonly dirs?: Readonly<Record<string, readonly string[] | Error>>;
  readonly files?: Readonly<Record<string, string | Error>>;
  readonly writable?: Readonly<Record<string, boolean | Error>>;
  readonly existsOverrides?: Readonly<Record<string, boolean | Error>>;
}

function createMockFs(spec: MockFsSpec): CgroupProbeFs {
  const dirs = spec.dirs ?? {};
  const files = spec.files ?? {};
  const writable = spec.writable ?? {};
  const existsOverrides = spec.existsOverrides ?? {};

  return {
    readdirSync(target: string): string[] {
      const entry = dirs[target];
      if (entry instanceof Error) throw entry;
      if (!entry) throw makeErrno('ENOENT');
      return [...entry];
    },
    existsSync(target: string): boolean {
      const ov = existsOverrides[target];
      if (ov instanceof Error) throw ov;
      if (typeof ov === 'boolean') return ov;
      return target in dirs || target in files;
    },
    accessSync(target: string): void {
      const perm = writable[target];
      if (perm instanceof Error) throw perm;
      if (perm === true) return;
      if (perm === false) throw makeErrno('EACCES');
      if (target in dirs || target in files) throw makeErrno('EACCES');
      throw makeErrno('ENOENT');
    },
    readFileSync(target: string): string {
      const content = files[target];
      if (content instanceof Error) throw content;
      if (typeof content !== 'string') throw makeErrno('ENOENT');
      return content;
    },
  };
}

describe('CR-AEP-001 Increment 03B — Environment Probe Compatibility (ENV-001..ENV-012)', () => {
  it('ENV-001 [absent]: returns NONE/ABSENT/UNSUPPORTED when /sys/fs/cgroup does not exist (ENOENT)', () => {
    const res = assessCgroupCapabilities({
      fsAdapter: createMockFs({
        dirs: { '/sys/fs/cgroup': makeErrno('ENOENT') },
      }),
    });

    assert.equal(res.mountPresent, false);
    assert.equal(res.layout, 'NONE');
    assert.equal(res.failClosed, true);
    assert.equal(res.errorCode, 'ENOENT');
    for (const r of [res.cpu, res.memory]) {
      assert.equal(r.controllerAvailable, false);
      assert.equal(r.permission, 'ABSENT');
      assert.equal(r.delegation, 'ABSENT');
      assert.equal(r.enforcement, 'UNSUPPORTED');
      assert.equal(r.enforcementVerified, false);
      assert.equal(r.capabilityStatus, 'UNSUPPORTED');
    }
  });

  it('ENV-002 [absent]: returns NONE/ABSENT/UNSUPPORTED when /sys/fs/cgroup is empty (gVisor legacy layout)', () => {
    const res = assessCgroupCapabilities({
      fsAdapter: createMockFs({
        dirs: { '/sys/fs/cgroup': [] },
      }),
    });

    assert.equal(res.mountPresent, false);
    assert.equal(res.layout, 'NONE');
    assert.equal(res.failClosed, true);
    assert.equal(res.cpu.permission, 'ABSENT');
    assert.equal(res.memory.permission, 'ABSENT');
    assert.equal(res.cpu.capabilityStatus, 'UNSUPPORTED');
    assert.equal(res.memory.capabilityStatus, 'UNSUPPORTED');
  });

  it('ENV-003 [read-only]: detects hybrid v1+v2 read-only container limits (Linux 6.18.62 profile) as BLOCKED/UNSUPPORTED', () => {
    const res = assessCgroupCapabilities({
      fsAdapter: createMockFs({
        dirs: {
          '/sys/fs/cgroup': ['blkio', 'cpu,cpuacct', 'memory', 'pids', 'unified'],
          '/sys/fs/cgroup/cpu,cpuacct': ['cpu.cfs_quota_us', 'cpu.cfs_period_us'],
          '/sys/fs/cgroup/memory': ['memory.limit_in_bytes'],
          '/sys/fs/cgroup/unified': ['cgroup.controllers', 'cgroup.subtree_control'],
        },
        files: {
          '/proc/self/cgroup': '6:memory:/\n2:cpu,cpuacct:/\n0::/\n',
          '/sys/fs/cgroup/unified/cgroup.controllers': 'hugetlb\n',
          '/sys/fs/cgroup/unified/cgroup.subtree_control': '',
          '/sys/fs/cgroup/cpu,cpuacct/cpu.cfs_quota_us': '161300\n',
          '/sys/fs/cgroup/memory/memory.limit_in_bytes': '4294967296\n',
        },
        writable: {
          '/sys/fs/cgroup': true,
          '/sys/fs/cgroup/cpu,cpuacct': false,
          '/sys/fs/cgroup/cpu,cpuacct/cpu.cfs_quota_us': false,
          '/sys/fs/cgroup/memory': false,
          '/sys/fs/cgroup/memory/memory.limit_in_bytes': false,
          '/sys/fs/cgroup/unified': false,
        },
      }),
    });

    assert.equal(res.mountPresent, true);
    assert.equal(res.layout, 'HYBRID');
    assert.equal(res.failClosed, true);
    assert.equal(res.cpu.controllerAvailable, true);
    assert.equal(res.cpu.controlFile, '/sys/fs/cgroup/cpu,cpuacct/cpu.cfs_quota_us');
    assert.equal(res.cpu.permission, 'READ_ONLY');
    assert.equal(res.cpu.delegation, 'NOT_DELEGATED');
    assert.equal(res.cpu.enforcement, 'BLOCKED');
    assert.equal(res.cpu.enforcementVerified, false);
    assert.equal(res.cpu.capabilityStatus, 'UNSUPPORTED');
    assert.equal(res.memory.controllerAvailable, true);
    assert.equal(res.memory.controlFile, '/sys/fs/cgroup/memory/memory.limit_in_bytes');
    assert.equal(res.memory.permission, 'READ_ONLY');
    assert.equal(res.memory.delegation, 'NOT_DELEGATED');
    assert.equal(res.memory.enforcement, 'BLOCKED');
    assert.equal(res.memory.enforcementVerified, false);
    assert.equal(res.memory.capabilityStatus, 'UNSUPPORTED');
  });

  it('ENV-004 [read-only]: detects cgroup v2 present but read-only (no delegation) as BLOCKED/UNSUPPORTED', () => {
    const res = assessCgroupCapabilities({
      fsAdapter: createMockFs({
        dirs: {
          '/sys/fs/cgroup': ['cgroup.controllers', 'cgroup.subtree_control', 'cpu.max', 'memory.max'],
        },
        files: {
          '/proc/self/cgroup': '0::/\n',
          '/sys/fs/cgroup/cgroup.controllers': 'cpu memory pids\n',
          '/sys/fs/cgroup/cgroup.subtree_control': 'cpu memory\n',
          '/sys/fs/cgroup/cpu.max': '200000 100000\n',
          '/sys/fs/cgroup/memory.max': '4294967296\n',
        },
        writable: {
          '/sys/fs/cgroup': false,
          '/sys/fs/cgroup/cgroup.subtree_control': false,
          '/sys/fs/cgroup/cpu.max': false,
          '/sys/fs/cgroup/memory.max': false,
        },
      }),
    });

    assert.equal(res.mountPresent, true);
    assert.equal(res.layout, 'V2');
    assert.equal(res.failClosed, true);
    assert.equal(res.cpu.controllerAvailable, true);
    assert.equal(res.cpu.permission, 'READ_ONLY');
    assert.equal(res.cpu.delegation, 'NOT_DELEGATED');
    assert.equal(res.cpu.enforcement, 'BLOCKED');
    assert.equal(res.cpu.capabilityStatus, 'UNSUPPORTED');
    assert.equal(res.memory.permission, 'READ_ONLY');
    assert.equal(res.memory.delegation, 'NOT_DELEGATED');
    assert.equal(res.memory.enforcement, 'BLOCKED');
    assert.equal(res.memory.capabilityStatus, 'UNSUPPORTED');
  });

  it('ENV-005 [read-only]: detects writable cgroup v2 dir without subtree delegation as NOT_DELEGATED/BLOCKED', () => {
    const res = assessCgroupCapabilities({
      fsAdapter: createMockFs({
        dirs: {
          '/sys/fs/cgroup': ['cgroup.controllers', 'cgroup.subtree_control'],
        },
        files: {
          '/proc/self/cgroup': '0::/\n',
          '/sys/fs/cgroup/cgroup.controllers': 'cpu memory\n',
          '/sys/fs/cgroup/cgroup.subtree_control': '\n',
        },
        writable: {
          '/sys/fs/cgroup': true,
          '/sys/fs/cgroup/cgroup.subtree_control': false,
        },
      }),
    });

    assert.equal(res.layout, 'V2');
    assert.equal(res.cpu.permission, 'WRITABLE');
    assert.equal(res.cpu.delegation, 'NOT_DELEGATED');
    assert.equal(res.cpu.enforcement, 'BLOCKED');
    assert.equal(res.cpu.capabilityStatus, 'UNSUPPORTED');
    assert.equal(res.memory.delegation, 'NOT_DELEGATED');
    assert.equal(res.memory.enforcement, 'BLOCKED');
    assert.equal(res.memory.capabilityStatus, 'UNSUPPORTED');
  });

  it('ENV-006 [delegated-unverified]: fails closed to UNVERIFIED/UNSUPPORTED when delegated cgroup v2 lacks enforcement verification', () => {
    const res = assessCgroupCapabilities({
      fsAdapter: createMockFs({
        dirs: {
          '/sys/fs/cgroup': ['cgroup.controllers', 'cgroup.subtree_control', 'app.slice'],
          '/sys/fs/cgroup/app.slice': ['cgroup.subtree_control', 'cpu.max', 'memory.max'],
        },
        files: {
          '/proc/self/cgroup': '0::/app.slice\n',
          '/sys/fs/cgroup/cgroup.controllers': 'cpu memory pids\n',
          '/sys/fs/cgroup/app.slice/cgroup.subtree_control': 'cpu memory\n',
          '/sys/fs/cgroup/app.slice/cpu.max': '100000 100000\n',
          '/sys/fs/cgroup/app.slice/memory.max': '536870912\n',
        },
        writable: {
          '/sys/fs/cgroup/app.slice': true,
          '/sys/fs/cgroup/app.slice/cgroup.subtree_control': true,
          '/sys/fs/cgroup/app.slice/cpu.max': true,
          '/sys/fs/cgroup/app.slice/memory.max': true,
        },
      }),
    });

    assert.equal(res.mountPresent, true);
    assert.equal(res.layout, 'V2');
    assert.equal(res.failClosed, true);
    assert.equal(res.cpu.controlFile, '/sys/fs/cgroup/app.slice/cpu.max');
    assert.equal(res.cpu.permission, 'WRITABLE');
    assert.equal(res.cpu.delegation, 'DELEGATED');
    assert.equal(res.cpu.enforcement, 'UNVERIFIED');
    assert.equal(res.cpu.enforcementVerified, false);
    assert.equal(res.cpu.capabilityStatus, 'UNSUPPORTED');
    assert.equal(res.memory.controlFile, '/sys/fs/cgroup/app.slice/memory.max');
    assert.equal(res.memory.permission, 'WRITABLE');
    assert.equal(res.memory.delegation, 'DELEGATED');
    assert.equal(res.memory.enforcement, 'UNVERIFIED');
    assert.equal(res.memory.capabilityStatus, 'UNSUPPORTED');
  });

  it('ENV-007 [delegated-verified]: returns SUPPORTED only when delegated, writable, AND explicitly enforcement-verified', () => {
    const res = assessCgroupCapabilities({
      fsAdapter: createMockFs({
        dirs: {
          '/sys/fs/cgroup': ['cgroup.controllers', 'cgroup.subtree_control', 'parser.slice'],
          '/sys/fs/cgroup/parser.slice': ['cgroup.subtree_control', 'cpu.max', 'memory.max'],
        },
        files: {
          '/proc/self/cgroup': '0::/parser.slice\n',
          '/sys/fs/cgroup/cgroup.controllers': 'cpu memory\n',
          '/sys/fs/cgroup/parser.slice/cgroup.subtree_control': 'cpu memory\n',
          '/sys/fs/cgroup/parser.slice/cpu.max': '100000 100000\n',
          '/sys/fs/cgroup/parser.slice/memory.max': '536870912\n',
        },
        writable: {
          '/sys/fs/cgroup/parser.slice': true,
          '/sys/fs/cgroup/parser.slice/cgroup.subtree_control': true,
          '/sys/fs/cgroup/parser.slice/cpu.max': true,
          '/sys/fs/cgroup/parser.slice/memory.max': true,
        },
      }),
      verifiedEnforcement: { cpu: true, memory: true },
    });

    assert.equal(res.failClosed, false);
    assert.equal(res.cpu.delegation, 'DELEGATED');
    assert.equal(res.cpu.enforcement, 'VERIFIED');
    assert.equal(res.cpu.enforcementVerified, true);
    assert.equal(res.cpu.capabilityStatus, 'SUPPORTED');
    assert.equal(res.memory.delegation, 'DELEGATED');
    assert.equal(res.memory.enforcement, 'VERIFIED');
    assert.equal(res.memory.enforcementVerified, true);
    assert.equal(res.memory.capabilityStatus, 'SUPPORTED');
  });

  it('ENV-008 [delegated-v1]: handles delegated cgroup v1 fail-closed when unverified and verifies only on attestation', () => {
    const fsAdapter = createMockFs({
      dirs: {
        '/sys/fs/cgroup': ['cpu,cpuacct', 'memory'],
        '/sys/fs/cgroup/cpu,cpuacct': ['cpu.cfs_quota_us'],
        '/sys/fs/cgroup/memory': ['memory.limit_in_bytes'],
      },
      files: {
        '/proc/self/cgroup': '2:cpu,cpuacct:/\n6:memory:/\n',
        '/sys/fs/cgroup/cpu,cpuacct/cpu.cfs_quota_us': '100000\n',
        '/sys/fs/cgroup/memory/memory.limit_in_bytes': '536870912\n',
      },
      writable: {
        '/sys/fs/cgroup/cpu,cpuacct': true,
        '/sys/fs/cgroup/cpu,cpuacct/cpu.cfs_quota_us': true,
        '/sys/fs/cgroup/memory': true,
        '/sys/fs/cgroup/memory/memory.limit_in_bytes': true,
      },
    });

    const unverified = assessCgroupCapabilities({ fsAdapter });
    assert.equal(unverified.layout, 'V1');
    assert.equal(unverified.failClosed, true);
    assert.equal(unverified.cpu.delegation, 'DELEGATED');
    assert.equal(unverified.cpu.enforcement, 'UNVERIFIED');
    assert.equal(unverified.cpu.capabilityStatus, 'UNSUPPORTED');
    assert.equal(unverified.memory.delegation, 'DELEGATED');
    assert.equal(unverified.memory.enforcement, 'UNVERIFIED');
    assert.equal(unverified.memory.capabilityStatus, 'UNSUPPORTED');

    const cpuOnly = assessCgroupCapabilities({
      fsAdapter,
      verifiedEnforcement: { cpu: true },
    });
    assert.equal(cpuOnly.cpu.capabilityStatus, 'SUPPORTED');
    assert.equal(cpuOnly.memory.capabilityStatus, 'UNSUPPORTED');
    assert.equal(cpuOnly.failClosed, true);
  });

  it('ENV-009 [attestation-spoof-guard]: ignores verifiedEnforcement=true on absent, read-only, or unknown hosts', () => {
    const readOnly = assessCgroupCapabilities({
      fsAdapter: createMockFs({
        dirs: {
          '/sys/fs/cgroup': ['cpu', 'memory'],
          '/sys/fs/cgroup/cpu': ['cpu.cfs_quota_us'],
          '/sys/fs/cgroup/memory': ['memory.limit_in_bytes'],
        },
        writable: {
          '/sys/fs/cgroup/cpu': false,
          '/sys/fs/cgroup/cpu/cpu.cfs_quota_us': false,
          '/sys/fs/cgroup/memory': false,
          '/sys/fs/cgroup/memory/memory.limit_in_bytes': false,
        },
      }),
      verifiedEnforcement: { cpu: true, memory: true },
    });

    assert.equal(readOnly.cpu.enforcement, 'BLOCKED');
    assert.equal(readOnly.cpu.capabilityStatus, 'UNSUPPORTED');
    assert.equal(readOnly.memory.enforcement, 'BLOCKED');
    assert.equal(readOnly.memory.capabilityStatus, 'UNSUPPORTED');
    assert.equal(readOnly.failClosed, true);
  });

  it('ENV-010 [unknown]: fails closed to UNKNOWN/UNVERIFIED/UNSUPPORTED on root EACCES, EIO, or unrecognized entries', () => {
    const deniedRoot = assessCgroupCapabilities({
      fsAdapter: createMockFs({
        dirs: { '/sys/fs/cgroup': makeErrno('EACCES') },
      }),
      verifiedEnforcement: { cpu: true, memory: true },
    });
    assert.equal(deniedRoot.mountPresent, false);
    assert.equal(deniedRoot.layout, 'UNKNOWN');
    assert.equal(deniedRoot.errorCode, 'EACCES');
    assert.equal(deniedRoot.cpu.permission, 'UNKNOWN');
    assert.equal(deniedRoot.cpu.delegation, 'UNKNOWN');
    assert.equal(deniedRoot.cpu.enforcement, 'UNVERIFIED');
    assert.equal(deniedRoot.cpu.capabilityStatus, 'UNSUPPORTED');
    assert.equal(deniedRoot.failClosed, true);

    const weirdEntries = assessCgroupCapabilities({
      fsAdapter: createMockFs({
        dirs: { '/sys/fs/cgroup': ['custom_placeholder', 'unknown_fs'] },
      }),
    });
    assert.equal(weirdEntries.mountPresent, true);
    assert.equal(weirdEntries.layout, 'UNKNOWN');
    assert.equal(weirdEntries.cpu.permission, 'UNKNOWN');
    assert.equal(weirdEntries.memory.delegation, 'UNKNOWN');
    assert.equal(weirdEntries.cpu.capabilityStatus, 'UNSUPPORTED');
    assert.equal(weirdEntries.memory.capabilityStatus, 'UNSUPPORTED');
    assert.equal(weirdEntries.failClosed, true);

    const ioPermErr = assessCgroupCapabilities({
      fsAdapter: createMockFs({
        dirs: {
          '/sys/fs/cgroup': ['memory'],
          '/sys/fs/cgroup/memory': ['memory.limit_in_bytes'],
        },
        writable: {
          '/sys/fs/cgroup/memory': makeErrno('EIO'),
          '/sys/fs/cgroup/memory/memory.limit_in_bytes': makeErrno('EIO'),
        },
      }),
    });
    assert.equal(ioPermErr.layout, 'V1');
    assert.equal(ioPermErr.memory.permission, 'UNKNOWN');
    assert.equal(ioPermErr.memory.delegation, 'UNKNOWN');
    assert.equal(ioPermErr.memory.enforcement, 'UNVERIFIED');
    assert.equal(ioPermErr.memory.capabilityStatus, 'UNSUPPORTED');
    assert.equal(ioPermErr.failClosed, true);
  });

  it('ENV-011 [traversal-guard]: ignores ../ traversal in /proc/self/cgroup and stays confined to cgroupRoot', () => {
    const res = assessCgroupCapabilities({
      fsAdapter: createMockFs({
        dirs: {
          '/sys/fs/cgroup': ['cgroup.controllers', 'cgroup.subtree_control'],
          '/etc': ['passwd'],
        },
        files: {
          '/proc/self/cgroup': '0::/../../etc\n',
          '/sys/fs/cgroup/cgroup.controllers': 'cpu memory\n',
          '/sys/fs/cgroup/cgroup.subtree_control': '\n',
        },
        writable: {
          '/sys/fs/cgroup': false,
          '/sys/fs/cgroup/cgroup.subtree_control': false,
          '/etc': true,
        },
      }),
    });

    assert.equal(res.cpu.controlFile, '/sys/fs/cgroup/cpu.max');
    assert.equal(res.cpu.permission, 'READ_ONLY');
    assert.equal(res.cpu.capabilityStatus, 'UNSUPPORTED');
  });

  it('ENV-012 [live-host]: accurately classifies current runtime host and keeps productionSandboxReady=false', () => {
    const assessment = assessCgroupCapabilities();
    const caps = probeRuntimeIsolationCapabilities();

    assert.equal(assessment.failClosed, true);
    assert.equal(assessment.cpu.enforcementVerified, false);
    assert.equal(assessment.memory.enforcementVerified, false);
    assert.equal(assessment.cpu.capabilityStatus, 'UNSUPPORTED');
    assert.equal(assessment.memory.capabilityStatus, 'UNSUPPORTED');
    assert.equal(caps.osCgroupCpuQuota, 'UNSUPPORTED');
    assert.equal(caps.osCgroupMemoryLimit, 'UNSUPPORTED');
    assert.equal(caps.productionSandboxReady, false);

    if (assessment.mountPresent && assessment.layout !== 'UNKNOWN') {
      assert.equal(assessment.cpu.permission, 'READ_ONLY');
      assert.equal(assessment.cpu.delegation, 'NOT_DELEGATED');
      assert.equal(assessment.cpu.enforcement, 'BLOCKED');
      assert.equal(assessment.memory.permission, 'READ_ONLY');
      assert.equal(assessment.memory.delegation, 'NOT_DELEGATED');
      assert.equal(assessment.memory.enforcement, 'BLOCKED');
    }
  });
});
