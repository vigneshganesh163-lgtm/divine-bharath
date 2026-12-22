import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Badge, Button } from './ui';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public override state: ErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Admin Portal render error:', error, info.componentStack);
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  public override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <main className="error-boundary-shell">
          <section className="error-boundary-card" role="alert">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div>
                <Badge tone="warning" dot>
                  Application Error
                </Badge>
              </div>
              <h1 className="login-title">Something went wrong</h1>
              <p className="login-subtitle">
                An unexpected interface error occurred while rendering the Admin Console. Reload to
                recover.
              </p>
              <div style={{ marginTop: '0.5rem' }}>
                <Button variant="primary" fullWidth onClick={this.handleReload}>
                  Reload Admin Console
                </Button>
              </div>
            </div>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}
