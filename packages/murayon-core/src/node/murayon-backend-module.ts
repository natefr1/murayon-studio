import { ConnectionHandler, RpcConnectionHandler } from '@theia/core/lib/common/messaging';
import { ContainerModule } from '@theia/core/shared/inversify';
import { COMPUTE_PATH, ComputeService } from '../common/compute-protocol.js';
import { SCAN_PATH, ScanService } from '../common/scan-protocol.js';
import { ComputeServiceImpl } from './compute-service.js';
import { ScanServiceImpl } from './scan-service.js';

export default new ContainerModule(bind => {
    bind(ComputeServiceImpl).toSelf().inSingletonScope();
    bind(ComputeService).toService(ComputeServiceImpl);
    bind(ConnectionHandler).toDynamicValue(ctx =>
        new RpcConnectionHandler(COMPUTE_PATH, () => ctx.container.get(ComputeService))
    ).inSingletonScope();

    bind(ScanServiceImpl).toSelf().inSingletonScope();
    bind(ScanService).toService(ScanServiceImpl);
    bind(ConnectionHandler).toDynamicValue(ctx =>
        new RpcConnectionHandler(SCAN_PATH, () => ctx.container.get(ScanService))
    ).inSingletonScope();
});
