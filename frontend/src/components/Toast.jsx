import { useEffect } from 'react';
import { FiCheck, FiX, FiAlertCircle, FiInfo } from 'react-icons/fi';
import './Toast.css';

const Toast = ({ message, type = 'success', onClose, duration = 4000 }) => {
  useEffect(() => {
    if (duration > 0) {
      const timer = setTimeout(() => {
        onClose();
      }, duration);
      return () => clearTimeout(timer);
    }
  }, [duration, onClose]);

  const icons = {
    success: <FiCheck />,
    error: <FiX />,
    warning: <FiAlertCircle />,
    info: <FiInfo />
  };

  const icon = icons[type] || icons.success;

  return (
    <div className={`toast toast-${type}`} role="alert">
      <div className="toast-icon">{icon}</div>
      <div className="toast-message">{message}</div>
      <button className="toast-close" onClick={onClose} aria-label="Cerrar">
        <FiX />
      </button>
    </div>
  );
};

export default Toast;

