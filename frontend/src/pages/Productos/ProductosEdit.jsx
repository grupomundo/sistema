import { useState, useEffect } from 'react';
import { FiX } from 'react-icons/fi';
import productosService from '../../services/productosService';
import './ProductosForm.css';

export default function ProductosEdit({ productoId, onClose, onSubmit, loading: externalLoading }) {
  const [formData, setFormData] = useState({
    nombre: '',
    categoria: '',
    marca: '',
    stock: '',
    detalles: ''
  });
  const [imagenFile, setImagenFile] = useState(null);
  const [imagenPreview, setImagenPreview] = useState('');
  const [imagenActual, setImagenActual] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    loadProducto();
  }, [productoId]);

  useEffect(() => {
    if (!imagenFile) {
      setImagenPreview('');
      return undefined;
    }
    const url = URL.createObjectURL(imagenFile);
    setImagenPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [imagenFile]);

  const loadProducto = async () => {
    try {
      setLoading(true);
      setError(null);
      const producto = await productosService.getById(productoId);
      
      setFormData({
        nombre: producto.nombre || '',
        categoria: producto.categoria || '',
        marca: producto.marca || '',
        stock: producto.stock !== null && producto.stock !== undefined ? producto.stock.toString() : '',
        detalles: producto.detalles || ''
      });
      setImagenActual(producto.imagen || '');
    } catch (err) {
      setError(err.message || 'Error al cargar el producto');
      console.error('Error al cargar producto:', err);
    } finally {
      setLoading(false);
    }
  };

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

    await onSubmit(productoId, productoData);
  };

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    // Limpiar error del campo cuando el usuario empieza a escribir
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: null }));
    }
  };

  if (loading) {
    return (
      <div className="modal-overlay">
        <div className="modal-content" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <h2>Editar Producto</h2>
            <button onClick={onClose} className="btn-close">
              <FiX />
            </button>
          </div>
          <div className="loading-container">
            <div className="loading">Cargando producto...</div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="modal-overlay">
        <div className="modal-content" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <h2>Editar Producto</h2>
            <button onClick={onClose} className="btn-close">
              <FiX />
            </button>
          </div>
          <div className="error-message">
            ❌ Error: {error}
          </div>
          <div className="form-actions">
            <button onClick={onClose} className="btn-cancel">
              Cerrar
            </button>
          </div>
        </div>
      </div>
    );
  }

  const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:3000';
  const imagenUrl = imagenActual ? `${apiBase}/productos-img/${imagenActual}` : '';

  return (
    <div className="modal-overlay">
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Editar Producto</h2>
          <button onClick={onClose} className="btn-close" disabled={externalLoading}>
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
              disabled={externalLoading}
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
                disabled={externalLoading}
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
                disabled={externalLoading}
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
              disabled={externalLoading}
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
              disabled={externalLoading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="imagen">Imagen del producto</label>
            <div className="producto-imagen-field">
              <div className="producto-imagen-preview">
                {imagenPreview ? (
                  <img src={imagenPreview} alt="Vista previa" />
                ) : imagenUrl ? (
                  <img src={imagenUrl} alt="Imagen actual" />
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
                disabled={externalLoading}
              />
            </div>
          </div>

          <div className="form-actions">
            <button
              type="button"
              onClick={onClose}
              className="btn-cancel"
              disabled={externalLoading}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn-submit"
              disabled={externalLoading}
            >
              {externalLoading ? 'Guardando...' : 'Guardar Cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

