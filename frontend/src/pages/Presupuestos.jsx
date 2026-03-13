import { useState, useEffect, useCallback, useMemo } from 'react';
import { FiFileText, FiRefreshCw, FiPlus, FiAlertCircle, FiEdit2, FiTrash2, FiX, FiDownload } from 'react-icons/fi';
import presupuestosService from '../services/presupuestosService';
import modelosiPhoneService from '../services/modelosiPhoneService';
import { useAuth } from '../contexts/AuthContext.jsx';
import NuevoPresupuesto from '../components/presupuestos/NuevoPresupuesto.jsx';
import { useDollarBlue } from '../contexts/DollarBlueContext.jsx';

const AUTO_REFRESH_INTERVAL = 60000; // 60 segundos
import './Presupuestos.css';

const initialSellado = {
  modelo: '',
  almacenamiento: '',
  precioUSD: '',
  oferta_tarjeta: ''
};

const initialUsado = {
  modelo: '',
  almacenamiento: '',
  bateria: '',
  precioUSD: '',
  oferta_tarjeta: ''
};

const initialMultimarca = {
  marca: '',
  modelo: '',
  almacenamiento: '',
  ram: '',
  precioARS: '',
  oferta_tarjeta: ''
};

const EMPTY_REFERENCIAS = {
  iphone_sellados: [],
  iphone_usados: [],
  multimarca: []
};

const currencyFormatter = (currency = 'USD') =>
  new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2
  });

const formatCurrency = (value, currency = 'USD') => {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return currencyFormatter(currency).format(value);
};

const ReferenciaModal = ({ isOpen, title, onClose, children }) => {
  if (!isOpen) return null;

  // Modal solo se cierra con el botón de cruz, no al hacer clic fuera

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal-content">
        <header className="modal-header">
          <h2>{title}</h2>
          <button type="button" className="btn-close" onClick={onClose} aria-label="Cerrar modal">
            <FiX />
          </button>
        </header>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
};

// Función helper para prevenir el cambio de valor al hacer scroll en inputs numéricos
const preventScrollOnNumberInput = (e) => {
  e.target.blur();
  e.preventDefault();
  e.stopPropagation();
};

export default function Presupuestos() {
  const { sucursalId, initializing } = useAuth();
  const numericSucursalId = Number(sucursalId) || null;
  const { usdBlue } = useDollarBlue();
  const dolarBlueValue = useMemo(() => {
    const parsed = Number(usdBlue);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }, [usdBlue]);

  const [refs, setRefs] = useState(EMPTY_REFERENCIAS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState({
    sellado: false,
    usado: false,
    multimarca: false
  });
  const [editingSelladoId, setEditingSelladoId] = useState(null);
  const [editingUsadoId, setEditingUsadoId] = useState(null);
  const [editingMultimarcaId, setEditingMultimarcaId] = useState(null);
  const [nuevoSellado, setNuevoSellado] = useState(initialSellado);
  const [nuevoUsado, setNuevoUsado] = useState(initialUsado);
  const [nuevoMultimarca, setNuevoMultimarca] = useState(initialMultimarca);
  const [modalOpen, setModalOpen] = useState({
    sellado: false,
    usado: false,
    multimarca: false
  });
  const [modelos, setModelos] = useState([]);
  const [loadingModelos, setLoadingModelos] = useState(false);
  const [modelosError, setModelosError] = useState(null);
  const [modeloSeleccionado, setModeloSeleccionado] = useState({
    sellado: '',
    usado: ''
  });
  const [almacenamientosDisponibles, setAlmacenamientosDisponibles] = useState({
    sellado: [],
    usado: []
  });
  const [loadingAlmacenamientos, setLoadingAlmacenamientos] = useState({
    sellado: false,
    usado: false
  });
  const [nuevoPresupuestoOpen, setNuevoPresupuestoOpen] = useState(false);

  const modeloOrderMap = useMemo(() => {
    const order = new Map();
    modelos.forEach((modeloItem, index) => {
      const modelName = typeof modeloItem === 'string' ? modeloItem : modeloItem?.modelo;
      if (modelName) {
        order.set(modelName, index);
      }
    });
    return order;
  }, [modelos]);

  const loadReferencias = useCallback(
    async ({ showLoading = true } = {}) => {
      if (initializing) return;
      try {
        if (showLoading) {
          setLoading(true);
        }
        setError(null);

        if (!numericSucursalId) {
          throw new Error('Tu usuario no tiene una sucursal asignada para ver las tablas de presupuestos');
        }

        const data = await presupuestosService.getAll();
        const filterBySucursal = collection =>
          (Array.isArray(collection) ? collection : []).filter(
            item => Number(item?.id_sucursal ?? item?.sucursal_id) === numericSucursalId
          );

        setRefs({
          iphone_sellados: filterBySucursal(data.iphone_sellados),
          iphone_usados: filterBySucursal(data.iphone_usados),
          multimarca: filterBySucursal(data.multimarca)
        });
      } catch (err) {
        console.error('Error al cargar tablas de referencia:', err);
        setError(err.message);
        setRefs(EMPTY_REFERENCIAS);
      } finally {
        if (showLoading) {
          setLoading(false);
        }
      }
    },
    [initializing, numericSucursalId]
  );

  const loadModelos = useCallback(async () => {
    try {
      setLoadingModelos(true);
      setModelosError(null);
      const data = await modelosiPhoneService.getAll();
      setModelos(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error al cargar modelos de iPhone:', err);
      setModelosError(err.message || 'No se pudieron cargar los modelos de iPhone');
    } finally {
      setLoadingModelos(false);
    }
  }, []);

  useEffect(() => {
    loadReferencias();
  }, [loadReferencias]);

  useEffect(() => {
    if (!numericSucursalId || initializing) {
      return undefined;
    }
    const intervalId = setInterval(() => {
      void loadReferencias({ showLoading: false });
    }, AUTO_REFRESH_INTERVAL);

    return () => clearInterval(intervalId);
  }, [loadReferencias, numericSucursalId, initializing]);

  useEffect(() => {
    loadModelos();
  }, [loadModelos]);

  const handleInputChange = setter => event => {
    const { name, value } = event.target;
    setter(prev => ({ ...prev, [name]: value }));
  };

  const fetchOpcionesAlmacenamiento = useCallback(
    async (type, modelo, preselectedValue = '') => {
      if (!modelo) {
        setAlmacenamientosDisponibles(prev => ({ ...prev, [type]: [] }));
        return;
      }

      try {
        setLoadingAlmacenamientos(prev => ({ ...prev, [type]: true }));
        setModelosError(null);
        const opciones = await modelosiPhoneService.getOpcionesPorNombre(modelo);
        let disponibles = Array.isArray(opciones?.almacenamiento) ? opciones.almacenamiento : [];

        if (preselectedValue && !disponibles.includes(preselectedValue)) {
          disponibles = [preselectedValue, ...disponibles];
        }

        setAlmacenamientosDisponibles(prev => ({ ...prev, [type]: disponibles }));
      } catch (err) {
        console.error('Error al cargar almacenamientos:', err);
        setModelosError(err.message || 'No se pudieron cargar las opciones de almacenamiento');
        setAlmacenamientosDisponibles(prev => ({
          ...prev,
          [type]: preselectedValue ? [preselectedValue] : []
        }));
      } finally {
        setLoadingAlmacenamientos(prev => ({ ...prev, [type]: false }));
      }
    },
    []
  );

  const handleModeloSelect = (type, value) => {
    if (type === 'sellado') {
      setNuevoSellado(prev => ({ ...prev, modelo: value, almacenamiento: '' }));
    } else if (type === 'usado') {
      setNuevoUsado(prev => ({ ...prev, modelo: value, almacenamiento: '' }));
    }

    setModeloSeleccionado(prev => ({ ...prev, [type]: value }));
    setAlmacenamientosDisponibles(prev => ({ ...prev, [type]: [] }));
    fetchOpcionesAlmacenamiento(type, value);
  };

  const normalizeStorageValue = value => {
    if (!value) return Number.POSITIVE_INFINITY;
    const numeric = parseInt(value, 10);
    return Number.isNaN(numeric) ? Number.POSITIVE_INFINITY : numeric;
  };

  const sortedIphoneSellados = useMemo(() => {
    const items = Array.isArray(refs.iphone_sellados) ? [...refs.iphone_sellados] : [];
    return items.sort((a, b) => {
      const orderA = modeloOrderMap.get(a.modelo) ?? Number.MAX_SAFE_INT;
      const orderB = modeloOrderMap.get(b.modelo) ?? Number.MAX_SAFE_INT;
      if (orderA !== orderB) return orderA - orderB;

      const storageA = normalizeStorageValue(a.almacenamiento);
      const storageB = normalizeStorageValue(b.almacenamiento);
      if (storageA !== storageB) return storageA - storageB;

      const storageLabelA = a.almacenamiento || '';
      const storageLabelB = b.almacenamiento || '';
      if (storageLabelA && storageLabelB) {
        const labelCompare = storageLabelA.localeCompare(storageLabelB);
        if (labelCompare !== 0) return labelCompare;
      }

      return (a.modelo || '').localeCompare(b.modelo || '');
    });
  }, [refs.iphone_sellados, modeloOrderMap]);

  const sortedIphoneUsados = useMemo(() => {
    const items = Array.isArray(refs.iphone_usados) ? [...refs.iphone_usados] : [];
    return items.sort((a, b) => {
      const orderA = modeloOrderMap.get(a.modelo) ?? Number.MAX_SAFE_INT;
      const orderB = modeloOrderMap.get(b.modelo) ?? Number.MAX_SAFE_INT;
      if (orderA !== orderB) return orderA - orderB;

      const storageA = normalizeStorageValue(a.almacenamiento);
      const storageB = normalizeStorageValue(b.almacenamiento);
      if (storageA !== storageB) return storageA - storageB;

      const storageLabelA = a.almacenamiento || '';
      const storageLabelB = b.almacenamiento || '';
      if (storageLabelA && storageLabelB) {
        const labelCompare = storageLabelA.localeCompare(storageLabelB);
        if (labelCompare !== 0) return labelCompare;
      }

      return (a.modelo || '').localeCompare(b.modelo || '');
    });
  }, [refs.iphone_usados, modeloOrderMap]);

  const renderModeloOptions = () =>
    modelos.map(modeloItem => {
      const modelName = typeof modeloItem === 'string' ? modeloItem : modeloItem?.modelo;
      if (!modelName) return null;
      return (
        <option key={modelName} value={modelName}>
          {modelName}
        </option>
      );
    });

  const resetSelladoForm = () => {
    setNuevoSellado(initialSellado);
    setEditingSelladoId(null);
    setModeloSeleccionado(prev => ({ ...prev, sellado: '' }));
    setAlmacenamientosDisponibles(prev => ({ ...prev, sellado: [] }));
  };

  const resetUsadoForm = () => {
    setNuevoUsado(initialUsado);
    setEditingUsadoId(null);
    setModeloSeleccionado(prev => ({ ...prev, usado: '' }));
    setAlmacenamientosDisponibles(prev => ({ ...prev, usado: [] }));
  };

  const resetMultimarcaForm = () => {
    setNuevoMultimarca(initialMultimarca);
    setEditingMultimarcaId(null);
  };

  const resetFormByType = type => {
    switch (type) {
      case 'sellado':
        resetSelladoForm();
        break;
      case 'usado':
        resetUsadoForm();
        break;
      case 'multimarca':
        resetMultimarcaForm();
        break;
      default:
        break;
    }
  };

  const openModal = (type, { reset = false } = {}) => {
    if (reset) resetFormByType(type);
    setModalOpen(prev => ({ ...prev, [type]: true }));
  };

  const closeModal = (type, { reset = true } = {}) => {
    if (reset) resetFormByType(type);
    setModalOpen(prev => ({ ...prev, [type]: false }));
  };

  const handleSubmitSellado = async event => {
    event.preventDefault();
    setSaving(prev => ({ ...prev, sellado: true }));
    try {
      const payload = {
        ...nuevoSellado,
        precioUSD: Number(nuevoSellado.precioUSD || 0),
        oferta_tarjeta: nuevoSellado.oferta_tarjeta ? Number(nuevoSellado.oferta_tarjeta) : null
      };

      if (editingSelladoId) {
        await presupuestosService.updateSellado(editingSelladoId, payload);
      } else {
        await presupuestosService.createSellado(payload);
      }

      resetSelladoForm();
      closeModal('sellado', { reset: false });
      await loadReferencias();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(prev => ({ ...prev, sellado: false }));
    }
  };

  const handleSubmitUsado = async event => {
    event.preventDefault();
    setSaving(prev => ({ ...prev, usado: true }));
    try {
      const payload = {
        ...nuevoUsado,
        precioUSD: Number(nuevoUsado.precioUSD || 0),
        oferta_tarjeta: nuevoUsado.oferta_tarjeta ? Number(nuevoUsado.oferta_tarjeta) : null
      };

      if (editingUsadoId) {
        await presupuestosService.updateUsado(editingUsadoId, payload);
      } else {
        await presupuestosService.createUsado(payload);
      }

      resetUsadoForm();
      closeModal('usado', { reset: false });
      await loadReferencias();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(prev => ({ ...prev, usado: false }));
    }
  };

  const handleSubmitMultimarca = async event => {
    event.preventDefault();
    setSaving(prev => ({ ...prev, multimarca: true }));
    try {
      const payload = {
        ...nuevoMultimarca,
        precioARS: Number(nuevoMultimarca.precioARS || 0),
        oferta_tarjeta: nuevoMultimarca.oferta_tarjeta ? Number(nuevoMultimarca.oferta_tarjeta) : null
      };

      if (editingMultimarcaId) {
        await presupuestosService.updateMultimarca(editingMultimarcaId, payload);
      } else {
        await presupuestosService.createMultimarca(payload);
      }

      resetMultimarcaForm();
      closeModal('multimarca', { reset: false });
      await loadReferencias();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(prev => ({ ...prev, multimarca: false }));
    }
  };

  const startEditSellado = item => {
    setNuevoSellado({
      modelo: item.modelo,
      almacenamiento: item.almacenamiento,
      precioUSD: item.precioUSD ?? '',
      oferta_tarjeta: item.oferta_tarjeta ?? ''
    });
    setEditingSelladoId(item.id);
    setModeloSeleccionado(prev => ({ ...prev, sellado: item.modelo }));
    setAlmacenamientosDisponibles(prev => ({
      ...prev,
      sellado: item.almacenamiento ? [item.almacenamiento] : []
    }));
    openModal('sellado');
    fetchOpcionesAlmacenamiento('sellado', item.modelo, item.almacenamiento);
  };

  const startEditUsado = item => {
    setNuevoUsado({
      modelo: item.modelo,
      almacenamiento: item.almacenamiento,
      bateria: item.bateria,
      precioUSD: item.precioUSD ?? '',
      oferta_tarjeta: item.oferta_tarjeta ?? ''
    });
    setEditingUsadoId(item.id);
    setModeloSeleccionado(prev => ({ ...prev, usado: item.modelo }));
    setAlmacenamientosDisponibles(prev => ({
      ...prev,
      usado: item.almacenamiento ? [item.almacenamiento] : []
    }));
    openModal('usado');
    fetchOpcionesAlmacenamiento('usado', item.modelo, item.almacenamiento);
  };

  const startEditMultimarca = item => {
    setNuevoMultimarca({
      marca: item.marca,
      modelo: item.modelo,
      almacenamiento: item.almacenamiento ?? '',
      ram: item.ram ?? '',
      precioARS: item.precioARS ?? '',
      oferta_tarjeta: item.oferta_tarjeta ?? ''
    });
    setEditingMultimarcaId(item.id);
    openModal('multimarca');
  };

  const handleDelete = async (tipo, id, label) => {
    const confirmMessage = `¿Seguro que quieres eliminar "${label}" de ${tipo}?`;
    if (typeof window !== 'undefined' && !window.confirm(confirmMessage)) {
      return;
    }
    try {
      switch (tipo) {
        case 'iphone_sellado':
          await presupuestosService.removeSellado(id);
          if (editingSelladoId === id) resetSelladoForm();
          break;
        case 'iphone_usado':
          await presupuestosService.removeUsado(id);
          if (editingUsadoId === id) resetUsadoForm();
          break;
        case 'multimarca':
          await presupuestosService.removeMultimarca(id);
          if (editingMultimarcaId === id) resetMultimarcaForm();
          break;
        default:
          break;
      }
      await loadReferencias();
    } catch (err) {
      setError(err.message);
    }
  };

  const isEditingSellado = editingSelladoId !== null;
  const isEditingUsado = editingUsadoId !== null;
  const isEditingMultimarca = editingMultimarcaId !== null;

  const formatPrecioContadoARS = useCallback(
    precioUSD => {
      if (precioUSD === null || precioUSD === undefined || !dolarBlueValue) return '—';
      const subtotal = Number(precioUSD) * dolarBlueValue;
      if (!Number.isFinite(subtotal)) return '—';
      return formatCurrency(subtotal, 'ARS');
    },
    [dolarBlueValue]
  );

  const descargarListaCSV = useCallback(() => {
    try {
      const rows = [];

      // Encabezado para iPhone Sellados
      rows.push(['=== iPhone Sellados ===']);
      rows.push(['Modelo', 'Almacenamiento', 'Precio USD', 'Oferta Tarjeta USD', 'Precio Contado ARS']);
      
      sortedIphoneSellados.forEach(item => {
        const precioContado = dolarBlueValue && item.precioUSD 
          ? (Number(item.precioUSD) * dolarBlueValue).toFixed(2)
          : '';
        rows.push([
          item.modelo || '',
          item.almacenamiento || '',
          item.precioUSD ? Number(item.precioUSD).toFixed(2) : '',
          item.oferta_tarjeta ? Number(item.oferta_tarjeta).toFixed(2) : '',
          precioContado
        ]);
      });

      // Espacio entre secciones
      rows.push([]);

      // Encabezado para iPhone Usados
      rows.push(['=== iPhone Usados ===']);
      rows.push(['Modelo', 'Almacenamiento', 'Batería', 'Precio USD', 'Oferta Tarjeta USD', 'Precio Contado ARS']);
      
      sortedIphoneUsados.forEach(item => {
        const precioContado = dolarBlueValue && item.precioUSD 
          ? (Number(item.precioUSD) * dolarBlueValue).toFixed(2)
          : '';
        rows.push([
          item.modelo || '',
          item.almacenamiento || '',
          item.bateria || '',
          item.precioUSD ? Number(item.precioUSD).toFixed(2) : '',
          item.oferta_tarjeta ? Number(item.oferta_tarjeta).toFixed(2) : '',
          precioContado
        ]);
      });

      // Espacio entre secciones
      rows.push([]);

      // Encabezado para Multimarca
      rows.push(['=== Equipos Multimarca ===']);
      rows.push(['Marca', 'Modelo', 'Almacenamiento', 'RAM', 'Precio ARS', 'Oferta Tarjeta ARS']);
      
      refs.multimarca.forEach(item => {
        rows.push([
          item.marca || '',
          item.modelo || '',
          item.almacenamiento || '',
          item.ram || '',
          item.precioARS ? Number(item.precioARS).toFixed(2) : '',
          item.oferta_tarjeta ? Number(item.oferta_tarjeta).toFixed(2) : ''
        ]);
      });

      // Convertir a CSV
      const csvContent = rows
        .map(row => 
          row.map(cell => {
            // Escapar comillas y envolver en comillas si contiene comas, saltos de línea o comillas
            const cellStr = String(cell || '');
            if (cellStr.includes(',') || cellStr.includes('"') || cellStr.includes('\n')) {
              return `"${cellStr.replace(/"/g, '""')}"`;
            }
            return cellStr;
          }).join(',')
        )
        .join('\n');

      // Crear blob y descargar
      const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' }); // BOM para Excel
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `lista_precios_presupuestos_${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Error al generar CSV:', err);
      setError('Error al generar el archivo CSV');
    }
  }, [sortedIphoneSellados, sortedIphoneUsados, refs.multimarca, dolarBlueValue]);

  return (
    <div className="presupuestos-page">
      <div className="page-header">
        <div className="page-header-title">
          <h1>
            <FiFileText className="page-icon" />
            Tablas de Precios de Presupuestos
          </h1>
          <p className="page-subtitle">
            Consulta y actualiza los valores de referencia para iPhone y equipos multimarca
          </p>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="btn-primary"
            onClick={() => setNuevoPresupuestoOpen(true)}
            disabled={!numericSucursalId}
          >
            <FiPlus /> Nuevo Presupuesto
          </button>
          <button onClick={loadReferencias} className="btn-refresh" disabled={loading}>
            <FiRefreshCw className={loading ? 'spinning' : ''} />
            Actualizar
          </button>
          <button onClick={descargarListaCSV} className="btn-refresh" disabled={loading}>
            <FiDownload />
            Descargar lista
          </button>
        </div>
      </div>

      {error && (
        <div className="error-message">
          <FiAlertCircle /> Error: {error}
        </div>
      )}

      {loading ? (
        <div className="loading">Cargando información...</div>
      ) : (
        <>
          <section className="referencia-section">
            <header className="referencia-header">
              <div>
                <h2>iPhone Usados</h2>
                <p>Tabla de referencia para equipos usados con detalle de batería.</p>
              </div>
              <button
                type="button"
                className="referencia-add-btn"
                onClick={() => openModal('usado', { reset: true })}
              >
                <FiPlus /> Nueva referencia
              </button>
            </header>
            <div className="referencia-content">
              {sortedIphoneUsados.length === 0 ? (
                <div className="referencia-empty-state">
                  <p>No hay registros disponibles</p>
                </div>
              ) : (
                <div className="referencia-grid">
                  {sortedIphoneUsados.map(item => (
                    <div key={item.id} className="referencia-card">
                      <div className="referencia-card-header">
                        <div className="referencia-card-title">
                          <h3>{item.modelo}</h3>
                          <p className="referencia-card-subtitle">{item.almacenamiento}</p>
                        </div>
                        <div className="referencia-card-actions">
                          <button
                            type="button"
                            className="referencia-card-action-btn"
                            onClick={() => startEditUsado(item)}
                            title="Editar"
                          >
                            <FiEdit2 />
                          </button>
                          <button
                            type="button"
                            className="referencia-card-action-btn danger"
                            onClick={() =>
                              handleDelete('iphone_usado', item.id, `${item.modelo} ${item.almacenamiento}`)
                            }
                            title="Eliminar"
                          >
                            <FiTrash2 />
                          </button>
                        </div>
                      </div>
                      <div className="referencia-card-body">
                        <div className="referencia-info-row">
                          <span className="referencia-info-label">Batería:</span>
                          <span className="referencia-info-value">{item.bateria || '—'}</span>
                        </div>
                        <div className="referencia-info-row">
                          <span className="referencia-info-label">Precio USD:</span>
                          <span className="referencia-info-value">{formatCurrency(item.precioUSD, 'USD')}</span>
                        </div>
                        {item.oferta_tarjeta && (
                          <div className="referencia-info-row">
                            <span className="referencia-info-label">Oferta Tarjeta USD:</span>
                            <span className="referencia-info-value">{formatCurrency(item.oferta_tarjeta, 'USD')}</span>
                          </div>
                        )}
                        <div className="referencia-info-row">
                          <span className="referencia-info-label">Precio contado ARS:</span>
                          <span className="referencia-info-value precio-ars">{formatPrecioContadoARS(item.precioUSD)}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <ReferenciaModal
              isOpen={modalOpen.usado}
              title={isEditingUsado ? 'Editar referencia de iPhone usado' : 'Nueva referencia de iPhone usado'}
              onClose={() => closeModal('usado')}
            >
              <form className="referencia-form modal-form" onSubmit={handleSubmitUsado}>
                <div className="form-row">
                  <div className="form-group">
                    <label>Modelo *</label>
                    <select
                      name="modelo"
                      value={modeloSeleccionado.usado}
                      onChange={event => handleModeloSelect('usado', event.target.value)}
                      className="form-input"
                      disabled={loadingModelos}
                      required
                    >
                      <option value="">{loadingModelos ? 'Cargando modelos...' : 'Seleccionar modelo'}</option>
                      {renderModeloOptions()}
                    </select>
                    {modelosError && (
                      <p
                        className="form-helper-text"
                        style={{ color: '#dc2626', fontSize: '0.85rem', marginTop: '0.25rem' }}
                      >
                        {modelosError}
                      </p>
                    )}
                  </div>
                  <div className="form-group">
                    <label>Almacenamiento *</label>
                    <select
                      name="almacenamiento"
                      value={nuevoUsado.almacenamiento}
                      onChange={handleInputChange(setNuevoUsado)}
                      className="form-input"
                      disabled={!modeloSeleccionado.usado || loadingAlmacenamientos.usado}
                      required
                    >
                      <option value="">
                        {!modeloSeleccionado.usado
                          ? 'Selecciona un modelo primero'
                          : loadingAlmacenamientos.usado
                          ? 'Cargando opciones...'
                          : 'Seleccionar almacenamiento'}
                      </option>
                      {almacenamientosDisponibles.usado.map(opcion => (
                        <option key={opcion} value={opcion}>
                          {opcion}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Batería *</label>
                    <input
                      name="bateria"
                      value={nuevoUsado.bateria}
                      onChange={handleInputChange(setNuevoUsado)}
                      className="form-input"
                      placeholder="Ej: 93%"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Precio USD *</label>
                    <input
                      name="precioUSD"
                      type="number"
                      step="0.01"
                      min="0"
                      value={nuevoUsado.precioUSD}
                      onWheel={preventScrollOnNumberInput}
                      onChange={handleInputChange(setNuevoUsado)}
                      className="form-input"
                      required
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label>Oferta Tarjeta USD</label>
                  <input
                    name="oferta_tarjeta"
                    type="number"
                    step="0.01"
                    min="0"
                    value={nuevoUsado.oferta_tarjeta}
                    onWheel={preventScrollOnNumberInput}
                    onChange={handleInputChange(setNuevoUsado)}
                    className="form-input"
                    placeholder="Opcional"
                  />
                </div>
                <div className="form-actions stacked">
                  {isEditingUsado && (
                    <button
                      type="button"
                      className="btn-cancel"
                      onClick={() => closeModal('usado')}
                      disabled={saving.usado}
                    >
                      Cancelar
                    </button>
                  )}
                  <button type="submit" className="btn-submit" disabled={saving.usado}>
                    {saving.usado ? 'Guardando...' : isEditingUsado ? 'Actualizar' : 'Guardar'}
                  </button>
                </div>
              </form>
            </ReferenciaModal>
          </section>

          <section className="referencia-section">
            <header className="referencia-header">
              <div>
                <h2>iPhone Sellados</h2>
                <p>Precios base en dólares utilizados como referencia para equipos sellados.</p>
              </div>
              <button
                type="button"
                className="referencia-add-btn"
                onClick={() => openModal('sellado', { reset: true })}
              >
                <FiPlus /> Nueva referencia
              </button>
            </header>
            <div className="referencia-content">
              {sortedIphoneSellados.length === 0 ? (
                <div className="referencia-empty-state">
                  <p>No hay registros disponibles</p>
                </div>
              ) : (
                <div className="referencia-grid">
                  {sortedIphoneSellados.map(item => (
                    <div key={item.id} className="referencia-card">
                      <div className="referencia-card-header">
                        <div className="referencia-card-title">
                          <h3>{item.modelo}</h3>
                          <p className="referencia-card-subtitle">{item.almacenamiento}</p>
                        </div>
                        <div className="referencia-card-actions">
                          <button
                            type="button"
                            className="referencia-card-action-btn"
                            onClick={() => startEditSellado(item)}
                            title="Editar"
                          >
                            <FiEdit2 />
                          </button>
                          <button
                            type="button"
                            className="referencia-card-action-btn danger"
                            onClick={() =>
                              handleDelete('iphone_sellado', item.id, `${item.modelo} ${item.almacenamiento}`)
                            }
                            title="Eliminar"
                          >
                            <FiTrash2 />
                          </button>
                        </div>
                      </div>
                      <div className="referencia-card-body">
                        <div className="referencia-info-row">
                          <span className="referencia-info-label">Precio USD:</span>
                          <span className="referencia-info-value">{formatCurrency(item.precioUSD, 'USD')}</span>
                        </div>
                        {item.oferta_tarjeta && (
                          <div className="referencia-info-row">
                            <span className="referencia-info-label">Oferta Tarjeta USD:</span>
                            <span className="referencia-info-value">{formatCurrency(item.oferta_tarjeta, 'USD')}</span>
                          </div>
                        )}
                        <div className="referencia-info-row">
                          <span className="referencia-info-label">Precio contado ARS:</span>
                          <span className="referencia-info-value precio-ars">{formatPrecioContadoARS(item.precioUSD)}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <ReferenciaModal
              isOpen={modalOpen.sellado}
              title={isEditingSellado ? 'Editar referencia de iPhone sellado' : 'Nueva referencia de iPhone sellado'}
              onClose={() => closeModal('sellado')}
            >
              <form className="referencia-form modal-form" onSubmit={handleSubmitSellado}>
                <div className="form-row">
                  <div className="form-group">
                    <label>Modelo *</label>
                    <select
                      name="modelo"
                      value={modeloSeleccionado.sellado}
                      onChange={event => handleModeloSelect('sellado', event.target.value)}
                      className="form-input"
                      disabled={loadingModelos}
                      required
                    >
                      <option value="">{loadingModelos ? 'Cargando modelos...' : 'Seleccionar modelo'}</option>
                      {renderModeloOptions()}
                    </select>
                    {modelosError && (
                      <p
                        className="form-helper-text"
                        style={{ color: '#dc2626', fontSize: '0.85rem', marginTop: '0.25rem' }}
                      >
                        {modelosError}
                      </p>
                    )}
                  </div>
                  <div className="form-group">
                    <label>Almacenamiento *</label>
                    <select
                      name="almacenamiento"
                      value={nuevoSellado.almacenamiento}
                      onChange={handleInputChange(setNuevoSellado)}
                      className="form-input"
                      disabled={!modeloSeleccionado.sellado || loadingAlmacenamientos.sellado}
                      required
                    >
                      <option value="">
                        {!modeloSeleccionado.sellado
                          ? 'Selecciona un modelo primero'
                          : loadingAlmacenamientos.sellado
                          ? 'Cargando opciones...'
                          : 'Seleccionar almacenamiento'}
                      </option>
                      {almacenamientosDisponibles.sellado.map(opcion => (
                        <option key={opcion} value={opcion}>
                          {opcion}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Precio USD *</label>
                    <input
                      name="precioUSD"
                      type="number"
                      step="0.01"
                      min="0"
                      value={nuevoSellado.precioUSD}
                      onWheel={preventScrollOnNumberInput}
                      onChange={handleInputChange(setNuevoSellado)}
                      className="form-input"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Oferta Tarjeta USD</label>
                    <input
                      name="oferta_tarjeta"
                      type="number"
                      step="0.01"
                      min="0"
                      value={nuevoSellado.oferta_tarjeta}
                      onWheel={preventScrollOnNumberInput}
                      onChange={handleInputChange(setNuevoSellado)}
                      className="form-input"
                      placeholder="Opcional"
                    />
                  </div>
                </div>
                <div className="form-actions stacked">
                  {isEditingSellado && (
                    <button
                      type="button"
                      className="btn-cancel"
                      onClick={() => closeModal('sellado')}
                      disabled={saving.sellado}
                    >
                      Cancelar
                    </button>
                  )}
                  <button type="submit" className="btn-submit" disabled={saving.sellado}>
                    {saving.sellado ? 'Guardando...' : isEditingSellado ? 'Actualizar' : 'Guardar'}
                  </button>
                </div>
              </form>
            </ReferenciaModal>
          </section>

          <section className="referencia-section">
            <header className="referencia-header">
              <div>
                <h2>Equipos Multimarca</h2>
                <p>Lista de precios en pesos argentinos para accesorios y otros dispositivos.</p>
              </div>
              <button
                type="button"
                className="referencia-add-btn"
                onClick={() => openModal('multimarca', { reset: true })}
              >
                <FiPlus /> Nueva referencia
              </button>
            </header>
            <div className="referencia-content">
              {refs.multimarca.length === 0 ? (
                <div className="referencia-empty-state">
                  <p>No hay registros disponibles</p>
                </div>
              ) : (
                <div className="referencia-grid">
                  {refs.multimarca.map(item => (
                    <div key={item.id} className="referencia-card">
                      <div className="referencia-card-header">
                        <div className="referencia-card-title">
                          <h3>{item.marca} {item.modelo}</h3>
                          {(item.almacenamiento || item.ram) && (
                            <p className="referencia-card-subtitle">
                              {[item.almacenamiento, item.ram].filter(Boolean).join(' • ')}
                            </p>
                          )}
                        </div>
                        <div className="referencia-card-actions">
                          <button
                            type="button"
                            className="referencia-card-action-btn"
                            onClick={() => startEditMultimarca(item)}
                            title="Editar"
                          >
                            <FiEdit2 />
                          </button>
                          <button
                            type="button"
                            className="referencia-card-action-btn danger"
                            onClick={() =>
                              handleDelete('multimarca', item.id, `${item.marca} ${item.modelo}`)
                            }
                            title="Eliminar"
                          >
                            <FiTrash2 />
                          </button>
                        </div>
                      </div>
                      <div className="referencia-card-body">
                        {item.almacenamiento && (
                          <div className="referencia-info-row">
                            <span className="referencia-info-label">Almacenamiento:</span>
                            <span className="referencia-info-value">{item.almacenamiento}</span>
                          </div>
                        )}
                        {item.ram && (
                          <div className="referencia-info-row">
                            <span className="referencia-info-label">RAM:</span>
                            <span className="referencia-info-value">{item.ram}</span>
                          </div>
                        )}
                        <div className="referencia-info-row">
                          <span className="referencia-info-label">Precio ARS:</span>
                          <span className="referencia-info-value precio-ars">{formatCurrency(item.precioARS, 'ARS')}</span>
                        </div>
                        {item.oferta_tarjeta && (
                          <div className="referencia-info-row">
                            <span className="referencia-info-label">Oferta Tarjeta ARS:</span>
                            <span className="referencia-info-value">{formatCurrency(item.oferta_tarjeta, 'ARS')}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <ReferenciaModal
              isOpen={modalOpen.multimarca}
              title={
                isEditingMultimarca ? 'Editar referencia de equipo multimarca' : 'Nueva referencia de equipo multimarca'
              }
              onClose={() => closeModal('multimarca')}
            >
              <form className="referencia-form modal-form" onSubmit={handleSubmitMultimarca}>
                <div className="form-row">
                  <div className="form-group">
                    <label>Marca *</label>
                    <input
                      name="marca"
                      value={nuevoMultimarca.marca}
                      onChange={handleInputChange(setNuevoMultimarca)}
                      className="form-input"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Modelo *</label>
                    <input
                      name="modelo"
                      value={nuevoMultimarca.modelo}
                      onChange={handleInputChange(setNuevoMultimarca)}
                      className="form-input"
                      required
                    />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Almacenamiento</label>
                    <input
                      name="almacenamiento"
                      value={nuevoMultimarca.almacenamiento}
                      onChange={handleInputChange(setNuevoMultimarca)}
                      className="form-input"
                      placeholder="Opcional"
                    />
                  </div>
                  <div className="form-group">
                    <label>RAM</label>
                    <input
                      name="ram"
                      value={nuevoMultimarca.ram}
                      onChange={handleInputChange(setNuevoMultimarca)}
                      className="form-input"
                      placeholder="Opcional"
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label>Precio ARS *</label>
                  <input
                    name="precioARS"
                    type="number"
                    step="0.01"
                    min="0"
                    value={nuevoMultimarca.precioARS}
                    onWheel={preventScrollOnNumberInput}
                    onChange={handleInputChange(setNuevoMultimarca)}
                    className="form-input"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Oferta Tarjeta ARS</label>
                  <input
                    name="oferta_tarjeta"
                    type="number"
                    step="0.01"
                    min="0"
                    value={nuevoMultimarca.oferta_tarjeta}
                    onWheel={preventScrollOnNumberInput}
                    onChange={handleInputChange(setNuevoMultimarca)}
                    className="form-input"
                    placeholder="Opcional"
                  />
                </div>
                <div className="form-actions stacked">
                  {isEditingMultimarca && (
                    <button
                      type="button"
                      className="btn-cancel"
                      onClick={() => closeModal('multimarca')}
                      disabled={saving.multimarca}
                    >
                      Cancelar
                    </button>
                  )}
                  <button type="submit" className="btn-submit" disabled={saving.multimarca}>
                    {saving.multimarca ? 'Guardando...' : isEditingMultimarca ? 'Actualizar' : 'Guardar'}
                  </button>
                </div>
              </form>
            </ReferenciaModal>
          </section>
        </>
      )}
      <NuevoPresupuesto
        isOpen={nuevoPresupuestoOpen}
        onClose={() => setNuevoPresupuestoOpen(false)}
        sucursalId={numericSucursalId}
      />
    </div>
  );
}