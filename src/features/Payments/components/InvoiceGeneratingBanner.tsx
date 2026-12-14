import React from 'react';

const InvoiceGeneratingBanner: React.FC = () => (
  <>
    <div
      style={{
        border: '5px solid #1d70b8',
        marginBottom: '30px',
      }}
    >
      <div
        style={{
          backgroundColor: '#1d70b8',
          padding: '10px 15px',
        }}
      >
        <p
          style={{
            color: '#ffffff',
            margin: 0,
            fontSize: '19px',
            fontWeight: 700,
            fontFamily: 'Arial, sans-serif',
          }}
        >
          Important
        </p>
      </div>
      <div
        style={{
          backgroundColor: '#ffffff',
          padding: '15px',
          border: '1px solid #b1b4b6',
        }}
      >
        <p
          style={{
            margin: 0,
            fontSize: '19px',
            lineHeight: '1.5',
            fontFamily: 'Arial, sans-serif',
            color: '#0b0c0c',
          }}
        >
          <strong>Please do not close this window or navigate away from this page while we generate your invoice.</strong>
        </p>
      </div>
    </div>

    <div
      style={{
        textAlign: 'center',
        marginTop: '50px',
        marginBottom: '50px',
      }}
    >
      <p className="govuk-visually-hidden" role="status" aria-live="assertive" aria-atomic="true">
        Generating invoice. Please do not navigate away from this page.
      </p>
      <div
        aria-hidden="true"
        style={{
          border: '8px solid #dee0e2',
          borderTop: '8px solid #1d70b8',
          borderRadius: '50%',
          width: '80px',
          height: '80px',
          animation: 'spin 1s linear infinite',
          margin: '0 auto 30px auto',
        }}
      />
      <h1
        style={{
          margin: 0,
          fontSize: '24px',
          fontWeight: 700,
          fontFamily: 'Arial, sans-serif',
          color: '#0b0c0c',
        }}
      >
        Generating invoice...
      </h1>
    </div>

    <style>{`
      @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }
    `}</style>
  </>
);

export default InvoiceGeneratingBanner;
