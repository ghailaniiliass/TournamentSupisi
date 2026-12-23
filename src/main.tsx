import { MotionConfig } from 'framer-motion'
import { StrictMode, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import '@fontsource/barlow/latin-400.css'
import '@fontsource/barlow/latin-500.css'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/barlow-condensed/latin-800.css'
import '@fontsource/barlow-condensed/latin-800-italic.css'
import './index.css'
import { Layout } from './components/Layout'
import { AuthProvider } from './hooks/useAuth'
import { isConfigured } from './lib/api'
import Home from './pages/Home'

const Register = lazy(() => import('./pages/Register'))
const Teams = lazy(() => import('./pages/Teams'))
const Login = lazy(() => import('./pages/admin/Login'))
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'))
const Dashboard = lazy(() => import('./pages/admin/Dashboard'))
const Players = lazy(() => import('./pages/admin/Players'))
const DrawPage = lazy(() => import('./pages/admin/Draw'))
const History = lazy(() => import('./pages/admin/History'))
const HistoryDetail = lazy(() => import('./pages/admin/HistoryDetail'))
const Settings = lazy(() => import('./pages/admin/Settings'))

const NotFound = () => (
  <div className="shell grid justify-items-center gap-6 py-28 text-center">
    <h1 className="text-7xl italic">Hors-jeu</h1>
    <p className="text-mist">Cette page n’existe pas.</p>
    <Link to="/" className="btn btn-lime">Retour à l’accueil</Link>
  </div>
)

const SetupNeeded = () => (
  <div className="shell grid min-h-dvh content-center gap-4">
    <h1 className="text-5xl">Configuration requise</h1>
    <p className="max-w-xl text-mist">
      Définissez VITE_SUPABASE_URL et VITE_SUPABASE_PUBLISHABLE_KEY, puis relancez la compilation. Voir le README.
    </p>
  </div>
)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      {!isConfigured ? (
        <SetupNeeded />
      ) : (
        <BrowserRouter>
          <AuthProvider>
            <Routes>
              <Route element={<Layout />}>
                <Route index element={<Home />} />
                <Route path="inscription" element={<Register />} />
                <Route path="equipes" element={<Teams />} />
                <Route path="admin/connexion" element={<Login />} />
                <Route path="admin" element={<AdminLayout />}>
                  <Route index element={<Dashboard />} />
                  <Route path="joueurs" element={<Players />} />
                  <Route path="tirage" element={<DrawPage />} />
                  <Route path="historique" element={<History />} />
                  <Route path="historique/:id" element={<HistoryDetail />} />
                  <Route path="parametres" element={<Settings />} />
                </Route>
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      )}
    </MotionConfig>
  </StrictMode>,
)
