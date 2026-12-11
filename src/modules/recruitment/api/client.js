import { createServiceClient } from '@shared/api/createServiceClient';

const client = createServiceClient('recruitment');

export const {
  API_BASE,
  API_ORIGIN,
  ApiError,
  extractApiError,
  buildQuery,
  getMediaUrl,
  getAccessToken,
  getRefreshToken,
  setTokens,
  clearTokens,
  tokenStorage,
  apiRequest,
  apiDownload,
  downloadFile,
  downloadCsv,
  fetchAuthHtml,
  getGatewayOrigin,
  ssoGatewayLogin,
  ssoGatewayLogout,
} = client;
