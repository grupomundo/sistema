import { FiX, FiAlertTriangle } from 'react-icons/fi';
import './IphonesDelete.css';

// Función para formatear IMEI con patrón 2-6-6-1
const formatIMEI = (value) => {
  if (!value) return '';
  // Solo permitir números
  const numbers = value.replace(/\D/g, '');
  
  // Limitar a 15 dígitos
  const limited = numbers.slice(0, 15);
  
  // Aplicar formato 2-6-6-1
  if (limited.length <= 2) {
    return limited;
  } else if (limited.length <= 8) {
    return `${limited.slice(0, 2)} ${limited.slice(2)}`;
  } else if (limited.length <= 14) {
    return `${limited.slice(0, 2)} ${limited.slice(2, 8)} ${limited.slice(8)}`;
  } else {
    return `${limited.slice(0, 2)} ${limited.slice(2, 8)} ${limited.slice(8, 14)} ${limited.slice(14)}`;
  }
};

export default function IphonesDelete({ iphone, onClose, onConfirm, loading }) {
  if (!iphone) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-content modal-delete" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Confirmar Eliminación</h2>
          <button onClick={onClose} className="btn-close" disabled={loading}>
            <FiX />
          </button>
        </div>
        <div className="delete-content">
          <div className="delete-icon">
            <FiAlertTriangle />
          </div>
          <h3>¿Estás seguro que querés eliminar este iPhone?</h3>
          <div className="delete-iphone-info">
            <p><strong>Modelo:</strong> {iphone.modelo || 'N/A'}</p>
            {iphone.color && <p><strong>Color:</strong> {iphone.color}</p>}
            {iphone.almacenamiento && <p><strong>Almacenamiento:</strong> {iphone.almacenamiento}</p>}
            {iphone.estado && <p><strong>Estado:</strong> {iphone.estado}</p>}
            {iphone.imei && <p><strong>IMEI:</strong> {formatIMEI(iphone.imei)}</p>}
            {iphone.precio_usd !== null && iphone.precio_usd !== undefined && (
              <p><strong>Precio USD:</strong> ${Number(iphone.precio_usd).toFixed(2)}</p>
            )}
          </div>
          <p className="delete-warning">
            Esta acción no se puede deshacer. El iPhone será eliminado permanentemente.
          </p>
        </div>
        <div className="form-actions">
          <button
            type="button"
            onClick={onClose}
            className="btn-cancel"
            disabled={loading}
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="btn-delete-confirm"
            disabled={loading}
          >
            {loading ? 'Eliminando...' : 'Sí, Eliminar'}
          </button>
        </div>
      </div>
    </div>
  );
}

