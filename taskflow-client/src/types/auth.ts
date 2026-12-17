export type UserRole = 'ADMIN' | 'MODERATOR' | 'USER';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
  twoFactorEnabled: boolean;
}

export interface AuthSession {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthApiResponse {
  user: AuthUser;
  tokens: AuthTokens;
}

export interface TwoFactorChallenge {
  requiresTwoFactor: true;
  challengeToken: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
  twoFactorCode?: string;
}

export interface RegisterCredentials {
  name: string;
  email: string;
  password: string;
}

export type LoginResponse = AuthSession | TwoFactorChallenge;
