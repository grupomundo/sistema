import { useState, useEffect, useCallback, useRef } from 'react';
import { FiSmartphone, FiPlus, FiRefreshCw } from 'react-icons/fi';
import multimarcaService from '../../services/multimarcaService';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useToast } from '../../hooks/useToast';
import Toast from '../../components/Toast';
import MultimarcaList from './MultimarcaList';
import MultimarcaCreate from './MultimarcaCreate';
import MultimarcaEdit from './MultimarcaEdit';
import MultimarcaDelete from './MultimarcaDelete';
import './Multimarca.css';

export default function Multimarca() {
  const { sucursalId } = useAuth();
  const { toast, showSuccess, showError, hideToast } = useToast();
  const [equipos, setEquipos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const scrollRestoreRef = useRef({ pending: false, y: 0 });
  
  const [mostrarCrear, setMostrarCrear] = useState(false);
  const [equipoEditando, setEquipoEditando] = useState(null);
  const [equipoEliminando, setEquipoEliminando] = useState(null);
  
  const [creando, setCreando] = useState(false);
  const [editando, setEditando] = useState(false);
  const [eliminando, setEliminando] = useState(false);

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

  const loadEquipos = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await multimarcaService.getAll();
      setEquipos(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Error al cargar equipos multimarca');
      console.error('Error al cargar equipos multimarca:', err);
    } finally {
      setLoading(false);
      restoreScrollIfNeeded();
    }
  }, []);

  useEffect(() => {
    loadEquipos();
  }, [loadEquipos]);

  const handleAbrirCrear = () => setMostrarCrear(true);
  const handleCerrarCrear = () => setMostrarCrear(false);

  const handleCrear = async (data) => {
    try {
      setCreando(true);
      await multimarcaService.create(data);
      handleCerrarCrear();
      await loadEquipos();
      showSuccess('Equipo multimarca creado correctamente');
    } catch (err) {
      console.error('Error al crear equipo:', err);
      const errorMessage = err?.response?.data?.message || err?.message || 'Error desconocido al crear el equipo';
      showError(errorMessage);
      throw err;
    } finally {
      setCreando(false);
    }
  };

  const handleAbrirEditar = (id) => setEquipoEditando(id);
  const handleCerrarEditar = () => setEquipoEditando(null);

  const handleEditar = async (id, data) => {
    try {
      rememberScroll();
      setEditando(true);
      await multimarcaService.update(id, data);
      handleCerrarEditar();
      await loadEquipos();
      showSuccess('Equipo actualizado correctamente');
    } catch (err) {
      console.error('Error al actualizar equipo:', err);
      const errorMessage = err?.response?.data?.message || err?.message || 'Error desconocido al actualizar el equipo';
      showError(errorMessage);
      throw err;
    } finally {
      setEditando(false);
    }
  };

  const handleAbrirEliminar = async (id) => {
    try {
      const equipo = await multimarcaService.getById(id);
      if (!equipo) {
        showError('No se encontró el equipo multimarca');
        return;
      }
      setEquipoEliminando(equipo);
    } catch (err) {
      console.error('Error al cargar equipo:', err);
      const errorMessage = err?.response?.data?.message || err?.message || 'Error desconocido al cargar el equipo';
      showError(errorMessage);
    }
  };

  const handleCerrarEliminar = () => setEquipoEliminando(null);

  const handleEliminar = async () => {
    if (!equipoEliminando) return;
    try {
      rememberScroll();
      setEliminando(true);
      await multimarcaService.remove(equipoEliminando.id_multimarca || equipoEliminando.id);
      handleCerrarEliminar();
      await loadEquipos();
      showSuccess('Equipo eliminado correctamente');
    } catch (err) {
      console.error('Error al eliminar equipo:', err);
      const errorMessage = err?.response?.data?.message || err?.message || 'Error desconocido al eliminar el equipo';
      showError(errorMessage);
    } finally {
      setEliminando(false);
    }
  };


  return (
    <div className="multimarca-page">
      <div className="page-header">
        <div className="page-header-title">
          <h1>
            <FiSmartphone className="page-icon" />
            Gestión de Equipos Multimarca
          </h1>
          <p className="page-subtitle">Administra el inventario de los Equipos de Multimarca</p>
        </div>
        <div className="header-actions">
          <button onClick={loadEquipos} className="btn-refresh" disabled={loading}>
            <FiRefreshCw className={loading ? 'spinning' : ''} />
            Actualizar
          </button>
          <button onClick={handleAbrirCrear} className="btn-primary">
            <FiPlus />
            Agregar equipo
          </button>
        </div>
      </div>

      <MultimarcaList
        equipos={equipos}
        loading={loading}
        error={error}
        onEdit={handleAbrirEditar}
        onDelete={handleAbrirEliminar}
        onRefresh={loadEquipos}
      />

      {mostrarCrear && (
        <MultimarcaCreate
          onClose={handleCerrarCrear}
          onSubmit={handleCrear}
          loading={creando}
        />
      )}

      {equipoEditando && (
        <MultimarcaEdit
          equipoId={equipoEditando}
          onClose={handleCerrarEditar}
          onSubmit={handleEditar}
          loading={editando}
        />
      )}

      {equipoEliminando && (
        <MultimarcaDelete
          equipo={equipoEliminando}
          onClose={handleCerrarEliminar}
          onConfirm={handleEliminar}
          loading={eliminando}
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

