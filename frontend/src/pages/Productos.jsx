import { useState, useEffect, useCallback, useRef } from 'react';
import { FiPackage, FiPlus, FiRefreshCw } from 'react-icons/fi';
import productosService from '../services/productosService';
import ProductosList from './Productos/ProductosList';
import ProductosCreate from './Productos/ProductosCreate';
import ProductosEdit from './Productos/ProductosEdit';
import ProductosDelete from './Productos/ProductosDelete';
import ProductosPrecios from './Productos/ProductosPrecios';
import { useToast } from '../hooks/useToast';
import Toast from '../components/Toast';
import './Productos.css';

export default function Productos() {
  const { toast, showSuccess, showError, hideToast } = useToast();
  const [productos, setProductos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const scrollRestoreRef = useRef({ pending: false, y: 0 });
  
  // Estados para modales
  const [mostrarCrear, setMostrarCrear] = useState(false);
  const [productoEditando, setProductoEditando] = useState(null);
  const [productoEliminando, setProductoEliminando] = useState(null);
  const [productoGestionandoPrecios, setProductoGestionandoPrecios] = useState(null);
  
  // Estados para operaciones
  const [creando, setCreando] = useState(false);
  const [editando, setEditando] = useState(false);
  const [eliminando, setEliminando] = useState(false);

  const normalizeProducto = (producto) => {
    if (!producto) return null;
    return {
      ...producto,
      id_producto: producto.id_producto || producto.id,
      precio_venta: producto.precio_venta ?? producto.precio?.precio_venta ?? null,
      moneda: producto.moneda ?? producto.precio?.moneda ?? 'ARS',
    };
  };

  const restoreScrollIfNeeded = () => {
    if (!scrollRestoreRef.current.pending) return;
    const { y } = scrollRestoreRef.current;
    scrollRestoreRef.current = { pending: false, y: 0 };
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.scrollTo({ top: y, left: 0, behavior: 'auto' });
      });
    });
  };

  const rememberScroll = () => {
    scrollRestoreRef.current = { pending: true, y: window.scrollY };
  };

  const loadProductos = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await productosService.getAll();
      const productosData = Array.isArray(data) ? data.map(normalizeProducto) : [];
      setProductos(productosData);
    } catch (err) {
      setError(err.message || 'Error al cargar productos');
      console.error('Error al cargar productos:', err);
    } finally {
      setLoading(false);
      restoreScrollIfNeeded();
    }
  }, []);

  useEffect(() => {
    loadProductos();
  }, [loadProductos]);

  // Handlers para crear
  const handleAbrirCrear = () => {
    setMostrarCrear(true);
  };

  const handleCerrarCrear = () => {
    setMostrarCrear(false);
  };

  const handleCrear = async (data) => {
    try {
      setCreando(true);
      await productosService.create(data);
      handleCerrarCrear();
      await loadProductos();
      showSuccess('Producto creado correctamente');
    } catch (err) {
      console.error('Error al crear producto:', err);
      showError(err.message || 'Error desconocido al crear el producto');
      throw err; // Re-lanzar para que el componente pueda manejar el error
    } finally {
      setCreando(false);
    }
  };

  // Handlers para editar
  const handleAbrirEditar = (id) => {
    setProductoEditando(id);
  };

  const handleCerrarEditar = () => {
    setProductoEditando(null);
  };

  const handleEditar = async (id, data) => {
    try {
      rememberScroll();
      setEditando(true);
      await productosService.update(id, data);
      handleCerrarEditar();
      await loadProductos();
      showSuccess('Producto actualizado correctamente');
    } catch (err) {
      console.error('Error al actualizar producto:', err);
      showError(err.message || 'Error desconocido al actualizar el producto');
      throw err;
    } finally {
      setEditando(false);
    }
  };

  // Handlers para eliminar
  const handleAbrirEliminar = async (id) => {
    try {
      const producto = await productosService.getById(id);
      setProductoEliminando(normalizeProducto(producto));
    } catch (err) {
      console.error('Error al cargar producto para eliminar:', err);
      showError(err.message || 'Error desconocido al cargar el producto');
    }
  };

  const handleCerrarEliminar = () => {
    setProductoEliminando(null);
  };

  const handleEliminar = async () => {
    if (!productoEliminando) return;

    try {
      rememberScroll();
      setEliminando(true);
      await productosService.remove(productoEliminando.id_producto || productoEliminando.id);
      handleCerrarEliminar();
      await loadProductos();
      showSuccess('Producto eliminado correctamente');
    } catch (err) {
      console.error('Error al eliminar producto:', err);
      showError(err.message || 'Error desconocido al eliminar el producto');
    } finally {
      setEliminando(false);
    }
  };

  // Handlers para gestionar precios
  const handleAbrirGestionarPrecios = (id, nombre) => {
      setProductoGestionandoPrecios({ id, nombre });
  };

  const handleCerrarGestionarPrecios = () => {
    setProductoGestionandoPrecios(null);
  };

  const handleActualizarPrecios = async () => {
    await loadProductos();
  };

  return (
    <div className="productos-page">
      <div className="page-header">
        <div className="page-header-title">
          <h1>
            <FiPackage className="page-icon" />
            Gestión de Productos
          </h1>
          <p className="page-subtitle">Administra el inventario de productos y accesorios</p>
        </div>
        <div className="header-actions">
          <button onClick={loadProductos} className="btn-refresh" disabled={loading}>
            <FiRefreshCw className={loading ? 'spinning' : ''} />
            Actualizar
          </button>
          <button onClick={handleAbrirCrear} className="btn-primary">
            <FiPlus />
            Crear Producto
          </button>
        </div>
      </div>

      <ProductosList
        productos={productos}
        loading={loading}
        error={error}
        onEdit={handleAbrirEditar}
        onDelete={handleAbrirEliminar}
        onRefresh={loadProductos}
        onManagePrecios={handleAbrirGestionarPrecios}
      />

      {/* Modal: Crear Producto */}
      {mostrarCrear && (
        <ProductosCreate
          onClose={handleCerrarCrear}
          onSubmit={handleCrear}
          loading={creando}
        />
      )}

      {/* Modal: Editar Producto */}
      {productoEditando && (
        <ProductosEdit
          productoId={productoEditando}
          onClose={handleCerrarEditar}
          onSubmit={handleEditar}
          loading={editando}
        />
      )}

      {/* Modal: Eliminar Producto */}
      {productoEliminando && (
        <ProductosDelete
          producto={productoEliminando}
          onClose={handleCerrarEliminar}
          onConfirm={handleEliminar}
          loading={eliminando}
        />
      )}

      {/* Modal: Gestionar Precios */}
      {productoGestionandoPrecios && (
        <ProductosPrecios
          productoId={productoGestionandoPrecios.id}
          productoNombre={productoGestionandoPrecios.nombre}
          onClose={handleCerrarGestionarPrecios}
          onUpdate={handleActualizarPrecios}
          onSuccess={showSuccess}
          onError={showError}
        />
      )}

      {/* Toast notifications */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          duration={toast.duration}
          onClose={hideToast}
        />
      )}
    </div>
  );
}
