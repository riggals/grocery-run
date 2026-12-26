import React from "react";

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: "" };
    this.handleReset = this.handleReset.bind(this);
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || "Something went wrong.",
    };
  }

  componentDidCatch(error, info) {
    console.error("GroceryRun UI error:", error, info);
  }

  handleReset() {
    this.setState({ hasError: false, message: "" });
    if (typeof this.props.onReset === "function") {
      this.props.onReset();
    }
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    if (this.props.variant === "sheet") {
      return (
        <div className="modal-backdrop" onClick={this.handleReset}>
          <div className="sheet" role="alertdialog" aria-label="Error" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-header">
              <h2>Couldn&apos;t open panel</h2>
            </div>
            <div className="notice-box warn">
              <p>{this.state.message}</p>
            </div>
            <button type="button" className="btn btn-primary full-width" onClick={this.handleReset}>
              Close &amp; continue
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="error-fallback">
        <h1>GroceryRun hit a snag</h1>
        <p>{this.state.message}</p>
        <div className="error-fallback-actions">
          <button type="button" className="btn btn-primary" onClick={this.handleReset}>
            Try again
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => window.location.reload()}
          >
            Reload app
          </button>
        </div>
      </div>
    );
  }
}
