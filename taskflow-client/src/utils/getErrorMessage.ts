import { isAxiosError } from 'axios';
export function getErrorMessage(error: unknown, fallback = 'Сталася помилка'): string {
  if (isAxiosError(error)) {
    const data = error.response?.data as { message?: string; error?: string } | undefined;
    return data?.message ?? data?.error ?? fallback;
  }
  return fallback;
}
