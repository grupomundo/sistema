import { useState, useEffect, useCallback, useMemo } from 'react';
import { pdf, PDFViewer } from '@react-pdf/renderer';
import {
  FiShield,
  FiRefreshCw,
  FiFilter,
  FiSearch,
  FiChevronDown,
  FiChevronUp,
  FiEye,
  FiPrinter,
  FiLoader,
  FiPackage,
  FiTool,
  FiX,
  FiMessageSquare
} from 'react-icons/fi';
import { garantiasService } from '../services/garantiasService';
import servicioTecnicoService from '../services/servicioTecnicoService';
import iphonesService from '../services/iphonesService';
import multimarcaService from '../services/multimarcaService';
import { useAuth } from '../contexts/AuthContext';
import GarantiaPDF from '../components/garantias/GarantiaPDF';
import GarantiaNotasModal from '../components/garantias/GarantiaNotasModal';
import './Garantias.css';

// Función simple para parsear JSON de detalles
const parseDetalles = (detalles) => {
  if (!detalles) return null;
  if (typeof detalles === 'object') return detalles;
  try {
    return JSON.parse(detalles);
  } catch {
    return null;
  }
};

const formatIMEI = (value) => {
  if (!value) return '';
  const numbers = String(value).replace(/\D/g, '').slice(0, 15);
  if (numbers.length <= 2) return numbers;
  if (numbers.length <= 8) return `${numbers.slice(0, 2)} ${numbers.slice(2)}`;
  if (numbers.length <= 14) return `${numbers.slice(0, 2)} ${numbers.slice(2, 8)} ${numbers.slice(8)}`;
  return `${numbers.slice(0, 2)} ${numbers.slice(2, 8)} ${numbers.slice(8, 14)} ${numbers.slice(14)}`;
};

export default function Garantias() {
  const {
    sucursalId,
    sucursal,
    sucursalNombre,
    sucursalDireccion,
    logoPath
  } = useAuth();
  const [garantias, setGarantias] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filtros
  const [filtroEquipo, setFiltroEquipo] = useState('');
  const [filtroTexto, setFiltroTexto] = useState('');
  const [filtroFecha, setFiltroFecha] = useState('');
  const [filtroEstado, setFiltroEstado] = useState(''); // '' | 'activa' | 'vencida' | 'por_vencer'
  const [ordenPor, setOrdenPor] = useState('fecha'); // 'fecha' | 'cliente' | 'id_garantia' | 'id_venta' | 'dias_restantes'
  const [ordenCarga, setOrdenCarga] = useState('desc'); // 'asc' | 'desc'
  const [filtrosExpandidos, setFiltrosExpandidos] = useState(false);
  const [accionesLoading, setAccionesLoading] = useState({});
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewData, setPreviewData] = useState(null);

  // Modal cambio por garantía
  const [cambioEquipoModalOpen, setCambioEquipoModalOpen] = useState(false);
  const [garantiaParaCambio, setGarantiaParaCambio] = useState(null);
  const [equipoQuery, setEquipoQuery] = useState('');
  const [equipoSeleccionado, setEquipoSeleccionado] = useState(null);
  const [equiposParaCambio, setEquiposParaCambio] = useState([]);
  const [cargandoEquipos, setCargandoEquipos] = useState(false);
  const [cambioEquipoEnviando, setCambioEquipoEnviando] = useState(false);
  const [cambioEquipoError, setCambioEquipoError] = useState(null);

  const [ejecutarGarantiaModalOpen, setEjecutarGarantiaModalOpen] = useState(false);
  const [garantiaParaEjecutar, setGarantiaParaEjecutar] = useState(null);
  const [ejecutarGarantiaObservacion, setEjecutarGarantiaObservacion] = useState('');
  const [ejecutarGarantiaEnviando, setEjecutarGarantiaEnviando] = useState(false);
  const [ejecutarGarantiaError, setEjecutarGarantiaError] = useState(null);

  const [notasModalOpen, setNotasModalOpen] = useState(false);
  const [garantiaParaNotas, setGarantiaParaNotas] = useState(null);

  // Modelos de equipos desde la base de datos (para filtro por equipo)
  const [modelosEquipos, setModelosEquipos] = useState([]);
  const [modelosEquiposLoading, setModelosEquiposLoading] = useState(false);

  const loadGarantias = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      if (!sucursalId) {
        setGarantias([]);
        setError('No se pudo obtener la sucursal. Iniciá sesión nuevamente.');
        return;
      }

      const response = await garantiasService.getGarantias({ id_sucursal: sucursalId });
      const list = Array.isArray(response?.data) ? response.data : Array.isArray(response) ? response : [];
      setGarantias(list);
    } catch (err) {
      console.error('Error al cargar garantías:', err);
      setError(err.message || 'No se pudieron cargar las garantías');
      setGarantias([]);
    } finally {
      setLoading(false);
    }
  }, [sucursalId]);

  useEffect(() => {
    loadGarantias();
  }, [loadGarantias]);

  // Cargar modelos únicos de equipos desde la base de datos (equipos_iphone + equipos_multimarca)
  useEffect(() => {
    let cancelled = false;
    setModelosEquiposLoading(true);
    Promise.all([iphonesService.getAll(), multimarcaService.getAll()])
      .then(([iphonesList, multimarcaList]) => {
        if (cancelled) return;
        const iphones = Array.isArray(iphonesList) ? iphonesList : [];
        const multimarca = Array.isArray(multimarcaList) ? multimarcaList : [];
        const seen = new Set();
        const list = [];
        iphones.forEach((e) => {
          const modelo = (e.modelo || '').trim();
          if (!modelo) return;
          const key = `iPhone|${modelo}`;
          if (seen.has(key)) return;
          seen.add(key);
          list.push({ value: key, label: modelo, tipo: 'iPhone' });
        });
        multimarca.forEach((e) => {
          const marca = (e.marca || '').trim();
          const modelo = (e.modelo || '').trim();
          if (!modelo) return;
          const key = `Multimarca|${marca}|${modelo}`;
          if (seen.has(key)) return;
          seen.add(key);
          list.push({
            value: key,
            label: marca ? `${marca} ${modelo}` : modelo,
            tipo: 'Multimarca',
            marca,
            modelo,
          });
        });
        list.sort((a, b) => (a.label || '').localeCompare(b.label || ''));
        setModelosEquipos(list);
      })
      .catch((err) => {
        if (!cancelled) {
          console.error('Error al cargar modelos de equipos:', err);
          setModelosEquipos([]);
        }
      })
      .finally(() => {
        if (!cancelled) setModelosEquiposLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  const loadEquiposParaCambio = useCallback(async () => {
    setCargandoEquipos(true);
    setCambioEquipoError(null);
    try {
      const [iphonesData, multimarcaData] = await Promise.all([
        iphonesService.getAll(),
        multimarcaService.getAll()
      ]);
      const iphonesList = Array.isArray(iphonesData) ? iphonesData : [];
      const multimarcaList = Array.isArray(multimarcaData) ? multimarcaData : [];
      const lista = [];
      iphonesList
        .filter((e) => (e.estado || '').toLowerCase() === 'disponible')
        .forEach((e) => {
          lista.push({
            key: `iphone-${e.id_equipo}`,
            tipo: 'iPhone',
            id_equipo: e.id_equipo,
            id_item: e.id_item ?? e.id_equipo,
            label: `${e.modelo || ''} ${e.almacenamiento || ''} ${e.color || ''}`.trim(),
            imei: e.imei,
            search: `${e.modelo || ''} ${e.color || ''} ${e.almacenamiento || ''} ${e.imei || ''}`.toLowerCase()
          });
        });
      multimarcaList
        .filter((e) => (e.estado || '').toLowerCase() === 'disponible')
        .forEach((e) => {
          const idEquipo = e.id_multimarca ?? e.id_equipo;
          lista.push({
            key: `multimarca-${idEquipo}`,
            tipo: 'Multimarca',
            id_equipo: idEquipo,
            id_item: e.id_item ?? idEquipo,
            label: `${e.marca || ''} ${e.modelo || ''} ${e.almacenamiento || ''}`.trim(),
            imei: e.imei,
            search: `${e.marca || ''} ${e.modelo || ''} ${e.almacenamiento || ''} ${e.imei || ''}`.toLowerCase()
          });
        });
      setEquiposParaCambio(lista);
    } catch (err) {
      console.error('Error al cargar equipos para cambio:', err);
      setCambioEquipoError(err.message || 'No se pudieron cargar los equipos disponibles');
      setEquiposParaCambio([]);
    } finally {
      setCargandoEquipos(false);
    }
  }, []);

  useEffect(() => {
    if (cambioEquipoModalOpen && garantiaParaCambio) {
      setEquipoQuery('');
      setEquipoSeleccionado(null);
      setCambioEquipoError(null);
      loadEquiposParaCambio();
    }
  }, [cambioEquipoModalOpen, garantiaParaCambio, loadEquiposParaCambio]);

  const equiposSugeridos = useMemo(() => {
    const q = equipoQuery.trim().toLowerCase();
    if (!q) return equiposParaCambio.slice(0, 8);
    return equiposParaCambio
      .filter((e) => e.search.includes(q))
      .slice(0, 8);
  }, [equiposParaCambio, equipoQuery]);

  const abrirModalCambioEquipo = useCallback((garantia) => {
    setGarantiaParaCambio(garantia);
    setCambioEquipoModalOpen(true);
  }, []);

  const cerrarModalCambioEquipo = useCallback(() => {
    setCambioEquipoModalOpen(false);
    setGarantiaParaCambio(null);
    setEquipoQuery('');
    setEquipoSeleccionado(null);
    setCambioEquipoError(null);
  }, []);

  const handleConfirmarCambioEquipo = useCallback(async () => {
    if (!garantiaParaCambio || !equipoSeleccionado) {
      setCambioEquipoError('Seleccioná un equipo del listado para reemplazar.');
      return;
    }
    const idGarantia = garantiaParaCambio?.id_garantia ?? garantiaParaCambio?.id;
    if (!idGarantia) return;
    setCambioEquipoEnviando(true);
    setCambioEquipoError(null);
    try {
      await garantiasService.cambiarEquipo(idGarantia, {
        id_equipo_nuevo: equipoSeleccionado.id_equipo,
        tipo_nuevo: equipoSeleccionado.tipo
      });
      await loadGarantias();
      cerrarModalCambioEquipo();
    } catch (err) {
      setCambioEquipoError(err.response?.data?.message || err.message || 'No se pudo realizar el cambio.');
    } finally {
      setCambioEquipoEnviando(false);
    }
  }, [garantiaParaCambio, equipoSeleccionado, loadGarantias, cerrarModalCambioEquipo]);

  const abrirModalEjecutarGarantia = useCallback((garantia) => {
    setGarantiaParaEjecutar(garantia);
    setEjecutarGarantiaObservacion('');
    setEjecutarGarantiaError(null);
    setEjecutarGarantiaModalOpen(true);
  }, []);

  const cerrarModalEjecutarGarantia = useCallback(() => {
    setEjecutarGarantiaModalOpen(false);
    setGarantiaParaEjecutar(null);
    setEjecutarGarantiaObservacion('');
    setEjecutarGarantiaError(null);
  }, []);

  const abrirModalNotas = useCallback((garantia) => {
    setGarantiaParaNotas(garantia);
    setNotasModalOpen(true);
  }, []);

  const cerrarModalNotas = useCallback(() => {
    setNotasModalOpen(false);
    setGarantiaParaNotas(null);
  }, []);

  const handleConfirmarEjecutarGarantia = useCallback(async () => {
    if (!garantiaParaEjecutar) return;
    if (!ejecutarGarantiaObservacion.trim()) {
      setEjecutarGarantiaError('La observación es obligatoria');
      return;
    }

    const detalles = garantiaParaEjecutar.detalles_parsed || parseDetalles(garantiaParaEjecutar.detalles) || {};
    const idEquipo = detalles?.id_equipo || detalles?.id_item;
    if (!idEquipo) {
      setEjecutarGarantiaError('No se pudo determinar el equipo de esta garantía');
      return;
    }

    setEjecutarGarantiaEnviando(true);
    setEjecutarGarantiaError(null);
    try {
      await servicioTecnicoService.createDesdeEquipo({
        id_equipo: idEquipo,
        id_cliente: garantiaParaEjecutar.id_cliente ?? garantiaParaEjecutar.cliente?.id_cliente ?? null,
        id_venta: garantiaParaEjecutar.id_venta ?? null,
        tipo_servicio: 'garantia',
        observacion_inicial: ejecutarGarantiaObservacion.trim(),
        fecha_ingreso: new Date().toISOString().slice(0, 10)
      });
      cerrarModalEjecutarGarantia();
      await loadGarantias();
    } catch (err) {
      setEjecutarGarantiaError(
        err?.response?.data?.message || err?.message || 'No se pudo enviar el equipo a servicio técnico'
      );
    } finally {
      setEjecutarGarantiaEnviando(false);
    }
  }, [garantiaParaEjecutar, ejecutarGarantiaObservacion, cerrarModalEjecutarGarantia, loadGarantias]);

  const limpiarFiltros = () => {
    setFiltroEquipo('');
    setFiltroTexto('');
    setFiltroFecha('');
    setFiltroEstado('');
    setOrdenPor('fecha');
    setOrdenCarga('desc');
  };

  const estaVencida = (fechaFin) => {
    if (!fechaFin) return false;
    return new Date(fechaFin) < new Date();
  };

  const estaPorVencer = (fechaFin) => {
    if (!fechaFin) return false;
    const diasRestantes = Math.ceil((new Date(fechaFin) - new Date()) / (1000 * 60 * 60 * 24));
    return diasRestantes > 0 && diasRestantes <= 30;
  };

  const garantiasFiltradas = useMemo(() => {
    return garantias
      .map((garantia) => {
        const detalles = parseDetalles(garantia.detalles);
        const fechaFin = garantia.fecha_fin;
        const vencida = fechaFin ? new Date(fechaFin) < new Date() : false;
        const porVencer = fechaFin
          ? (() => {
              const dias = Math.ceil((new Date(fechaFin) - new Date()) / (1000 * 60 * 60 * 24));
              return dias > 0 && dias <= 30;
            })()
          : false;
        const cliente = garantia?.cliente ?? null;
        const nombreCliente = cliente
          ? [cliente.nombre, cliente.apellido].filter(Boolean).join(' ').trim()
          : '';
        return {
          ...garantia,
          detalles_parsed: detalles,
          _vencida: vencida,
          _porVencer: porVencer,
          _nombreCliente: nombreCliente,
          _telefono: (cliente?.telefono || '').trim(),
          _diasRestantes:
            fechaFin != null
              ? Math.max(0, Math.ceil((new Date(fechaFin).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
              : null,
        };
      })
      .filter((garantia) => {
        const detalles = garantia.detalles_parsed || {};
        const idEquipo = detalles?.id_equipo || detalles?.id_item || garantia.id_equipo;

        // Filtro por modelo de equipo (desde BD: iPhone|modelo o Multimarca|marca|modelo)
        if (filtroEquipo) {
          const modeloDetalle = (detalles.modelo || '').trim();
          const marcaDetalle = (detalles.marca || '').trim();
          const tipoDetalle = (detalles.tipo || '').trim();
          if (filtroEquipo.startsWith('iPhone|')) {
            const modeloFiltro = filtroEquipo.slice(7);
            if (tipoDetalle !== 'iPhone' || modeloDetalle !== modeloFiltro) return false;
          } else if (filtroEquipo.startsWith('Multimarca|')) {
            const parts = filtroEquipo.split('|');
            const marcaFiltro = parts[1] || '';
            const modeloFiltro = parts[2] || '';
            if (marcaDetalle !== marcaFiltro || modeloDetalle !== modeloFiltro) return false;
          } else return false;
        }

        // Filtro por estado (activa / vencida / por vencer)
        if (filtroEstado) {
          if (filtroEstado === 'vencida' && !garantia._vencida) return false;
          if (filtroEstado === 'por_vencer' && !garantia._porVencer) return false;
          if (filtroEstado === 'activa' && (garantia._vencida || garantia._porVencer)) return false;
        }

        // Búsqueda unificada: equipo, cliente, teléfono, IMEI, ID garantía, ID venta
        if (filtroTexto) {
          const texto = filtroTexto.trim().toLowerCase();
          if (!texto) return true;
          const idGarantia = String(garantia.id_garantia ?? garantia.id ?? '');
          const idVenta = String(garantia.id_venta ?? '');
          const hayMatch =
            (detalles.modelo || '').toLowerCase().includes(texto) ||
            (detalles.marca || '').toLowerCase().includes(texto) ||
            (detalles.imei || '').toLowerCase().includes(texto) ||
            (detalles.descripcion || '').toLowerCase().includes(texto) ||
            (detalles.tipo || '').toLowerCase().includes(texto) ||
            (detalles.color || '').toLowerCase().includes(texto) ||
            (detalles.almacenamiento || '').toLowerCase().includes(texto) ||
            (garantia._nombreCliente || '').toLowerCase().includes(texto) ||
            (garantia._telefono || '').replace(/\s/g, '').includes(texto.replace(/\s/g, '')) ||
            idGarantia.includes(texto) ||
            idVenta.includes(texto);
          if (!hayMatch) return false;
        }

        if (filtroFecha && garantia.fecha_inicio) {
          const fechaInicio = new Date(garantia.fecha_inicio).toISOString().split('T')[0];
          if (fechaInicio !== filtroFecha) return false;
        }

        return true;
      })
      .sort((a, b) => {
        const dir = ordenCarga === 'asc' ? 1 : -1;
        if (ordenPor === 'fecha') {
          const fechaA = new Date(a.fecha_inicio || 0).getTime();
          const fechaB = new Date(b.fecha_inicio || 0).getTime();
          return (fechaA - fechaB) * dir;
        }
        if (ordenPor === 'cliente') {
          const na = (a._nombreCliente || '').toLowerCase();
          const nb = (b._nombreCliente || '').toLowerCase();
          return na.localeCompare(nb) * dir;
        }
        if (ordenPor === 'id_garantia') {
          const va = Number(a.id_garantia ?? a.id ?? 0);
          const vb = Number(b.id_garantia ?? b.id ?? 0);
          return (va - vb) * dir;
        }
        if (ordenPor === 'id_venta') {
          const va = Number(a.id_venta ?? 0);
          const vb = Number(b.id_venta ?? 0);
          return (va - vb) * dir;
        }
        if (ordenPor === 'dias_restantes') {
          const da = a._diasRestantes ?? 999999;
          const db = b._diasRestantes ?? 999999;
          return (da - db) * dir;
        }
        const fechaA = new Date(a.fecha_inicio || 0).getTime();
        const fechaB = new Date(b.fecha_inicio || 0).getTime();
        return (fechaA - fechaB) * dir;
      });
  }, [garantias, filtroTexto, filtroFecha, filtroEstado, filtroEquipo, ordenPor, ordenCarga]);

  const estadoBadgeClass = (estado, vencida, porVencer) => {
    if (vencida) return 'estado-cancelada';
    if (porVencer) return 'estado-sin-confirmar';
    return 'estado-confirmada';
  };

  const construirNombreEquipo = useCallback((info = {}) => {
    const tipo = (info.tipo || '').trim();
    const marca = (info.marca || '').trim();
    const modelo = (info.modelo || '').trim();
    const color = (info.color || '').trim();

    const partes = [];

    // Evita repetir el tipo cuando el modelo ya lo incluye (ej: "iPhone iPhone 14")
    if (tipo && !(modelo && modelo.toLowerCase().startsWith(tipo.toLowerCase()))) {
      partes.push(tipo);
    }

    if (marca) partes.push(marca);
    if (modelo) partes.push(modelo);

    const nombre = partes.join(' ').replace(/\s+/g, ' ').trim() || 'Equipo';
    return color ? `${nombre} (${color})` : nombre;
  }, []);

  const sucursalInfo = useMemo(() => ({
    id_sucursal: sucursal?.id_sucursal ?? sucursal?.id ?? sucursalId ?? null,
    nombre: sucursal?.nombre ?? sucursalNombre ?? 'Sucursal',
    direccion: sucursal?.direccion ?? sucursalDireccion ?? '',
    telefono: sucursal?.telefono ?? '',
    logo_url: sucursal?.logo_url ?? null,
    logo: sucursal?.logo ?? null,
    logo_path: logoPath ?? null,
  }), [sucursal, sucursalId, sucursalNombre, sucursalDireccion, logoPath]);

  const buildGarantiaPdfData = useCallback((garantia, detalles) => {
    const equipo = {
      tipo: detalles?.tipo ?? '',
      marca: detalles?.marca ?? '',
      modelo: detalles?.modelo ?? '',
      color: detalles?.color ?? '',
      almacenamiento: detalles?.almacenamiento ?? '',
      imei: detalles?.imei ?? '',
      descripcion: detalles?.descripcion ?? ''
    };

    const clienteRaw = garantia?.cliente ?? detalles?.cliente ?? null;
    const cliente =
      clienteRaw && typeof clienteRaw === 'object'
        ? clienteRaw
        : null;

    const ventaRaw = garantia?.venta ?? null;
    const venta = ventaRaw ? {
      id_venta: ventaRaw.id_venta ?? null,
      total: ventaRaw.total != null ? Number(ventaRaw.total) : null,
      cotizacion: ventaRaw.cotizacion != null ? Number(ventaRaw.cotizacion) : null,
      fecha: ventaRaw.fecha ?? null,
      items: Array.isArray(ventaRaw.items) ? ventaRaw.items : [],
      pagos: Array.isArray(ventaRaw.pagos) ? ventaRaw.pagos : [],
      plan_canje: ventaRaw.plan_canje ?? null,
      descuentos: Array.isArray(ventaRaw.descuentos) ? ventaRaw.descuentos : [],
      total_equipos: ventaRaw.total_equipos ?? 1
    } : null;

    return {
      garantia: {
        id: garantia?.id_garantia ?? garantia?.id ?? 'N/A',
        fecha_inicio: garantia?.fecha_inicio ?? null,
        fecha_fin: garantia?.fecha_fin ?? null,
        equipo
      },
      cliente,
      venta
    };
  }, []);

  const setLoadingAccion = useCallback((id, value) => {
    setAccionesLoading((prev) => ({ ...prev, [id]: value }));
  }, []);

  const createPdfUrl = useCallback(async (garantiaData) => {
    const doc = (
      <GarantiaPDF
        garantia={garantiaData.garantia}
        sucursal={sucursalInfo}
        cliente={garantiaData.cliente}
        venta={garantiaData.venta}
      />
    );
    const blob = await pdf(doc).toBlob();
    return URL.createObjectURL(blob);
  }, [sucursalInfo]);

  const fetchGarantiaActualizada = useCallback(async (garantia) => {
    const idGarantia = garantia?.id_garantia ?? garantia?.id;
    if (!idGarantia) {
      return { garantia, detalles: garantia?.detalles_parsed || parseDetalles(garantia?.detalles) || {} };
    }

    const response = await garantiasService.getGarantiaById(idGarantia);
    const garantiaActualizada = response?.data ?? response;
    const detalles = parseDetalles(garantiaActualizada?.detalles) || {};
    return { garantia: garantiaActualizada, detalles };
  }, []);

  const handleVerGarantia = useCallback(async (garantia) => {
    const idGarantia = garantia?.id_garantia ?? garantia?.id;
    if (!idGarantia) return;
    setLoadingAccion(idGarantia, true);
    setPreviewLoading(true);
    try {
      const { garantia: garantiaActualizada, detalles } = await fetchGarantiaActualizada(garantia);
      const data = buildGarantiaPdfData(garantiaActualizada, detalles);
      setPreviewData(data);
      setPreviewOpen(true);
    } catch (err) {
      console.error('Error al generar la garantía:', err);
    } finally {
      setLoadingAccion(idGarantia, false);
      setPreviewLoading(false);
    }
  }, [buildGarantiaPdfData, fetchGarantiaActualizada, setLoadingAccion]);

  const handleImprimirGarantia = useCallback(async (garantia) => {
    const idGarantia = garantia?.id_garantia ?? garantia?.id;
    if (!idGarantia) return;
    setLoadingAccion(idGarantia, true);
    try {
      const { garantia: garantiaActualizada, detalles } = await fetchGarantiaActualizada(garantia);
      const data = buildGarantiaPdfData(garantiaActualizada, detalles);
      const url = await createPdfUrl(data);
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.src = url;
      document.body.appendChild(iframe);

      const cleanup = () => {
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
        URL.revokeObjectURL(url);
      };

      iframe.onload = () => {
        setTimeout(() => {
          try {
            iframe.contentWindow?.focus();
            iframe.contentWindow?.print();
          } finally {
            setTimeout(cleanup, 60000);
          }
        }, 150);
      };
    } catch (err) {
      console.error('Error al imprimir la garantía:', err);
    } finally {
      setLoadingAccion(idGarantia, false);
    }
  }, [buildGarantiaPdfData, createPdfUrl, fetchGarantiaActualizada, setLoadingAccion]);

  const handleCerrarPreview = useCallback(() => {
    setPreviewOpen(false);
    setPreviewData(null);
  }, []);

  return (
    <div className="garantias-page">
      <div className="page-header">
        <div className="page-header-title">
          <h1>
            <FiShield className="page-icon" />
            Gestión de Garantías
          </h1>
          <p className="page-subtitle">Administra las garantías de los equipos vendidos</p>
        </div>
        <div className="header-actions">
          <button onClick={loadGarantias} className="btn-refresh" disabled={loading}>
            <FiRefreshCw className={loading ? 'spinning' : ''} />
            Actualizar
          </button>
        </div>
      </div>

      {/* Búsqueda y control de filtros */}
      <div className="garantias-controls">
        <div className="garantias-search">
          <label htmlFor="filtro-texto">Buscar</label>
          <div className="search-box">
            <FiSearch className="search-icon" />
            <input
              id="filtro-texto"
              type="text"
              placeholder="Cliente, equipo, IMEI, teléfono, ID garantía o venta..."
              value={filtroTexto}
              onChange={(e) => setFiltroTexto(e.target.value)}
              className="filter-input search-input"
            />
          </div>
        </div>
        <button
          className="btn-toggle-filters"
          onClick={() => setFiltrosExpandidos((prev) => !prev)}
          aria-label={filtrosExpandidos ? 'Ocultar filtros' : 'Mostrar filtros'}
        >
          <FiFilter className="filter-icon" />
          <span>Filtros</span>
          {filtrosExpandidos ? <FiChevronUp className="chevron-icon" /> : <FiChevronDown className="chevron-icon" />}
        </button>
      </div>

      {/* Filtros */}
      <div className={`garantias-filters ${filtrosExpandidos ? 'expanded' : 'collapsed'}`}>
        <div className="garantias-filters-header">
          <FiFilter className="filter-icon" />
          <h3>Filtros y Ordenamiento</h3>
        </div>
        <div className="garantias-filters-content">
          <div className="garantias-filter-group">
            <label htmlFor="filtro-equipo">Filtrar por modelo de equipo</label>
            <select
              id="filtro-equipo"
              value={filtroEquipo}
              onChange={(e) => setFiltroEquipo(e.target.value)}
              className="filter-select"
              disabled={modelosEquiposLoading}
            >
              <option value="">Todos los modelos</option>
              {modelosEquipos.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
            {modelosEquiposLoading && (
              <span className="garantias-filter-loading-hint">Cargando modelos...</span>
            )}
          </div>
          <div className="garantias-filter-group">
            <label htmlFor="filtro-estado">Filtrar por Estado</label>
            <select
              id="filtro-estado"
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
              className="filter-select"
            >
              <option value="">Todos los estados</option>
              <option value="activa">Activa</option>
              <option value="por_vencer">Por vencer (30 días o menos)</option>
              <option value="vencida">Vencida</option>
            </select>
          </div>
          <div className="garantias-filter-group">
            <label htmlFor="filtro-fecha">Filtrar por Fecha de Inicio</label>
            <input
              id="filtro-fecha"
              type="date"
              value={filtroFecha}
              onChange={(e) => setFiltroFecha(e.target.value)}
              className="filter-input"
            />
          </div>
          <div className="garantias-filter-group">
            <label htmlFor="orden-por">Ordenar por</label>
            <select
              id="orden-por"
              value={ordenPor}
              onChange={(e) => setOrdenPor(e.target.value)}
              className="filter-select"
            >
              <option value="fecha">Fecha de inicio</option>
              <option value="cliente">Cliente</option>
              <option value="id_garantia">ID Garantía</option>
              <option value="id_venta">ID Venta</option>
              <option value="dias_restantes">Días restantes</option>
            </select>
          </div>
          <div className="garantias-filter-group">
            <label htmlFor="orden-carga">Dirección</label>
            <select
              id="orden-carga"
              value={ordenCarga}
              onChange={(e) => setOrdenCarga(e.target.value)}
              className="filter-select"
            >
              <option value="desc">{ordenPor === 'fecha' ? 'Más reciente primero' : ordenPor === 'cliente' ? 'Z → A' : 'Mayor a menor'}</option>
              <option value="asc">{ordenPor === 'fecha' ? 'Más antiguo primero' : ordenPor === 'cliente' ? 'A → Z' : 'Menor a mayor'}</option>
            </select>
          </div>
          {(filtroTexto || filtroFecha || filtroEstado || filtroEquipo || ordenPor !== 'fecha' || ordenCarga !== 'desc') && (
            <div className="garantias-filter-group filter-clear">
              <button onClick={limpiarFiltros} className="btn-clear-filters">
                Limpiar filtros
              </button>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="error-message">
          ❌ Error: {error}
        </div>
      )}

      {loading ? (
        <div className="loading">Cargando garantías...</div>
      ) : garantiasFiltradas.length === 0 ? (
        <div className="empty-state">
          <FiShield className="empty-icon" />
          <p>No hay garantías registradas</p>
          <p className="empty-subtitle">
            {(filtroTexto || filtroFecha || filtroEstado || filtroEquipo)
              ? 'No se encontraron garantías con los filtros aplicados'
              : 'Las garantías se generan automáticamente con cada venta realizada'}
          </p>
        </div>
      ) : (
        <div className="ventas-table-container">
          <table className="ventas-table">
            <thead>
              <tr>
                <th>ID Garantía</th>
                <th>ID Venta</th>
                <th>Cliente</th>
                <th>Teléfono</th>
                <th>Equipo</th>
                <th>IMEI</th>
                <th>Almacenamiento</th>
                <th>Estado</th>
                <th>Inicio</th>
                <th>Fin</th>
                <th>Días restantes</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {garantiasFiltradas.map((garantia) => {
                const detalles = garantia.detalles_parsed || {};
                const fechaInicio = garantia.fecha_inicio;
                const fechaFin = garantia.fecha_fin;
                const vencida = garantia._vencida ?? estaVencida(fechaFin);
                const porVencer = garantia._porVencer ?? estaPorVencer(fechaFin);
                const diasRestantes = garantia._diasRestantes ?? (fechaFin != null
                  ? Math.max(0, Math.ceil((new Date(fechaFin).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
                  : null);

                const badge = estadoBadgeClass(garantia.estado, vencida, porVencer);
                const nombreEquipo = construirNombreEquipo(detalles);
                const cliente = garantia?.cliente ?? null;
                const nombreCliente = (garantia._nombreCliente !== undefined && garantia._nombreCliente !== null)
                  ? (garantia._nombreCliente || 'N/A')
                  : (cliente ? [cliente.nombre, cliente.apellido].filter(Boolean).join(' ').trim() || 'N/A' : 'N/A');
                const idGarantia = garantia?.id_garantia ?? garantia?.id;
                const accionLoading = Boolean(accionesLoading[idGarantia]);

                return (
                  <tr key={garantia.id_garantia || `${garantia.id_venta}-${garantia.fecha_inicio}`}>
                    <td className="venta-id">#{garantia.id_garantia ?? 'N/A'}</td>
                    <td className="venta-id">#{garantia.id_venta ?? 'N/A'}</td>
                    <td className="venta-cliente">{nombreCliente || 'N/A'}</td>
                    <td className="venta-metodo-pago">{cliente?.telefono || 'N/A'}</td>
                    <td className="venta-cliente">
                      {nombreEquipo}
                    </td>
                    <td className="venta-metodo-pago">{detalles.imei || 'N/A'}</td>
                    <td className="venta-total">{detalles.almacenamiento || 'N/A'}</td>
                    <td className="venta-estado">
                      <span className={`estado-badge ${badge}`}>
                        {vencida ? 'Vencida' : porVencer ? 'Por vencer' : garantia.estado || 'Activa'}
                      </span>
                    </td>
                    <td className="venta-fecha">
                      {fechaInicio
                        ? new Date(fechaInicio).toLocaleDateString('es-ES', {
                            year: 'numeric',
                            month: '2-digit',
                            day: '2-digit'
                          })
                        : 'N/A'}
                    </td>
                    <td className="venta-fecha">
                      {fechaFin
                        ? new Date(fechaFin).toLocaleDateString('es-ES', {
                            year: 'numeric',
                            month: '2-digit',
                            day: '2-digit'
                          })
                        : 'N/A'}
                    </td>
                    <td className="venta-total">{diasRestantes !== null ? diasRestantes : '—'}</td>
                    <td>
                      <div className={`garantias-acciones ${accionLoading ? 'is-loading' : ''}`}>
                        <button
                          type="button"
                          className="btn-ver-garantia"
                          onClick={() => handleVerGarantia(garantia)}
                          disabled={!idGarantia || accionLoading}
                          aria-busy={accionLoading}
                        >
                          {accionLoading ? <FiLoader className="spinning" /> : <FiEye />}
                          Ver garantía
                        </button>
                        <button
                          type="button"
                          className="btn-cambiar-equipo-garantia"
                          onClick={() => abrirModalCambioEquipo(garantia)}
                          disabled={!idGarantia || accionLoading}
                          title="Cambiar equipo por garantía"
                        >
                          <FiPackage />
                          Cambiar equipo
                        </button>
                        <button
                          type="button"
                          className="btn-ver-garantia"
                          onClick={() => abrirModalNotas(garantia)}
                          disabled={!idGarantia}
                          title="Ver notas de la garantía"
                        >
                          <FiMessageSquare />
                          Notas
                        </button>
                        <button
                          type="button"
                          className="btn-cambiar-equipo-garantia"
                          onClick={() => abrirModalEjecutarGarantia(garantia)}
                          disabled={!idGarantia || accionLoading || vencida}
                          title="Enviar equipo a servicio técnico por garantía"
                          style={{ backgroundColor: '#f59e0b', borderColor: '#f59e0b' }}
                        >
                          <FiTool />
                          Ejecutar garantía
                        </button>
                        <button
                          type="button"
                          className="btn-imprimir-garantia"
                          onClick={() => handleImprimirGarantia(garantia)}
                          disabled={!idGarantia || accionLoading}
                          aria-busy={accionLoading}
                        >
                          {accionLoading ? <FiLoader className="spinning" /> : <FiPrinter />}
                          Imprimir
                        </button>
                        {accionLoading ? (
                          <span className="garantia-loading-text">
                            Generando<span className="loading-dots">...</span>
                          </span>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {previewOpen && (
        <div className="garantia-preview-overlay" onClick={handleCerrarPreview}>
          <div className="garantia-preview-modal" onClick={(e) => e.stopPropagation()}>
            <div className="garantia-preview-header">
              <h3>Vista previa de garantía</h3>
              <button
                type="button"
                className="btn-close"
                onClick={handleCerrarPreview}
                aria-label="Cerrar vista previa"
              >
                ×
              </button>
            </div>
            <div className="garantia-preview-body">
              {previewLoading || !previewData ? (
                <div className="garantia-preview-loading">
                  <FiLoader className="spinning" />
                  Generando garantía...
                </div>
              ) : (
                <PDFViewer width="100%" height="100%">
                  <GarantiaPDF
                    garantia={previewData.garantia}
                    sucursal={sucursalInfo}
                    cliente={previewData.cliente}
                    venta={previewData.venta}
                  />
                </PDFViewer>
              )}
            </div>
          </div>
        </div>
      )}

      {ejecutarGarantiaModalOpen && garantiaParaEjecutar && (
        <div className="garantia-preview-overlay" onClick={cerrarModalEjecutarGarantia}>
          <div className="garantia-cambio-equipo-modal" onClick={(e) => e.stopPropagation()}>
            <div className="garantia-preview-header">
              <h3>Ejecutar garantía — Servicio Técnico</h3>
              <button
                type="button"
                className="btn-close"
                onClick={cerrarModalEjecutarGarantia}
                aria-label="Cerrar"
              >
                <FiX />
              </button>
            </div>
            <div className="garantia-cambio-equipo-body">
              <p className="garantia-cambio-equipo-info">
                Equipo: <strong>{construirNombreEquipo(garantiaParaEjecutar.detalles_parsed || parseDetalles(garantiaParaEjecutar.detalles) || {})}</strong>
                {(garantiaParaEjecutar.detalles_parsed || parseDetalles(garantiaParaEjecutar.detalles) || {}).imei && (
                  <span> — IMEI: {formatIMEI((garantiaParaEjecutar.detalles_parsed || parseDetalles(garantiaParaEjecutar.detalles) || {}).imei)}</span>
                )}
              </p>
              <p className="garantia-cambio-equipo-ayuda">
                El equipo será enviado a servicio técnico bajo garantía. El técnico podrá registrar el costo interno y el monto a cobrar al cliente.
              </p>
              <div className="garantia-cambio-equipo-field">
                <label htmlFor="ejecutar-garantia-obs">Observación <span style={{ color: '#dc2626' }}>*</span></label>
                <textarea
                  id="ejecutar-garantia-obs"
                  rows="3"
                  value={ejecutarGarantiaObservacion}
                  onChange={(e) => setEjecutarGarantiaObservacion(e.target.value)}
                  className="form-input garantia-cambio-input"
                  placeholder="Describir el motivo del envío a servicio técnico..."
                />
              </div>
              {ejecutarGarantiaError && (
                <div className="garantia-cambio-error">{ejecutarGarantiaError}</div>
              )}
              <div className="garantia-cambio-equipo-actions">
                <button
                  type="button"
                  className="btn-clear-filters"
                  onClick={cerrarModalEjecutarGarantia}
                  disabled={ejecutarGarantiaEnviando}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={handleConfirmarEjecutarGarantia}
                  disabled={ejecutarGarantiaEnviando}
                >
                  {ejecutarGarantiaEnviando ? <FiLoader className="spinning" /> : <FiTool />}
                  {ejecutarGarantiaEnviando ? ' Enviando...' : ' Enviar a servicio técnico'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {notasModalOpen && garantiaParaNotas && (
        <GarantiaNotasModal
          garantia={garantiaParaNotas}
          onClose={cerrarModalNotas}
        />
      )}

      {cambioEquipoModalOpen && garantiaParaCambio && (
        <div className="garantia-preview-overlay" onClick={cerrarModalCambioEquipo}>
          <div className="garantia-cambio-equipo-modal" onClick={(e) => e.stopPropagation()}>
            <div className="garantia-preview-header">
              <h3>Cambio por garantía</h3>
              <button
                type="button"
                className="btn-close"
                onClick={cerrarModalCambioEquipo}
                aria-label="Cerrar"
              >
                ×
              </button>
            </div>
            <div className="garantia-cambio-equipo-body">
              <p className="garantia-cambio-equipo-info">
                Equipo actual bajo garantía: <strong>{construirNombreEquipo(garantiaParaCambio.detalles_parsed || parseDetalles(garantiaParaCambio.detalles) || {})}</strong>
                {garantiaParaCambio.detalles_parsed?.imei && (
                  <span> — IMEI: {formatIMEI(garantiaParaCambio.detalles_parsed.imei)}</span>
                )}
              </p>
              <p className="garantia-cambio-equipo-ayuda">
                El equipo actual volverá al stock. Seleccioná el equipo de reemplazo del stock (la garantía reiniciará su fecha de inicio y fin al día de hoy).
              </p>
              <div className="garantia-cambio-equipo-field">
                <label htmlFor="buscar-equipo-cambio">Nuevo equipo (buscar por modelo, color o IMEI)</label>
                <input
                  id="buscar-equipo-cambio"
                  type="text"
                  value={equipoSeleccionado ? `${equipoSeleccionado.label}${equipoSeleccionado.imei ? ` — IMEI: ${formatIMEI(equipoSeleccionado.imei)}` : ''}` : equipoQuery}
                  onChange={(e) => {
                    setEquipoQuery(e.target.value);
                    setEquipoSeleccionado(null);
                  }}
                  className="form-input garantia-cambio-input"
                  placeholder="Escribí para buscar..."
                  autoComplete="off"
                />
                {cargandoEquipos && (
                  <span className="garantia-cambio-loading-hint">Cargando equipos disponibles...</span>
                )}
                {equiposSugeridos.length > 0 && !equipoSeleccionado && (
                  <ul className="suggestions-list garantia-cambio-suggestions">
                    {equiposSugeridos.map((equipo) => (
                      <li
                        key={equipo.key}
                        className="suggestion-item"
                        onClick={() => {
                          setEquipoSeleccionado(equipo);
                          setEquipoQuery('');
                        }}
                      >
                        <strong>#{equipo.id_equipo} {equipo.label}</strong>
                        {equipo.imei && <small>IMEI: {formatIMEI(equipo.imei)}</small>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {cambioEquipoError && (
                <div className="garantia-cambio-error">{cambioEquipoError}</div>
              )}
              <div className="garantia-cambio-equipo-actions">
                <button
                  type="button"
                  className="btn-clear-filters"
                  onClick={cerrarModalCambioEquipo}
                  disabled={cambioEquipoEnviando}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={handleConfirmarCambioEquipo}
                  disabled={!equipoSeleccionado || cambioEquipoEnviando}
                >
                  {cambioEquipoEnviando ? <FiLoader className="spinning" /> : null}
                  {cambioEquipoEnviando ? ' Realizando cambio...' : 'Confirmar cambio'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
