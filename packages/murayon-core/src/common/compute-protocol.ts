/** RPC contract between frontend and the backend compute monitor. */

export const COMPUTE_PATH = '/services/murayon/compute';
export const ComputeService = Symbol('ComputeService');

export interface GpuStat {
    name: string;
    util: number;       // percent
    memUsed: number;    // MiB
    memTotal: number;   // MiB
    temp?: number;      // °C
}

export interface ComputeSnapshot {
    time: number;
    host: string;
    platform: string;
    cpuModel: string;
    cores: number;
    cpu: number;          // percent, all cores, since previous sample
    memUsed: number;      // bytes
    memTotal: number;     // bytes
    load?: number[];      // 1/5/15 min, not available on Windows
    /** undefined = no GPU probe available (e.g. nvidia-smi not found). */
    gpus?: GpuStat[];
    gpuNote?: string;
}

export interface ComputeService {
    snapshot(): Promise<ComputeSnapshot>;
}

/** CPU usage percent between two cumulative os.cpus() time samples. */
export function cpuPercent(prev: { idle: number; total: number }, cur: { idle: number; total: number }): number {
    const total = cur.total - prev.total;
    const idle = cur.idle - prev.idle;
    if (total <= 0) { return 0; }
    return Math.min(100, Math.max(0, 100 * (1 - idle / total)));
}

/** Parses `nvidia-smi --query-gpu=name,utilization.gpu,memory.used,memory.total,temperature.gpu --format=csv,noheader,nounits`. */
export function parseNvidiaSmi(text: string): GpuStat[] {
    return text.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(line => {
        const [name, util, used, total, temp] = line.split(',').map(s => s.trim());
        const num = (s: string | undefined) => (s === undefined || s === '' || isNaN(Number(s)) ? undefined : Number(s));
        return {
            name,
            util: num(util) ?? 0,
            memUsed: num(used) ?? 0,
            memTotal: num(total) ?? 0,
            temp: num(temp)
        };
    });
}
