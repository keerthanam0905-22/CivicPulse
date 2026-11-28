import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import Button from './Button';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('CivicPulse Uncaught error:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 max-w-2xl mx-auto my-12 text-center bg-navy-800/60 border border-red-500/40 rounded-2xl backdrop-blur-md shadow-2xl">
          <div className="w-14 h-14 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-400 flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">
            {this.props.fallbackTitle || 'Dashboard View Encountered An Issue'}
          </h2>
          <p className="text-sm text-slate-300 mb-6 max-w-md mx-auto">
            A display error occurred while rendering the data metrics. Your session and backend data remain completely intact.
          </p>
          {this.state.error && (
            <div className="mb-6 p-3 bg-navy-950/80 border border-navy-700 rounded-lg text-xs font-mono text-red-300 text-left overflow-x-auto max-h-32">
              {this.state.error.message}
            </div>
          )}
          <Button
            onClick={this.handleReset}
            icon={<RefreshCw className="w-4 h-4" />}
            variant="primary"
          >
            Reload Dashboard
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
