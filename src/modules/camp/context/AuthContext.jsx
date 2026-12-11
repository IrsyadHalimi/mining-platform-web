import * as client from '../api/client';
import { clearPersistedAppState } from '../hooks/usePersistedState';
import { createModuleAuth } from '@modules/createModuleAuth';

export const { AuthProvider, useAuth } = createModuleAuth(client, clearPersistedAppState);
