import { ContainerModule } from '@theia/core/shared/inversify';
import { ConnectionHandler, RpcConnectionHandler } from '@theia/core/lib/common/messaging';
import { ACADEMY_PATH, AcademyService } from '../common/run-protocol.js';
import { AcademyServiceImpl } from './academy-service.js';

export default new ContainerModule(bind => {
    bind(AcademyServiceImpl).toSelf().inSingletonScope();
    bind(AcademyService).toService(AcademyServiceImpl);
    bind(ConnectionHandler).toDynamicValue(ctx =>
        new RpcConnectionHandler(ACADEMY_PATH, () => ctx.container.get<AcademyService>(AcademyService))
    ).inSingletonScope();
});
