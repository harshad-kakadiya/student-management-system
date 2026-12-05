import { Component } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

/** Catches render errors so one page crash does not blank the whole app. */
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  handleRetry = () => {
    this.setState({ error: null });
    this.props.onReset?.();
  };

  render() {
    if (this.state.error) {
      return (
        this.props.fallback || (
          <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 px-6 py-16 text-center" role="alert">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-red-50 text-red-600">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-ink">Something went wrong</p>
              <p className="mt-1 max-w-md text-sm text-ink-muted">
                {this.state.error?.message || 'This screen could not be shown. Try again.'}
              </p>
            </div>
            <button type="button" className="btn-secondary btn-sm" onClick={this.handleRetry}>
              <RefreshCw className="h-3.5 w-3.5" /> Try again
            </button>
          </div>
        )
      );
    }
    return this.props.children;
  }
}
