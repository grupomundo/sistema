import { useState, useEffect } from 'react';
import { FiX } from 'react-icons/fi';
import './ProductosForm.css';

export default function ProductosCreate({ onClose, onSubmit, loading }) {
  const [formData, setFormData] = useState({
    nombre: '',
    categoria: '',
    marca: '',
    stock: '',
    detalles: ''
  });
  const [imagenFile, setImagenFile] = useState(null);
  const [imagenPreview, setImagenPreview] = useState('');

  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!imagenFile) {
      setImagenPreview('');
      return undefined;
    }
    const url = URL.createObjectURL(imagenFile);
    setImagenPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [imagenFile]);

  const validate = () => {
    const newErrors = {};

    if (!formData.nombre || formData.nombre.trim() === '') {
      newErrors.nombre = 'El nombre es requerido';
    }

    if (formData.stock && (isNaN(formData.stock) || parseInt(formData.stock) < 0)) {
      newErrors.stock = 'El stock debe ser un número entero válido mayor o igual a 0';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validate()) {
      return;
    }

    const productoData = {
      nombre: formData.nombre.trim(),
      categoria: formData.categoria.trim() || null,
      marca: formData.marca.trim() || null,
      stock: formData.stock ? parseInt(formData.stock) : null,
      detalles: formData.detalles.trim() || null
    };
    if (imagenFile) {
      productoData.imagen = imagenFile;
    }

    await onSubmit(productoData);
  };

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    // Limpiar error del campo cuando el usuario empieza a escribir
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: null }));
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Crear Nuevo Producto</h2>
          <button onClick={onClose} className="btn-close" disabled={loading}>
            <FiX />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="producto-form">
          <div className="form-group">
            <label htmlFor="nombre">
              Nombre del Producto <span className="required">*</span>
            </label>
            <input
              id="nombre"
              type="text"
              value={formData.nombre}
              onChange={(e) => handleChange('nombre', e.target.value)}
              className={`form-input ${errors.nombre ? 'input-error' : ''}`}
              placeholder="Ej: iPhone 15 Pro Max"
              disabled={loading}
            />
            {errors.nombre && <span className="error-text">{errors.nombre}</span>}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="categoria">Categoría</label>
              <input
                id="categoria"
                type="text"
                value={formData.categoria}
                onChange={(e) => handleChange('categoria', e.target.value)}
                className="form-input"
                placeholder="Ej: Smartphones"
                disabled={loading}
              />
            </div>
            <div className="form-group">
              <label htmlFor="marca">Marca</label>
              <input
                id="marca"
                type="text"
                value={formData.marca}
                onChange={(e) => handleChange('marca', e.target.value)}
                className="form-input"
                placeholder="Ej: Apple"
                disabled={loading}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="stock">Stock</label>
            <input
              id="stock"
              type="number"
              min="0"
              step="1"
              value={formData.stock}
              onChange={(e) => handleChange('stock', e.target.value)}
              className={`form-input ${errors.stock ? 'input-error' : ''}`}
              placeholder="Cantidad disponible"
              disabled={loading}
            />
            {errors.stock && <span className="error-text">{errors.stock}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="detalles">Detalles</label>
            <textarea
              id="detalles"
              value={formData.detalles}
              onChange={(e) => handleChange('detalles', e.target.value)}
              className="form-input form-textarea"
              placeholder="Información adicional sobre el producto..."
              rows="3"
              disabled={loading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="imagen">Imagen del producto</label>
            <div className="producto-imagen-field">
              <div className="producto-imagen-preview">
                {imagenPreview ? (
                  <img src={imagenPreview} alt="Vista previa" />
                ) : (
                  <span>Sin imagen</span>
                )}
              </div>
              <input
                id="imagen"
                type="file"
                accept="image/png,image/jpeg,image/jpg,image/webp"
                onChange={(e) => setImagenFile(e.target.files?.[0] ?? null)}
                className="form-input"
                disabled={loading}
              />
            </div>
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
              type="submit"
              className="btn-submit"
              disabled={loading}
            >
              {loading ? 'Guardando...' : 'Guardar Producto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

