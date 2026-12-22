import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'

// Shows a way back instead of a blank screen if something breaks.
class ErrorBoundary extends React.Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error, info) { console.error(error, info) }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div style={{ maxWidth: 420, margin: '20vh auto 0', padding: '0 1.5rem', textAlign: 'center' }}>
        <div style={{ fontSize: 18, fontWeight: 500, marginBottom: 8 }}>Something went wrong</div>
        <div style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 20 }}>Sets you've logged are still saved.</div>
        <button onClick={() => window.location.reload()} style={{ padding: '12px 28px', borderRadius: 10, border: 'none', background: '#378ADD', color: '#fff', fontWeight: 500, cursor: 'pointer' }}>Reload the app</button>
      </div>
    )
  }
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(e => console.warn('Offline mode unavailable', e))
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
)
