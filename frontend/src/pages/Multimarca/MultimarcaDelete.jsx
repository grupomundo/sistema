import { FiX, FiAlertTriangle } from 'react-icons/fi';
import './MultimarcaDelete.css';

export default function MultimarcaDelete({ equipo, onClose, onConfirm, loading }) {
  if (!equipo) return null;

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
          <h3>¿Estás seguro que querés eliminar este equipo?</h3>
          <div className="delete-equipo-info">
            <p><strong>Marca:</strong> {equipo.marca || 'N/A'}</p>
            <p><strong>Modelo:</strong> {equipo.modelo || 'N/A'}</p>
            {equipo.estado && <p><strong>Estado:</strong> {equipo.estado}</p>}
            {equipo.imei && <p><strong>IMEI:</strong> {equipo.imei}</p>}
          </div>
          <p className="delete-warning">
            Esta acción no se puede deshacer. El equipo será eliminado permanentemente.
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

