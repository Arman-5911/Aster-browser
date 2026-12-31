import { Component, type ErrorInfo, type ReactNode } from 'react';

type Props = {
  children: ReactNode;
  label?: string;
  onReset?: () => void;
};

type State = {
  hasError: boolean;
  message: string;
};

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: unknown): State {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[Aster ErrorBoundary]', this.props.label ?? 'app', error, info.componentStack);
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: '' });
    this.props.onReset?.();
  };

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="error-boundary-card" role="alert">
        <h2>{this.props.label ? `Couldn’t display ${this.props.label}` : 'Something went wrong in Aster'}</h2>
        <p>{this.state.message}</p>
        <div className="error-boundary-actions">
          <button type="button" className="primary" onClick={this.handleReset}>
            Try again
          </button>
          <button type="button" onClick={() => window.location.reload()}>
            Reload browser
          </button>
        </div>
      </div>
    );
  }
}
