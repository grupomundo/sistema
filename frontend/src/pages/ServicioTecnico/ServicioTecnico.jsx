import { useState, useEffect, useCallback, useRef } from 'react';
import { FiTool, FiPlus, FiRefreshCw } from 'react-icons/fi';
import servicioTecnicoService from '../../services/servicioTecnicoService';
import clientesService from '../../services/clientesService';
import sucursalService from '../../services/sucursalService';
import { useToast } from '../../hooks/useToast';
import Toast from '../../components/Toast';
import ServicioTecnicoList from './ServicioTecnicoList';
import ServicioTecnicoCreate from './ServicioTecnicoCreate';
import ServicioTecnicoEdit from './ServicioTecnicoEdit';
import ServicioTecnicoDelete from './ServicioTecnicoDelete';
import ServicioTecnicoFinalizarModal from './ServicioTecnicoFinalizarModal';
import '../Iphones/Iphones.css';
import '../Ventas.css';

export default function ServicioTecnico() {
  const { toast, showSuccess, showError, hideToast } = useToast();
  const [servicios, setServicios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const scrollRestoreRef = useRef({ pending: false, y: 0 });
  const [stTab, setStTab] = useState('propios');

  const [mostrarCrear, setMostrarCrear] = useState(false);
  const [servicioEditando, setServicioEditando] = useState(null);
  const [servicioEliminando, setServicioEliminando] = useState(null);
  const [servicioFinalizando, setServicioFinalizando] = useState(null);
  const [observacionesPorServicio, setObservacionesPorServicio] = useState({});
  const [loadingObservaciones, setLoadingObservaciones] = useState({});
  const [addingObservacion, setAddingObservacion] = useState({});
  const [sucursales, setSucursales] = useState([]);

  const [creando, setCreando] = useState(false);
  const [editando, setEditando] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [finalizando, setFinalizando] = useState(false);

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

  const loadServicios = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await servicioTecnicoService.getAll();
      setServicios(Array.isArray(data) ? data : []);
      setObservacionesPorServicio({});
    } catch (err) {
      setError(err.message || 'Error al cargar servicios técnicos');
      console.error('Error al cargar servicios técnicos:', err);
    } finally {
      setLoading(false);
      restoreScrollIfNeeded();
    }
  }, []);

  const loadSucursales = useCallback(async () => {
    try {
      const data = await sucursalService.getAll();
      setSucursales(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error al cargar sucursales:', err);
    }
  }, []);

  useEffect(() => {
    loadServicios();
    loadSucursales();
  }, [loadServicios, loadSucursales]);

  const serviciosFiltradosPorTab = servicios.filter(s => {
    if (stTab === 'propios') return s.tipo_servicio === 'stock propio';
    if (stTab === 'garantia') return s.tipo_servicio === 'garantia';
    if (stTab === 'externos') return s.tipo_servicio === 'externo' || s.tipo_servicio === 'plan canje';
    return true;
  });

  const contadores = {
    propios: servicios.filter(s => s.tipo_servicio === 'stock propio').length,
    garantia: servicios.filter(s => s.tipo_servicio === 'garantia').length,
    externos: servicios.filter(s => s.tipo_servicio === 'externo' || s.tipo_servicio === 'plan canje').length
  };

  const handleAbrirCrear = () => setMostrarCrear(true);
  const handleCerrarCrear = () => setMostrarCrear(false);

  const handleCrear = async (data) => {
    try {
      setCreando(true);
      let idClienteFinal = data.id_cliente ?? null;

      if (!idClienteFinal && data?.cliente_nuevo?.nombre) {
        const clienteCreado = await clientesService.create(data.cliente_nuevo);
        idClienteFinal = clienteCreado?.id_cliente ?? null;
      }

      if (data.from_stock) {
        await servicioTecnicoService.createDesdeEquipo({
          id_equipo: data.id_equipo,
          id_cliente: idClienteFinal,
          id_venta: data.id_venta ?? null,
          tipo_servicio: data.tipo_servicio,
          observacion_inicial: data.observacion_inicial,
          diagnostico: data.diagnostico,
          detalle_reparacion: data.detalle_reparacion,
          detalles: data.detalles,
          costo_trabajo: data.costo_trabajo,
          precio_cobro: data.precio_cobro,
          fecha_ingreso: data.fecha_ingreso,
          fecha_trabajo: data.fecha_trabajo
        });
      } else {
        await servicioTecnicoService.create({
          ...data,
          id_cliente: idClienteFinal
        });
      }

      handleCerrarCrear();
      await loadServicios();
      showSuccess('Servicio técnico creado correctamente');
    } catch (err) {
      console.error('Error al crear servicio técnico:', err);
      const errorMessage = err?.response?.data?.message || err?.message || 'Error desconocido al crear el servicio';
      showError(errorMessage);
      throw err;
    } finally {
      setCreando(false);
    }
  };

  const handleAbrirEditar = (id) => setServicioEditando(id);
  const handleCerrarEditar = () => setServicioEditando(null);

  const handleEditar = async (id, data) => {
    try {
      rememberScroll();
      setEditando(true);
      await servicioTecnicoService.update(id, data);
      handleCerrarEditar();
      await loadServicios();
      showSuccess('Servicio técnico actualizado correctamente');
    } catch (err) {
      console.error('Error al actualizar servicio técnico:', err);
      const errorMessage = err?.response?.data?.message || err?.message || 'Error desconocido al actualizar el servicio';
      showError(errorMessage);
      throw err;
    } finally {
      setEditando(false);
    }
  };

  const handleAbrirEliminar = async (id) => {
    try {
      const servicio = await servicioTecnicoService.getById(id);
      if (!servicio) {
        showError('No se encontró el servicio seleccionado');
        return;
      }
      setServicioEliminando(servicio);
    } catch (err) {
      console.error('Error al cargar servicio para eliminar:', err);
      const errorMessage = err?.response?.data?.message || err?.message || 'Error desconocido al cargar el servicio';
      showError(errorMessage);
    }
  };

  const handleCerrarEliminar = () => setServicioEliminando(null);

  const handleEliminar = async () => {
    if (!servicioEliminando) return;
    try {
      rememberScroll();
      setEliminando(true);
      await servicioTecnicoService.remove(servicioEliminando.id_servicio || servicioEliminando.id);
      handleCerrarEliminar();
      await loadServicios();
      showSuccess('Servicio técnico eliminado correctamente');
    } catch (err) {
      console.error('Error al eliminar servicio técnico:', err);
      const errorMessage = err?.response?.data?.message || err?.message || 'Error desconocido al eliminar el servicio';
      showError(errorMessage);
    } finally {
      setEliminando(false);
    }
  };

  const handleAbrirFinalizar = async (id) => {
    try {
      const servicio = await servicioTecnicoService.getById(id);
      if (!servicio) {
        showError('No se encontró el servicio seleccionado');
        return;
      }
      setServicioFinalizando(servicio);
    } catch (err) {
      console.error('Error al cargar servicio para finalizar:', err);
      showError(err?.message || 'Error al cargar el servicio');
    }
  };

  const handleCerrarFinalizar = () => setServicioFinalizando(null);

  const handleFinalizar = async (payload) => {
    if (!servicioFinalizando) return;
    try {
      rememberScroll();
      setFinalizando(true);
      await servicioTecnicoService.finalizar(
        servicioFinalizando.id_servicio || servicioFinalizando.id,
        payload
      );
      handleCerrarFinalizar();
      await loadServicios();
      showSuccess('Servicio finalizado y equipo enviado a sucursal');
    } catch (err) {
      console.error('Error al finalizar servicio:', err);
      const errorMessage = err?.response?.data?.message || err?.message || 'Error al finalizar el servicio';
      showError(errorMessage);
      throw err;
    } finally {
      setFinalizando(false);
    }
  };

  const handleLoadObservaciones = async (idServicio) => {
    if (loadingObservaciones[idServicio]) return;
    try {
      setLoadingObservaciones(prev => ({ ...prev, [idServicio]: true }));
      const data = await servicioTecnicoService.getObservaciones(idServicio);
      setObservacionesPorServicio(prev => ({ ...prev, [idServicio]: data || [] }));
    } catch (err) {
      console.error('Error al cargar observaciones:', err);
      const errorMessage = err?.response?.data?.message || err?.message || 'Error al cargar observaciones';
      showError(errorMessage);
    } finally {
      setLoadingObservaciones(prev => ({ ...prev, [idServicio]: false }));
    }
  };

  const handleAddObservacion = async (idServicio, observacion) => {
    try {
      setAddingObservacion(prev => ({ ...prev, [idServicio]: true }));
      const creada = await servicioTecnicoService.addObservacion(idServicio, observacion);
      setObservacionesPorServicio(prev => {
        const current = prev[idServicio] || [];
        return { ...prev, [idServicio]: [...current, creada] };
      });
      showSuccess('Observación agregada');
    } catch (err) {
      console.error('Error al agregar observación:', err);
      const errorMessage = err?.response?.data?.message || err?.message || 'Error al agregar observación';
      showError(errorMessage);
      throw err;
    } finally {
      setAddingObservacion(prev => ({ ...prev, [idServicio]: false }));
    }
  };

  return (
    <div className="iphones-page servicio-tecnico-page">
      <div className="page-header">
        <div className="page-header-title">
          <h1>
            <FiTool className="page-icon" />
            Servicio Técnico
          </h1>
          <nav className="ventas-tabs">
            <button
              type="button"
              className={`ventas-tab ${stTab === 'propios' ? 'ventas-tab-active' : ''}`}
              onClick={() => setStTab('propios')}
            >
              Propios ({contadores.propios})
            </button>
            <button
              type="button"
              className={`ventas-tab ${stTab === 'garantia' ? 'ventas-tab-active' : ''}`}
              onClick={() => setStTab('garantia')}
            >
              Garantía ({contadores.garantia})
            </button>
            <button
              type="button"
              className={`ventas-tab ${stTab === 'externos' ? 'ventas-tab-active' : ''}`}
              onClick={() => setStTab('externos')}
            >
              Externos ({contadores.externos})
            </button>
          </nav>
        </div>
        <div className="header-actions">
          <button onClick={loadServicios} className="btn-refresh" disabled={loading}>
            <FiRefreshCw className={loading ? 'spinning' : ''} />
            Actualizar
          </button>
          <button onClick={handleAbrirCrear} className="btn-primary">
            <FiPlus />
            Agregar equipo
          </button>
        </div>
      </div>

      <ServicioTecnicoList
        servicios={serviciosFiltradosPorTab}
        loading={loading}
        error={error}
        onEdit={handleAbrirEditar}
        onDelete={handleAbrirEliminar}
        onFinalizar={handleAbrirFinalizar}
        onRefresh={loadServicios}
        observacionesPorServicio={observacionesPorServicio}
        loadingObservaciones={loadingObservaciones}
        onLoadObservaciones={handleLoadObservaciones}
        onAddObservacion={handleAddObservacion}
        addingObservacion={addingObservacion}
        tabActual={stTab}
      />

      {mostrarCrear && (
        <ServicioTecnicoCreate
          onClose={handleCerrarCrear}
          onSubmit={handleCrear}
          loading={creando}
        />
      )}

      {servicioEditando && (
        <ServicioTecnicoEdit
          servicioId={servicioEditando}
          onClose={handleCerrarEditar}
          onSubmit={handleEditar}
          loading={editando}
        />
      )}

      {servicioEliminando && (
        <ServicioTecnicoDelete
          servicio={servicioEliminando}
          onClose={handleCerrarEliminar}
          onConfirm={handleEliminar}
          loading={eliminando}
        />
      )}

      {servicioFinalizando && (
        <ServicioTecnicoFinalizarModal
          servicio={servicioFinalizando}
          sucursales={sucursales}
          onClose={handleCerrarFinalizar}
          onSubmit={handleFinalizar}
          loading={finalizando}
        />
      )}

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
