import React from 'react';
import { Heart, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Something went wrong while loading this surprise.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen sunlit-canvas flex items-center justify-center px-6 py-12 text-[#4B2E26]">
          <div className="max-w-md w-full rounded-3xl bg-white/90 border border-[#E8D2C6] shadow-lg p-7 text-center space-y-4">
            <div className="h-12 w-12 mx-auto rounded-2xl bg-[#FAD1DF] text-[#C94162] flex items-center justify-center">
              <Heart className="w-6 h-6" />
            </div>
            <h1 className="font-serif text-2xl font-bold">Oops, a little hiccup</h1>
            <p className="text-sm text-[#7C584E] leading-relaxed">
              We had trouble loading this surprise page. Please refresh to try again.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#E65C7B] text-white text-sm font-semibold hover:bg-[#D64969] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reload Page</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
