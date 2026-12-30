import { domAnimation, LazyMotion, MotionConfig } from 'framer-motion'
import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router'
import { Loading } from './components/Feedback.tsx'
import BookingPage from './site/pages/BookingPage.tsx'
import Home from './site/pages/Home.tsx'
import MyBookings from './site/pages/MyBookings.tsx'
import NotFound from './site/pages/NotFound.tsx'
import ServicePage from './site/pages/ServicePage.tsx'
import SiteLayout from './site/SiteLayout.tsx'

// Les clientes ne téléchargent pas le code de l'espace admin.
const Admin = lazy(() => import('./admin/Admin.tsx'))

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

/** Toutes les adresses du site : pages publiques et espace admin. */
export default function App() {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
        <BrowserRouter>
          <ScrollToTop />
          <Routes>
            <Route path="/admin/*" element={<Suspense fallback={<Loading />}><Admin /></Suspense>} />
            <Route element={<SiteLayout />}>
              <Route index element={<Home />} />
              <Route path="coiffures/:id" element={<ServicePage />} />
              <Route path="rendez-vous/:token" element={<BookingPage />} />
              <Route path="mes-rendez-vous" element={<MyBookings />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </MotionConfig>
    </LazyMotion>
  )
}
