import { useState, useEffect, useCallback, useRef } from 'react';
import { FiSmartphone, FiPlus, FiRefreshCw } from 'react-icons/fi';
import iphonesService from '../../services/iphonesService';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useToast } from '../../hooks/useToast';
import Toast from '../../components/Toast';
import IphonesList from './IphonesList';
import IphonesCreate from './IphonesCreate';
import IphonesEdit from './IphonesEdit';
import IphonesDelete from './IphonesDelete';
import IphonesInfoModal from './IphonesInfoModal';
import ServicioTecnicoEnviarModal from '../ServicioTecnico/ServicioTecnicoEnviarModal';
import servicioTecnicoService from '../../services/servicioTecnicoService';
import './Iphones.css';

export default function Iphones() {
  const { sucursalId } = useAuth();
  const { toast, showSuccess, showError, hideToast } = useToast();
  const [iphones, setIphones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const scrollRestoreRef = useRef({ pending: false, y: 0 });
  
  // Estados para modales
  const [mostrarCrear, setMostrarCrear] = useState(false);
  const [iphoneEditando, setIphoneEditando] = useState(null);
  const [iphoneEliminando, setIphoneEliminando] = useState(null);
  const [iphoneEnviandoServicio, setIphoneEnviandoServicio] = useState(null);
  const [iphoneVerInfo, setIphoneVerInfo] = useState(null);
  const [modoSeleccion, setModoSeleccion] = useState(false);
  
  // Estados para operaciones
  const [creando, setCreando] = useState(false);
  const [editando, setEditando] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [actualizandoEstados, setActualizandoEstados] = useState(false);
  const [enviandoServicio, setEnviandoServicio] = useState(false);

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

  const loadIphones = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await iphonesService.getAll();
      setIphones(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Error al cargar iPhones');
      console.error('Error al cargar iPhones:', err);
    } finally {
      setLoading(false);
      restoreScrollIfNeeded();
    }
  }, []);

  useEffect(() => {
    iphonesService.migrarUbicaciones()
      .catch(() => {})
      .finally(() => loadIphones());
  }, [loadIphones]);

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
      await iphonesService.create(data);
      handleCerrarCrear();
      await loadIphones();
      showSuccess('iPhone creado correctamente');
    } catch (err) {
      console.error('Error al crear iPhone:', err);
      const errorMessage = err?.response?.data?.message || err?.message || 'Error desconocido al crear el iPhone';
      showError(errorMessage);
      throw err;
    } finally {
      setCreando(false);
    }
  };

  // Handlers para editar
  const handleAbrirEditar = (id) => {
    setIphoneEditando(id);
  };

  const handleCerrarEditar = () => {
    setIphoneEditando(null);
  };

  const handleEditar = async (id, data) => {
    try {
      rememberScroll();
      setEditando(true);
      await iphonesService.update(id, data);
      handleCerrarEditar();
      await loadIphones();
      showSuccess('iPhone actualizado correctamente');
    } catch (err) {
      console.error('Error al actualizar iPhone:', err);
      const errorMessage = err?.response?.data?.message || err?.message || 'Error desconocido al actualizar el iPhone';
      showError(errorMessage);
      throw err;
    } finally {
      setEditando(false);
    }
  };

  // Handlers para eliminar
  const handleAbrirEliminar = async (id) => {
    try {
      const iphone = await iphonesService.getById(id);
      if (!iphone) {
        showError('No se encontró el iPhone seleccionado');
        return;
      }
      setIphoneEliminando(iphone);
    } catch (err) {
      console.error('Error al cargar iPhone para eliminar:', err);
      const errorMessage = err?.response?.data?.message || err?.message || 'Error desconocido al cargar el iPhone';
      showError(errorMessage);
    }
  };

  const handleCerrarEliminar = () => {
    setIphoneEliminando(null);
  };

  const handleEliminar = async () => {
    if (!iphoneEliminando) return;

    try {
      rememberScroll();
      setEliminando(true);
      await iphonesService.remove(iphoneEliminando.id_equipo || iphoneEliminando.id);
      handleCerrarEliminar();
      await loadIphones();
      showSuccess('iPhone eliminado correctamente');
    } catch (err) {
      console.error('Error al eliminar iPhone:', err);
      const errorMessage = err?.response?.data?.message || err?.message || 'Error desconocido al eliminar el iPhone';
      showError(errorMessage);
    } finally {
      setEliminando(false);
    }
  };

  // Handlers para selección múltiple
  const handleToggleModoSeleccion = () => {
    setModoSeleccion(!modoSeleccion);
  };

  const handleActualizarEstadosMasivo = async (ids, nuevoEstado) => {
    if (!ids || ids.length === 0) return;

    try {
      rememberScroll();
      setActualizandoEstados(true);
      const promesas = ids.map(id => iphonesService.updateEstado(id, nuevoEstado));
      await Promise.all(promesas);
      await loadIphones();
      showSuccess(`${ids.length} equipo(s) actualizado(s) correctamente`);
    } catch (err) {
      console.error('Error al actualizar estados:', err);
      const errorMessage = err?.response?.data?.message || err?.message || 'Error desconocido al actualizar los estados';
      showError(errorMessage);
    } finally {
      setActualizandoEstados(false);
    }
  };

  const handleCambiarUbicacionMasivo = async (ids, nuevaUbicacion) => {
    if (!ids || ids.length === 0) return;

    try {
      rememberScroll();
      setActualizandoEstados(true);
      const promesas = ids.map(id => iphonesService.update(id, { ubicacion: nuevaUbicacion || null }));
      await Promise.all(promesas);
      await loadIphones();
      showSuccess(`${ids.length} equipo(s) movido(s) correctamente`);
    } catch (err) {
      console.error('Error al cambiar ubicación:', err);
      const errorMessage = err?.response?.data?.message || err?.message || 'Error desconocido al cambiar la ubicación';
      showError(errorMessage);
    } finally {
      setActualizandoEstados(false);
    }
  };

  const handleAbrirEnviarAServicioTecnico = (iphone) => {
    setIphoneEnviandoServicio(iphone);
  };

  const handleAbrirInfo = (iphone) => {
    setIphoneVerInfo(iphone);
  };

  const handleCerrarInfo = () => {
    setIphoneVerInfo(null);
  };

  const handleCerrarEnviarAServicioTecnico = () => {
    setIphoneEnviandoServicio(null);
  };

  const handleEnviarAServicioTecnico = async (payload) => {
    try {
      setEnviandoServicio(true);
      await servicioTecnicoService.createDesdeEquipo(payload);
      handleCerrarEnviarAServicioTecnico();
      await loadIphones();
      showSuccess('Equipo enviado a servicio técnico correctamente');
    } catch (err) {
      console.error('Error al derivar equipo a servicio técnico:', err);
      const errorMessage = err?.response?.data?.message || err?.message || 'Error al enviar el equipo a servicio técnico';
      showError(errorMessage);
      throw err;
    } finally {
      setEnviandoServicio(false);
    }
  };

  return (
    <div className="iphones-page">
      <div className="page-header">
        <div className="page-header-title">
          <h1>
            <FiSmartphone className="page-icon" />
            Gestión de iPhones
          </h1>
          <p className="page-subtitle">Administra el inventario de iPhones</p>
        </div>
        <div className="header-actions">
          <button onClick={loadIphones} className="btn-refresh" disabled={loading}>
            <FiRefreshCw className={loading ? 'spinning' : ''} />
            Actualizar
          </button>
          <button 
            onClick={handleToggleModoSeleccion} 
            className={modoSeleccion ? "btn-primary active" : "btn-secondary"}
            disabled={loading}
          >
            {modoSeleccion ? 'Cancelar selección' : 'Seleccionar'}
          </button>
          <button onClick={handleAbrirCrear} className="btn-primary">
            <FiPlus />
            Agregar equipo
          </button>
        </div>
      </div>

      <IphonesList
        iphones={iphones}
        loading={loading}
        error={error}
        onEdit={handleAbrirEditar}
        onDelete={handleAbrirEliminar}
        onVerInfo={handleAbrirInfo}
        onRefresh={loadIphones}
        onEnviarAServicioTecnico={handleAbrirEnviarAServicioTecnico}
        modoSeleccion={modoSeleccion}
        onActualizarEstadosMasivo={handleActualizarEstadosMasivo}
        actualizandoEstados={actualizandoEstados}
        onCambiarUbicacionMasivo={handleCambiarUbicacionMasivo}
      />

      {/* Modal: Crear iPhone */}
      {mostrarCrear && (
        <IphonesCreate
          onClose={handleCerrarCrear}
          onSubmit={handleCrear}
          loading={creando}
        />
      )}

      {/* Modal: Editar iPhone */}
      {iphoneEditando && (
        <IphonesEdit
          iphoneId={iphoneEditando}
          onClose={handleCerrarEditar}
          onSubmit={handleEditar}
          loading={editando}
        />
      )}

      {/* Modal: Eliminar iPhone */}
      {iphoneEliminando && (
        <IphonesDelete
          iphone={iphoneEliminando}
          onClose={handleCerrarEliminar}
          onConfirm={handleEliminar}
          loading={eliminando}
        />
      )}

      {/* Modal: Información del equipo */}
      {iphoneVerInfo && (
        <IphonesInfoModal
          iphone={iphoneVerInfo}
          onClose={handleCerrarInfo}
        />
      )}

      {iphoneEnviandoServicio && (
        <ServicioTecnicoEnviarModal
          iphone={iphoneEnviandoServicio}
          onClose={handleCerrarEnviarAServicioTecnico}
          onSubmit={handleEnviarAServicioTecnico}
          loading={enviandoServicio}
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

