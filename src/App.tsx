import { useEffect } from 'react'
import { HashRouter, Link, Route, Routes } from 'react-router-dom'
import { Home } from './pages/Home'
import { CreateLink } from './pages/CreateLink'
import { Checkout } from './pages/Checkout'
import { Dashboard } from './pages/Dashboard'
import { Receipt } from './pages/Receipt'
import { seedDemoData } from './lib/store'

function App() {
  useEffect(() => {
    seedDemoData()
  }, [])

  return (
    <HashRouter>
      <div className="app">
        <header className="topbar">
          <Link className="brand" to="/">
            <span className="brand-mark">▦</span> FiberTill
          </Link>
          <nav>
            <Link to="/create">Create link</Link>
            <Link to="/dashboard">Dashboard</Link>
            <a
              href="https://github.com/mohammad-modares/fiber-till"
              target="_blank"
              rel="noreferrer"
            >
              GitHub ↗
            </a>
          </nav>
        </header>
        <main className="container">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/create" element={<CreateLink />} />
            <Route path="/pay/:id" element={<Checkout />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/receipt/:orderId" element={<Receipt />} />
            <Route
              path="*"
              element={
                <div className="narrow">
                  <h1>Page not found</h1>
                  <Link className="btn primary" to="/">
                    ← Back home
                  </Link>
                </div>
              }
            />
          </Routes>
        </main>
        <footer className="footer">
          <p className="muted small">
            FiberTill — payment links for small sellers on Fiber Network
            (Nervos CKB). Testnet demo · no real money · Built for the Fiber
            Network Product Hackathon ($20,000 pool, Dec 2026).
          </p>
        </footer>
      </div>
    </HashRouter>
  )
}

export default App
