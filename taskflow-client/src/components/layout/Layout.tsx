import { Outlet, useLocation } from 'react-router';
import Header from './Header';
import Footer from './Footer';
import Sidebar from './Sidebar';
import Breadcrumbs from '@/components/common/Breadcrumbs';
import { useAuthStore } from '@/store/authStore';
export default function Layout() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const location = useLocation();
  const showSidebar = isAuthenticated && !['/login', '/register'].includes(location.pathname);
  return (
    <div className="flex min-h-screen flex-col bg-gray-50 text-gray-900 dark:bg-gray-950 dark:text-gray-100">
      <Header />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <Breadcrumbs />
        {showSidebar ? (
          <div className="flex flex-col gap-6 lg:flex-row">
            <Sidebar />
            <div className="min-w-0 flex-1">
              <Outlet />
            </div>
          </div>
        ) : (
          <Outlet />
        )}
      </main>
      <Footer />
    </div>
  );
}
