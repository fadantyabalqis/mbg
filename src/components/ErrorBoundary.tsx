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
    return {
      hasError: true,
      message: error.message || 'Terjadi kesalahan saat memuat data aplikasi.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] flat-canvas flex items-center justify-center p-4">
          <div className="max-w-md w-full flat-card p-6 text-center space-y-4">
            <div className="w-12 h-12 bg-[#FDECEC] border border-[#C92A2A] text-[#9E1C1C] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-bold text-[#1B4965] font-display">
              Kendala Memuat Data
            </h1>
            <p className="text-sm text-[#35607A] break-words">
              {this.state.message.startsWith('{')
                ? 'Akses data terhenti karena izin atau koneksi server. Silakan muat ulang halaman.'
                : this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] flat-btn-primary text-sm"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Muat Ulang</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
