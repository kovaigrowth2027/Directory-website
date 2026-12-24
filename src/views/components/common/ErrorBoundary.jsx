import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering issue occurred.'
    };
  }

  componentDidCatch(error) {
    if (import.meta.env.DEV && typeof console !== 'undefined') {
      // eslint-disable-next-line no-console
      console.error('[KovaiGrowth] Caught UI boundary error:', error?.message || error);
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="section" style={{ minHeight: '60vh' }}>
          <div className="container" style={{ maxWidth: 560 }}>
            <div className="card card-body text-center p-4 p-md-5">
              <AlertTriangle size={40} color="var(--color-danger)" style={{ margin: '0 auto 0.75rem' }} />
              <h1 style={{ fontSize: '1.35rem', marginBottom: '0.5rem' }}>
                Something went wrong while loading this page
              </h1>
              <p className="text-sm text-muted mb-3">
                {this.state.message}
              </p>
              <div className="d-flex justify-content-center gap-2 flex-wrap">
                <button type="button" className="btn btn-primary btn-sm" onClick={this.handleReset}>
                  <RotateCcw size={14} /> Try Again
                </button>
                <a href="/" className="btn btn-outline btn-sm">
                  Back to Home
                </a>
              </div>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
