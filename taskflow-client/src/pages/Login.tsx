import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import axios from 'axios';
import toast from 'react-hot-toast';
import Button from '@/components/common/Button';
import Input from '@/components/common/Input';
import { authService } from '@/services/authService';
import { useAuthStore } from '@/store/authStore';

const loginSchema = z.object({
  email: z.string().email('Введіть коректну електронну пошту'),
  password: z.string().min(1, 'Введіть пароль'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

function getErrorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    return error.response?.data?.message ?? 'Не вдалося увійти';
  }

  return 'Сталася непередбачена помилка';
}

export default function Login() {
  const navigate = useNavigate();
  const setSession = useAuthStore((state) => state.setSession);
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginFormValues) => {
    setIsLoading(true);

    try {
      const result = await authService.login(data);

      if ('requiresTwoFactor' in result) {
        setChallengeToken(result.challengeToken);
        toast.success('Введіть код двофакторної автентифікації');
        return;
      }

      setSession(result);
      toast.success('Вітаємо! Ви успішно увійшли');
      navigate('/');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  const onVerifyTwoFactor = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!challengeToken || twoFactorCode.length !== 6) {
      toast.error('Введіть шестизначний код');
      return;
    }

    setIsLoading(true);

    try {
      const session = await authService.completeTwoFactor(challengeToken, twoFactorCode);

      setSession(session);
      toast.success('Вітаємо! Ви успішно увійшли');
      navigate('/');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[65vh] max-w-md items-center justify-center">
      <div className="w-full rounded-2xl border border-gray-200 bg-white p-8 shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <h1 className="mb-2 text-center text-3xl font-bold">Вхід</h1>
        <p className="mb-8 text-center text-gray-500 dark:text-gray-400">
          Увійдіть у свій обліковий запис TaskFlow
        </p>

        {challengeToken ? (
          <form onSubmit={onVerifyTwoFactor} className="space-y-5">
            <div>
              <label className="mb-2 block text-sm font-medium">
                Код двофакторної автентифікації
              </label>
              <Input
                value={twoFactorCode}
                onChange={(event) =>
                  setTwoFactorCode(event.target.value.replace(/\D/g, '').slice(0, 6))
                }
                placeholder="Введіть 6-значний код"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
              />
            </div>

            <Button type="submit" className="w-full" isLoading={isLoading}>
              Підтвердити
            </Button>

            <button
              type="button"
              onClick={() => {
                setChallengeToken(null);
                setTwoFactorCode('');
              }}
              className="w-full text-sm text-blue-600 hover:underline"
            >
              Повернутися до входу
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div>
              <label className="mb-2 block text-sm font-medium">Електронна пошта</label>
              <Input
                type="email"
                placeholder="example@email.com"
                autoComplete="email"
                {...register('email')}
              />
              {errors.email && <p className="mt-1 text-sm text-red-500">{errors.email.message}</p>}
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">Пароль</label>
              <Input
                type="password"
                placeholder="Ваш пароль"
                autoComplete="current-password"
                {...register('password')}
              />
              {errors.password && (
                <p className="mt-1 text-sm text-red-500">{errors.password.message}</p>
              )}
            </div>

            <Button type="submit" className="w-full" isLoading={isLoading}>
              Увійти
            </Button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-gray-500 dark:text-gray-400">
          Ще не маєте облікового запису?{' '}
          <Link to="/register" className="font-medium text-blue-600 hover:underline">
            Зареєструватися
          </Link>
        </p>
      </div>
    </div>
  );
}
