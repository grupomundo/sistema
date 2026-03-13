import { FiX, FiAlertTriangle } from 'react-icons/fi';
import './ProductosDelete.css';

export default function ProductosDelete({ producto, onClose, onConfirm, loading }) {
  if (!producto) return null;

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
          <h3>¿Estás seguro que querés eliminar este producto?</h3>
          <div className="delete-producto-info">
            <p><strong>Nombre:</strong> {producto.nombre}</p>
            {producto.categoria && <p><strong>Categoría:</strong> {producto.categoria}</p>}
            {producto.marca && <p><strong>Marca:</strong> {producto.marca}</p>}
            {producto.stock !== null && producto.stock !== undefined && (
              <p><strong>Stock:</strong> {producto.stock} unidades</p>
            )}
          </div>
          <p className="delete-warning">
            Esta acción no se puede deshacer. El producto será eliminado permanentemente.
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

