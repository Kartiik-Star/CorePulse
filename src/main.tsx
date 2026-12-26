import { Component, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { FloatingOverlayWindow } from './components/FloatingOverlayWindow';
import './index.css';

interface BoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected rendering error.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('StatDeck runtime error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#F4F6FA',
            color: '#0E1D30',
            fontFamily: 'system-ui, -apple-system, Segoe UI, sans-serif',
            padding: '24px',
          }}
        >
          <div
            style={{
              maxWidth: '460px',
              background: '#FFFFFF',
              border: '1px solid #DCE3EC',
              borderRadius: '14px',
              padding: '24px',
            }}
          >
            <h1 style={{ margin: '0 0 8px', fontSize: '18px', fontWeight: 700 }}>
              StatDeck hit a display error
            </h1>
            <p style={{ margin: '0 0 14px', fontSize: '13px', color: '#475569', lineHeight: 1.5 }}>
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => {
                try {
                  localStorage.clear();
                } catch {
                  // Ignore storage errors
                }
                window.location.reload();
              }}
              style={{
                background: '#1652A8',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: '8px',
                padding: '9px 16px',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Reset UI &amp; Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const IS_FLOATING_OVERLAY =
  typeof window !== 'undefined' &&
  ((window as unknown as { __STATDECK_OVERLAY__?: boolean }).__STATDECK_OVERLAY__ === true ||
    new URLSearchParams(window.location.search).get('overlay') === '1');

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    {IS_FLOATING_OVERLAY ? <FloatingOverlayWindow /> : <App />}
  </AppErrorBoundary>,
);
