import { createPersistedState } from '@shared/hooks/createPersistedState';

export const { usePersistedState, clearPersistedAppState } = createPersistedState('recruitment');
