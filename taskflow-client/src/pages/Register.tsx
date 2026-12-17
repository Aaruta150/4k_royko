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

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Ім’я має містити щонайменше 2 символи').max(100),
  email: z.string().email('Введіть коректну електронну пошту'),
  password: z.string().min(8, 'Пароль має містити щонайменше 8 символів').max(128),
});

type RegisterFormValues = z.infer<typeof registerSchema>;

function getErrorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    return error.response?.data?.message ?? 'Не вдалося зареєструватися';
  }

  return 'Сталася непередбачена помилка';
}

export default function Register() {
  const navigate = useNavigate();
  const setSession = useAuthStore((state) => state.setSession);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (data: RegisterFormValues) => {
    try {
      const session = await authService.register(data);

      setSession(session);
      toast.success('Обліковий запис успішно створено');
      navigate('/');
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <div className="mx-auto flex min-h-[65vh] max-w-md items-center justify-center">
      <div className="w-full rounded-2xl border border-gray-200 bg-white p-8 shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <h1 className="mb-2 text-center text-3xl font-bold">Реєстрація</h1>
        <p className="mb-8 text-center text-gray-500 dark:text-gray-400">
          Створіть обліковий запис TaskFlow
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <div>
            <label className="mb-2 block text-sm font-medium">Ім’я</label>
            <Input placeholder="Ваше ім’я" autoComplete="name" {...register('name')} />
            {errors.name && <p className="mt-1 text-sm text-red-500">{errors.name.message}</p>}
          </div>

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
              placeholder="Мінімум 8 символів"
              autoComplete="new-password"
              {...register('password')}
            />
            {errors.password && (
              <p className="mt-1 text-sm text-red-500">{errors.password.message}</p>
            )}
          </div>

          <Button type="submit" className="w-full" isLoading={isSubmitting}>
            Зареєструватися
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-gray-500 dark:text-gray-400">
          Уже маєте обліковий запис?{' '}
          <Link to="/login" className="font-medium text-blue-600 hover:underline">
            Увійти
          </Link>
        </p>
      </div>
    </div>
  );
}
