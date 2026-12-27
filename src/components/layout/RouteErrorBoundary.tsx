import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class RouteErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('TRACEPOINT view error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[360px] flex-col items-center justify-center border border-[#FF1F3D]/45 bg-[#111114] p-8 text-center font-mono">
          <AlertTriangle className="mb-3 h-8 w-8 text-[#FF1F3D]" aria-hidden="true" />
          <h2 className="font-doto text-lg font-bold text-[#E9E9EC]">
            Unable to render investigation view
          </h2>
          <p className="mt-1.5 max-w-md text-xs text-[#8E8E96]">{this.state.errorMessage}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, errorMessage: '' })}
            className="mt-4 inline-flex items-center gap-1.5 border border-[#FF4A0A]/60 bg-[#FF4A0A]/10 px-4 py-1.5 text-[11px] uppercase tracking-[0.04em] text-[#FF4A0A] hover:bg-[#FF4A0A]/20"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Recover view
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
