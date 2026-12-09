import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Error inesperado en la aplicación.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0A0A12] text-[#F5F7FF] flex items-center justify-center p-6">
          <div className="max-w-lg w-full rounded-2xl bg-[#12121C] border border-white/10 p-8 space-y-4">
            <div className="flex items-center gap-3 text-[#FB7185]">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h1 className="text-xl font-bold">Se produjo un error inesperado</h1>
            </div>
            <p className="text-sm text-[#9AA3B2] leading-relaxed break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#7C5CFF] text-white text-sm font-semibold hover:bg-[#6B48F5] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Recargar plataforma
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
