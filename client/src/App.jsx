import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { useAuthStore } from './store/authStore.js';
import { AppLayout } from './components/layout/AppLayout.jsx';
import { QueueContent } from './components/queue/QueuePanel.jsx';
import { AuthPage } from './pages/AuthPage.jsx';
import { HomePage } from './pages/HomePage.jsx';
import { SearchPage } from './pages/SearchPage.jsx';
import { LibraryPage } from './pages/LibraryPage.jsx';
import { PlaylistPage } from './pages/PlaylistPage.jsx';
import { SmartPlaylistBuilderPage } from './pages/SmartPlaylistBuilderPage.jsx';
import { AlbumPage } from './pages/AlbumPage.jsx';
import { ArtistPage } from './pages/ArtistPage.jsx';
import { QueueHistoryPage } from './pages/QueueHistoryPage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 25_000, retry: 1, refetchOnWindowFocus: false },
  },
});

function ProtectedRoutes() {
  const user = useAuthStore((s) => s.user);
  const booting = useAuthStore((s) => s.booting);

  if (booting) {
    return (
      <div className="h-screen w-screen bg-[#0A0C0F] flex items-center justify-center text-sm text-[#A1ABB8]">
        Starting Resonance Studio...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <AppLayout />;
}

export default function App() {
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const user = useAuthStore((s) => s.user);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={user ? <Navigate to="/" replace /> : <AuthPage />} />
          <Route element={<ProtectedRoutes />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/library" element={<LibraryPage />} />
            <Route path="/playlist/:id" element={<PlaylistPage />} />
            <Route path="/smart-playlist/new" element={<SmartPlaylistBuilderPage />} />
            <Route path="/smart-playlist/:id/edit" element={<SmartPlaylistBuilderPage />} />
            <Route path="/album/:id" element={<AlbumPage />} />
            <Route path="/artist/:id" element={<ArtistPage />} />
            <Route path="/queue" element={<QueueContent fullPage />} />
            <Route path="/history" element={<QueueHistoryPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      <Toaster
        position="bottom-center"
        theme="dark"
        toastOptions={{
          style: {
            background: '#181C24',
            border: '1px solid rgba(255,255,255,0.1)',
            color: '#F3F5F8',
          },
        }}
      />
    </QueryClientProvider>
  );
}
