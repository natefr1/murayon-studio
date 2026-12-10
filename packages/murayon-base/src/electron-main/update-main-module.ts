import { ContainerModule } from '@theia/core/shared/inversify';
import { RpcConnectionHandler } from '@theia/core/lib/common/messaging/proxy-factory';
import { ElectronConnectionHandler } from '@theia/core/lib/electron-main/messaging/electron-connection-handler';
import { UPDATE_PATH, UpdateClient } from '../common/update-protocol.js';
import { UpdaterMain } from './updater.js';

export default new ContainerModule(bind => {
    bind(UpdaterMain).toSelf().inSingletonScope();
    bind(ElectronConnectionHandler).toDynamicValue(ctx =>
        new RpcConnectionHandler<UpdateClient>(UPDATE_PATH, client => {
            const svc = ctx.container.get(UpdaterMain);
            svc.addClient(client);
            client.onDidCloseConnection?.(() => svc.removeClient(client));
            return svc;
        })
    ).inSingletonScope();
});
