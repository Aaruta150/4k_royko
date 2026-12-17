import api from '@/services/api';
import type {
  AuthApiResponse,
  AuthSession,
  AuthTokens,
  LoginCredentials,
  LoginResponse,
  RegisterCredentials,
  TwoFactorChallenge,
} from '@/types/auth';

function normalizeSession(response: AuthApiResponse): AuthSession {
  return {
    user: response.user,
    accessToken: response.tokens.accessToken,
    refreshToken: response.tokens.refreshToken,
  };
}

export const authService = {
  async register(data: RegisterCredentials): Promise<AuthSession> {
    const response = await api.post<AuthApiResponse>('/auth/register', data);
    return normalizeSession(response.data);
  },

  async login(data: LoginCredentials): Promise<LoginResponse> {
    const response = await api.post<AuthApiResponse | TwoFactorChallenge>('/auth/login', data);

    if ('requiresTwoFactor' in response.data) {
      return response.data;
    }

    return normalizeSession(response.data);
  },

  async completeTwoFactor(challengeToken: string, code: string): Promise<AuthSession> {
    const response = await api.post<AuthApiResponse>('/auth/2fa/challenge', {
      challengeToken,
      code,
    });

    return normalizeSession(response.data);
  },

  async refresh(refreshToken: string): Promise<AuthTokens> {
    const response = await api.post<{ tokens: AuthTokens }>('/auth/refresh', { refreshToken });

    return response.data.tokens;
  },

  async logout(refreshToken: string): Promise<void> {
    await api.post('/auth/logout', { refreshToken });
  },

  async getCurrentUser() {
    const response = await api.get<{ user: AuthSession['user'] }>('/auth/me');
    return response.data.user;
  },
};
