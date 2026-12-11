import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { useRoute } from './router'
import { Home } from './pages/Home'

const App = lazy(() => import('./App.tsx'))

function Root() {
  const route = useRoute()
  if (route === 'create') {
    return (
      <Suspense fallback={<div className="h-full bg-ink-950" />}>
        <App />
      </Suspense>
    )
  }
  return <Home />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
