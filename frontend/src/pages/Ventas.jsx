import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { pdf, Document } from '@react-pdf/renderer';
import {
  FiDollarSign,
  FiPlus,
  FiRefreshCw,
  FiFilter,
  FiX,
  FiSearch,
  FiChevronDown,
  FiChevronUp,
  FiChevronLeft,
  FiChevronRight,
  FiBarChart2,
  FiArrowUp,
  FiArrowDown,
  FiUserPlus,
  FiUser,
  FiShoppingCart,
  FiTrash2,
  FiCheck,
  FiEye,
  FiEdit,
  FiPrinter,
  FiLoader,
  FiTag,
  FiCreditCard,
  FiRepeat,
  FiMoreHorizontal
} from 'react-icons/fi';
import ventasService from '../services/ventasService';
import productosService from '../services/productosService';
import iphonesService from '../services/iphonesService';
import multimarcaService from '../services/multimarcaService';
import { garantiasService } from '../services/garantiasService';
import clientesService from '../services/clientesService';
import sucursalService from '../services/sucursalService';
import vendedorService from '../services/vendedorService';
import cajaService from '../services/cajaService';
import costosService from '../services/costosService';
import mercadoPagoService from '../services/mercadoPagoService';
import naveService from '../services/naveService';
import modelosiPhoneService from '../services/modelosiPhoneService';
import { useAuth } from '../contexts/AuthContext';
import { useDollarBlue } from '../contexts/DollarBlueContext';
import { useToast } from '../hooks/useToast';
import Toast from '../components/Toast';
import GarantiaPDF, { GarantiaPage } from '../components/garantias/GarantiaPDF';
import './Ventas.css';

const formatCurrency = (value, currency = 'ARS') =>
  new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: currency === 'USD' ? 'USD' : 'ARS',
    minimumFractionDigits: 2
  }).format(Number.isFinite(value) ? value : 0);

// Función para formatear IMEI con patrón 2-6-6-1
const formatIMEI = (value) => {
  if (!value) return '';
  // Solo permitir números
  const numbers = value.replace(/\D/g, '');
  
  // Limitar a 15 dígitos
  const limited = numbers.slice(0, 15);
  
  // Aplicar formato 2-6-6-1
  if (limited.length <= 2) {
    return limited;
  } else if (limited.length <= 8) {
    return `${limited.slice(0, 2)} ${limited.slice(2)}`;
  } else if (limited.length <= 14) {
    return `${limited.slice(0, 2)} ${limited.slice(2, 8)} ${limited.slice(8)}`;
  } else {
    return `${limited.slice(0, 2)} ${limited.slice(2, 8)} ${limited.slice(8, 14)} ${limited.slice(14)}`;
  }
};

const parseDetalles = (detalles) => {
  if (!detalles) return null;
  if (typeof detalles === 'object') return detalles;
  try {
    return JSON.parse(detalles);
  } catch {
    return null;
  }
};

const getNowLocalDateTime = () => {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  const local = new Date(now.getTime() - offset * 60000);
  return local.toISOString().slice(0, 16);
};

const parseNumberInput = value => {
  if (value === '' || value === null || value === undefined) return 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const normalizeText = (value = '') =>
  value
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const RETENCION_IMPUESTO_CRED_DEB = 0.6; // 0.60%
const RETENCION_IIBB = 3.5; // 3.50%
const normalizarPorcentaje = valor => {
  const numero = Number(valor);
  if (!Number.isFinite(numero) || numero <= 0) return 0;
  // Los costos vienen como porcentaje (6.29) o decimal (0.0629)
  return numero > 1 ? numero / 100 : numero;
};

const detectTipoVenta = items => {
  if (!items.length) return 'Producto';
  const tipos = Array.from(new Set(items.map(item => item.tipo)));
  if (tipos.length === 1) return tipos[0];
  if (tipos.includes('iPhone')) return 'iPhone';
  if (tipos.includes('Multimarca')) return 'Multimarca';
  return 'Producto';
};

const calculateResumen = (items, descuentos, usdRate) => {
  const tasa = usdRate > 0 ? usdRate : 1;
  const subtotalUSD = items
    .filter(item => item.moneda === 'USD')
    .reduce((acc, item) => acc + item.precio * item.cantidad, 0);
  const subtotalARS = items
    .filter(item => item.moneda === 'ARS')
    .reduce((acc, item) => acc + item.precio * item.cantidad, 0);

  const subtotalArsTotal = subtotalARS + subtotalUSD * tasa;
  const subtotalUsdTotal = subtotalUSD + subtotalARS / tasa;

  const descuentoPorcentajeArs = subtotalArsTotal * (parseNumberInput(descuentos.porcentaje) / 100);
  const descuentoArs =
    parseNumberInput(descuentos.ars) +
    parseNumberInput(descuentos.usd) * tasa +
    descuentoPorcentajeArs;

  const totalARS = Math.max(0, subtotalArsTotal - descuentoArs);
  const descuentoUsd = subtotalUsdTotal - totalARS / tasa;

  return {
    subtotalARS: subtotalArsTotal,
    subtotalUSD: subtotalUsdTotal,
    descuentoARS: Math.min(subtotalArsTotal, descuentoArs),
    descuentoUSD: Math.max(0, descuentoUsd),
    totalARS,
    totalUSD: totalARS / tasa
  };
};

/** Extrae mensaje de error de respuestas axios o Error estándar */
const getErrorMessage = (err, fallback = 'Ha ocurrido un error. Intentá de nuevo.') => {
  if (!err) return fallback;
  const msg =
    err?.response?.data?.message ??
    err?.response?.data?.error ??
    (typeof err?.message === 'string' ? err.message : null);
  return msg && msg.trim() ? msg : fallback;
};

import Garantias from './Garantias';

export default function Ventas() {
  const { sucursalId: defaultSucursalId, user } = useAuth();
  const { usdBlue } = useDollarBlue();
  const { toast, showSuccess, showError, hideToast } = useToast();
  const [ventasTab, setVentasTab] = useState('ventas');
  const [ventas, setVentas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const scrollRestoreRef = useRef({ pending: false, y: 0 });
  const [productos, setProductos] = useState([]);
  const [iphones, setIphones] = useState([]);
  const [multimarca, setMultimarca] = useState([]);
  const [sucursales, setSucursales] = useState([]);
  const [vendedores, setVendedores] = useState([]);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [ventaSeleccionada, setVentaSeleccionada] = useState(null);
  const [mostrarDetalle, setMostrarDetalle] = useState(false);
  const [mostrarModificar, setMostrarModificar] = useState(false);
  const [ventaAEliminar, setVentaAEliminar] = useState(null);
  const [eliminandoVenta, setEliminandoVenta] = useState(false);
  const [garantiaPrompt, setGarantiaPrompt] = useState(null);
  const [garantiaPromptLoading, setGarantiaPromptLoading] = useState(false);

  // Filtros, búsqueda y ordenamiento
  const [busquedaGeneral, setBusquedaGeneral] = useState('');
  const [filtroCliente, setFiltroCliente] = useState('');
  const [filtroFechaDesde, setFiltroFechaDesde] = useState('');
  const [filtroFechaHasta, setFiltroFechaHasta] = useState('');
  const [filtroMetodo, setFiltroMetodo] = useState('Todos');
  const [filtroEstado, setFiltroEstado] = useState('Todos');
  const [montoMin, setMontoMin] = useState('');
  const [montoMax, setMontoMax] = useState('');
  const [ordenarPor, setOrdenarPor] = useState('fecha');
  const [direccionOrden, setDireccionOrden] = useState('desc');
  const [filtrosExpandidos, setFiltrosExpandidos] = useState(false);
  const [estadisticasExpandidas, setEstadisticasExpandidas] = useState(false);

  const [estadFechaDesde, setEstadFechaDesde] = useState('');
  const [estadFechaHasta, setEstadFechaHasta] = useState('');
  const [estadDatos, setEstadDatos] = useState([]);
  const [estadLoading, setEstadLoading] = useState(false);

  const resolveSucursalInfo = useCallback((idSucursal) => {
    const sucursal = sucursales.find((s) => Number(s.id_sucursal) === Number(idSucursal));
    return {
      id_sucursal: sucursal?.id_sucursal ?? idSucursal ?? null,
      nombre: sucursal?.nombre ?? 'Sucursal',
      direccion: sucursal?.direccion ?? '',
      telefono: sucursal?.telefono ?? '',
      logo_url: sucursal?.logo_url ?? null,
      logo: sucursal?.logo ?? null
    };
  }, [sucursales]);

  const buildGarantiaPdfData = useCallback((garantia) => {
    const detalles = parseDetalles(garantia?.detalles) || {};
    const equipo = {
      tipo: detalles?.tipo ?? '',
      marca: detalles?.marca ?? '',
      modelo: detalles?.modelo ?? '',
      color: detalles?.color ?? '',
      almacenamiento: detalles?.almacenamiento ?? '',
      imei: detalles?.imei ?? '',
      descripcion: detalles?.descripcion ?? ''
    };

    const clienteRaw = garantia?.cliente ?? null;
    const cliente = clienteRaw && typeof clienteRaw === 'object' ? clienteRaw : null;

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

  const createPdfUrl = useCallback(async (garantiaData, sucursalInfo) => {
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
  }, []);

  const printPdfUrl = useCallback((url) => {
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
  }, []);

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

  const loadVentas = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      // Pasar id_sucursal para filtrar por la sucursal del usuario autenticado
      const params = defaultSucursalId ? { id_sucursal: defaultSucursalId } : {};
      const data = await ventasService.getAll(params);
      let ventasData = Array.isArray(data) ? data : [];
      
      setVentas(ventasData);
    } catch (err) {
      setError(err.message);
      console.error('Error al cargar ventas:', err);
    } finally {
      setLoading(false);
      restoreScrollIfNeeded();
    }
  }, [defaultSucursalId]);

  const loadCatalogo = useCallback(async () => {
    try {
      const [productosData, iphonesData, multimarcaData] = await Promise.all([
        productosService.getAll().catch(() => []),
        iphonesService.getAll().catch(() => []),
        multimarcaService.getAll().catch(() => [])
      ]);

      setProductos(Array.isArray(productosData) ? productosData : []);
      setIphones(Array.isArray(iphonesData) ? iphonesData : []);
      setMultimarca(Array.isArray(multimarcaData) ? multimarcaData : []);
    } catch (err) {
      console.error('Error al cargar catálogos de venta:', err);
    }
  }, []);

  const loadMeta = useCallback(async () => {
    try {
      const [sucursalesData, vendedoresData] = await Promise.all([
        sucursalService.getAll().catch(() => []),
        vendedorService.getAll().catch(() => [])
      ]);
      setSucursales(Array.isArray(sucursalesData) ? sucursalesData : []);
      setVendedores(Array.isArray(vendedoresData) ? vendedoresData : []);
    } catch (err) {
      console.error('Error al cargar metadatos de venta:', err);
    }
  }, []);

  useEffect(() => {
    loadCatalogo();
  }, [loadCatalogo]);

  useEffect(() => {
    loadVentas();
  }, [loadVentas]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  const loadEstadisticasEquipos = useCallback(async () => {
    try {
      setEstadLoading(true);
      const params = {};
      if (defaultSucursalId) params.id_sucursal = defaultSucursalId;
      if (estadFechaDesde) params.desde = `${estadFechaDesde} 00:00:00`;
      if (estadFechaHasta) params.hasta = `${estadFechaHasta} 23:59:59`;
      const data = await ventasService.getEstadisticasEquipos(params);
      setEstadDatos(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error al cargar estadísticas de equipos:', err);
    } finally {
      setEstadLoading(false);
    }
  }, [defaultSucursalId, estadFechaDesde, estadFechaHasta]);

  useEffect(() => {
    if (ventasTab === 'estadisticas') {
      loadEstadisticasEquipos();
    }
  }, [ventasTab, loadEstadisticasEquipos]);

  const handleAbrirFormulario = () => {
    setMostrarFormulario(true);
  };

  const handleCerrarFormulario = () => {
    setMostrarFormulario(false);
  };

  const handleVentaCreada = useCallback((ventaCreada) => {
    rememberScroll();
    setMostrarFormulario(false);
    loadVentas();
    loadCatalogo();
    loadEstadisticasEquipos();
    showSuccess('Venta creada correctamente');
    if (ventaCreada?.id_venta) {
      setGarantiaPrompt({
        id_venta: ventaCreada.id_venta,
        cliente: ventaCreada.cliente ?? null,
        fecha: ventaCreada.fecha ?? null,
        id_sucursal: ventaCreada.id_sucursal ?? null
      });
    }
  }, [loadVentas, loadCatalogo, loadEstadisticasEquipos, showSuccess]);

  const handleCerrarPromptGarantia = useCallback(() => {
    setGarantiaPrompt(null);
  }, []);

  const handleConfirmarEliminar = useCallback(async () => {
    if (!ventaAEliminar) return;
    setEliminandoVenta(true);
    try {
      rememberScroll();
      const ventaId = ventaAEliminar.id_venta ?? ventaAEliminar.id;
      await ventasService.remove(ventaId);
      loadVentas();
      loadCatalogo();
      // Actualizar estadísticas de equipos vendidos para que el contador reste la venta eliminada
      loadEstadisticasEquipos();
      showSuccess('Venta eliminada correctamente. Los productos se reintegraron al stock');
      setVentaAEliminar(null);
    } catch (error) {
      const errorMessage = error?.response?.data?.message || error?.message || 'Error desconocido al eliminar la venta';
      showError(errorMessage);
    } finally {
      setEliminandoVenta(false);
    }
  }, [ventaAEliminar, loadVentas, loadCatalogo, loadEstadisticasEquipos, showSuccess, showError]);

  const handleCancelarEliminar = useCallback(() => {
    if (eliminandoVenta) return;
    setVentaAEliminar(null);
  }, [eliminandoVenta]);

  const handleImprimirGarantiaVenta = useCallback(async () => {
    const idVenta = garantiaPrompt?.id_venta;
    if (!idVenta) return;
    setGarantiaPromptLoading(true);
    try {
      const garantiasResponse = await garantiasService.getGarantiasByVenta(idVenta);
      const garantiasList = Array.isArray(garantiasResponse?.data)
        ? garantiasResponse.data
        : Array.isArray(garantiasResponse)
        ? garantiasResponse
        : [];

      if (!garantiasList.length) {
        showError('No se encontraron garantías para esta venta.');
        return;
      }

      const pages = [];
      for (const g of garantiasList) {
        const idGarantia = g.id_garantia ?? g.id;
        const enrichedResponse = await garantiasService.getGarantiaById(idGarantia);
        const enriched = enrichedResponse?.data ?? enrichedResponse;
        pages.push(buildGarantiaPdfData(enriched));
      }

      const sucursalInfo = resolveSucursalInfo(
        pages[0]?.garantia?.id_sucursal ?? garantiaPrompt?.id_sucursal
      );

      const doc = (
        <Document>
          {pages.map((data, idx) => (
            <GarantiaPage
              key={idx}
              garantia={data.garantia}
              sucursal={sucursalInfo}
              cliente={data.cliente}
              venta={data.venta}
            />
          ))}
        </Document>
      );
      const blob = await pdf(doc).toBlob();
      const url = URL.createObjectURL(blob);
      printPdfUrl(url);
      setGarantiaPrompt(null);
    } catch (error) {
      console.error('Error al imprimir garantía de la venta:', error);
      showError(error?.message || 'No se pudo imprimir la garantía.');
    } finally {
      setGarantiaPromptLoading(false);
    }
  }, [
    garantiaPrompt,
    buildGarantiaPdfData,
    printPdfUrl,
    resolveSucursalInfo,
    showError
  ]);

  const handleCambiarEstado = useCallback(async (ventaId, nuevoEstado) => {
    try {
      rememberScroll();
      await ventasService.update(ventaId, { estado_venta: nuevoEstado });
      loadVentas();
      showSuccess(`Estado de la venta actualizado a "${nuevoEstado}"`);
    } catch (error) {
      const errorMessage = error?.response?.data?.message || error?.message || 'Error desconocido al cambiar el estado de la venta';
      showError(errorMessage);
    }
  }, [loadVentas, showSuccess, showError]);

  const getMetodoPago = (venta) => {
    if (!venta.pagos || venta.pagos.length === 0) {
      return 'Sin pago';
    }
    const metodos = venta.pagos.map(p => p.metodo || 'N/A').filter(Boolean);
    if (metodos.length === 0) return 'Sin pago';
    if (metodos.length === 1) return metodos[0];
    return metodos.join(', ');
  };

  const getEstadoVenta = (venta) => {
    const estado = (venta.estado_venta || 'pendiente').toLowerCase();
    if (estado === 'cancelada') return 'Cancelada';
    if (estado === 'confirmada') return 'Confirmada';
    return 'Sin confirmar';
  };

  const limpiarFiltros = () => {
    setBusquedaGeneral('');
    setFiltroCliente('');
    setFiltroFechaDesde('');
    setFiltroFechaHasta('');
    setFiltroMetodo('Todos');
    setFiltroEstado('Todos');
    setMontoMin('');
    setMontoMax('');
    setOrdenarPor('fecha');
    setDireccionOrden('desc');
  };

  // Filtrar y ordenar ventas
  const ventasFiltradas = useMemo(() => {
    const filtroMetodoNormalizado = normalizeText(filtroMetodo);
    const filtroEstadoNormalizado = normalizeText(filtroEstado).replace(/\s+/g, '');

    return ventas
      .filter((venta) => {
        // Filtrar por sucursal del usuario autenticado
        if (defaultSucursalId && venta.id_sucursal && Number(venta.id_sucursal) !== Number(defaultSucursalId)) {
          return false;
        }

        const idVenta = (venta.id_venta ?? venta.id ?? '').toString();
        const clienteInfo = `${venta.cliente?.nombre || ''} ${venta.cliente?.apellido || ''} ${venta.cliente?.dni || ''} ${venta.cliente?.telefono || ''} ${venta.cliente?.email || ''}`;
        const clienteNormalizado = normalizeText(clienteInfo);

        if (busquedaGeneral) {
          const termino = normalizeText(busquedaGeneral.trim());
          const metodoPago = normalizeText(getMetodoPago(venta));
          const estadoVenta = normalizeText(getEstadoVenta(venta));
          const totalVenta = normalizeText((venta.total ?? '').toString());

          const coincidenciasBusqueda = [
            idVenta,
            clienteInfo,
            metodoPago,
            estadoVenta,
            totalVenta
          ]
            .map(normalizeText)
            .join(' ');

          if (!coincidenciasBusqueda.includes(termino)) return false;
        }

        if (filtroCliente && !clienteNormalizado.includes(normalizeText(filtroCliente))) {
          return false;
        }

        if (filtroFechaDesde || filtroFechaHasta) {
          const fechaVenta = venta.fecha ? new Date(venta.fecha).toISOString().split('T')[0] : '';
          if (filtroFechaDesde && fechaVenta < filtroFechaDesde) return false;
          if (filtroFechaHasta && fechaVenta > filtroFechaHasta) return false;
        }

        if (filtroMetodo !== 'Todos') {
          const metodosVenta = Array.isArray(venta.pagos)
            ? venta.pagos.map((p) => normalizeText(p.metodo || ''))
            : [];
          if (!metodosVenta.some((metodo) => metodo.includes(filtroMetodoNormalizado))) {
            return false;
          }
        }

        if (filtroEstado !== 'Todos') {
          const estadoVenta = normalizeText(venta.estado_venta || '').replace(/\s+/g, '');
          if (filtroEstadoNormalizado === 'sinconfirmar') {
            if (!(estadoVenta === 'sinconfirmar' || estadoVenta === 'pendiente')) return false;
          } else if (filtroEstadoNormalizado === 'cancelada') {
            if (estadoVenta !== 'cancelada') return false;
          } else if (filtroEstadoNormalizado === 'confirmada') {
            if (estadoVenta !== 'confirmada') return false;
          }
        }

        const totalVenta = Number(venta.total ?? 0);
        if (montoMin !== '' && totalVenta < Number(montoMin)) return false;
        if (montoMax !== '' && totalVenta > Number(montoMax)) return false;

        return true;
      })
      .sort((a, b) => {
        const direccion = direccionOrden === 'asc' ? 1 : -1;

        if (ordenarPor === 'id') {
          const idA = Number(a.id_venta ?? a.id ?? 0);
          const idB = Number(b.id_venta ?? b.id ?? 0);
          return (idA - idB) * direccion;
        }

        const fechaA = new Date(a.fecha || 0).getTime();
        const fechaB = new Date(b.fecha || 0).getTime();
        return (fechaA - fechaB) * direccion;
      });
  }, [
    ventas,
    defaultSucursalId,
    busquedaGeneral,
    direccionOrden,
    filtroCliente,
    filtroEstado,
    filtroFechaDesde,
    filtroFechaHasta,
    filtroMetodo,
    montoMax,
    montoMin,
    ordenarPor,
    ventas
  ]);

  const estadisticasVentas = useMemo(() => {
    const tiposEquipo = ['iPhone', 'Multimarca'];
    let totalEquipos = 0;
    const stats = {
      totalVentas: ventasFiltradas.length,
      total: 0,
      porMetodo: {},
      porEstado: {},
      porSucursal: {}
    };

    ventasFiltradas.forEach((venta) => {
      const equiposEnVenta = Array.isArray(venta.items)
        ? venta.items
            .filter((item) => tiposEquipo.includes(item.tipo))
            .reduce((sum, item) => sum + (Number(item.cantidad) || 1), 0)
        : 0;
      totalEquipos += equiposEnVenta;

      const metodos = Array.isArray(venta.pagos) && venta.pagos.length
        ? Array.from(new Set(venta.pagos.map((p) => p.metodo || 'Sin método')))
        : ['Sin método'];
      // Repartir equipos entre métodos (evita inflar: 2 equipos + 2 métodos no debe dar 4)
      const equiposPorMetodo = metodos.length > 0 ? equiposEnVenta / metodos.length : 0;
      metodos.forEach((metodo) => {
        stats.porMetodo[metodo] = (stats.porMetodo[metodo] || 0) + equiposPorMetodo;
      });

      const estado = getEstadoVenta(venta);
      stats.porEstado[estado] = (stats.porEstado[estado] || 0) + equiposEnVenta;

      const sucursalId =
        venta.id_sucursal ||
        venta.sucursal_id ||
        venta.sucursal?.id_sucursal ||
        venta.sucursal?.id;
      const sucursalNombre =
        venta.sucursal?.nombre ||
        sucursales.find((s) => Number(s.id_sucursal) === Number(sucursalId))?.nombre ||
        'Sin sucursal';

      if (!stats.porSucursal[sucursalNombre]) {
        stats.porSucursal[sucursalNombre] = { cantidad: 0 };
      }
      stats.porSucursal[sucursalNombre].cantidad += equiposEnVenta;
    });

    stats.total = totalEquipos;
    return stats;
  }, [ventasFiltradas, sucursales]);

  const estadisticasContador = useMemo(() => {
    const tieneRango = estadFechaDesde || estadFechaHasta;
    const ahora = new Date();
    const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());

    const diaSemana = hoy.getDay();
    const diffLunes = diaSemana === 0 ? 6 : diaSemana - 1;
    const inicioSemana = new Date(hoy);
    inicioSemana.setDate(hoy.getDate() - diffLunes);
    const inicioMes = new Date(ahora.getFullYear(), ahora.getMonth(), 1);

    let cantidadDia = 0, cantidadSemana = 0, cantidadMes = 0, cantidadRango = 0;
    let montoDiaARS = 0, montoSemanaARS = 0, montoMesARS = 0, montoRangoARS = 0;
    let montoDiaUSD = 0, montoSemanaUSD = 0, montoMesUSD = 0, montoRangoUSD = 0;

    const ventasPorDiaSemana = [0, 0, 0, 0, 0, 0, 0];
    const diasNombres = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

    estadDatos.forEach((row) => {
      const raw = row.fecha_dia;
      const fechaDia = raw instanceof Date
        ? raw
        : new Date(String(raw).slice(0, 10) + 'T00:00:00');
      if (isNaN(fechaDia.getTime())) return;
      const fechaSolo = new Date(fechaDia.getFullYear(), fechaDia.getMonth(), fechaDia.getDate());
      const cant = Number(row.cantidad) || 0;
      const ars = Number(row.monto_ars) || 0;
      const usd = Number(row.monto_usd) || 0;

      cantidadRango += cant;
      montoRangoARS += ars;
      montoRangoUSD += usd;

      if (fechaSolo >= inicioMes) {
        cantidadMes += cant;
        montoMesARS += ars;
        montoMesUSD += usd;
      }
      if (fechaSolo >= inicioSemana) {
        cantidadSemana += cant;
        montoSemanaARS += ars;
        montoSemanaUSD += usd;
        const dia = fechaDia.getDay();
        const idx = dia === 0 ? 6 : dia - 1;
        ventasPorDiaSemana[idx] += cant;
      }
      if (fechaSolo.getTime() === hoy.getTime()) {
        cantidadDia += cant;
        montoDiaARS += ars;
        montoDiaUSD += usd;
      }
    });

    const desgloseSemana = diasNombres.map((nombre, idx) => ({
      dia: nombre,
      cantidad: ventasPorDiaSemana[idx]
    }));

    return {
      dia: { cantidad: cantidadDia, montoARS: montoDiaARS, montoUSD: montoDiaUSD },
      semana: { cantidad: cantidadSemana, montoARS: montoSemanaARS, montoUSD: montoSemanaUSD, desglose: desgloseSemana },
      mes: { cantidad: cantidadMes, montoARS: montoMesARS, montoUSD: montoMesUSD },
      totalGeneral: cantidadRango,
      tieneRango,
      rango: { cantidad: cantidadRango, montoARS: montoRangoARS, montoUSD: montoRangoUSD }
    };
  }, [estadDatos, estadFechaDesde, estadFechaHasta]);

  return (
    <div className="ventas-page">
      <div className="page-header">
        <div className="page-header-title">
          <h1>
            <FiDollarSign className="page-icon" />
            Ventas
          </h1>
          <nav className="ventas-tabs">
            <button type="button" className={`ventas-tab ${ventasTab === 'ventas' ? 'ventas-tab-active' : ''}`} onClick={() => setVentasTab('ventas')}>Registro de ventas</button>
            <button type="button" className={`ventas-tab ${ventasTab === 'garantias' ? 'ventas-tab-active' : ''}`} onClick={() => setVentasTab('garantias')}>Garantías</button>
            <button type="button" className={`ventas-tab ${ventasTab === 'estadisticas' ? 'ventas-tab-active' : ''}`} onClick={() => setVentasTab('estadisticas')}>Estadísticas</button>
          </nav>
        </div>
        {ventasTab === 'ventas' && (
          <div className="header-actions">
            <button onClick={loadVentas} className="btn-refresh" disabled={loading}>
              <FiRefreshCw className={loading ? 'spinning' : ''} />
              Actualizar
            </button>
            <button onClick={handleAbrirFormulario} className="btn-primary">
              <FiPlus />
              Agregar Venta
            </button>
          </div>
        )}
      </div>

      {ventasTab === 'garantias' && <Garantias />}

      {ventasTab === 'estadisticas' && (
        <div className="estadisticas-ventas-section">
          <div className="estadisticas-header">
            <h2><FiBarChart2 className="estadisticas-icon" /> Estadísticas de equipos vendidos</h2>
            <span className="estadisticas-sucursal-badge">
              {sucursales.find(s => Number(s.id_sucursal) === Number(defaultSucursalId))?.nombre || 'Todas las sucursales'}
            </span>
          </div>

          <div className="estadisticas-filtro-fechas">
            <div className="estadisticas-filtro-grupo">
              <label htmlFor="estad-desde">Desde</label>
              <input
                id="estad-desde"
                type="date"
                value={estadFechaDesde}
                onChange={(e) => setEstadFechaDesde(e.target.value)}
                className="estadisticas-filtro-input"
              />
            </div>
            <div className="estadisticas-filtro-grupo">
              <label htmlFor="estad-hasta">Hasta</label>
              <input
                id="estad-hasta"
                type="date"
                value={estadFechaHasta}
                onChange={(e) => setEstadFechaHasta(e.target.value)}
                className="estadisticas-filtro-input"
              />
            </div>
            {(estadFechaDesde || estadFechaHasta) && (
              <button
                type="button"
                className="estadisticas-filtro-limpiar"
                onClick={() => { setEstadFechaDesde(''); setEstadFechaHasta(''); }}
              >
                <FiX /> Limpiar
              </button>
            )}
            <button
              type="button"
              className="btn-refresh estadisticas-filtro-btn"
              onClick={loadEstadisticasEquipos}
              disabled={estadLoading}
            >
              <FiRefreshCw className={estadLoading ? 'spinning' : ''} />
              Actualizar
            </button>
          </div>

          <div className="estadisticas-cards-row">
            <div className="estadisticas-card estadisticas-card-hoy">
              <div className="estadisticas-card-label">Hoy</div>
              <div className="estadisticas-card-valor">{estadisticasContador.dia.cantidad}</div>
              <div className="estadisticas-card-sub">
                {estadisticasContador.dia.montoARS > 0 && <span>{formatCurrency(estadisticasContador.dia.montoARS, 'ARS')}</span>}
                {estadisticasContador.dia.montoUSD > 0 && <span>{formatCurrency(estadisticasContador.dia.montoUSD, 'USD')}</span>}
              </div>
            </div>
            <div className="estadisticas-card estadisticas-card-semana">
              <div className="estadisticas-card-label">Esta semana</div>
              <div className="estadisticas-card-valor">{estadisticasContador.semana.cantidad}</div>
              <div className="estadisticas-card-sub">
                {estadisticasContador.semana.montoARS > 0 && <span>{formatCurrency(estadisticasContador.semana.montoARS, 'ARS')}</span>}
                {estadisticasContador.semana.montoUSD > 0 && <span>{formatCurrency(estadisticasContador.semana.montoUSD, 'USD')}</span>}
              </div>
            </div>
            <div className="estadisticas-card estadisticas-card-mes">
              <div className="estadisticas-card-label">Este mes</div>
              <div className="estadisticas-card-valor">{estadisticasContador.mes.cantidad}</div>
              <div className="estadisticas-card-sub">
                {estadisticasContador.mes.montoARS > 0 && <span>{formatCurrency(estadisticasContador.mes.montoARS, 'ARS')}</span>}
                {estadisticasContador.mes.montoUSD > 0 && <span>{formatCurrency(estadisticasContador.mes.montoUSD, 'USD')}</span>}
              </div>
            </div>
            <div className="estadisticas-card estadisticas-card-total">
              <div className="estadisticas-card-label">{estadisticasContador.tieneRango ? 'Total del rango' : 'Total histórico'}</div>
              <div className="estadisticas-card-valor">{estadisticasContador.totalGeneral}</div>
              <div className="estadisticas-card-sub">
                <span>Equipos vendidos</span>
                {estadisticasContador.tieneRango && estadisticasContador.rango.montoARS > 0 && (
                  <span>{formatCurrency(estadisticasContador.rango.montoARS, 'ARS')}</span>
                )}
              </div>
            </div>
          </div>

          <div className="estadisticas-tabla-container">
            <h3>Resumen por período</h3>
            <div className="ventas-table-container">
              <table className="ventas-table estadisticas-tabla">
                <thead>
                  <tr>
                    <th>Período</th>
                    <th style={{ textAlign: 'center' }}>Equipos vendidos</th>
                    <th style={{ textAlign: 'right' }}>Monto ARS</th>
                    <th style={{ textAlign: 'right' }}>Monto USD</th>
                    <th style={{ textAlign: 'right' }}>Promedio por equipo (ARS)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>Hoy</strong></td>
                    <td style={{ textAlign: 'center' }}><span className="estadisticas-badge badge-hoy">{estadisticasContador.dia.cantidad}</span></td>
                    <td style={{ textAlign: 'right' }}>{formatCurrency(estadisticasContador.dia.montoARS, 'ARS')}</td>
                    <td style={{ textAlign: 'right' }}>{formatCurrency(estadisticasContador.dia.montoUSD, 'USD')}</td>
                    <td style={{ textAlign: 'right' }}>{estadisticasContador.dia.cantidad > 0 ? formatCurrency(estadisticasContador.dia.montoARS / estadisticasContador.dia.cantidad, 'ARS') : '-'}</td>
                  </tr>
                  <tr>
                    <td><strong>Esta semana</strong></td>
                    <td style={{ textAlign: 'center' }}><span className="estadisticas-badge badge-semana">{estadisticasContador.semana.cantidad}</span></td>
                    <td style={{ textAlign: 'right' }}>{formatCurrency(estadisticasContador.semana.montoARS, 'ARS')}</td>
                    <td style={{ textAlign: 'right' }}>{formatCurrency(estadisticasContador.semana.montoUSD, 'USD')}</td>
                    <td style={{ textAlign: 'right' }}>{estadisticasContador.semana.cantidad > 0 ? formatCurrency(estadisticasContador.semana.montoARS / estadisticasContador.semana.cantidad, 'ARS') : '-'}</td>
                  </tr>
                  <tr>
                    <td><strong>Este mes</strong></td>
                    <td style={{ textAlign: 'center' }}><span className="estadisticas-badge badge-mes">{estadisticasContador.mes.cantidad}</span></td>
                    <td style={{ textAlign: 'right' }}>{formatCurrency(estadisticasContador.mes.montoARS, 'ARS')}</td>
                    <td style={{ textAlign: 'right' }}>{formatCurrency(estadisticasContador.mes.montoUSD, 'USD')}</td>
                    <td style={{ textAlign: 'right' }}>{estadisticasContador.mes.cantidad > 0 ? formatCurrency(estadisticasContador.mes.montoARS / estadisticasContador.mes.cantidad, 'ARS') : '-'}</td>
                  </tr>
                  {estadisticasContador.tieneRango && (
                    <tr>
                      <td><strong>Rango seleccionado</strong></td>
                      <td style={{ textAlign: 'center' }}><span className="estadisticas-badge badge-rango">{estadisticasContador.rango.cantidad}</span></td>
                      <td style={{ textAlign: 'right' }}>{formatCurrency(estadisticasContador.rango.montoARS, 'ARS')}</td>
                      <td style={{ textAlign: 'right' }}>{formatCurrency(estadisticasContador.rango.montoUSD, 'USD')}</td>
                      <td style={{ textAlign: 'right' }}>{estadisticasContador.rango.cantidad > 0 ? formatCurrency(estadisticasContador.rango.montoARS / estadisticasContador.rango.cantidad, 'ARS') : '-'}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="estadisticas-tabla-container">
            <h3>Desglose semanal por día</h3>
            <div className="ventas-table-container">
              <table className="ventas-table estadisticas-tabla">
                <thead>
                  <tr>
                    <th>Día</th>
                    {estadisticasContador.semana.desglose.map((d) => (
                      <th key={d.dia} style={{ textAlign: 'center' }}>{d.dia}</th>
                    ))}
                    <th style={{ textAlign: 'center' }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>Equipos</strong></td>
                    {estadisticasContador.semana.desglose.map((d) => (
                      <td key={d.dia} style={{ textAlign: 'center' }}>
                        <span className={`estadisticas-badge ${d.cantidad > 0 ? 'badge-semana' : 'badge-empty'}`}>{d.cantidad}</span>
                      </td>
                    ))}
                    <td style={{ textAlign: 'center' }}>
                      <span className="estadisticas-badge badge-hoy">{estadisticasContador.semana.cantidad}</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {estadLoading && (
            <div className="estadisticas-loading">
              <FiLoader className="spinning" /> Cargando datos...
            </div>
          )}
        </div>
      )}

      {ventasTab === 'ventas' && (<>

      {garantiaPrompt && (
        <div className="garantia-alert card-modern compact">
          <div className="garantia-alert-info">
            <div className="garantia-alert-title">
              ¿Querés imprimir la garantía de la venta #{garantiaPrompt.id_venta}?
            </div>
            {garantiaPrompt.cliente && (
              <div className="garantia-alert-subtitle">
                Cliente: {[garantiaPrompt.cliente.nombre, garantiaPrompt.cliente.apellido].filter(Boolean).join(' ') || 'N/A'}
              </div>
            )}
          </div>
          <div className="garantia-alert-actions">
            <button
              type="button"
              className="btn-modern secondary"
              onClick={handleCerrarPromptGarantia}
              disabled={garantiaPromptLoading}
            >
              No
            </button>
            <button
              type="button"
              className="btn-modern primary"
              onClick={handleImprimirGarantiaVenta}
              disabled={garantiaPromptLoading}
            >
              {garantiaPromptLoading ? (
                <>
                  <FiLoader className="spinning" style={{ marginRight: '0.4rem' }} />
                  Generando...
                </>
              ) : (
                <>
                  <FiPrinter style={{ marginRight: '0.4rem' }} />
                  Sí, imprimir
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Buscador y toggles */}
      <div className="ventas-search-filters">
        <div className="ventas-search">
          <div className="search-box">
            <FiSearch className="search-icon" />
            <input
              id="busqueda-general"
              type="text"
              placeholder="Buscar por cliente, ID de venta, método o estado..."
              value={busquedaGeneral}
              onChange={(e) => setBusquedaGeneral(e.target.value)}
              className="search-input"
            />
          </div>
        </div>
        <div className="ventas-filters">
          <button
            onClick={() => setFiltrosExpandidos(!filtrosExpandidos)}
            className="btn-toggle-filters"
            aria-label={filtrosExpandidos ? 'Ocultar filtros' : 'Mostrar filtros'}
          >
            <FiFilter className="filter-icon" />
            <span className="filters-text">Filtros</span>
            {filtrosExpandidos ? (
              <FiChevronUp className="chevron-icon" />
            ) : (
              <FiChevronDown className="chevron-icon" />
            )}
          </button>
          <button
            onClick={() => setEstadisticasExpandidas(!estadisticasExpandidas)}
            className="btn-toggle-filters"
            aria-label={estadisticasExpandidas ? 'Ocultar estadísticas' : 'Mostrar estadísticas'}
          >
            <FiBarChart2 className="filter-icon" />
            <span className="filters-text">Estadísticas</span>
            {estadisticasExpandidas ? (
              <FiChevronUp className="chevron-icon" />
            ) : (
              <FiChevronDown className="chevron-icon" />
            )}
          </button>
        </div>
      </div>

      {/* Menú de filtros */}
      <div className={`filters-content ${filtrosExpandidos ? 'expanded' : 'collapsed'}`}>
        <div className="filter-group">
          <label htmlFor="filtro-cliente">Cliente</label>
          <div className="search-box">
            <FiSearch className="search-icon" />
            <input
              id="filtro-cliente"
              type="text"
              placeholder="Buscar cliente"
              value={filtroCliente}
              onChange={(e) => setFiltroCliente(e.target.value)}
              className="filter-input"
            />
          </div>
        </div>
        <div className="filter-group">
          <label htmlFor="filtro-fecha-desde">Desde</label>
          <input
            id="filtro-fecha-desde"
            type="date"
            value={filtroFechaDesde}
            onChange={(e) => setFiltroFechaDesde(e.target.value)}
            className="filter-select"
          />
        </div>
        <div className="filter-group">
          <label htmlFor="filtro-fecha-hasta">Hasta</label>
          <input
            id="filtro-fecha-hasta"
            type="date"
            value={filtroFechaHasta}
            onChange={(e) => setFiltroFechaHasta(e.target.value)}
            className="filter-select"
          />
        </div>
        <div className="filter-group">
          <label htmlFor="filtro-metodo">Método</label>
          <select
            id="filtro-metodo"
            value={filtroMetodo}
            onChange={(e) => setFiltroMetodo(e.target.value)}
            className="filter-select"
          >
            <option value="Todos">Todos</option>
            <option value="Crédito">Crédito</option>
            <option value="Débito">Débito</option>
            <option value="Efectivo">Efectivo</option>
            <option value="Transferencia">Transferencia</option>
          </select>
        </div>
        <div className="filter-group">
          <label htmlFor="filtro-estado">Estado</label>
          <select
            id="filtro-estado"
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value)}
            className="filter-select"
          >
            <option value="Todos">Todos</option>
            <option value="Confirmada">Confirmada</option>
            <option value="Sin confirmar">Sin confirmar</option>
            <option value="Cancelada">Cancelada</option>
          </select>
        </div>
        <div className="filter-group">
          <label htmlFor="monto-min">Monto Min</label>
          <div className="amount-input-wrapper">
            <span className="amount-prefix">$</span>
            <input
              id="monto-min"
              type="number"
              min="0"
              placeholder="0"
              value={montoMin}
              onChange={(e) => setMontoMin(e.target.value)}
              className="filter-input amount-input"
            />
          </div>
        </div>
        <div className="filter-group">
          <label htmlFor="monto-max">Monto Máx</label>
          <div className="amount-input-wrapper">
            <span className="amount-prefix">$</span>
            <input
              id="monto-max"
              type="number"
              min="0"
              placeholder="Sin límite"
              value={montoMax}
              onChange={(e) => setMontoMax(e.target.value)}
              className="filter-input amount-input"
            />
          </div>
        </div>
        <div className="filter-group">
          <label htmlFor="ordenar-por">Ordenar por</label>
          <select
            id="ordenar-por"
            value={ordenarPor}
            onChange={(e) => setOrdenarPor(e.target.value)}
            className="filter-select"
          >
            <option value="fecha">Fecha de venta</option>
            <option value="id">ID Venta</option>
          </select>
        </div>
        <div className="filter-group">
          <label htmlFor="direccion-orden">Dirección</label>
          <select
            id="direccion-orden"
            value={direccionOrden}
            onChange={(e) => setDireccionOrden(e.target.value)}
            className="filter-select"
          >
            <option value="desc">Descendente</option>
            <option value="asc">Ascendente</option>
          </select>
        </div>
        <div className="filter-group filter-clear">
          <button onClick={limpiarFiltros} className="btn-clear-filters">
            <FiTrash2 className="trash-icon" />
            Limpiar filtros
          </button>
        </div>
      </div>

      {/* Menú de estadísticas */}
      <div className={`filters-content statistics-content ${estadisticasExpandidas ? 'expanded' : 'collapsed'}`}>
        <div className="statistics-container">
          <div className="statistics-header">
            <h3 className="statistics-title">Estadísticas de Equipos Vendidos</h3>
            <div className="statistics-total-wrapper">
              <span className="statistics-total">Total equipos: {estadisticasVentas.total} ({estadisticasVentas.totalVentas} ventas)</span>
            </div>
          </div>

          <div className="statistics-grid">
            <div className="statistics-section">
              <h4 className="statistics-section-title">Resumen de equipos vendidos</h4>
              <div className="statistics-list statistics-list-horizontal statistics-list-sucursal">
                <div className="statistics-item statistics-item-sucursal">
                  <div className="statistics-label-group">
                    <span className="statistics-label">Total de equipos</span>
                    <span className="statistics-subvalue">{estadisticasVentas.totalVentas} ventas</span>
                  </div>
                  <span className="statistics-value">{estadisticasVentas.total}</span>
                </div>
                {Object.keys(estadisticasVentas.porSucursal).length ? (
                  Object.entries(estadisticasVentas.porSucursal).map(([sucursal, info]) => (
                    <div key={sucursal} className="statistics-item statistics-item-sucursal">
                      <div className="statistics-label-group">
                        <span className="statistics-label">{sucursal}</span>
                        <span className="statistics-subvalue">{info.cantidad} equipos</span>
                      </div>
                      <span className="statistics-value">{info.cantidad}</span>
                    </div>
                  ))
                ) : (
                  <p className="statistics-empty">No hay datos</p>
                )}
              </div>
            </div>

            <div className="statistics-section statistics-section-small">
              <h4 className="statistics-section-title">Equipos vendidos por método de pago</h4>
              <div className="statistics-list statistics-list-horizontal">
                {Object.keys(estadisticasVentas.porMetodo).length ? (
                  Object.entries(estadisticasVentas.porMetodo).map(([metodo, cantidad]) => (
                    <div key={metodo} className="statistics-item">
                      <span className="statistics-label">{metodo}</span>
                      <span className="statistics-value">{cantidad}</span>
                    </div>
                  ))
                ) : (
                  <p className="statistics-empty">No hay datos</p>
                )}
              </div>
            </div>

            <div className="statistics-section statistics-section-small">
              <h4 className="statistics-section-title">Equipos vendidos por estado de venta</h4>
              <div className="statistics-list statistics-list-horizontal statistics-list-estado">
                {Object.keys(estadisticasVentas.porEstado).length ? (
                  Object.entries(estadisticasVentas.porEstado).map(([estado, cantidad]) => (
                    <div key={estado} className="statistics-item">
                      <span className="statistics-label">{estado}</span>
                      <span className="statistics-value">{cantidad}</span>
                    </div>
                  ))
                ) : (
                  <p className="statistics-empty">No hay datos</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="error-message">
          ❌ Error: {error}
        </div>
      )}

      {loading ? (
        <div className="loading">Cargando ventas...</div>
      ) : ventasFiltradas.length === 0 ? (
        <div className="empty-state">
          <FiDollarSign className="empty-icon" />
          <p>No hay ventas registradas</p>
          <p className="empty-subtitle">
            {(filtroFechaDesde || filtroFechaHasta || busquedaGeneral || filtroCliente || filtroMetodo !== 'Todos' || filtroEstado !== 'Todos' || montoMin || montoMax)
              ? 'No se encontraron ventas con los filtros aplicados'
              : 'Aún no hay ventas registradas en el sistema'}
          </p>
        </div>
      ) : (
        <div className="ventas-table-container">
          <table className="ventas-table">
            <thead>
              <tr>
                <th>ID Venta</th>
                <th>Cliente</th>
                <th>Fecha</th>
                <th>Total</th>
                <th>Método de Pago</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
          {ventasFiltradas.map((venta) => {
            const ventaId = venta.id_venta || venta.id;
                const nombreCliente = venta.cliente 
                  ? `${venta.cliente.nombre || ''} ${venta.cliente.apellido || ''}`.trim() || 'N/A'
                  : 'N/A';
            const tasaUsd = usdBlue && usdBlue > 0 ? usdBlue : null;
            const totalVentaArs = venta.total || 0;
            const totalVentaUsd = tasaUsd ? totalVentaArs / tasaUsd : null;
            const estadoVenta = getEstadoVenta(venta);
            const estadoClase =
              estadoVenta === 'Confirmada'
                ? 'estado-confirmada'
                : estadoVenta === 'Cancelada'
                ? 'estado-cancelada'
                : 'estado-sin-confirmar';
            return (
                  <tr key={ventaId}>
                    <td className="venta-id">#{ventaId || 'N/A'}</td>
                    <td className="venta-cliente">{nombreCliente}</td>
                    <td className="venta-fecha">
                    {new Date(venta.fecha).toLocaleDateString('es-ES', {
                      year: 'numeric',
                        month: '2-digit',
                        day: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                    </td>
                    <td className="venta-total">
                      <span className="venta-total-principal">
                        {formatCurrency(totalVentaArs, 'ARS')}
                      </span>
                      <span className="venta-total-usd">
                        {totalVentaUsd !== null
                          ? `USD $${(Number(totalVentaUsd) || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                          : 'USD no disponible'}
                      </span>
                    </td>
                    <td className="venta-metodo-pago">{getMetodoPago(venta)}</td>
                    <td className="venta-estado">
                      <span className={`estado-badge ${estadoClase}`}>
                        {estadoVenta}
                  </span>
                    </td>
                    <td className="venta-acciones">
                      <div className="acciones-buttons">
                        <button
                          className="btn-action btn-modify"
                          onClick={() => {
                            const nuevoEstado = venta.estado_venta === 'confirmada' ? 'pendiente' : 'confirmada';
                            const confirmacion = nuevoEstado === 'confirmada' 
                              ? '¿Confirmar esta venta?'
                              : '¿Marcar esta venta como sin confirmar?';
                            if (window.confirm(confirmacion)) {
                              handleCambiarEstado(ventaId, nuevoEstado);
                            }
                          }}
                          title="Modificar estado"
                        >
                          <FiCheck />
                          {venta.estado_venta === 'confirmada' ? 'Sin confirmar' : 'Confirmar'}
                        </button>
                <button
                  className="btn-action btn-view"
                  onClick={() => {
                    setVentaSeleccionada(venta);
                    setMostrarDetalle(true);
                  }}
                  title="Ver detalle"
                >
                  <FiEye />
                          Ver
                </button>
                <button
                  className="btn-action btn-edit"
                  onClick={() => {
                    setVentaSeleccionada(venta);
                    setMostrarModificar(true);
                  }}
                          title="Editar"
                >
                  <FiEdit />
                          Editar
                </button>
                <button
                  className="btn-action btn-delete"
                  onClick={() => {
                    setVentaAEliminar(venta);
                  }}
                  title="Eliminar"
                >
                  <FiTrash2 />
                  Eliminar
                </button>
              </div>
                    </td>
                  </tr>
            );
          })}
            </tbody>
          </table>
        </div>
      )}

      {mostrarDetalle && ventaSeleccionada && (
        <ModalDetalleVenta
          venta={ventaSeleccionada}
          isOpen={mostrarDetalle}
          productos={productos}
          iphones={iphones}
          multimarca={multimarca}
          onClose={() => {
            setMostrarDetalle(false);
            setVentaSeleccionada(null);
          }}
        />
      )}

      {mostrarModificar && ventaSeleccionada && (
        <ModalModificarVenta
          venta={ventaSeleccionada}
          isOpen={mostrarModificar}
          onClose={() => {
            setMostrarModificar(false);
            setVentaSeleccionada(null);
          }}
          onUpdated={() => {
            setMostrarModificar(false);
            setVentaSeleccionada(null);
            loadVentas();
            loadCatalogo();
          }}
          productos={productos}
          iphones={iphones}
          multimarca={multimarca}
          sucursales={sucursales}
          vendedores={vendedores}
          defaultSucursalId={defaultSucursalId}
          usdRate={usdBlue ?? 0}
        />
      )}

      {ventaAEliminar && (
        <div className="modal-overlay">
          <div className="modal-content modal-venta modal-venta-delete" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header modern-header">
              <div className="modal-header-content">
                <div className="modal-icon-wrapper danger">
                  <FiTrash2 className="modal-icon" />
                </div>
                <div>
                  <h2>Eliminar venta #{ventaAEliminar.id_venta ?? ventaAEliminar.id}</h2>
                  <p className="modal-subtitle">
                    Se reincorporará el stock de los productos vendidos.
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="btn-close modern-close"
                onClick={handleCancelarEliminar}
                aria-label="Cerrar modal"
                disabled={eliminandoVenta}
              >
                <FiX />
              </button>
            </div>
            <div className="modal-body modern-body">
              <div className="delete-warning-card">
                <p>¿Querés eliminar esta venta? Esta acción no se puede deshacer.</p>
              </div>
              <div className="form-actions modern-actions">
                <button
                  type="button"
                  className="btn-cancel modern-btn"
                  onClick={handleCancelarEliminar}
                  disabled={eliminandoVenta}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn-submit modern-btn danger"
                  onClick={handleConfirmarEliminar}
                  disabled={eliminandoVenta}
                >
                  {eliminandoVenta ? (
                    <>
                      <FiLoader className="spinning" style={{ marginRight: '0.5rem' }} />
                      Eliminando...
                    </>
                  ) : (
                    <>
                      <FiTrash2 style={{ marginRight: '0.5rem' }} />
                      Sí, eliminar
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {mostrarFormulario && (
        <NuevaVentaModal
          isOpen={mostrarFormulario}
          onClose={handleCerrarFormulario}
          onCreated={handleVentaCreada}
          user={user}
          productos={productos}
          iphones={iphones}
          multimarca={multimarca}
          sucursales={sucursales}
          vendedores={vendedores}
          defaultSucursalId={defaultSucursalId}
          usdRate={usdBlue ?? 0}
        />
      )}

      </>)}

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

function NuevaVentaModal({
  isOpen,
  onClose,
  onCreated,
  user,
  productos,
  iphones,
  multimarca,
  sucursales,
  vendedores,
  defaultSucursalId,
  usdRate
}) {
  const [clienteQuery, setClienteQuery] = useState('');
  const [clienteResultados, setClienteResultados] = useState([]);
  const [clienteSeleccionado, setClienteSeleccionado] = useState(null);
  const [buscandoCliente, setBuscandoCliente] = useState(false);
  const [showClienteModal, setShowClienteModal] = useState(false);
  const [nuevoCliente, setNuevoCliente] = useState({
    nombre: '',
    apellido: '',
    telefono: '',
    dni: '',
    email: ''
  });
  const [creandoCliente, setCreandoCliente] = useState(false);
  const [clienteError, setClienteError] = useState(null);

  const [form, setForm] = useState({
    vendedor: '',
    id_sucursal: defaultSucursalId ?? '',
    fecha: getNowLocalDateTime(),
    notas: ''
  });

  const [itemQuery, setItemQuery] = useState('');
  const [itemResultados, setItemResultados] = useState([]);
  const [itemSeleccionado, setItemSeleccionado] = useState(null);
  const [cantidad, setCantidad] = useState(1);
  const [carrito, setCarrito] = useState([]);
  const [descuentos, setDescuentos] = useState({ ars: '', usd: '', porcentaje: '' });
  const [pagos, setPagos] = useState([]);
  const [cajas, setCajas] = useState([]);
  const [costos, setCostos] = useState(null);
  const [showPagoModal, setShowPagoModal] = useState(false);
  const [planCanje, setPlanCanje] = useState('No');
  const [equiposCanje, setEquiposCanje] = useState([]);
  const [showEquipoCanjeModal, setShowEquipoCanjeModal] = useState(false);
  const [modelosIphone, setModelosIphone] = useState([]);

  // Cotización usada para convertir USD -> ARS en el momento de la venta.
  const [cotizacion, setCotizacion] = useState(usdRate && usdRate > 0 ? usdRate : 1);
  const [cotizacionEditada, setCotizacionEditada] = useState(false);

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);
  const [formSuccess, setFormSuccess] = useState(null);
  const [paso, setPaso] = useState(1);

  const PASOS_WIZARD = [
    { num: 1, label: 'Cliente', icon: FiUser },
    { num: 2, label: 'Carrito', icon: FiShoppingCart },
    { num: 3, label: 'Extras', icon: FiTag },
    { num: 4, label: 'Pagos', icon: FiDollarSign },
    { num: 5, label: 'Confirmar', icon: FiCheck },
  ];

  const validarPaso = (numPaso) => {
    setFormError(null);
    switch (numPaso) {
      case 1:
        if (!clienteSeleccionado?.id_cliente) { setFormError('Seleccioná un cliente válido.'); return false; }
        if (!selectedSucursalId) { setFormError('Elegí la sucursal de la venta.'); return false; }
        return true;
      case 2:
        if (!carrito.length) { setFormError('Agregá al menos un item al carrito.'); return false; }
        return true;
      case 3:
        return true;
      case 4:
        if (!pagos.length) { setFormError('Agregá al menos un método de pago.'); return false; }
        if (!tasaUsd || Number.isNaN(tasaUsd) || tasaUsd <= 0) { setFormError('Indicá una cotización válida.'); return false; }
        if (pagos.some(p => !p.id_caja)) { setFormError('Cada pago debe tener una caja asignada.'); return false; }
        return true;
      default:
        return true;
    }
  };

  const irAPaso = (numPaso) => {
    if (numPaso < paso) { setFormError(null); setPaso(numPaso); return; }
    for (let i = paso; i < numPaso; i++) {
      if (!validarPaso(i)) return;
    }
    setPaso(numPaso);
  };

  const siguiente = () => {
    if (validarPaso(paso)) setPaso(prev => Math.min(prev + 1, 5));
  };

  const anterior = () => {
    setFormError(null);
    setPaso(prev => Math.max(prev - 1, 1));
  };

  // Siempre usamos la cotización que el usuario ve/modifica; si no hay valor válido, usamos 1.
  const tasaUsd = cotizacion && cotizacion > 0 ? cotizacion : 1;
  const selectedSucursalId = form.id_sucursal || defaultSucursalId || '';
  const selectedSucursalNumber = selectedSucursalId ? Number(selectedSucursalId) : null;

  useEffect(() => {
    if (!isOpen) {
      setClienteQuery('');
      setClienteResultados([]);
      setClienteSeleccionado(null);
      setBuscandoCliente(false);
      setShowClienteModal(false);
      setNuevoCliente({
        nombre: '',
        apellido: '',
        telefono: '',
        dni: '',
        email: ''
      });
      setForm({
        vendedor: '',
        id_sucursal: defaultSucursalId ?? '',
        fecha: getNowLocalDateTime(),
        notas: ''
      });
      setItemQuery('');
      setItemResultados([]);
      setItemSeleccionado(null);
      setCantidad(1);
      setCarrito([]);
      setDescuentos({ ars: '', usd: '', porcentaje: '' });
      setPagos([]);
      setShowPagoModal(false);
      setPlanCanje('No');
      setEquiposCanje([]);
      setShowEquipoCanjeModal(false);
      setCotizacion(usdRate && usdRate > 0 ? usdRate : 1);
      setCotizacionEditada(false);
      setSaving(false);
      setFormError(null);
      setFormSuccess(null);
      setPaso(1);
    }
  }, [isOpen, defaultSucursalId, usdRate]);

  // Si la cotización de referencia cambia y el usuario no la tocó, sincronizamos.
  useEffect(() => {
    if (!cotizacionEditada) {
      setCotizacion(usdRate && usdRate > 0 ? usdRate : 1);
    }
  }, [usdRate, cotizacionEditada]);

  // Cargar cajas y costos cuando cambia la sucursal
  useEffect(() => {
    if (selectedSucursalId) {
      cajaService.getAll({ id_sucursal: Number(selectedSucursalId) }).then(data => {
        setCajas(Array.isArray(data) ? data : []);
      }).catch(err => {
        console.error('Error al cargar cajas:', err);
        setCajas([]);
      });
    } else {
      setCajas([]);
    }
  }, [selectedSucursalId]);

  const [costosNave, setCostosNave] = useState(null);

  useEffect(() => {
    costosService.getAll().then(data => {
      const costosData = Array.isArray(data) ? data[0] : data;
      setCostos(costosData);
    }).catch(err => {
      console.error('Error al cargar costos:', err);
      setCostos(null);
    });

    costosService.getAllNave().then(data => {
      const naveData = Array.isArray(data) ? data[0] : data;
      setCostosNave(naveData);
    }).catch(err => {
      console.error('Error al cargar costos Nave:', err);
      setCostosNave(null);
    });
  }, []);

  // Cargar modelos de iPhone para plan canje
  useEffect(() => {
    if (isOpen) {
      modelosiPhoneService.getAll().then(data => {
        setModelosIphone(Array.isArray(data) ? data : []);
      }).catch(err => {
        console.error('Error al cargar modelos de iPhone:', err);
        setModelosIphone([]);
      });
    }
  }, [isOpen]);

  useEffect(() => {
    if (!clienteQuery || clienteQuery.trim().length < 2) {
      setClienteResultados([]);
      return undefined;
    }
    let cancelled = false;
    setBuscandoCliente(true);
    const handler = setTimeout(async () => {
      try {
        const data = await clientesService.search(clienteQuery.trim());
        if (!cancelled) {
          setClienteResultados(data.slice(0, 8));
        }
      } catch (error) {
        if (!cancelled) {
          setClienteResultados([]);
        }
      } finally {
        if (!cancelled) {
          setBuscandoCliente(false);
        }
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(handler);
    };
  }, [clienteQuery]);

  const catalogo = useMemo(() => {
    const lista = [];
    const sucursalObjetivo = selectedSucursalNumber;

    // Solo procesar si hay una sucursal seleccionada válida (1 o 2)
    if (!sucursalObjetivo || (sucursalObjetivo !== 1 && sucursalObjetivo !== 2)) {
      return lista;
    }

    // Calcular la sucursal alternativa (si objetivo es 1, alternativa es 2, y viceversa)
    const sucursalAlternativa = sucursalObjetivo === 1 ? 2 : 1;

    iphones
      .filter(iphone => {
        const estado = (iphone.estado ?? '').toLowerCase();
        return estado === 'disponible' || estado === 'vendido (cargar venta)';
      })
      .forEach(iphone => {
        // Buscar precio de la sucursal objetivo primero
        let precioSeleccionado = null;
        let sucursalPrecio = null;
        
        // Buscar en el array de precios
        const precios = iphone.precios ?? [];
        const precioObjetivo = precios.find(p => Number(p.id_sucursal) === sucursalObjetivo);
        const precioAlternativo = precios.find(p => Number(p.id_sucursal) === sucursalAlternativa);
        
        // Priorizar precio de la sucursal objetivo, si no existe usar el alternativo
        if (precioObjetivo && precioObjetivo.precio_usd && precioObjetivo.precio_usd > 0) {
          precioSeleccionado = precioObjetivo.precio_usd;
          sucursalPrecio = sucursalObjetivo;
        } else if (precioAlternativo && precioAlternativo.precio_usd && precioAlternativo.precio_usd > 0) {
          precioSeleccionado = precioAlternativo.precio_usd;
          sucursalPrecio = sucursalAlternativa;
        }
        
        // Si no hay precio válido, no mostrar el iPhone
        if (!precioSeleccionado || precioSeleccionado <= 0) {
          return;
        }
        
        const detalles = [];
        if (iphone.imei) detalles.push(`IMEI: ${formatIMEI(iphone.imei)}`);
        if (iphone.bateria) detalles.push(`Batería: ${iphone.bateria}%`);
        
        lista.push({
          key: `iphone-${iphone.id_equipo}`,
          tipo: 'iPhone',
          id_item: iphone.id_item || iphone.id_equipo, // Usar id_item si está disponible, sino id_equipo como fallback
          id_equipo: iphone.id_equipo, // Mantener id_equipo para referencia
          label: `${iphone.modelo} ${iphone.almacenamiento} ${iphone.color}`.trim(),
          detalle: detalles.join(' • '),
          bateria: iphone.bateria || null,
          moneda: 'USD',
          precio: Number(precioSeleccionado),
          stock: 1,
          sucursalId: sucursalPrecio,
          search: `${iphone.modelo} ${iphone.color} ${iphone.almacenamiento} ${iphone.imei ?? ''}`.toLowerCase()
        });
      });

    multimarca
      .filter(equipo => (equipo.estado ?? '').toLowerCase() === 'disponible')
      .forEach(equipo => {
        // Buscar precio de la sucursal objetivo primero
        let precioSeleccionado = null;
        let sucursalPrecio = null;
        
        // Buscar en el array de precios
        const precios = equipo.precios ?? [];
        const precioObjetivo = precios.find(p => Number(p.id_sucursal) === sucursalObjetivo);
        const precioAlternativo = precios.find(p => Number(p.id_sucursal) === sucursalAlternativa);
        
        // Priorizar precio de la sucursal objetivo, si no existe usar el alternativo
        if (precioObjetivo && precioObjetivo.precio && precioObjetivo.precio > 0) {
          precioSeleccionado = precioObjetivo.precio;
          sucursalPrecio = sucursalObjetivo;
        } else if (precioAlternativo && precioAlternativo.precio && precioAlternativo.precio > 0) {
          precioSeleccionado = precioAlternativo.precio;
          sucursalPrecio = sucursalAlternativa;
        }
        
        // Si no hay precio válido, no mostrar el equipo
        if (!precioSeleccionado || precioSeleccionado <= 0) {
          return;
        }
        
        lista.push({
          key: `multimarca-${equipo.id_multimarca || equipo.id_equipo}`,
          tipo: 'Multimarca',
          id_item: equipo.id_item || equipo.id_multimarca || equipo.id_equipo, // Usar id_item si está disponible
          id_equipo: equipo.id_multimarca || equipo.id_equipo, // Mantener id_equipo para referencia
          label: `${equipo.marca} ${equipo.modelo} ${equipo.almacenamiento}`.trim(),
          detalle: equipo.imei ? `IMEI: ${equipo.imei}` : '',
          moneda: 'ARS',
          precio: Number(precioSeleccionado),
          stock: 1,
          sucursalId: sucursalPrecio,
          search: `${equipo.marca} ${equipo.modelo} ${equipo.almacenamiento} ${equipo.imei ?? ''}`.toLowerCase()
        });
      });

  productos
      .filter(producto => (producto.stock ?? 0) > 0)
      .forEach(producto => {
        // Buscar precio de la sucursal objetivo primero
        let precioSeleccionado = null;
        let sucursalPrecio = null;
        let monedaSeleccionada = 'ARS';
        
        // Buscar en el array de precios
        const precios = producto.precios ?? [];
        const precioObjetivo = precios.find(p => Number(p.id_sucursal) === sucursalObjetivo);
        const precioAlternativo = precios.find(p => Number(p.id_sucursal) === sucursalAlternativa);
        
        // Priorizar precio de la sucursal objetivo, si no existe usar el alternativo
        if (precioObjetivo && precioObjetivo.precio_venta && precioObjetivo.precio_venta > 0) {
          precioSeleccionado = precioObjetivo.precio_venta;
          sucursalPrecio = sucursalObjetivo;
          monedaSeleccionada = precioObjetivo.moneda ?? 'ARS';
        } else if (precioAlternativo && precioAlternativo.precio_venta && precioAlternativo.precio_venta > 0) {
          precioSeleccionado = precioAlternativo.precio_venta;
          sucursalPrecio = sucursalAlternativa;
          monedaSeleccionada = precioAlternativo.moneda ?? 'ARS';
        }
        
        // Si no hay precio válido, no mostrar el producto
        if (!precioSeleccionado || precioSeleccionado <= 0) {
          return;
        }
        
        lista.push({
          key: `producto-${producto.id_producto}`,
          tipo: 'Producto',
          id_item: producto.id_producto,
          label: producto.nombre,
          detalle: producto.marca ? `Marca: ${producto.marca}` : '',
          moneda: monedaSeleccionada.toUpperCase(),
          precio: Number(precioSeleccionado),
          stock: Number(producto.stock ?? 0),
          sucursalId: sucursalPrecio,
          search: `${producto.nombre} ${producto.marca ?? ''}`.toLowerCase()
        });
      });

    return lista;
  }, [iphones, multimarca, productos, selectedSucursalNumber]);

  useEffect(() => {
    if (!itemQuery || itemQuery.trim().length === 0) {
      setItemResultados([]);
      return undefined;
    }
    const handler = setTimeout(() => {
      const term = itemQuery.trim().toLowerCase();
      const matches = catalogo
        .filter(item => item.search.includes(term))
        .slice(0, 8);
      setItemResultados(matches);
    }, 200);
    return () => clearTimeout(handler);
  }, [itemQuery, catalogo]);

  // Calcular monto total de equipos en canje (en USD)
  const montoPlanCanjeUSD = useMemo(() => {
    return equiposCanje.reduce((sum, equipo) => sum + (Number(equipo.valor_tasado) || 0), 0);
  }, [equiposCanje]);

  // Calcular resumen con descuento de plan canje
  const resumen = useMemo(() => {
    const resumenBase = calculateResumen(carrito, descuentos, tasaUsd);
    // Aplicar descuento de plan canje
    const descuentoCanjeARS = montoPlanCanjeUSD * tasaUsd;
    const descuentoCanjeUSD = montoPlanCanjeUSD;
    
    return {
      ...resumenBase,
      descuentoCanjeARS,
      descuentoCanjeUSD,
      totalARS: Math.max(0, resumenBase.totalARS - descuentoCanjeARS),
      totalUSD: Math.max(0, resumenBase.totalUSD - descuentoCanjeUSD)
    };
  }, [carrito, descuentos, tasaUsd, montoPlanCanjeUSD]);

  // Calcular totales de pagos
  const resumenPagos = useMemo(() => {
    const totalPagadoARS = pagos
      .filter(p => p.moneda === 'ARS')
      .reduce((sum, p) => sum + (Number(p.monto) || 0), 0);
    const totalPagadoUSD = pagos
      .filter(p => p.moneda === 'USD')
      .reduce((sum, p) => sum + (Number(p.monto) || 0), 0);
    
    // Convertir todo a ARS para el cálculo
    const totalPagadoARSUnificado = totalPagadoARS + totalPagadoUSD * tasaUsd;
    const totalPagadoUSDUnificado = totalPagadoUSD + totalPagadoARS / tasaUsd;
    
    const saldoPendienteARS = Math.max(0, resumen.totalARS - totalPagadoARSUnificado);
    const saldoPendienteUSD = Math.max(0, resumen.totalUSD - totalPagadoUSDUnificado);
    
    return {
      totalPagadoARS: totalPagadoARSUnificado,
      totalPagadoUSD: totalPagadoUSDUnificado,
      saldoPendienteARS,
      saldoPendienteUSD,
      pagoCompleto: saldoPendienteARS <= 0.01 && saldoPendienteUSD <= 0.01,
      pagoExcedido: totalPagadoARSUnificado > resumen.totalARS + 0.01
    };
  }, [pagos, resumen, tasaUsd]);

  const tipoVentaDetectado = carrito.length ? detectTipoVenta(carrito) : 'Producto';

  const handleSelectCliente = cliente => {
    setClienteSeleccionado(cliente);
    setClienteQuery(`${cliente.nombre ?? ''} ${cliente.apellido ?? ''}`.trim());
    setClienteResultados([]);
    setFormError(null);
  };

  const handleAddItem = () => {
    if (!selectedSucursalId) {
      setFormError('Seleccioná una sucursal antes de cargar el carrito.');
      return;
    }
    if (!itemSeleccionado) {
      setFormError('Seleccioná un item para agregar al carrito.');
      return;
    }

    // El sucursalId del item refleja la sucursal del precio que se está usando
    // Esto puede ser diferente a la sucursal de la venta (por el fallback de precios)
    // No validamos que coincida, ya que el sistema permite usar precios de otras sucursales
    const itemSucursalId = itemSeleccionado.sucursalId;
    const sucursalSeleccionada = Number(selectedSucursalId);

    const esProducto = itemSeleccionado.tipo === 'Producto';
    const maxStock = esProducto ? itemSeleccionado.stock ?? 1 : 1;
    if (esProducto && maxStock <= 0) {
      setFormError('No hay stock disponible para este producto.');
      return;
    }
    const cantidadNormalizada = esProducto
      ? Math.max(1, Math.min(Number(cantidad) || 1, maxStock))
      : 1;

    // Nota: Los items pueden tener precios de diferentes sucursales (por el fallback)
    // pero la venta se registra con la sucursal seleccionada en el formulario
    // No validamos que los sucursalId de los precios coincidan con la sucursal de la venta

    setCarrito(prev => {
      const idx = prev.findIndex(
        item => item.tipo === itemSeleccionado.tipo && item.id_item === itemSeleccionado.id_item
      );
      if (idx >= 0) {
        const next = [...prev];
        const nuevaCantidad = esProducto
          ? Math.min(next[idx].cantidad + cantidadNormalizada, maxStock)
          : 1;
        next[idx] = { ...next[idx], cantidad: nuevaCantidad };
        return next;
      }
      // Asegurar que el item agregado tenga sucursalId
      return [...prev, { 
        ...itemSeleccionado, 
        cantidad: cantidadNormalizada,
        sucursalId: itemSucursalId || sucursalSeleccionada
      }];
    });
    setItemQuery('');
    setItemResultados([]);
    setItemSeleccionado(null);
    setCantidad(1);
    setFormError(null);
  };

  const handleRemoveItem = key => {
    setCarrito(prev => prev.filter(item => item.key !== key));
  };

  const handleAgregarPago = pago => {
    setPagos(prev => [...prev, { ...pago, id: Date.now() }]);
    setShowPagoModal(false);
    setFormError(null);
  };

  const handleEliminarPago = id => {
    setPagos(prev => prev.filter(p => p.id !== id));
  };

  const handleAgregarEquipoCanje = equipo => {
    setEquiposCanje(prev => [...prev, { ...equipo, id: Date.now() }]);
    setShowEquipoCanjeModal(false);
    setFormError(null);
  };

  const handleEliminarEquipoCanje = id => {
    setEquiposCanje(prev => prev.filter(e => e.id !== id));
  };

  const calcularFinanciacion = (montoSinImpuestos, cantidadCuotas, esDebito) => {
    if (!costos || !montoSinImpuestos || montoSinImpuestos <= 0) {
      return { montoFinal: 0, financiacion: 0 };
    }

    const porcentajeCobro = esDebito
      ? normalizarPorcentaje(costos.cobro_debito ?? costos.cobro_credito)
      : normalizarPorcentaje(costos.cobro_credito);

    let porcentajeCuota = 0;
    if (!esDebito) {
      switch (cantidadCuotas) {
        case 3:
          porcentajeCuota = normalizarPorcentaje(costos.cuotas_3);
          break;
        case 6:
          porcentajeCuota = normalizarPorcentaje(costos.cuotas_6);
          break;
        case 9:
          porcentajeCuota = normalizarPorcentaje(costos.cuotas_9);
          break;
        case 12:
          porcentajeCuota = normalizarPorcentaje(costos.cuotas_12);
          break;
        default:
          porcentajeCuota = 0;
      }
    }

    const retenciones = (RETENCION_IMPUESTO_CRED_DEB + RETENCION_IIBB) / 100;
    const costoCobroConIVA = porcentajeCobro * 1.21;
    const costoCuotaConIVA = porcentajeCuota * 1.21;

    const sumaRecargos = costoCobroConIVA + costoCuotaConIVA + retenciones;
    const montoFinal = montoSinImpuestos * (1 - sumaRecargos);
    const totalCostos = montoSinImpuestos - montoFinal;

    return {
      montoFinal: Math.max(0, Number(montoFinal.toFixed(2))),
      financiacion: Math.max(0, Number(totalCostos.toFixed(2)))
    };
  };

  // Selecciona la caja según método/moneda con las reglas físicas fijas solicitadas.
  const seleccionarCajaAutomatica = (metodoPago, moneda) => {
    if (!metodoPago) return null;

    // Mapeo físico fijado por sucursal (no cambia).
    const mapping = {
      1: { sas: 1, transf: 2, efectivoArs: 3, efectivoUsd: 4 },
      2: { sas: 8, transf: 7, efectivoArs: 5, efectivoUsd: 6 }
    };

    const sucursalActual = selectedSucursalNumber ?? defaultSucursalId ?? null;
    const regla = mapping[sucursalActual] || null;

    const normalizar = valor => (valor || '').toLowerCase();
    const metodo = normalizar(metodoPago);
    const monedaSeleccionada = (moneda || 'ARS').toUpperCase();

    const findById = id => cajas.find(c => Number(c.id_caja) === Number(id)) || null;
    const findByName = nombre => cajas.find(c => (c.nombre || '').toLowerCase() === nombre.toLowerCase()) || null;

    // POS Nave -> Caja Nave
    if (metodo === 'nave') {
      return findByName('Caja Nave') || null;
    }

    // Tarjeta (crédito/débito) y MP -> SAS ARS
    if (metodo === 'tarjeta') {
      return regla?.sas ? findById(regla.sas) : null;
    }

    if (metodo === 'transferencia') {
      return regla?.transf ? findById(regla.transf) : null;
    }

    if (metodo === 'efectivo') {
      if (monedaSeleccionada === 'ARS' && regla?.efectivoArs) return findById(regla.efectivoArs);
      if (monedaSeleccionada === 'USD' && regla?.efectivoUsd) return findById(regla.efectivoUsd);
    }

    // Seña u otros: fallback a primera caja de la sucursal con la moneda
    const candidatosMoneda = cajas.filter(c => (c.moneda || '').toUpperCase() === monedaSeleccionada);
    return candidatosMoneda[0] || cajas[0] || null;
  };

  const handleCrearCliente = async event => {
    event.preventDefault();
    setClienteError(null);
    if (!nuevoCliente.nombre.trim() || !nuevoCliente.apellido.trim() || !nuevoCliente.telefono.trim() || !nuevoCliente.dni.trim()) {
      setClienteError('Completá nombre, apellido, teléfono y DNI.');
      return;
    }
    setCreandoCliente(true);
    try {
      const payload = {
        nombre: nuevoCliente.nombre.trim(),
        apellido: nuevoCliente.apellido.trim(),
        telefono: nuevoCliente.telefono.trim(),
        dni: nuevoCliente.dni.trim(),
        email: nuevoCliente.email.trim() || undefined
      };
      const cliente = await clientesService.create(payload);
      handleSelectCliente(cliente);
      setShowClienteModal(false);
      setNuevoCliente({
        nombre: '',
        apellido: '',
        telefono: '',
        dni: '',
        email: ''
      });
    } catch (error) {
      setClienteError(error?.message ?? 'No se pudo registrar el cliente');
    } finally {
      setCreandoCliente(false);
    }
  };

  const handleSubmit = async event => {
    event.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!clienteSeleccionado?.id_cliente) {
      setFormError('Seleccioná un cliente válido.');
      return;
    }
    if (!selectedSucursalId) {
      setFormError('Elegí la sucursal de la venta.');
      return;
    }
    if (!form.fecha) {
      setFormError('Indicá la fecha y hora de la venta.');
      return;
    }
    if (!carrito.length) {
      setFormError('Agregá al menos un item al carrito.');
      return;
    }
    if (!pagos.length) {
      setFormError('Agregá al menos un método de pago.');
      return;
    }
    if (!tasaUsd || Number.isNaN(tasaUsd) || tasaUsd <= 0) {
      setFormError('Indicá una cotización válida (mayor a 0).');
      return;
    }
    if (pagos.some(p => !p.id_caja)) {
      setFormError('Cada pago debe tener una caja asignada. Revisá los pagos cargados.');
      return;
    }

    const fechaIso = new Date(form.fecha).toISOString();
    const payload = {
      id_cliente: clienteSeleccionado.id_cliente,
      id_sucursal: Number(selectedSucursalId),
      fecha: fechaIso,
      subtotal: Number(resumen.subtotalARS?.toFixed(2) ?? 0),
      descuento: Number(resumen.descuentoARS?.toFixed(2) ?? 0),
      descuentos: [
        parseNumberInput(descuentos.ars) > 0
          ? { moneda: 'ARS', monto: parseNumberInput(descuentos.ars), comentario: 'Descuento en pesos' }
          : null,
        parseNumberInput(descuentos.usd) > 0
          ? { moneda: 'USD', monto: parseNumberInput(descuentos.usd), comentario: 'Descuento en dólares' }
          : null,
        parseNumberInput(descuentos.porcentaje) > 0
          ? { moneda: 'ARS', monto: Number((resumen.subtotalARS * (parseNumberInput(descuentos.porcentaje) / 100)).toFixed(2)), comentario: `Descuento ${parseNumberInput(descuentos.porcentaje)}%` }
          : null,
      ].filter(Boolean),
      total: Number(resumen.totalARS?.toFixed(2) ?? 0),
      moneda: 'ARS',
      cotizacion: Number(tasaUsd),
      estado_venta: 'pendiente',
      tipo: tipoVentaDetectado,
      notas: form.notas || undefined,
      items: carrito.map(item => {
        const itemMapeado = {
          tipo: item.tipo,
          descripcion: item.label || `${item.tipo} ${item.id_item}`,
          precio_unitario: Number(item.precio),
          cantidad: Number(item.cantidad),
          moneda: item.moneda
        };
        
        // Mapear id_item según el tipo
        // La base de datos espera id_item como INT en ventas_detalle
        if (item.tipo === 'iPhone') {
          itemMapeado.id_equipo = Number(item.id_item);
        } else if (item.tipo === 'Producto') {
          itemMapeado.id_producto = Number(item.id_item);
        } else if (item.tipo === 'Multimarca') {
          itemMapeado.id_equipo = Number(item.id_equipo || item.id_item);
        }
        
        return itemMapeado;
      }),
      pagos: pagos.map(pago => ({
        metodo: pago.metodo,
        moneda: pago.moneda,
        monto: Number(pago.monto),
        id_caja: pago.id_caja ? Number(pago.id_caja) : null,
        tarjeta: pago.tarjeta || null,
        cantidad_cuotas: pago.cantidad_cuotas ? Number(pago.cantidad_cuotas) : null,
        precio_sin_impuestos: pago.precio_sin_impuestos ? Number(pago.precio_sin_impuestos) : null,
        mp_operacion: pago.mp_operacion || pago.numero_operacion_mp || null
      })),
      plan_canje: planCanje === 'Si' ? equiposCanje.map(equipo => ({
        modelo: equipo.modelo,
        color: equipo.color,
        almacenamiento: equipo.almacenamiento,
        bateria: Number(equipo.bateria),
        imei: equipo.imei?.replace(/\s/g, '') || '', // Limpiar espacios del IMEI
        usado_sellado: equipo.usado_sellado,
        valor_tasado: Number(equipo.valor_tasado),
        detalles: equipo.detalles || undefined
      })) : undefined,
      vendedor: form.vendedor || undefined
    };

    setSaving(true);
    try {
      const ventaCreada = await ventasService.create(payload);
      setFormSuccess('Venta creada correctamente.');
      if (onCreated) {
        onCreated(ventaCreada);
      }
      setTimeout(() => {
        setSaving(false);
        onClose?.();
      }, 400);
    } catch (error) {
      setFormError(error?.message ?? 'No se pudo crear la venta.');
      setSaving(false);
    }
  };

  if (!isOpen) {
    return null;
  }

  return (
    <>
      <div className="modal-overlay modern">
        <div className="modal-content modal-venta modern" onClick={event => event.stopPropagation()}>
          <div className="modal-header modern-header">
            <div className="modal-header-content">
              <div className="modal-icon-wrapper">
                <FiShoppingCart className="modal-icon" />
              </div>
              <div>
                <h2 style={{ margin: 0, color: '#0f172a' }}>Nueva Venta</h2>
                <p className="modal-subtitle">Paso {paso} de 5 — {PASOS_WIZARD.find(p => p.num === paso)?.label}</p>
              </div>
            </div>
            <button type="button" className="btn-close modern-close" onClick={onClose} aria-label="Cerrar modal">
              <FiX />
            </button>
          </div>

          {/* Wizard Stepper */}
          <div className="wizard-stepper">
            {PASOS_WIZARD.map((p, idx) => {
              const Icon = p.icon;
              const isActive = paso === p.num;
              const isCompleted = paso > p.num;
              return (
                <div key={p.num} className="wizard-step-wrapper">
                  <button
                    type="button"
                    className={`wizard-step ${isActive ? 'wizard-step--active' : ''} ${isCompleted ? 'wizard-step--completed' : ''}`}
                    onClick={() => irAPaso(p.num)}
                  >
                    <span className="wizard-step-circle">
                      {isCompleted ? <FiCheck /> : <Icon />}
                    </span>
                    <span className="wizard-step-label">{p.label}</span>
                  </button>
                  {idx < PASOS_WIZARD.length - 1 && <div className={`wizard-step-line ${isCompleted ? 'wizard-step-line--done' : ''}`} />}
                </div>
              );
            })}
          </div>

          <div className="modal-body modern-body">
            <form className="venta-form wizard-form" onSubmit={handleSubmit}>
            {formError && <div className="floating-errors">{formError}</div>}
            {formSuccess && <div className="success-message">{formSuccess}</div>}

            {/* ===== PASO 1: CLIENTE ===== */}
            {paso === 1 && (
            <>
            <div className="form-section card-modern">
              <div className="section-header" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 className="section-title">Información del Cliente</h3>
                <button
                  type="button"
                  className="btn-modern secondary"
                  onClick={() => {
                    setNuevoCliente({
                      nombre: '',
                      apellido: '',
                      telefono: '',
                      dni: '',
                      email: ''
                    });
                    setShowClienteModal(true);
                    setClienteError(null);
                  }}
                >
                  <FiUserPlus />
                  Nuevo cliente
                </button>
              </div>
              <div className="field-modern">
                <label>Buscar cliente</label>
                <div className="autocomplete-wrapper">
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Buscar por nombre, apellido o DNI..."
                    value={clienteQuery}
                    onChange={event => {
                      setClienteQuery(event.target.value);
                      setClienteSeleccionado(null);
                    }}
                  />
                  {buscandoCliente && <span className="input-hint">Buscando...</span>}
                  {clienteResultados.length > 0 && (
                    <ul className="suggestions-list">
                      {clienteResultados.map(cliente => (
                        <li
                          key={cliente.id_cliente}
                          className="suggestion-item"
                          onClick={() => handleSelectCliente(cliente)}
                        >
                          <strong>
                            {cliente.nombre} {cliente.apellido}
                          </strong>
                          <small>DNI: {cliente.dni || 'N/A'}</small>
                          {cliente.telefono && <small>Tel: {cliente.telefono}</small>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
              {clienteSeleccionado && (
                <div className="wizard-client-selected">
                  <FiCheck /> <strong>{clienteSeleccionado.nombre} {clienteSeleccionado.apellido}</strong>
                  {clienteSeleccionado.dni && <span> — DNI: {clienteSeleccionado.dni}</span>}
                </div>
              )}
            </div>

            <div className="form-section">
              <div className="section-header">
                <h3>Detalle de la venta</h3>
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label>Vendedor</label>
                  <select
                    className="form-input"
                    value={form.vendedor}
                    onChange={event => setForm(prev => ({ ...prev, vendedor: event.target.value }))}
                  >
                    <option value="">Seleccionar</option>
                    {vendedores.map(vendedor => (
                      <option key={vendedor.id_vendedor ?? vendedor.id} value={vendedor.nombre}>
                        {vendedor.nombre}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Sucursal *</label>
                  <select
                    className="form-input"
                    value={String(selectedSucursalId || '')}
                    onChange={event =>
                      setForm(prev => ({ ...prev, id_sucursal: event.target.value }))
                    }
                  >
                    <option value="">Seleccionar</option>
                    {sucursales.map(sucursal => (
                      <option key={sucursal.id_sucursal} value={String(sucursal.id_sucursal)}>
                        {sucursal.nombre}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Fecha y hora de la venta</label>
                  <input
                    type="datetime-local"
                    className="form-input"
                    value={form.fecha}
                    onChange={event => setForm(prev => ({ ...prev, fecha: event.target.value }))}
                  />
                </div>
              </div>
            </div>
            </>
            )}

            {/* ===== PASO 2: CARRITO ===== */}
            {paso === 2 && (
            <div className="form-section">
              <div className="section-header">
                <h3>Carrito de compras</h3>
                <span className="chip">{carrito.length} items</span>
              </div>
              <div className="cart-adder">
                <div className="form-group">
                  <label>Buscar item</label>
                  <div className="autocomplete-wrapper">
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Escribe el modelo, marca o IMEI..."
                      value={itemQuery}
                      onChange={event => {
                        setItemQuery(event.target.value);
                        setItemSeleccionado(null);
                      }}
                    />
                    {itemResultados.length > 0 && (
                      <ul className="suggestions-list">
                        {itemResultados.map(item => (
                          <li
                            key={item.key}
                            className="suggestion-item"
                            onClick={() => {
                              setItemSeleccionado(item);
                              setItemQuery(item.label);
                              setItemResultados([]);
                            }}
                          >
                            <strong>
                              {item.label}{' '}
                              <span className="badge badge-light">{item.tipo}</span>
                            </strong>
                            {item.detalle && <small>{item.detalle}</small>}
                            <small>
                              {formatCurrency(item.precio, item.moneda)} • Stock:{' '}
                              {item.tipo === 'Producto' ? item.stock : 1}
                            </small>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
                <div className="form-group">
                  <label>Cantidad</label>
                  <input
                    type="number"
                    min="1"
                    className="form-input"
                    value={cantidad}
                    onChange={event => setCantidad(event.target.value)}
                    disabled={itemSeleccionado?.tipo !== 'Producto'}
                  />
                </div>
                <div className="form-group add-btn-wrapper">
                  <label>&nbsp;</label>
                  <button
                    type="button"
                    className="btn-add-item"
                    onClick={handleAddItem}
                    disabled={!itemSeleccionado}
                  >
                    <FiShoppingCart />
                    Agregar
                  </button>
                </div>
              </div>

              <div className="carrito-lista">
                {carrito.length === 0 ? (
                  <p className="empty-cart">El carrito todavía no tiene productos.</p>
                ) : (
                  carrito.map(item => (
                    <div key={item.key} className="carrito-item">
                      <div>
                        <h4>
                          {item.label}{' '}
                          <span className="badge">{item.tipo}</span>
                        </h4>
                        <p>
                          {formatCurrency(item.precio, item.moneda)} • Cantidad: {item.cantidad}{' '}
                          {item.detalle ? `• ${item.detalle}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn-remove-item"
                        onClick={() => handleRemoveItem(item.key)}
                        aria-label="Eliminar item"
                      >
                        <FiTrash2 />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
            )}

            {/* ===== PASO 3: EXTRAS (Plan Canje + Descuentos + Cotización) ===== */}
            {paso === 3 && (
            <>
            <div className="form-section">
              <div className="section-header">
                <h3>Plan Canje</h3>
              </div>
              <div className="form-group">
                <label>¿Incluye Plan Canje? *</label>
                <select
                  className="form-input"
                  value={planCanje}
                  onChange={e => {
                    setPlanCanje(e.target.value);
                    if (e.target.value === 'No') {
                      setEquiposCanje([]);
                    }
                  }}
                  required
                >
                  <option value="No">No</option>
                  <option value="Si">Sí</option>
                </select>
              </div>
              {planCanje === 'Si' && (
                <>
                  <div className="form-group">
                    <button
                      type="button"
                      className="btn-secondary-inline"
                      onClick={() => setShowEquipoCanjeModal(true)}
                    >
                      <FiPlus />
                      Agregar Equipo en Canje
                    </button>
                  </div>
                  {equiposCanje.length > 0 && (
                    <div className="carrito-lista" style={{ marginTop: '1rem' }}>
                      {equiposCanje.map(equipo => (
                        <div key={equipo.id} className="carrito-item" style={{ 
                          backgroundColor: '#f0fdf4',
                          border: '1px solid #86efac'
                        }}>
                          <div>
                            <h4 style={{ color: '#065f46' }}>
                              {equipo.modelo} {equipo.color} {equipo.almacenamiento}
                            </h4>
                            <p style={{ color: '#047857', fontSize: '0.9rem' }}>
                              <strong>IMEI:</strong> {equipo.imei ? formatIMEI(equipo.imei) : 'N/A'} • 
                              <strong> Batería:</strong> {equipo.bateria}% • 
                              <strong> Estado:</strong> {equipo.usado_sellado}
                            </p>
                            <p style={{ color: '#059669', fontSize: '0.9rem' }}>
                              <strong>Valor tasado:</strong> {formatCurrency(equipo.valor_tasado, 'USD')}
                            </p>
                            {equipo.detalles && (
                              <p style={{ color: '#6b7280', fontSize: '0.85rem', marginTop: '0.25rem' }}>
                                {equipo.detalles}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            className="btn-remove-item"
                            onClick={() => handleEliminarEquipoCanje(equipo.id)}
                            aria-label="Eliminar equipo"
                          >
                            <FiTrash2 />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  {equiposCanje.length > 0 && (
                    <div style={{ marginTop: '1rem', padding: '0.75rem', backgroundColor: '#f0fdf4', border: '1px solid #86efac', borderRadius: '6px' }}>
                      <strong style={{ color: '#065f46' }}>
                        Total descontado por Plan Canje: {formatCurrency(montoPlanCanjeUSD, 'USD')} 
                        ({formatCurrency(montoPlanCanjeUSD * tasaUsd, 'ARS')})
                      </strong>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="form-section">
              <div className="section-header">
                <h3>Descuentos (opcional)</h3>
              </div>
              <div className="discount-grid">
                <div className="form-group">
                  <label>Descuento en pesos (ARS)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="form-input"
                    value={descuentos.ars}
                    onChange={event =>
                      setDescuentos(prev => ({ ...prev, ars: event.target.value }))
                    }
                  />
                </div>
                <div className="form-group">
                  <label>Descuento en dólares (USD)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="form-input"
                    value={descuentos.usd}
                    onChange={event =>
                      setDescuentos(prev => ({ ...prev, usd: event.target.value }))
                    }
                  />
                </div>
                <div className="form-group">
                  <label>Descuento por porcentaje (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    className="form-input"
                    value={descuentos.porcentaje}
                    onChange={event =>
                      setDescuentos(prev => ({ ...prev, porcentaje: event.target.value }))
                    }
                  />
                </div>
              </div>
              <small className="input-hint">
                Los descuentos se aplican sobre el total del carrito convertido a ARS. Cotización
                usada: ${tasaUsd.toFixed(2)}.
              </small>

          <div className="form-group" style={{ marginTop: '1rem' }}>
            <label>Cotización (ARS por 1 USD) *</label>
            <input
              type="number"
              min="0.0001"
              step="0.0001"
              className="form-input"
              value={cotizacion}
              onChange={event => {
                setCotizacion(parseNumberInput(event.target.value) || 0);
                setCotizacionEditada(true);
              }}
              required
            />
            <small className="input-hint">
              Se guarda con la venta para auditoría y conversiones de pagos en USD.
              Podés ajustarla manualmente si corresponde.
            </small>
          </div>
            </div>
            </>
            )}

            {/* ===== PASO 4: PAGOS ===== */}
            {paso === 4 && (
            <div className="form-section payment-section">
              <div className="section-header">
                <h3>
                  <FiDollarSign />
                  Información de Pago
                </h3>
                <button
                  type="button"
                  className="btn-primary btn-add-payment"
                  onClick={() => setShowPagoModal(true)}
                >
                  <FiPlus />
                  Agregar Pago
                </button>
              </div>

              {/* Mini resumen del total */}
              <div className="wizard-total-banner">
                <span>Total a cobrar:</span>
                <strong>{formatCurrency(resumen.totalARS, 'ARS')}</strong>
                <small>({formatCurrency(resumen.totalUSD, 'USD')})</small>
              </div>
              
              <div className="payments-container">
                {pagos.length === 0 ? (
                  <div className="empty-payments">
                    <FiDollarSign className="empty-payments-icon" />
                    <p className="empty-payments-title">No hay pagos registrados</p>
                    <p className="empty-payments-subtitle">
                      Agregá al menos un método de pago para completar la venta
                    </p>
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => setShowPagoModal(true)}
                    >
                      <FiPlus />
                      Agregar Primer Pago
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="payments-list">
                      {pagos.map(pago => (
                        <div key={pago.id} className="payment-item">
                          <div className="payment-item-content">
                            <div className="payment-item-header">
                              <span className="payment-method">{pago.metodo}</span>
                              <span className="payment-currency">{pago.moneda}</span>
                            </div>
                            <div className="payment-amount">
                              {formatCurrency(parseNumberInput(pago.monto), pago.moneda)}
                            </div>
                            <div className="payment-details">
                              {pago.id_caja && cajas.find(c => c.id_caja === pago.id_caja) && (
                                <span className="payment-detail-item">
                                  <strong>Caja:</strong> {cajas.find(c => c.id_caja === pago.id_caja).nombre}
                                </span>
                              )}
                              {pago.tarjeta && (
                                <span className="payment-detail-item">
                                  <strong>Tarjeta:</strong> {pago.tarjeta}
                                </span>
                              )}
                              {pago.cantidad_cuotas && (
                                <span className="payment-detail-item">
                                  <strong>Cuotas:</strong> {pago.cantidad_cuotas}
                                </span>
                              )}
                              {pago.precio_sin_impuestos && (
                                <span className="payment-detail-item">
                                  <strong>{pago.metodo === 'Nave' ? 'Cobrado al cliente:' : 'Sin impuestos:'}</strong> {formatCurrency(pago.precio_sin_impuestos, 'ARS')}
                                </span>
                              )}
                              {(pago.mp_operacion || pago.numero_operacion_mp) && (
                                <span className="payment-detail-item">
                                  <strong>
                                    {pago.metodo === 'Nave' ? 'Op. Nave:' : 'Op. MP:'}
                                  </strong> {pago.mp_operacion || pago.numero_operacion_mp}
                                </span>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            className="btn-remove-item"
                            onClick={() => handleEliminarPago(pago.id)}
                            aria-label="Eliminar pago"
                          >
                            <FiTrash2 />
                          </button>
                        </div>
                      ))}
                    </div>
                    
                    <div className="add-payment-footer">
                      <button
                        type="button"
                        className="btn-secondary-inline"
                        onClick={() => setShowPagoModal(true)}
                      >
                        <FiPlus />
                        Agregar Otro Pago
                      </button>
                    </div>
                  </>
                )}
              </div>

              {pagos.length > 0 && (
                <div className="payment-summary">
                  <h4 className="payment-summary-title">Resumen de Pagos</h4>
                  <div className="resumen-grid payment-summary-grid">
                    <div className="resumen-card payment-summary-card">
                      <span>Total Pagado (ARS)</span>
                      <strong>{formatCurrency(resumenPagos.totalPagadoARS, 'ARS')}</strong>
                    </div>
                    <div className="resumen-card payment-summary-card">
                      <span>Total Pagado (USD)</span>
                      <strong>{formatCurrency(resumenPagos.totalPagadoUSD, 'USD')}</strong>
                    </div>
                    <div className={`resumen-card payment-summary-card ${resumenPagos.pagoCompleto ? 'payment-complete' : 'payment-pending'}`}>
                      <span>Saldo Pendiente (ARS)</span>
                      <strong>{formatCurrency(resumenPagos.saldoPendienteARS, 'ARS')}</strong>
                    </div>
                    <div className={`resumen-card payment-summary-card ${resumenPagos.pagoCompleto ? 'payment-complete' : 'payment-pending'}`}>
                      <span>Saldo Pendiente (USD)</span>
                      <strong>{formatCurrency(resumenPagos.saldoPendienteUSD, 'USD')}</strong>
                    </div>
                  </div>
                  {resumenPagos.pagoExcedido && (
                    <div className="payment-status payment-status-warning">
                      ⚠️ El monto total cobrado supera el total de la venta (permitido).
                    </div>
                  )}
                  {resumenPagos.pagoCompleto && (
                    <div className="payment-status payment-status-complete">
                      <FiCheck />
                      Pago Completo - La venta está completamente pagada
                    </div>
                  )}
                  {!resumenPagos.pagoCompleto && (
                    <div className="payment-status payment-status-pending">
                      ⚠️ Pago Pendiente - Falta cobrar el saldo indicado arriba
                    </div>
                  )}
                </div>
              )}
            </div>
            )}

            {/* ===== PASO 5: CONFIRMAR ===== */}
            {paso === 5 && (
            <>
            <div className="form-section summary-section">
              <div className="section-header">
                <h3>Resumen de la Venta</h3>
              </div>

              <div className="wizard-confirm-block">
                <h4><FiUser /> Cliente</h4>
                {clienteSeleccionado ? (
                  <p>{clienteSeleccionado.nombre} {clienteSeleccionado.apellido} {clienteSeleccionado.dni ? `— DNI: ${clienteSeleccionado.dni}` : ''}</p>
                ) : (
                  <p className="text-muted">Sin cliente seleccionado</p>
                )}
              </div>

              <div className="wizard-confirm-block">
                <h4><FiShoppingCart /> Items ({carrito.length})</h4>
                {carrito.map(item => (
                  <div key={item.key} className="wizard-confirm-item">
                    <span>{item.label} <small className="badge">{item.tipo}</small></span>
                    <strong>{formatCurrency(item.precio, item.moneda)} x{item.cantidad}</strong>
                  </div>
                ))}
              </div>

              <div className="wizard-confirm-block">
                <h4><FiDollarSign /> Pagos ({pagos.length})</h4>
                {pagos.map(pago => (
                  <div key={pago.id} className="wizard-confirm-item">
                    <span>{pago.metodo} {pago.tarjeta ? `(${pago.tarjeta})` : ''}</span>
                    <strong>{formatCurrency(parseNumberInput(pago.monto), pago.moneda)}</strong>
                  </div>
                ))}
              </div>

              <div className="resumen-grid summary-grid">
                <div className="resumen-card summary-card">
                  <span>Subtotal (ARS)</span>
                  <strong>{formatCurrency(resumen.subtotalARS, 'ARS')}</strong>
                </div>
                <div className="resumen-card summary-card">
                  <span>Subtotal (USD)</span>
                  <strong>{formatCurrency(resumen.subtotalUSD, 'USD')}</strong>
                </div>
                <div className="resumen-card summary-card">
                  <span>Descuento aplicado</span>
                  <strong>-{formatCurrency(resumen.descuentoARS, 'ARS')}</strong>
                </div>
                {resumen.descuentoCanjeARS > 0 && (
                  <div className="resumen-card summary-card summary-card-discount">
                    <span>Descuento Plan Canje</span>
                    <strong>-{formatCurrency(resumen.descuentoCanjeARS, 'ARS')}</strong>
                    <small>Equivalente: -{formatCurrency(resumen.descuentoCanjeUSD, 'USD')}</small>
                  </div>
                )}
                <div className="resumen-card total summary-card-total">
                  <span>Total a cobrar</span>
                  <strong>{formatCurrency(resumen.totalARS, 'ARS')}</strong>
                  <small>Equivalente: {formatCurrency(resumen.totalUSD, 'USD')}</small>
                </div>
              </div>
              <div className="venta-meta">
                <span className="chip chip-outline">Tipo detectado: {tipoVentaDetectado}</span>
                <span className="chip chip-outline">
                  Cotización usada: ${tasaUsd.toFixed(2)} ARS/USD
                </span>
              </div>
            </div>

            <div className="form-group">
              <label>Notas</label>
              <textarea
                rows={3}
                className="form-input"
                value={form.notas}
                onChange={event => setForm(prev => ({ ...prev, notas: event.target.value }))}
                placeholder="Agrega información adicional sobre la venta"
              />
            </div>
            </>
            )}

            {/* ===== WIZARD FOOTER ===== */}
            <div className="wizard-footer">
              {paso > 1 ? (
                <button type="button" className="btn-cancel modern-btn" onClick={anterior} disabled={saving}>
                  <FiChevronLeft style={{ marginRight: '0.3rem' }} />
                  Anterior
                </button>
              ) : (
                <button type="button" className="btn-cancel modern-btn" onClick={onClose} disabled={saving}>
                  <FiX style={{ marginRight: '0.3rem' }} />
                  Cancelar
                </button>
              )}

              {paso < 5 ? (
                <button type="button" className="btn-submit modern-btn primary" onClick={siguiente}>
                  Siguiente
                  <FiChevronRight style={{ marginLeft: '0.3rem' }} />
                </button>
              ) : (
                <button type="submit" className="btn-submit modern-btn primary" disabled={saving}>
                  {saving ? (
                    <>
                      <FiRefreshCw className="spinning" style={{ marginRight: '0.5rem' }} />
                      Guardando...
                    </>
                  ) : (
                    <>
                      <FiCheck style={{ marginRight: '0.5rem' }} />
                      Crear venta
                    </>
                  )}
                </button>
              )}
            </div>
            </form>
          </div>
        </div>
      </div>

      {showClienteModal && (
        <div className="modal-overlay">
          <div className="modal-content small" onClick={event => event.stopPropagation()}>
            <div className="modal-header">
              <h2>Nuevo cliente</h2>
              <button
                type="button"
                className="btn-close"
                onClick={() => setShowClienteModal(false)}
                aria-label="Cerrar"
              >
                <FiX />
              </button>
            </div>
            <div className="modal-body">
              <form className="venta-form" onSubmit={handleCrearCliente}>
              {clienteError && <div className="error-message">{clienteError}</div>}
              <div className="form-group">
                <label>Nombre *</label>
                <input
                  type="text"
                  className="form-input"
                  value={nuevoCliente.nombre}
                  onChange={event => setNuevoCliente(prev => ({ ...prev, nombre: event.target.value }))}
                />
              </div>
              <div className="form-group">
                <label>Apellido *</label>
                <input
                  type="text"
                  className="form-input"
                  value={nuevoCliente.apellido}
                  onChange={event =>
                    setNuevoCliente(prev => ({ ...prev, apellido: event.target.value }))
                  }
                />
              </div>
              <div className="form-group">
                <label>Teléfono *</label>
                <input
                  type="text"
                  className="form-input"
                  value={nuevoCliente.telefono}
                  onChange={event =>
                    setNuevoCliente(prev => ({ ...prev, telefono: event.target.value }))
                  }
                />
              </div>
              <div className="form-group">
                <label>DNI *</label>
                <input
                  type="text"
                  className="form-input"
                  value={nuevoCliente.dni}
                  onChange={event => setNuevoCliente(prev => ({ ...prev, dni: event.target.value }))}
                  required
                />
              </div>
              <div className="form-group">
                <label>Email</label>
                <input
                  type="email"
                  className="form-input"
                  value={nuevoCliente.email}
                  onChange={event =>
                    setNuevoCliente(prev => ({ ...prev, email: event.target.value }))
                  }
                />
              </div>
              <div className="form-actions">
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={() => setShowClienteModal(false)}
                  disabled={creandoCliente}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-submit" disabled={creandoCliente}>
                  {creandoCliente ? 'Guardando...' : 'Guardar cliente'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
      )}

      {showPagoModal && (
        <ModalPago
          isOpen={showPagoModal}
          onClose={() => setShowPagoModal(false)}
          onAgregar={handleAgregarPago}
          cajas={cajas}
          costos={costos}
          costosNave={costosNave}
          tasaUsd={tasaUsd}
          saldoPendienteARS={resumenPagos.saldoPendienteARS}
          saldoPendienteUSD={resumenPagos.saldoPendienteUSD}
          calcularFinanciacion={calcularFinanciacion}
          seleccionarCajaAutomatica={seleccionarCajaAutomatica}
          puedeEditarMP={user?.rol === 'admin' || user?.rol === 'superadmin'}
          selectedSucursalNumber={selectedSucursalNumber}
          defaultSucursalId={defaultSucursalId}
        />
      )}

      {showEquipoCanjeModal && (
        <ModalEquipoCanje
          isOpen={showEquipoCanjeModal}
          onClose={() => setShowEquipoCanjeModal(false)}
          onAgregar={handleAgregarEquipoCanje}
          modelosIphone={modelosIphone}
        />
      )}
    </>
  );
}

function ModalEquipoCanje({ isOpen, onClose, onAgregar, modelosIphone }) {
  const [formEquipo, setFormEquipo] = useState({
    modelo: '',
    color: '',
    almacenamiento: '',
    bateria: '',
    imei: '',
    usado_sellado: 'Usado',
    valor_tasado: '',
    detalles: ''
  });
  const [error, setError] = useState(null);
  const [coloresDisponibles, setColoresDisponibles] = useState([]);
  const [almacenamientosDisponibles, setAlmacenamientosDisponibles] = useState([]);
  const [loadingOpciones, setLoadingOpciones] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setFormEquipo({
        modelo: '',
        color: '',
        almacenamiento: '',
        bateria: '',
        imei: '',
        usado_sellado: 'Usado',
        valor_tasado: '',
        detalles: ''
      });
      setError(null);
      setColoresDisponibles([]);
      setAlmacenamientosDisponibles([]);
    }
  }, [isOpen]);

  const handleModeloChange = async (nombreModelo) => {
    setFormEquipo(prev => ({ ...prev, modelo: nombreModelo, color: '', almacenamiento: '' }));
    setColoresDisponibles([]);
    setAlmacenamientosDisponibles([]);

    if (!nombreModelo) return;

    try {
      setLoadingOpciones(true);
      const opciones = await modelosiPhoneService.getOpcionesPorNombre(nombreModelo);
      setColoresDisponibles(Array.isArray(opciones?.colores) ? opciones.colores : []);
      setAlmacenamientosDisponibles(Array.isArray(opciones?.almacenamiento) ? opciones.almacenamiento : []);
    } catch (err) {
      console.error('Error al cargar opciones del modelo:', err);
    } finally {
      setLoadingOpciones(false);
    }
  };

  const handleSubmit = e => {
    e.preventDefault();
    setError(null);

    if (!formEquipo.modelo) {
      setError('El modelo es requerido');
      return;
    }
    if (!formEquipo.color) {
      setError('El color es requerido');
      return;
    }
    if (!formEquipo.almacenamiento) {
      setError('El almacenamiento es requerido');
      return;
    }
    if (!formEquipo.bateria || formEquipo.bateria < 0 || formEquipo.bateria > 100) {
      setError('La batería debe ser un valor entre 0 y 100');
      return;
    }
    if (!formEquipo.valor_tasado || Number(formEquipo.valor_tasado) <= 0) {
      setError('El valor tasado debe ser mayor a 0');
      return;
    }

    onAgregar({
      ...formEquipo,
      bateria: Number(formEquipo.bateria),
      valor_tasado: Number(formEquipo.valor_tasado)
    });
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Agregar Equipo en Canje</h2>
          <button type="button" className="btn-close" onClick={onClose} aria-label="Cerrar">
            <FiX />
          </button>
        </div>
        <div className="modal-body">
          <form className="venta-form" onSubmit={handleSubmit}>
          {error && <div className="error-message">{error}</div>}

          <div className="form-group">
            <label>Modelo *</label>
            <select
              className="form-input"
              value={formEquipo.modelo}
              onChange={e => handleModeloChange(e.target.value)}
              required
            >
              <option value="">Seleccionar</option>
              {modelosIphone.map(m => (
                <option key={m.modelo} value={m.modelo}>
                  {m.modelo}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Color *</label>
            <select
              className="form-input"
              value={formEquipo.color}
              onChange={e => setFormEquipo(prev => ({ ...prev, color: e.target.value }))}
              required
              disabled={!formEquipo.modelo || loadingOpciones}
            >
              <option value="">{loadingOpciones ? 'Cargando...' : 'Seleccionar'}</option>
              {coloresDisponibles.map(color => (
                <option key={color} value={color}>
                  {color}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Almacenamiento *</label>
            <select
              className="form-input"
              value={formEquipo.almacenamiento}
              onChange={e => setFormEquipo(prev => ({ ...prev, almacenamiento: e.target.value }))}
              required
              disabled={!formEquipo.modelo || loadingOpciones}
            >
              <option value="">{loadingOpciones ? 'Cargando...' : 'Seleccionar'}</option>
              {almacenamientosDisponibles.map(alm => (
                <option key={alm} value={alm}>
                  {alm}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Batería (%) *</label>
            <input
              type="number"
              min="0"
              max="100"
              step="1"
              className="form-input"
              value={formEquipo.bateria}
              onChange={e => setFormEquipo(prev => ({ ...prev, bateria: e.target.value }))}
              required
              placeholder="Ej: 85"
            />
          </div>

          <div className="form-group">
            <label>IMEI</label>
            <input
              type="text"
              className="form-input"
              value={formEquipo.imei}
              onChange={e => setFormEquipo(prev => ({ ...prev, imei: e.target.value }))}
              placeholder="Ej: 123456789012345"
            />
          </div>

          <div className="form-group">
            <label>Estado *</label>
            <select
              className="form-input"
              value={formEquipo.usado_sellado}
              onChange={e => setFormEquipo(prev => ({ ...prev, usado_sellado: e.target.value }))}
              required
            >
              <option value="Usado">Usado</option>
              <option value="Sellado">Sellado</option>
            </select>
          </div>

          <div className="form-group">
            <label>Valor Tasado (USD) *</label>
            <input
              type="number"
              min="0"
              step="0.01"
              className="form-input"
              value={formEquipo.valor_tasado}
              onChange={e => setFormEquipo(prev => ({ ...prev, valor_tasado: e.target.value }))}
              required
              placeholder="Ej: 500.00"
            />
            <small className="input-hint">
              Este valor se descontará del total de la venta
            </small>
          </div>

          <div className="form-group">
            <label>Detalles</label>
            <textarea
              rows={3}
              className="form-input"
              value={formEquipo.detalles}
              onChange={e => setFormEquipo(prev => ({ ...prev, detalles: e.target.value }))}
              placeholder="Observaciones adicionales sobre el equipo"
            />
          </div>

          <div className="form-actions">
            <button type="button" className="btn-cancel" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn-submit">
              Agregar Equipo
            </button>
          </div>
          </form>
        </div>
      </div>
    </div>
  );
}

function ModalPago({
  isOpen,
  onClose,
  onAgregar,
  cajas,
  costos,
  costosNave,
  tasaUsd,
  saldoPendienteARS,
  saldoPendienteUSD,
  calcularFinanciacion,
  seleccionarCajaAutomatica,
  puedeEditarMP = false,
  selectedSucursalNumber = null,
  defaultSucursalId = null
}) {
  const [formPago, setFormPago] = useState({
    metodo: '',
    moneda: 'ARS',
    monto: '',
    id_caja: null,
    tarjeta: '',
    cantidad_cuotas: '',
    precio_sin_impuestos: '',
    numero_operacion_mp: '',
    numero_operacion_nave: '',
    pos_provider: ''
  });
  const [mostrarCamposTarjeta, setMostrarCamposTarjeta] = useState(false);
  const [calculoFinanciacion, setCalculoFinanciacion] = useState({
    montoFinal: 0,
    financiacion: 0
  });
  const [buscandoMP, setBuscandoMP] = useState(false);
  const [errorMP, setErrorMP] = useState(null);
  const [esPagoMP, setEsPagoMP] = useState(false);
  const [errorFormulario, setErrorFormulario] = useState(null);
  const [ultimaOperacionBuscada, setUltimaOperacionBuscada] = useState(null);
  const [buscandoNave, setBuscandoNave] = useState(false);
  const [errorNave, setErrorNave] = useState(null);
  const [esPagoNave, setEsPagoNave] = useState(false);
  const [naveConfigured, setNaveConfigured] = useState(false);
  const [ultimaOpNaveBuscada, setUltimaOpNaveBuscada] = useState(null);

  const esNave = formPago.pos_provider === 'nave';
  const camposBloqueadosMP = esPagoMP && !puedeEditarMP;
  const camposBloqueadosNave = esPagoNave && !puedeEditarMP;
  const camposBloqueados = camposBloqueadosMP || camposBloqueadosNave;
  const esTarjeta = formPago.metodo === 'Tarjeta';
  const esTransfer = formPago.metodo === 'Transferencia';
  const esEfectivo = formPago.metodo === 'Efectivo';
  const bloquearCaja = (esTarjeta || esTransfer || esEfectivo || esPagoMP || esNave) && !puedeEditarMP;

  const calcularFinanciacionNave = (montoSinImpuestos, cantidadCuotas) => {
    if (!montoSinImpuestos || montoSinImpuestos <= 0 || !cantidadCuotas) {
      return { montoFinal: 0, financiacion: 0 };
    }

    // Monto recibido = precio + 23%; lo único que no se recibe es el costo de cuotas
    if (Number(cantidadCuotas) === 1) {
      return {
        montoFinal: Math.max(0, Number(montoSinImpuestos.toFixed(2))),
        financiacion: 0
      };
    }

    if (!costosNave) return { montoFinal: 0, financiacion: 0 };

    const cuotaKey = cantidadCuotas === 3 ? 'cuotas_3' : cantidadCuotas === 6 ? 'cuotas_6' : null;
    if (!cuotaKey) return { montoFinal: 0, financiacion: 0 };

    const cuotaRate = (Number(costosNave[cuotaKey]) || 0) / 100;
    const montoFinal = montoSinImpuestos / (1 + cuotaRate);
    const totalCostos = montoSinImpuestos - montoFinal;

    return {
      montoFinal: Math.max(0, Number(montoFinal.toFixed(2))),
      financiacion: Math.max(0, Number(totalCostos.toFixed(2)))
    };
  };

  useEffect(() => {
    naveService.getConfig()
      .then(cfg => setNaveConfigured(cfg?.configured ?? false))
      .catch(() => setNaveConfigured(false));
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setFormPago({
        metodo: '',
        moneda: 'ARS',
        monto: '',
        id_caja: null,
        tarjeta: '',
        cantidad_cuotas: '',
        precio_sin_impuestos: '',
        numero_operacion_mp: '',
        numero_operacion_nave: '',
        pos_provider: ''
      });
      setMostrarCamposTarjeta(false);
      setCalculoFinanciacion({ montoFinal: 0, financiacion: 0 });
      setBuscandoMP(false);
      setErrorMP(null);
      setEsPagoMP(false);
      setErrorFormulario(null);
      setUltimaOperacionBuscada(null);
      setBuscandoNave(false);
      setErrorNave(null);
      setEsPagoNave(false);
      setUltimaOpNaveBuscada(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (formPago.metodo === 'Tarjeta') {
      setMostrarCamposTarjeta(true);
      setFormPago(prev => ({ ...prev, moneda: 'ARS' }));
    } else {
      setMostrarCamposTarjeta(false);
      setFormPago(prev => ({ ...prev, tarjeta: '', cantidad_cuotas: '', precio_sin_impuestos: '', pos_provider: '', numero_operacion_nave: '' }));
      setEsPagoNave(false);
      setErrorNave(null);
    }
  }, [formPago.metodo]);

  // Dispara la búsqueda automática apenas se ingresa una operación válida de MP.
  useEffect(() => {
    const valor = formPago.numero_operacion_mp?.trim();
    if (!valor || valor.length < 5 || buscandoMP) return;
    if (valor === ultimaOperacionBuscada) return;

    const timeout = setTimeout(() => {
      handleBuscarOperacionMP(true);
    }, 400);

    return () => clearTimeout(timeout);
  }, [formPago.numero_operacion_mp, ultimaOperacionBuscada, buscandoMP]);

  useEffect(() => {
    if (formPago.metodo && formPago.moneda) {
      const metodoParaCaja = esNave ? 'Nave' : formPago.metodo;
      const cajaAuto = seleccionarCajaAutomatica(metodoParaCaja, formPago.moneda);
      if (cajaAuto) {
        setFormPago(prev => ({ ...prev, id_caja: cajaAuto.id_caja }));
        setErrorFormulario(null);
      } else {
        setFormPago(prev => ({ ...prev, id_caja: null }));
      }
    }
  }, [formPago.metodo, formPago.moneda, formPago.pos_provider, cajas, selectedSucursalNumber, defaultSucursalId]);

  useEffect(() => {
    if (esPagoMP) return;
    
    if (mostrarCamposTarjeta && formPago.precio_sin_impuestos && formPago.cantidad_cuotas) {
      if (esNave) {
        const calculo = calcularFinanciacionNave(
          Number(formPago.precio_sin_impuestos),
          Number(formPago.cantidad_cuotas)
        );
        setCalculoFinanciacion(calculo);
        setFormPago(prev => ({ ...prev, monto: calculo.montoFinal.toFixed(2) }));
      } else {
        const esDebito = Number(formPago.cantidad_cuotas) === 1;
        const calculo = calcularFinanciacion(
          Number(formPago.precio_sin_impuestos),
          Number(formPago.cantidad_cuotas),
          esDebito
        );
        setCalculoFinanciacion(calculo);
        setFormPago(prev => ({ ...prev, monto: calculo.montoFinal.toFixed(2) }));
      }
    }
  }, [formPago.precio_sin_impuestos, formPago.cantidad_cuotas, formPago.pos_provider, mostrarCamposTarjeta, esPagoMP]);

  const handleBuscarOperacionMP = async (esAutomatico = false) => {
    if (!formPago.numero_operacion_mp || !formPago.numero_operacion_mp.trim()) {
      if (!esAutomatico) {
        setErrorMP('Ingresá el número de operación de Mercado Pago');
      }
      return;
    }

    setBuscandoMP(true);
    setErrorMP(null);
    setUltimaOperacionBuscada(formPago.numero_operacion_mp.trim());

    try {
      const pagoMP = await mercadoPagoService.getMovementById(formPago.numero_operacion_mp.trim());
      
      if (!pagoMP || !pagoMP.id) {
        setErrorMP('No se encontró la operación en Mercado Pago');
        setBuscandoMP(false);
        return;
      }

      // Verificar que el pago esté aprobado
      if (pagoMP.status !== 'approved') {
        setErrorMP(`El pago está en estado: ${pagoMP.status}. Solo se pueden registrar pagos aprobados.`);
        setBuscandoMP(false);
        return;
      }

      // Mapear método de pago de MP a nuestro sistema
      const paymentMethodId = pagoMP.payment_method_id?.toLowerCase() || '';
      let tarjeta = '';
      if (paymentMethodId.includes('visa')) {
        tarjeta = 'Visa';
      } else if (paymentMethodId.includes('master')) {
        tarjeta = 'Mastercard';
      } else if (paymentMethodId.includes('naranja')) {
        tarjeta = 'Naranja';
      } else if (paymentMethodId.includes('sucrédito') || paymentMethodId.includes('sucredito')) {
        tarjeta = 'Sucrédito';
      }

      // Obtener número de cuotas
      const installments = pagoMP.installments || 1;
      
      // Obtener montos de Mercado Pago
      const transactionAmount = Number(pagoMP.transaction_amount) || 0;
      // El net_received_amount ya incluye el descuento de fees y cuotas de Mercado Pago
      const netReceivedAmount = Number(pagoMP.transaction_details?.net_received_amount) || transactionAmount;
      
      // Calcular el total de fees descontadas por Mercado Pago
      const totalFees = transactionAmount - netReceivedAmount;
      
      // Actualizar el formulario con los datos obtenidos
      // El monto final será el netReceivedAmount (ya incluye fees y cuotas de MP)
      const cajaAuto = seleccionarCajaAutomatica('Tarjeta', 'ARS');

      setFormPago(prev => ({
        ...prev,
        metodo: 'Tarjeta',
        moneda: 'ARS',
        monto: netReceivedAmount.toFixed(2),
        precio_sin_impuestos: transactionAmount.toFixed(2),
        cantidad_cuotas: String(installments),
        tarjeta: tarjeta || 'Visa',
        numero_operacion_mp: formPago.numero_operacion_mp.trim(),
        pos_provider: 'mercadopago',
        id_caja: cajaAuto?.id_caja ?? prev.id_caja
      }));

      // Marcar que este pago viene de Mercado Pago para no aplicar financiación adicional
      setEsPagoMP(true);
      
      // Establecer el cálculo de financiación con los datos de MP
      // Mostrar que las fees ya fueron descontadas por Mercado Pago
      setCalculoFinanciacion({
        montoFinal: netReceivedAmount,
        financiacion: totalFees
      });

      // Forzar mostrar campos de tarjeta
      setMostrarCamposTarjeta(true);
      setErrorMP(null);
    } catch (error) {
      const msg = error?.message || '';
      if (msg.includes('404') || msg.toLowerCase().includes('not found') || msg.toLowerCase().includes('no se encontró')) {
        setErrorMP(`No se encontró el pago ${formPago.numero_operacion_mp.trim()} en Mercado Pago. Verificá el número de operación.`);
      } else {
        setErrorMP(msg || 'Error al buscar la operación en Mercado Pago');
      }
    } finally {
      setBuscandoMP(false);
    }
  };

  const handleBuscarOperacionNave = async (esAutomatico = false) => {
    const valor = formPago.numero_operacion_nave?.trim();
    if (!valor) {
      if (!esAutomatico) setErrorNave('Ingresá el número de operación de Nave');
      return;
    }

    setBuscandoNave(true);
    setErrorNave(null);
    setUltimaOpNaveBuscada(valor);

    try {
      const verificacion = await naveService.verificarOperacion(valor);
      if (verificacion?.registrada) {
        setErrorNave(`La operación ${valor} ya fue registrada en la venta #${verificacion.pago?.id_venta || ''}`);
        setBuscandoNave(false);
        return;
      }

      if (!naveConfigured) {
        setEsPagoNave(false);
        setErrorNave(null);
        setBuscandoNave(false);
        return;
      }

      const txn = await naveService.buscarOperacion(valor);

      if (!txn || !txn.id) {
        setErrorNave('No se encontró la operación en Nave. Podés cargar los datos manualmente.');
        setBuscandoNave(false);
        return;
      }

      if (!txn.approved) {
        setErrorNave(`La operación está en estado: ${txn.status}. Solo se pueden registrar pagos aprobados.`);
        setBuscandoNave(false);
        return;
      }

      const montoCobrado = txn.amount || 0;
      const cuotas = txn.installments || 1;
      const tarjeta = txn.card_brand || 'Visa';

      const calculo = calcularFinanciacionNave(montoCobrado, cuotas);
      const cajaAuto = seleccionarCajaAutomatica('Nave', 'ARS');

      setFormPago(prev => ({
        ...prev,
        metodo: 'Tarjeta',
        moneda: 'ARS',
        monto: calculo.montoFinal > 0 ? calculo.montoFinal.toFixed(2) : (txn.net_amount || montoCobrado).toFixed(2),
        precio_sin_impuestos: String(montoCobrado),
        cantidad_cuotas: String(cuotas),
        tarjeta,
        pos_provider: 'nave',
        numero_operacion_nave: valor,
        id_caja: cajaAuto?.id_caja ?? prev.id_caja
      }));

      setEsPagoNave(true);
      setMostrarCamposTarjeta(true);
      setCalculoFinanciacion(calculo.montoFinal > 0 ? calculo : {
        montoFinal: txn.net_amount || montoCobrado,
        financiacion: montoCobrado - (txn.net_amount || montoCobrado)
      });
      setErrorNave(null);
    } catch (error) {
      const msg = error?.message || '';
      if (msg.includes('NAVE_NOT_CONFIGURED') || msg.includes('no está configurado') || msg.includes('503')) {
        setErrorNave(null);
      } else {
        setErrorNave(msg || 'Error al buscar la operación en Nave. Podés cargar los datos manualmente.');
      }
    } finally {
      setBuscandoNave(false);
    }
  };

  useEffect(() => {
    if (!esNave) return;
    const valor = formPago.numero_operacion_nave?.trim();
    if (!valor || valor.length < 3 || buscandoNave) return;
    if (valor === ultimaOpNaveBuscada) return;

    const timeout = setTimeout(() => {
      handleBuscarOperacionNave(true);
    }, 600);

    return () => clearTimeout(timeout);
  }, [formPago.numero_operacion_nave, ultimaOpNaveBuscada, buscandoNave, esNave]);

  const handleSubmit = e => {
    e.preventDefault();
    setErrorFormulario(null);
    // Convertir monto a número
    const montoNumero = parseNumberInput(formPago.monto);
    if (!formPago.metodo || !formPago.moneda || !montoNumero || montoNumero <= 0) {
      setErrorFormulario('Completá método, moneda y un monto válido.');
      return;
    }
    if (mostrarCamposTarjeta && !esPagoMP && !formPago.pos_provider) {
      setErrorFormulario('Seleccioná el procesador POS (Mercado Pago o Nave).');
      return;
    }
    if (mostrarCamposTarjeta && (!formPago.tarjeta || !formPago.precio_sin_impuestos || !formPago.cantidad_cuotas)) {
      setErrorFormulario('Tarjeta, cuotas y monto son obligatorios.');
      return;
    }
    if (!formPago.id_caja) {
      setErrorFormulario('Asigná una caja para registrar el pago.');
      return;
    }
    const metodoFinal = esNave ? 'Nave' : formPago.metodo;
    const operacionRef = esNave
      ? (formPago.numero_operacion_nave?.trim() || null)
      : (formPago.numero_operacion_mp?.trim() || null);
    const pagoNormalizado = {
      ...formPago,
      metodo: metodoFinal,
      monto: montoNumero,
      id_caja: formPago.id_caja ? Number(formPago.id_caja) : null,
      cantidad_cuotas: formPago.cantidad_cuotas ? Number(formPago.cantidad_cuotas) : null,
      precio_sin_impuestos: formPago.precio_sin_impuestos ? parseNumberInput(formPago.precio_sin_impuestos) : null,
      mp_operacion: operacionRef
    };
    onAgregar(pagoNormalizado);
  };

  if (!isOpen) return null;

  const cajasFiltradas = cajas.filter(c => c.moneda === formPago.moneda);
  const opcionesCaja = cajasFiltradas.length ? cajasFiltradas : cajas;

  const METODOS_PAGO = [
    { value: 'Efectivo', label: 'Efectivo', icon: FiDollarSign },
    { value: 'Transferencia', label: 'Transferencia', icon: FiRepeat },
    { value: 'Tarjeta', label: 'Tarjeta', icon: FiCreditCard },
    { value: 'Seña', label: 'Seña', icon: FiTag },
    { value: 'Otro', label: 'Otro', icon: FiMoreHorizontal },
  ];

  return (
    <div className="modal-overlay">
      <div className="modal-content modal-pago-redesign" onClick={e => e.stopPropagation()}>
        <div className="modal-header pago-header">
          <div>
            <h2>Agregar Pago</h2>
            <div className="pago-saldo-badges">
              <span className="pago-saldo-badge pago-saldo-badge--ars">
                {formatCurrency(saldoPendienteARS, 'ARS')} pendiente
              </span>
              <span className="pago-saldo-badge pago-saldo-badge--usd">
                {formatCurrency(saldoPendienteUSD, 'USD')} pendiente
              </span>
            </div>
          </div>
          <button type="button" className="btn-close" onClick={onClose} aria-label="Cerrar">
            <FiX />
          </button>
        </div>
        <div className="modal-body">
          <form className="venta-form pago-form-redesign" onSubmit={handleSubmit}>
          {errorFormulario && (
            <div className="error-message" style={{ marginBottom: '1rem' }}>
              {errorFormulario}
            </div>
          )}

          {/* Método de pago — pills */}
          <div className="form-group">
            <label>Método de Pago *</label>
            <div className="pago-methods-pills">
              {METODOS_PAGO.map(m => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.value}
                    type="button"
                    className={`pago-method-pill ${formPago.metodo === m.value ? 'pago-method-pill--active' : ''}`}
                    onClick={() => {
                      if (!camposBloqueados) setFormPago(prev => ({ ...prev, metodo: m.value }));
                    }}
                    disabled={camposBloqueados}
                  >
                    <Icon />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selección de POS — cards visuales (solo si Tarjeta y no viene de MP) */}
          {mostrarCamposTarjeta && !esPagoMP && (
            <div className="form-group">
              <label>Procesador POS *</label>
              <div className="pos-selector">
                <button
                  type="button"
                  className={`pos-card ${formPago.pos_provider === 'mercadopago' ? 'pos-card--active' : ''}`}
                  onClick={() => {
                    if (esPagoNave) return;
                    setFormPago(prev => ({
                      ...prev,
                      pos_provider: 'mercadopago',
                      cantidad_cuotas: '',
                      precio_sin_impuestos: '',
                      monto: '',
                      numero_operacion_nave: ''
                    }));
                    setCalculoFinanciacion({ montoFinal: 0, financiacion: 0 });
                    setEsPagoNave(false);
                    setErrorNave(null);
                  }}
                  disabled={esPagoNave}
                >
                  <FiCreditCard className="pos-card-icon" />
                  <strong>Mercado Pago</strong>
                  <small>Crédito / Débito</small>
                </button>
                <button
                  type="button"
                  className={`pos-card ${formPago.pos_provider === 'nave' ? 'pos-card--active pos-card--nave' : ''}`}
                  onClick={() => {
                    if (esPagoNave) return;
                    setFormPago(prev => ({
                      ...prev,
                      pos_provider: 'nave',
                      cantidad_cuotas: '',
                      precio_sin_impuestos: '',
                      monto: '',
                      numero_operacion_nave: ''
                    }));
                    setCalculoFinanciacion({ montoFinal: 0, financiacion: 0 });
                    setEsPagoNave(false);
                    setErrorNave(null);
                  }}
                  disabled={esPagoNave}
                >
                  <FiCreditCard className="pos-card-icon" />
                  <strong>Nave</strong>
                  <small>Cuota Simple · IVA + recargo</small>
                </button>
              </div>
            </div>
          )}

          {/* Operación MP */}
          {!esNave && formPago.metodo && (
          <div className="form-group">
            <label>Número de Operación Mercado Pago</label>
            <div className="pago-op-search">
              <input
                type="text"
                className="form-input"
                placeholder="Ej: 1234567890"
                value={formPago.numero_operacion_mp}
                onChange={e => {
                  setFormPago(prev => ({ ...prev, numero_operacion_mp: e.target.value }));
                  setErrorMP(null);
                  if (!e.target.value.trim()) {
                    setEsPagoMP(false);
                  }
                }}
              />
              <button
                type="button"
                className="pago-op-search-btn"
                onClick={handleBuscarOperacionMP}
                disabled={buscandoMP || !formPago.numero_operacion_mp?.trim()}
              >
                {buscandoMP ? <FiRefreshCw className="spinning" /> : <FiSearch />}
              </button>
            </div>
            {errorMP && (
              <small className="pago-error-hint">{errorMP}</small>
            )}
            <small className="input-hint">
              Ingresá el ID de operación de MP para autocompletar
            </small>
          </div>
          )}

          {/* Operación Nave */}
          {esNave && (
            <div className="form-group">
              <label>Número de Operación Nave</label>
              <div className="pago-op-search">
                <input
                  type="text"
                  className="form-input"
                  placeholder="Ej: 123456 (del ticket del POS)"
                  value={formPago.numero_operacion_nave}
                  onChange={e => {
                    setFormPago(prev => ({ ...prev, numero_operacion_nave: e.target.value }));
                    setErrorNave(null);
                    if (!e.target.value.trim()) {
                      setEsPagoNave(false);
                    }
                  }}
                  disabled={esPagoNave}
                />
                <button
                  type="button"
                  className="pago-op-search-btn pago-op-search-btn--nave"
                  onClick={() => handleBuscarOperacionNave(false)}
                  disabled={buscandoNave || !formPago.numero_operacion_nave?.trim()}
                >
                  {buscandoNave ? <FiRefreshCw className="spinning" /> : <FiSearch />}
                </button>
              </div>
              {errorNave && (
                <small className="pago-error-hint">{errorNave}</small>
              )}
              {esPagoNave && (
                <small className="pago-success-hint">
                  Operación verificada — datos autocompletados
                </small>
              )}
              <small className="input-hint">
                Verificá la operación del ticket Nave
                {naveConfigured && ' (autocompleta datos)'}
              </small>
            </div>
          )}

          {/* Moneda */}
          <div className="form-group">
            <label>Moneda *</label>
            <select
              className="form-input"
              value={formPago.moneda}
              onChange={e => setFormPago(prev => ({ ...prev, moneda: e.target.value }))}
              required
              disabled={mostrarCamposTarjeta || camposBloqueadosMP}
            >
              <option value="ARS">Pesos Argentinos (ARS)</option>
              <option value="USD">Dólares (USD)</option>
            </select>
          </div>

          {/* Campos de tarjeta */}
          {mostrarCamposTarjeta && (
            <>
              <div className="pago-card-fields">
                <div className="form-group">
                  <label>Tarjeta *</label>
                  <select
                    className="form-input"
                    value={formPago.tarjeta}
                    onChange={e => setFormPago(prev => ({ ...prev, tarjeta: e.target.value }))}
                    required
                    disabled={camposBloqueados}
                  >
                    <option value="">Seleccionar</option>
                    <option value="Visa">Visa</option>
                    <option value="Naranja">Naranja</option>
                    <option value="Naranja X">Naranja X</option>
                    <option value="Mastercard">Mastercard</option>
                    <option value="Sucrédito">Sucrédito</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Cuotas *</label>
                  <select
                    className="form-input"
                    value={formPago.cantidad_cuotas}
                    onChange={e => setFormPago(prev => ({ ...prev, cantidad_cuotas: e.target.value }))}
                    required
                    disabled={camposBloqueados}
                  >
                    <option value="">Seleccionar</option>
                    {esNave ? (
                      <>
                        <option value="1">1 cuota</option>
                        <option value="3">3 cuotas</option>
                        <option value="6">6 cuotas</option>
                      </>
                    ) : (
                      <>
                        <option value="1">1 cuota (contado/débito)</option>
                        <option value="3">3 cuotas</option>
                        <option value="6">6 cuotas</option>
                        <option value="9">9 cuotas</option>
                        <option value="12">12 cuotas</option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label>{esNave ? 'Monto cobrado en POS Nave (ARS) *' : 'Monto sin Impuestos (ARS) *'}</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className="form-input"
                  value={formPago.precio_sin_impuestos}
                  onChange={e => {
                    setFormPago(prev => ({ ...prev, precio_sin_impuestos: e.target.value }));
                    if (esPagoMP) setEsPagoMP(false);
                  }}
                  required
                  disabled={camposBloqueados}
                />
                <small className="input-hint">
                  {esPagoMP 
                    ? 'Monto original de la transacción en Mercado Pago'
                    : esNave
                      ? 'Monto total cobrado al cliente en POS Nave'
                      : 'Monto cobrado al cliente (sin impuestos)'}
                </small>
              </div>

              {/* Resumen de cálculo */}
              {(esPagoMP || calculoFinanciacion.montoFinal > 0) && (
                <div className="pago-summary-card">
                  {esNave && formPago.numero_operacion_nave && (
                    <div className="pago-summary-row pago-summary-row--highlight-nave">
                      <span>Operación Nave</span>
                      <strong>#{formPago.numero_operacion_nave}</strong>
                    </div>
                  )}
                  <div className="pago-summary-row">
                    <span>{esPagoMP ? 'Monto original (MP)' : esNave ? 'Monto cobrado' : 'Monto sin impuestos'}</span>
                    <strong>{formatCurrency(formPago.precio_sin_impuestos, 'ARS')}</strong>
                  </div>
                  <div className="pago-summary-row pago-summary-row--fee">
                    <span>{esPagoMP ? 'Fees MP' : esNave ? 'Costo de cuotas' : 'Costos descontados'}</span>
                    <strong>-{formatCurrency(calculoFinanciacion.financiacion, 'ARS')}</strong>
                  </div>
                  <div className="pago-summary-row pago-summary-row--total">
                    <span>Neto recibido</span>
                    <strong>{formatCurrency(calculoFinanciacion.montoFinal, 'ARS')}</strong>
                  </div>
                  {esNave && (
                    <small className="pago-summary-footnote">Impacta en Caja Nave al día siguiente</small>
                  )}
                  {esPagoMP && (
                    <small className="pago-summary-footnote">Monto neto de Mercado Pago</small>
                  )}
                </div>
              )}
            </>
          )}

          {/* Monto neto */}
          <div className="form-group">
            <label>Monto neto recibido *</label>
            <input
              type="number"
              step="0.01"
              min="0"
              className="form-input"
              value={formPago.monto}
              onChange={e => {
                setFormPago(prev => ({ ...prev, monto: e.target.value }));
                if (esPagoMP) setEsPagoMP(false);
                if (esPagoNave) setEsPagoNave(false);
              }}
              required
              disabled={
                camposBloqueados ||
                (mostrarCamposTarjeta && (esPagoMP || esPagoNave || calculoFinanciacion.montoFinal > 0))
              }
              style={
                esPagoMP ? { backgroundColor: '#f0fdf4', borderColor: '#86efac' }
                : (esPagoNave || (esNave && calculoFinanciacion.montoFinal > 0))
                  ? { backgroundColor: '#eff6ff', borderColor: '#93c5fd' }
                  : {}
              }
            />
            <small className="input-hint">
              {esPagoMP
                ? 'Neto recibido de MP (fees ya descontados)'
                : esPagoNave
                  ? 'Neto autocompletado desde Nave'
                  : esNave
                    ? 'Neto después de IVA y recargo'
                    : mostrarCamposTarjeta
                      ? 'Neto calculado automáticamente'
                      : 'Monto a cobrar con este método'}
            </small>
          </div>

          {/* Caja destino */}
          <div className="form-group">
            <label>Caja Destino</label>
            <select
              className="form-input"
              value={formPago.id_caja || ''}
              onChange={e => {
                setFormPago(prev => ({ ...prev, id_caja: e.target.value || null }));
                setErrorFormulario(null);
              }}
              disabled={bloquearCaja}
            >
              <option value="">Seleccionar automáticamente</option>
              {opcionesCaja.map(caja => (
                <option key={caja.id_caja} value={caja.id_caja}>
                  {caja.nombre} ({caja.moneda})
                </option>
              ))}
            </select>
            <small className="input-hint">
              Se selecciona automáticamente según método y moneda
            </small>
          </div>

          {/* Botón agregar */}
          <div className="pago-form-footer">
            <button type="button" className="btn-cancel" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn-submit pago-btn-submit">
              <FiPlus style={{ marginRight: '0.4rem' }} />
              Agregar Pago
            </button>
          </div>
          </form>
        </div>
      </div>
    </div>
  );
}

function ModalDetalleVenta({ venta, isOpen, onClose, productos = [], iphones = [], multimarca = [] }) {
  const [ventaCompleta, setVentaCompleta] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const findCatalogItem = useCallback(
    (item) => {
      const idNum = Number(item.id_item) || null;
      if (!idNum) return null;

      if (item.tipo === 'iPhone') {
        return iphones.find(eq => Number(eq.id_equipo) === idNum) || null;
      }
      if (item.tipo === 'Multimarca') {
        return (
          multimarca.find(eq => Number(eq.id_multimarca) === idNum) ||
          multimarca.find(eq => Number(eq.id_equipo) === idNum) ||
          null
        );
      }
      if (item.tipo === 'Producto') {
        return productos.find(p => Number(p.id_producto) === idNum) || null;
      }
      return (
        productos.find(p => Number(p.id_producto) === idNum) ||
        iphones.find(eq => Number(eq.id_equipo) === idNum) ||
        multimarca.find(eq => Number(eq.id_multimarca) === idNum) ||
        multimarca.find(eq => Number(eq.id_equipo) === idNum) ||
        null
      );
    },
    [productos, iphones, multimarca]
  );

  useEffect(() => {
    if (isOpen && venta) {
      const ventaId = venta.id_venta || venta.id;
      setLoading(true);
      setError(null);
      ventasService.getById(ventaId)
        .then(data => {
          setVentaCompleta(data);
        })
        .catch(err => {
          setError(err?.message || 'Error al cargar el detalle de la venta');
          setVentaCompleta(venta); // Usar la venta básica si falla
        })
        .finally(() => {
          setLoading(false);
        });
    }
  }, [isOpen, venta]);

  if (!isOpen || !venta) return null;

  const ventaMostrar = ventaCompleta || venta;
  const ventaId = ventaMostrar.id_venta || ventaMostrar.id;

  return (
    <div className="modal-overlay">
      <div className="modal-content modal-venta" onClick={e => e.stopPropagation()}>
        <div className="modal-header modern-header">
          <div className="modal-header-content">
            <div className="modal-icon-wrapper">
              <FiEye className="modal-icon" />
            </div>
            <div>
              <h2>Detalle de Venta #{ventaId}</h2>
              <p className="modal-subtitle">Información completa de la venta</p>
            </div>
          </div>
          <button type="button" className="btn-close modern-close" onClick={onClose} aria-label="Cerrar modal">
            <FiX />
          </button>
        </div>
        <div className="modal-body">
          {loading && <div className="loading">Cargando detalle de la venta...</div>}
          {error && <div className="error-message">{error}</div>}
          {!loading && (
          <div className="detalle-venta">
            <div className="detalle-section">
              <h3>Información General</h3>
              <div className="detalle-grid">
                <div className="detalle-item">
                  <span className="detalle-label">ID de Venta:</span>
                  <span className="detalle-value">#{ventaId}</span>
                </div>
                <div className="detalle-item">
                  <span className="detalle-label">Fecha:</span>
                  <span className="detalle-value">
                    {new Date(ventaMostrar.fecha).toLocaleString('es-ES', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </span>
                </div>
                <div className="detalle-item">
                  <span className="detalle-label">Estado:</span>
                  <span className="detalle-value">{ventaMostrar.estado_venta || 'N/A'}</span>
                </div>
                <div className="detalle-item">
                  <span className="detalle-label">Tipo:</span>
                  <span className="detalle-value">{ventaMostrar.tipo || 'N/A'}</span>
                </div>
                <div className="detalle-item">
                  <span className="detalle-label">Sucursal:</span>
                  <span className="detalle-value">{ventaMostrar.sucursal?.nombre || 'N/A'}</span>
                </div>
                <div className="detalle-item">
                  <span className="detalle-label">Total:</span>
                  <span className="detalle-value total-value">
                    {formatCurrency(ventaMostrar.total || 0, 'ARS')}
                  </span>
                </div>
              </div>
            </div>

            {ventaMostrar.cliente && (
              <div className="detalle-section">
                <h3>Cliente</h3>
                <div className="detalle-grid">
                  <div className="detalle-item">
                    <span className="detalle-label">Nombre:</span>
                    <span className="detalle-value">
                      {ventaMostrar.cliente.nombre} {ventaMostrar.cliente.apellido || ''}
                    </span>
                  </div>
                  {ventaMostrar.cliente.telefono && (
                    <div className="detalle-item">
                      <span className="detalle-label">Teléfono:</span>
                      <span className="detalle-value">{ventaMostrar.cliente.telefono}</span>
                    </div>
                  )}
                  {ventaMostrar.cliente.email && (
                    <div className="detalle-item">
                      <span className="detalle-label">Email:</span>
                      <span className="detalle-value">{ventaMostrar.cliente.email}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {ventaMostrar.items && ventaMostrar.items.length > 0 && (
              <div className="detalle-section">
                <h3>Items Vendidos ({ventaMostrar.items.length})</h3>
                <div className="detalle-items-list">
                  {ventaMostrar.items.map((item, index) => (
                    <div key={index} className="detalle-item-card">
                      <div className="detalle-item-header">
                        <span className="detalle-item-tipo">
                          {[
                            item.nombre || null,
                            item.marca || null,
                            item.modelo || null,
                            item.almacenamiento || null,
                            item.color || null
                          ].filter(Boolean).join(' ') || item.tipo || 'Item'}
                        </span>
                        <span className="detalle-item-precio">
                          {formatCurrency(item.precio || 0, item.moneda || 'ARS')}
                        </span>
                      </div>
                      <div className="detalle-item-body">
                        <div className="detalle-item-info">
                          <span>ID Item: {item.id_item}</span>
                          <span>Cantidad: {item.cantidad || 1}</span>
                          <span>Subtotal: {formatCurrency((item.precio || 0) * (item.cantidad || 1), item.moneda || 'ARS')}</span>
                        </div>
                      {(() => {
                        const catalogItem = findCatalogItem(item);
                        const source = item.iphone || item.multimarca || item.producto || catalogItem || item;
                        const detalles = [
                          source.imei || item.imei
                            ? { label: 'IMEI', value: formatIMEI(source.imei || item.imei) }
                            : null,
                          source.modelo ? { label: 'Modelo', value: source.modelo } : null,
                          source.marca ? { label: 'Marca', value: source.marca } : null,
                          source.almacenamiento ? { label: 'Almacenamiento', value: source.almacenamiento } : null,
                          source.color ? { label: 'Color', value: source.color } : null,
                          source.bateria ? { label: 'Batería', value: `${source.bateria}%` } : null,
                          source.estado || source.usado_sellado
                            ? { label: 'Estado', value: source.estado || source.usado_sellado }
                            : null,
                          source.serie || source.serial || source.n_serie
                            ? { label: 'Serie', value: source.serie || source.serial || source.n_serie }
                            : null,
                          source.detalles || source.detalle || source.descripcion
                            ? { label: 'Detalle', value: source.detalles || source.detalle || source.descripcion }
                            : null
                        ].filter(Boolean);

                        if (!detalles.length) return null;

                        return (
                          <div className="detalle-atributos">
                            {detalles.map((campo, idx) => (
                              <div key={idx} className="detalle-atributo">
                                <span className="detalle-label-sm">{campo.label}</span>
                                <span className="detalle-value-sm">{campo.value}</span>
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {ventaMostrar.pagos && ventaMostrar.pagos.length > 0 && (
              <div className="detalle-section">
                <h3>Pagos ({ventaMostrar.pagos.length})</h3>
                <div className="detalle-items-list">
                  {ventaMostrar.pagos.map((pago, index) => (
                    <div key={index} className="detalle-item-card">
                      <div className="detalle-item-header">
                        <span className="detalle-item-tipo">{pago.metodo}</span>
                        <span className="detalle-item-precio">
                          {formatCurrency(pago.monto || 0, pago.moneda || 'ARS')}
                        </span>
                      </div>
                      <div className="detalle-item-body">
                        <div className="detalle-item-info">
                          {pago.tarjeta && <span>Tarjeta: {pago.tarjeta}</span>}
                          {pago.cantidad_cuotas && <span>Cuotas: {pago.cantidad_cuotas}</span>}
                          {pago.precio_sin_impuestos && (
                            <span>Cobrado al cliente: {formatCurrency(pago.precio_sin_impuestos, 'ARS')}</span>
                          )}
                          {pago.mp_operacion && (
                            <span style={{ fontFamily: 'monospace' }}>
                              {pago.metodo === 'Nave' ? 'Op. Nave' : 'Op. MP'}: #{pago.mp_operacion}
                            </span>
                          )}
                          {pago.fecha && (
                            <span>
                              Fecha: {new Date(pago.fecha).toLocaleString('es-ES')}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {ventaMostrar.plan_canje && Array.isArray(ventaMostrar.plan_canje) && ventaMostrar.plan_canje.length > 0 && (
              <div className="detalle-section">
                <h3>Plan Canje ({ventaMostrar.plan_canje.length} equipos)</h3>
                <div className="detalle-items-list">
                  {ventaMostrar.plan_canje.map((equipo, index) => (
                    <div key={index} className="detalle-item-card">
                      <div className="detalle-item-header">
                        <span className="detalle-item-tipo">
                          {equipo.modelo} {equipo.color} {equipo.almacenamiento}
                        </span>
                        <span className="detalle-item-precio">
                          {formatCurrency(equipo.valor_tasado || 0, 'USD')}
                        </span>
                      </div>
                      <div className="detalle-item-body">
                        <div className="detalle-item-info">
                          {equipo.imei && <span>IMEI: {formatIMEI(equipo.imei)}</span>}
                          {equipo.bateria && <span>Batería: {equipo.bateria}%</span>}
                          <span>Estado: {equipo.usado_sellado || 'N/A'}</span>
                          {equipo.detalles && <span>Detalles: {equipo.detalles}</span>}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          )}
          <div className="form-actions modern-actions">
            <button type="button" className="btn-cancel modern-btn" onClick={onClose}>
              <FiX style={{ marginRight: '0.5rem' }} />
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const PASOS_EDIT_VENTA = [
  { num: 1, label: 'Cliente', icon: FiUser },
  { num: 2, label: 'Ítems', icon: FiShoppingCart },
  { num: 3, label: 'Extras', icon: FiTag },
  { num: 4, label: 'Pagos', icon: FiDollarSign },
  { num: 5, label: 'Confirmar', icon: FiCheck },
];

function ModalModificarVenta({
  venta,
  isOpen,
  onClose,
  onUpdated,
  productos,
  iphones,
  multimarca,
  sucursales,
  vendedores,
  defaultSucursalId,
  usdRate
}) {
  const { toast, showSuccess, showError, hideToast } = useToast();

  const [ventaCompleta, setVentaCompleta] = useState(null);
  const [loadingVenta, setLoadingVenta] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState(null);
  const [paso, setPaso] = useState(1);

  const [form, setForm] = useState({
    estado_venta: 'pendiente',
    notas: '',
    cotizacion: usdRate && usdRate > 0 ? usdRate : 1
  });
  const [cliente, setCliente] = useState(null);
  const [items, setItems] = useState([]);
  const [pagos, setPagos] = useState([]);
  const [descuentos, setDescuentos] = useState({ ars: '', usd: '', porcentaje: '' });

  const [clienteQuery, setClienteQuery] = useState('');
  const [clienteResultados, setClienteResultados] = useState([]);
  const [buscandoCliente, setBuscandoCliente] = useState(false);

  const [itemQuery, setItemQuery] = useState('');
  const [itemResultados, setItemResultados] = useState([]);
  const [itemSeleccionado, setItemSeleccionado] = useState(null);
  const [cantidad, setCantidad] = useState(1);

  const [showPagoModal, setShowPagoModal] = useState(false);
  const [cajas, setCajas] = useState([]);
  const [costos, setCostos] = useState(null);
  const [costosNave, setCostosNave] = useState(null);

  const idSucursal = ventaCompleta?.id_sucursal ?? venta?.id_sucursal ?? defaultSucursalId;
  const sucursalNumber = idSucursal ? Number(idSucursal) : null;
  const ventaId = ventaCompleta?.id_venta ?? venta?.id_venta ?? venta?.id;

  const loadVenta = useCallback(() => {
    if (!venta) return;
    const id = venta.id_venta || venta.id;
    if (!id) {
      setFormError('No se pudo identificar la venta.');
      return;
    }
    setLoadingVenta(true);
    setFormError(null);
    ventasService
      .getById(id)
      .then(data => {
        if (!data) {
          setFormError('La venta no devolvió datos.');
          return;
        }
        setVentaCompleta(data);
        setForm(prev => ({
          ...prev,
          estado_venta: data.estado_venta || 'pendiente',
          notas: (data.notas ?? '').toString(),
          cotizacion: data.cotizacion && data.cotizacion > 0 ? Number(data.cotizacion) : (usdRate && usdRate > 0 ? Number(usdRate) : 1)
        }));
        setCliente(data.cliente ?? null);
        const itemsRaw = Array.isArray(data.items) ? data.items : [];
        setItems(
          itemsRaw.map((it, i) => ({
            key: `item-${it.id_detalle ?? i}-${Date.now()}`,
            tipo: (it.tipo || 'Producto').toString(),
            id_item: it.id_item ?? it.referencia ?? null,
            precio: Number(it.precio ?? it.precio_unitario ?? 0) || 0,
            cantidad: Math.max(1, Number(it.cantidad) || 1),
            moneda: (it.moneda || 'ARS').toUpperCase(),
            label: (it.descripcion || `${it.tipo || 'Item'} #${it.id_item ?? i}`).toString()
          }))
        );
        const pagosRaw = Array.isArray(data.pagos) ? data.pagos : [];
        setPagos(
          pagosRaw.map((p, i) => ({
            id: `pago-${p.id_pago ?? i}`,
            metodo: (p.metodo || p.metodo_pago || '').toString(),
            monto: Number(p.monto) || 0,
            moneda: (p.moneda || 'ARS').toUpperCase(),
            id_caja: p.id_caja ?? null,
            mp_operacion: p.mp_operacion ?? p.numero_operacion_mp ?? null,
            tarjeta: p.tarjeta ?? null,
            cantidad_cuotas: p.cantidad_cuotas ?? null,
            precio_sin_impuestos: p.precio_sin_impuestos ?? null
          }))
        );
        setPaso(1);
      })
      .catch(err => {
        setFormError(getErrorMessage(err, 'Error al cargar la venta. Revisá la conexión e intentá de nuevo.'));
        setVentaCompleta(null);
      })
      .finally(() => setLoadingVenta(false));
  }, [venta, usdRate]);

  useEffect(() => {
    if (!isOpen || !venta) return;
    loadVenta();
  }, [isOpen, venta?.id_venta ?? venta?.id, loadVenta]);

  // Cargar cajas y costos de la sucursal
  useEffect(() => {
    if (!idSucursal) return;
    cajaService.getAll({ id_sucursal: Number(idSucursal) }).then(data => setCajas(Array.isArray(data) ? data : [])).catch(() => setCajas([]));
  }, [idSucursal]);
  useEffect(() => {
    costosService.getAll().then(data => setCostos(Array.isArray(data) ? data[0] : data)).catch(() => setCostos(null));
    costosService.getAllNave().then(data => setCostosNave(Array.isArray(data) ? data[0] : data)).catch(() => setCostosNave(null));
  }, []);

  // Búsqueda de clientes
  useEffect(() => {
    if (!clienteQuery || clienteQuery.trim().length < 2) {
      setClienteResultados([]);
      return;
    }
    let cancelled = false;
    setBuscandoCliente(true);
    const t = setTimeout(() => {
      clientesService.search(clienteQuery.trim())
        .then(data => { if (!cancelled) setClienteResultados((data || []).slice(0, 8)); })
        .catch(() => { if (!cancelled) setClienteResultados([]); })
        .finally(() => { if (!cancelled) setBuscandoCliente(false); });
    }, 300);
    return () => { cancelled = true; clearTimeout(t); };
  }, [clienteQuery]);

  const catalogo = useMemo(() => {
    const lista = [];
    const suc = sucursalNumber ?? 1;
    const sucAlt = suc === 1 ? 2 : 1;
    iphones?.filter(i => (i.estado ?? '').toLowerCase() === 'disponible' || (i.estado ?? '').toLowerCase() === 'vendido (cargar venta)').forEach(iphone => {
      const precios = iphone.precios ?? [];
      const p = precios.find(pr => Number(pr.id_sucursal) === suc) || precios.find(pr => Number(pr.id_sucursal) === sucAlt);
      const precio = p?.precio_usd > 0 ? p.precio_usd : null;
      if (!precio) return;
      lista.push({
        key: `iphone-${iphone.id_equipo}`,
        tipo: 'iPhone',
        id_item: iphone.id_item || iphone.id_equipo,
        id_equipo: iphone.id_equipo,
        label: `${iphone.modelo || ''} ${iphone.almacenamiento || ''} ${iphone.color || ''}`.trim(),
        moneda: 'USD',
        precio: Number(precio),
        cantidad: 1,
        search: `${iphone.modelo || ''} ${iphone.color || ''} ${iphone.almacenamiento || ''}`.toLowerCase()
      });
    });
    multimarca?.filter(m => (m.estado ?? '').toLowerCase() === 'disponible').forEach(eq => {
      const precios = eq.precios ?? [];
      const p = precios.find(pr => Number(pr.id_sucursal) === suc) || precios.find(pr => Number(pr.id_sucursal) === sucAlt);
      const precio = p?.precio > 0 ? p.precio : null;
      if (!precio) return;
      lista.push({
        key: `multimarca-${eq.id_multimarca ?? eq.id_equipo}`,
        tipo: 'Multimarca',
        id_item: eq.id_item || eq.id_multimarca || eq.id_equipo,
        id_equipo: eq.id_multimarca || eq.id_equipo,
        label: `${eq.marca || ''} ${eq.modelo || ''}`.trim(),
        moneda: 'ARS',
        precio: Number(precio),
        cantidad: 1,
        search: `${eq.marca || ''} ${eq.modelo || ''}`.toLowerCase()
      });
    });
    productos?.filter(p => (p.stock ?? 0) > 0).forEach(prod => {
      const precios = prod.precios ?? [];
      const p = precios.find(pr => Number(pr.id_sucursal) === suc) || precios.find(pr => Number(pr.id_sucursal) === sucAlt);
      const precio = p?.precio_venta > 0 ? p.precio_venta : null;
      if (!precio) return;
      lista.push({
        key: `producto-${prod.id_producto}`,
        tipo: 'Producto',
        id_item: prod.id_producto,
        label: prod.nombre,
        moneda: (p.moneda || 'ARS').toUpperCase(),
        precio: Number(precio),
        cantidad: 1,
        stock: prod.stock ?? 0,
        search: (prod.nombre || '').toLowerCase()
      });
    });
    return lista;
  }, [iphones, multimarca, productos, sucursalNumber]);

  useEffect(() => {
    if (!itemQuery.trim()) {
      setItemResultados([]);
      return;
    }
    const term = itemQuery.trim().toLowerCase();
    setItemResultados(catalogo.filter(it => (it.search || '').includes(term)).slice(0, 8));
  }, [itemQuery, catalogo]);

  const resumen = useMemo(() => calculateResumen(items, descuentos, form.cotizacion > 0 ? form.cotizacion : 1), [items, descuentos, form.cotizacion]);

  const seleccionarCajaAutomatica = useCallback((metodoPago, moneda) => {
    if (!metodoPago || !cajas.length) return null;
    const mapping = { 1: { sas: 1, transf: 2, efectivoArs: 3, efectivoUsd: 4 }, 2: { sas: 8, transf: 7, efectivoArs: 5, efectivoUsd: 6 } };
    const regla = mapping[sucursalNumber] || null;
    const metodo = (metodoPago || '').toLowerCase();
    const monedaSel = (moneda || 'ARS').toUpperCase();
    const findById = id => cajas.find(c => Number(c.id_caja) === Number(id)) || null;
    const findByName = nombre => cajas.find(c => (c.nombre || '').toLowerCase() === (nombre || '').toLowerCase()) || null;
    if (metodo === 'nave') return findByName('Caja Nave') || null;
    if (metodo === 'tarjeta' || metodo === 'mercadopago') return regla?.sas ? findById(regla.sas) : null;
    if (metodo === 'transferencia') return regla?.transf ? findById(regla.transf) : null;
    if (metodo === 'efectivo') {
      if (monedaSel === 'ARS' && regla?.efectivoArs) return findById(regla.efectivoArs);
      if (monedaSel === 'USD' && regla?.efectivoUsd) return findById(regla.efectivoUsd);
    }
    return cajas.filter(c => (c.moneda || '').toUpperCase() === monedaSel)[0] || cajas[0] || null;
  }, [cajas, sucursalNumber]);

  const handleSelectCliente = (c) => {
    setCliente(c);
    setClienteQuery(`${c.nombre ?? ''} ${c.apellido ?? ''}`.trim());
    setClienteResultados([]);
  };

  const handleAddItem = () => {
    if (!itemSeleccionado) return;
    const cant = itemSeleccionado.tipo === 'Producto' ? Math.min(Math.max(1, Number(cantidad) || 1), itemSeleccionado.stock ?? 1) : 1;
    setItems(prev => {
      const idx = prev.findIndex(it => it.tipo === itemSeleccionado.tipo && it.id_item === itemSeleccionado.id_item);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], cantidad: (next[idx].cantidad || 1) + cant };
        return next;
      }
      return [...prev, { ...itemSeleccionado, key: `${itemSeleccionado.tipo}-${itemSeleccionado.id_item}-${Date.now()}`, cantidad: cant }];
    });
    setItemQuery('');
    setItemResultados([]);
    setItemSeleccionado(null);
    setCantidad(1);
  };

  const handleRemoveItem = (key) => setItems(prev => prev.filter(it => it.key !== key));

  const resumenPagos = useMemo(() => {
    const tasa = form.cotizacion > 0 ? form.cotizacion : 1;
    const totalPagadoARS = pagos.filter(p => (p.moneda || 'ARS') === 'ARS').reduce((s, p) => s + (Number(p.monto) || 0), 0);
    const totalPagadoUSD = pagos.filter(p => (p.moneda || 'ARS') === 'USD').reduce((s, p) => s + (Number(p.monto) || 0), 0);
    const totalPagadoUnificado = totalPagadoARS + totalPagadoUSD * tasa;
    return {
      totalPagadoARS: totalPagadoUnificado,
      saldoPendienteARS: Math.max(0, resumen.totalARS - totalPagadoUnificado),
      saldoPendienteUSD: Math.max(0, (resumen.totalARS - totalPagadoUnificado) / tasa)
    };
  }, [pagos, resumen.totalARS, form.cotizacion]);

  const handleAgregarPago = (pago) => {
    setPagos(prev => [...prev, { ...pago, id: `pago-new-${Date.now()}` }]);
    setShowPagoModal(false);
  };

  const handleEliminarPago = (id) => setPagos(prev => prev.filter(p => p.id !== id));

  const validarPaso = useCallback((numPaso) => {
    setFormError(null);
    switch (numPaso) {
      case 1:
        return true;
      case 2:
        if (!items.length) {
          setFormError('Agregá al menos un ítem a la venta.');
          return false;
        }
        return true;
      case 3:
        if (!form.cotizacion || Number(form.cotizacion) <= 0) {
          setFormError('Indicá una cotización USD válida (mayor a 0).');
          return false;
        }
        return true;
      case 4:
        if (!pagos.length) {
          setFormError('Agregá al menos un método de pago.');
          return false;
        }
        return true;
      default:
        return true;
    }
  }, [items.length, form.cotizacion, pagos.length]);

  const irAPaso = (numPaso) => {
    if (numPaso < paso) {
      setFormError(null);
      setPaso(numPaso);
      return;
    }
    for (let i = paso; i < numPaso; i++) {
      if (!validarPaso(i)) return;
    }
    setPaso(numPaso);
  };

  const siguiente = () => {
    if (validarPaso(paso)) setPaso(prev => Math.min(prev + 1, 5));
  };

  const anterior = () => {
    setFormError(null);
    setPaso(prev => Math.max(prev - 1, 1));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);
    if (!ventaId) {
      setFormError('No se pudo identificar la venta. Cerra el modal e intentá de nuevo.');
      return;
    }
    if (!items.length) {
      setFormError('La venta debe tener al menos un ítem.');
      return;
    }
    if (!pagos.length) {
      setFormError('Debe haber al menos un pago registrado.');
      return;
    }
    const cotiz = Number(form.cotizacion);
    if (!Number.isFinite(cotiz) || cotiz <= 0) {
      setFormError('Indicá una cotización USD válida.');
      return;
    }
    const id_sucursal = ventaCompleta?.id_sucursal ?? venta?.id_sucursal ?? idSucursal;
    // El backend/MySQL no acepta undefined en bind params; usar null para valores nulos
    const payload = {
      id_sucursal: id_sucursal != null ? Number(id_sucursal) : null,
      id_cliente: cliente?.id_cliente ?? null,
      estado_venta: (form.estado_venta || 'pendiente').trim() || 'pendiente',
      notas: (form.notas || '').trim() || null,
      cotizacion: cotiz,
      total: Number((resumen.totalARS ?? 0).toFixed(2)),
      subtotal: Number((resumen.subtotalARS ?? 0).toFixed(2)),
      descuento: Number((resumen.descuentoARS ?? 0).toFixed(2)),
      moneda: 'ARS',
      items: items.map(it => ({
        tipo: (it.tipo || 'Producto').toString(),
        id_item: it.id_item ?? null,
        precio_unitario: Number(it.precio),
        precio: Number(it.precio),
        cantidad: Math.max(1, Number(it.cantidad) || 1),
        moneda: (it.moneda || 'ARS').toUpperCase()
      })),
      pagos: pagos.map(p => {
        const idCaja = p.id_caja ?? seleccionarCajaAutomatica(p.metodo, p.moneda)?.id_caja ?? null;
        return {
          metodo: (p.metodo || '').toString(),
          monto: Number(p.monto) || 0,
          moneda: (p.moneda || 'ARS').toUpperCase(),
          id_caja: idCaja ?? null,
          mp_operacion: (p.mp_operacion != null && p.mp_operacion !== '') ? String(p.mp_operacion) : null,
          tarjeta: (p.tarjeta != null && p.tarjeta !== '') ? String(p.tarjeta) : null,
          cantidad_cuotas: p.cantidad_cuotas != null ? Number(p.cantidad_cuotas) : null,
          precio_sin_impuestos: p.precio_sin_impuestos != null ? Number(p.precio_sin_impuestos) : null
        };
      })
    };
    setLoading(true);
    try {
      await ventasService.update(ventaId, payload);
      showSuccess('Venta actualizada correctamente. Los movimientos de caja se actualizaron.');
      if (onUpdated) onUpdated();
    } catch (err) {
      const msg = getErrorMessage(err, 'No se pudo actualizar la venta. Intentá de nuevo.');
      setFormError(msg);
      showError(msg);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !venta) return null;

  return (
    <div className="modal-overlay modern">
      <div className="modal-content modal-venta modern" onClick={e => e.stopPropagation()}>
        <div className="modal-header modern-header">
          <div className="modal-header-content">
            <div className="modal-icon-wrapper">
              <FiEdit className="modal-icon" />
            </div>
            <div>
              <h2 style={{ margin: 0, color: '#0f172a' }}>Modificar Venta #{venta.id_venta || venta.id}</h2>
              <p className="modal-subtitle">Paso {paso} de 5 — {PASOS_EDIT_VENTA.find(p => p.num === paso)?.label}</p>
            </div>
          </div>
          <button type="button" className="btn-close modern-close" onClick={onClose} aria-label="Cerrar modal">
            <FiX />
          </button>
        </div>

        {loadingVenta && (
          <div className="modal-body modern-body" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 200 }}>
            <div className="loading">Cargando venta...</div>
          </div>
        )}

        {!loadingVenta && formError && !ventaCompleta && (
          <div className="modal-body modern-body">
            <div className="floating-errors">{formError}</div>
            <div style={{ marginTop: '1rem' }}>
              <button type="button" className="btn-modern primary" onClick={loadVenta}>
                <FiRefreshCw style={{ marginRight: '0.5rem' }} /> Reintentar
              </button>
            </div>
          </div>
        )}

        {!loadingVenta && ventaCompleta && (
          <>
            <div className="wizard-stepper">
              {PASOS_EDIT_VENTA.map((p, idx) => {
                const Icon = p.icon;
                const isActive = paso === p.num;
                const isCompleted = paso > p.num;
                return (
                  <div key={p.num} className="wizard-step-wrapper">
                    <button
                      type="button"
                      className={`wizard-step ${isActive ? 'wizard-step--active' : ''} ${isCompleted ? 'wizard-step--completed' : ''}`}
                      onClick={() => irAPaso(p.num)}
                    >
                      <span className="wizard-step-circle">
                        {isCompleted ? <FiCheck /> : <Icon />}
                      </span>
                      <span className="wizard-step-label">{p.label}</span>
                    </button>
                    {idx < PASOS_EDIT_VENTA.length - 1 && <div className={`wizard-step-line ${isCompleted ? 'wizard-step-line--done' : ''}`} />}
                  </div>
                );
              })}
            </div>

            <div className="modal-body modern-body">
              <form className="venta-form wizard-form" onSubmit={handleSubmit}>
                {formError && <div className="floating-errors">{formError}</div>}

                {paso === 1 && (
                  <div className="form-section card-modern">
                    <h3 className="section-title">Cliente</h3>
                    {cliente ? (
                      <div className="wizard-client-selected">
                        <FiCheck /> <strong>{cliente.nombre} {cliente.apellido}</strong>
                        {cliente.dni && <span> — DNI: {cliente.dni}</span>}
                        <button type="button" className="btn-modern secondary" style={{ marginLeft: 'auto' }} onClick={() => { setCliente(null); setClienteQuery(''); }}>
                          Quitar cliente
                        </button>
                      </div>
                    ) : (
                      <div className="field-modern">
                        <label>Buscar y asignar cliente</label>
                        <div className="autocomplete-wrapper">
                          <input
                            type="text"
                            className="form-input"
                            placeholder="Nombre, apellido o DNI..."
                            value={clienteQuery}
                            onChange={e => setClienteQuery(e.target.value)}
                          />
                          {buscandoCliente && <span className="input-hint">Buscando...</span>}
                          {clienteResultados.length > 0 && (
                            <ul className="suggestions-list">
                              {clienteResultados.map(c => (
                                <li key={c.id_cliente} className="suggestion-item" onClick={() => handleSelectCliente(c)}>
                                  <strong>{c.nombre} {c.apellido}</strong>
                                  <small>DNI: {c.dni || 'N/A'}</small>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {paso === 2 && (
                  <div className="form-section card-modern">
                    <h3 className="section-title">Ítems vendidos</h3>
                    {items.length > 0 && (
                      <ul className="edit-venta-items-list">
                        {items.map(it => (
                          <li key={it.key} className="edit-venta-item-row">
                            <span className="edit-venta-item-label">{it.label || `${it.tipo} #${it.id_item}`} × {it.cantidad} — {formatCurrency((it.precio || 0) * (it.cantidad || 1), it.moneda || 'ARS')}</span>
                            <button type="button" className="btn-action btn-delete btn-touch" onClick={() => handleRemoveItem(it.key)} title="Eliminar">
                              <FiTrash2 />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="field-modern">
                      <label>Agregar ítem</label>
                      <div className="autocomplete-wrapper">
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Buscar en catálogo..."
                          value={itemQuery}
                          onChange={e => setItemQuery(e.target.value)}
                        />
                        {itemResultados.length > 0 && (
                          <ul className="suggestions-list">
                            {itemResultados.map(it => (
                              <li key={it.key} className="suggestion-item" onClick={() => setItemSeleccionado(it)}>
                                {it.label} — {formatCurrency(it.precio, it.moneda)}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                      {itemSeleccionado && (
                        <div className="edit-venta-add-item-row">
                          <span className="edit-venta-add-item-label">{itemSeleccionado.label}</span>
                          {itemSeleccionado.tipo === 'Producto' && (
                            <input type="number" min={1} max={itemSeleccionado.stock ?? 1} value={cantidad} onChange={e => setCantidad(Number(e.target.value) || 1)} className="edit-venta-cantidad-input" />
                          )}
                          <button type="button" className="btn-modern primary" onClick={handleAddItem}>Agregar</button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {paso === 3 && (
                  <div className="form-section card-modern">
                    <h3 className="section-title">Datos extras</h3>
                    <div className="form-group">
                      <label>Cotización USD (ARS por 1 USD)</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        className="form-input"
                        value={form.cotizacion}
                        onChange={e => setForm(prev => ({ ...prev, cotizacion: parseFloat(e.target.value) || 0 }))}
                      />
                    </div>
                    <div className="edit-venta-descuentos-grid">
                      <div className="form-group">
                        <label>Descuento ARS</label>
                        <input type="number" step="0.01" className="form-input" value={descuentos.ars} onChange={e => setDescuentos(prev => ({ ...prev, ars: e.target.value }))} placeholder="0" />
                      </div>
                      <div className="form-group">
                        <label>Descuento USD</label>
                        <input type="number" step="0.01" className="form-input" value={descuentos.usd} onChange={e => setDescuentos(prev => ({ ...prev, usd: e.target.value }))} placeholder="0" />
                      </div>
                      <div className="form-group">
                        <label>Descuento %</label>
                        <input type="number" step="0.01" className="form-input" value={descuentos.porcentaje} onChange={e => setDescuentos(prev => ({ ...prev, porcentaje: e.target.value }))} placeholder="0" />
                      </div>
                    </div>
                    <p className="input-hint">Total: {formatCurrency(resumen.totalARS, 'ARS')} (USD {resumen.totalUSD?.toFixed(2) ?? '0.00'})</p>
                  </div>
                )}

                {paso === 4 && (
                  <div className="form-section card-modern">
                    <h3 className="section-title">Pagos</h3>
                    <p className="input-hint">Al guardar, los movimientos y balances de caja se actualizarán según los pagos indicados.</p>
                    {pagos.length > 0 && (
                      <ul className="edit-venta-pagos-list">
                        {pagos.map(p => (
                          <li key={p.id} className="edit-venta-pago-row">
                            <span className="edit-venta-pago-label">{p.metodo} — {formatCurrency(p.monto ?? 0, p.moneda ?? 'ARS')}{p.mp_operacion ? ` (Op. ${p.mp_operacion})` : ''}</span>
                            <button type="button" className="btn-action btn-delete btn-touch" onClick={() => handleEliminarPago(p.id)} title="Eliminar pago">
                              <FiTrash2 />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                    <button type="button" className="btn-modern secondary btn-agregar-pago" onClick={() => setShowPagoModal(true)}>
                      <FiPlus className="btn-icon" /> Agregar pago
                    </button>
                    <p className="input-hint">Total pagado: {formatCurrency(resumenPagos.totalPagadoARS, 'ARS')} — Saldo: {formatCurrency(resumenPagos.saldoPendienteARS, 'ARS')}</p>
                  </div>
                )}

                {paso === 5 && (
                  <>
                    <div className="wizard-confirm-block">
                      <h4><FiUser /> Cliente</h4>
                      <p>{cliente ? `${cliente.nombre} ${cliente.apellido}` : 'Sin asignar'}</p>
                    </div>
                    <div className="wizard-confirm-block">
                      <h4><FiShoppingCart /> Ítems</h4>
                      <p>{items.length} ítem(s) — Total: {formatCurrency(resumen.totalARS, 'ARS')}</p>
                    </div>
                    <div className="wizard-confirm-block">
                      <h4><FiDollarSign /> Pagos</h4>
                      <p>{pagos.length} pago(s) — Pagado: {formatCurrency(resumenPagos.totalPagadoARS, 'ARS')}</p>
                    </div>
                    <div className="form-section card-modern">
                      <h3 className="section-title">Estado y notas</h3>
                      <div className="form-group">
                        <label>Estado</label>
                        <select className="form-input" value={form.estado_venta} onChange={e => setForm(prev => ({ ...prev, estado_venta: e.target.value }))}>
                          <option value="pendiente">Pendiente</option>
                          <option value="confirmada">Confirmada</option>
                          <option value="cancelada">Cancelada</option>
                        </select>
                      </div>
                      <div className="form-group">
                        <label>Notas</label>
                        <textarea rows={2} className="form-input" value={form.notas} onChange={e => setForm(prev => ({ ...prev, notas: e.target.value }))} placeholder="Notas adicionales" />
                      </div>
                    </div>
                  </>
                )}

                <div className="wizard-footer">
                  {paso > 1 ? (
                    <button type="button" className="btn-cancel modern-btn" onClick={anterior} disabled={loading}>
                      <FiChevronLeft style={{ marginRight: '0.3rem' }} /> Anterior
                    </button>
                  ) : (
                    <button type="button" className="btn-cancel modern-btn" onClick={onClose} disabled={loading}>
                      <FiX style={{ marginRight: '0.3rem' }} /> Cancelar
                    </button>
                  )}
                  {paso < 5 ? (
                    <button type="button" className="btn-submit modern-btn primary" onClick={siguiente}>
                      Siguiente <FiChevronRight style={{ marginLeft: '0.3rem' }} />
                    </button>
                  ) : (
                    <button type="submit" className="btn-submit modern-btn primary" disabled={loading}>
                      {loading ? (
                        <><FiRefreshCw className="spinning" style={{ marginRight: '0.5rem' }} /> Guardando...</>
                      ) : (
                        <><FiCheck style={{ marginRight: '0.5rem' }} /> Guardar cambios</>
                      )}
                    </button>
                  )}
                </div>
              </form>
            </div>
          </>
        )}
      </div>

      {showPagoModal && ventaCompleta && (
        <ModalPago
          isOpen={showPagoModal}
          onClose={() => setShowPagoModal(false)}
          onAgregar={handleAgregarPago}
          cajas={cajas}
          costos={costos}
          costosNave={costosNave}
          tasaUsd={form.cotizacion > 0 ? form.cotizacion : 1}
          saldoPendienteARS={resumenPagos.saldoPendienteARS}
          saldoPendienteUSD={resumenPagos.saldoPendienteUSD}
          calcularFinanciacion={(monto, cuotas, esDebito) => {
            if (!costos) return { montoFinal: 0, financiacion: 0 };
            const pc = esDebito ? (costos.cobro_debito ?? costos.cobro_credito) : costos.cobro_credito;
            const pct = typeof pc === 'number' ? (pc > 1 ? pc / 100 : pc) : 0;
            const ret = (0.6 + 3.5) / 100;
            const factor = 1.21 * (1 + pct) + ret;
            const montoFinal = monto / factor;
            return { montoFinal: Math.max(0, Number(montoFinal.toFixed(2))), financiacion: monto - montoFinal };
          }}
          seleccionarCajaAutomatica={seleccionarCajaAutomatica}
          puedeEditarMP={true}
          selectedSucursalNumber={sucursalNumber}
          defaultSucursalId={defaultSucursalId}
        />
      )}

      {toast && <Toast message={toast.message} type={toast.type} duration={toast.duration} onClose={hideToast} />}
    </div>
  );
}
