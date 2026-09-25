import React from 'react';
import './Modal.css';

export default function Modal({ isOpen, title, message, onConfirm, onCancel, type = 'confirm', confirmText = 'Confirm', cancelText = 'Cancel' }) {
  if (!isOpen) return null;

  return (
    <div className="modal-backdrop-overlay">
      <div className="modal-content-card card">
        <div className="modal-header-container">
          <svg className="modal-leaf-icon" viewBox="0 0 24 24">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 11v1c0 1.66 1.34 3 3 3h1v2.93zm4.9-3.24l-2.9-2.9C15.53 10.28 16 9.2 16 8c0-2.21-1.79-4-4-4S8 5.79 8 8c0 .24.04.47.09.7L4.1 4.7C5.81 3.03 8.28 2 11 2c5.52 0 10 4.48 10 10 0 1.82-.49 3.53-1.1 4.69z" />
          </svg>
          <h3 className="modal-title-text">{title || 'Confirm Action'}</h3>
        </div>
        <div className="modal-body-content">
          <p className="modal-message-text">{message}</p>
        </div>
        <div className="modal-footer-actions">
          {type === 'confirm' && (
            <button className="btn btn-secondary btn-sm" onClick={onCancel}>
              {cancelText}
            </button>
          )}
          <button className="btn btn-primary btn-sm" onClick={onConfirm}>
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
