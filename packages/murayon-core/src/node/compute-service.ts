import { injectable } from '@theia/core/shared/inversify';
import { execFile } from 'child_process';
import * as os from 'os';
import { ComputeService, ComputeSnapshot, cpuPercent, GpuStat, parseNvidiaSmi } from '../common/compute-protocol.js';

const GPU_QUERY = ['--query-gpu=name,utilization.gpu,memory.used,memory.total,temperature.gpu', '--format=csv,noheader,nounits'];

/**
 * Reads real host metrics. GPU data comes from nvidia-smi when present; if it is
 * missing the snapshot says so instead of reporting zeros.
 */
@injectable()
export class ComputeServiceImpl implements ComputeService {
    private prev = this.cpuTimes();
    private gpuAvailable: boolean | undefined;

    async snapshot(): Promise<ComputeSnapshot> {
        const cur = this.cpuTimes();
        const cpu = cpuPercent(this.prev, cur);
        this.prev = cur;
        const cpus = os.cpus();
        const { gpus, note } = await this.gpu();
        return {
            time: Date.now(),
            host: os.hostname(),
            platform: `${os.type()} ${os.release()} (${os.arch()})`,
            cpuModel: cpus[0]?.model.trim() ?? 'unknown',
            cores: cpus.length,
            cpu,
            memUsed: os.totalmem() - os.freemem(),
            memTotal: os.totalmem(),
            load: process.platform === 'win32' ? undefined : os.loadavg(),
            gpus,
            gpuNote: note
        };
    }

    private cpuTimes(): { idle: number; total: number } {
        let idle = 0, total = 0;
        for (const c of os.cpus()) {
            const t = c.times;
            idle += t.idle;
            total += t.user + t.nice + t.sys + t.irq + t.idle;
        }
        return { idle, total };
    }

    private gpu(): Promise<{ gpus?: GpuStat[]; note?: string }> {
        if (this.gpuAvailable === false) {
            return Promise.resolve({ note: 'nvidia-smi not found; GPU monitoring unavailable' });
        }
        return new Promise(resolve => {
            execFile('nvidia-smi', GPU_QUERY, { timeout: 2000, windowsHide: true }, (err, stdout) => {
                if (err) {
                    // ENOENT => not installed; remember and stop probing. Other errors are retried.
                    if ((err as NodeJS.ErrnoException).code === 'ENOENT') { this.gpuAvailable = false; }
                    resolve({ note: `GPU probe failed: ${(err as NodeJS.ErrnoException).code ?? err.message}` });
                    return;
                }
                this.gpuAvailable = true;
                resolve({ gpus: parseNvidiaSmi(stdout) });
            });
        });
    }
}
