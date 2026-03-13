import { useCallback, useEffect, useMemo, useState } from 'react';
import { FiPlus, FiTrash2, FiX, FiSearch, FiLoader } from 'react-icons/fi';
import { BlobProvider, PDFDownloadLink } from '@react-pdf/renderer';
import PresupuestoPDF from './PresupuestoPDF.jsx';
import presupuestosGeneratorService from '../../services/presupuestosGeneratorService.js';
import costosService from '../../services/costosService.js';
import { useDollarBlue } from '../../contexts/DollarBlueContext.jsx';

const ITEM_TYPES = [
  { value: 'usado', label: 'iPhone usado' },
  { value: 'sellado', label: 'iPhone sellado' },
  { value: 'multimarca', label: 'Multimarca' },
  { value: 'producto', label: 'Producto' }
];

const FINANCING_PLANS = [
  { key: 'cuotas_1', label: '1 cuota', cuotas: 1 },
  { key: 'cuotas_3', label: '3 cuotas', cuotas: 3 },
  { key: 'cuotas_6', label: '6 cuotas', cuotas: 6 },
  { key: 'cuotas_9', label: '9 cuotas', cuotas: 9 },
  { key: 'cuotas_12', label: '12 cuotas', cuotas: 12 }
];

const CUOTA_SIMPLE_PLANS = [
  { key: 'nave_1', label: '1 cuota', cuotas: 1 },
  { key: 'nave_3', label: '3 cuotas', cuotas: 3 },
  { key: 'nave_6', label: '6 cuotas', cuotas: 6 }
];

const IVA_NAVE = 0.23;

// Retenciones/impuestos que aplica Mercado Pago en el ejemplo mostrado
const RETENCION_IMPUESTO_CRED_DEB = 0.6; // 0.60%
const RETENCION_IIBB = 3.5; // 3.50%

const IVA_RATE = 0.21;

const initialItemState = {
  tipo: '',
  productoId: '',
  cantidad: 1,
  precio: '',
  moneda: 'USD'
};

const buildPresupuestoNumber = sucursalId => {
  const timestamp = Date.now().toString().slice(-6);
  const sucursalSegment = String(sucursalId ?? '').padStart(2, '0');
  return `P-${sucursalSegment}-${timestamp}`;
};

const generateItemId = () =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

const capitalize = value => {
  if (!value) return '';
  return value
    .split(' ')
    .map(chunk => chunk.charAt(0).toUpperCase() + chunk.slice(1).toLowerCase())
    .join(' ')
    .trim();
};

const formatCurrencyLabel = (value, currency = 'USD') => {
  if (value === null || value === undefined || value === '') return null;
  const numberValue = Number(value);
  if (!Number.isFinite(numberValue)) return null;
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(numberValue);
};

const buildProductoLabel = (producto = {}, tipo) => {
  if (!producto || !tipo) return producto?.modelo || producto?.marca || '';

  const parts = [];

  if (tipo === 'producto') {
    if (producto.nombre) parts.push(producto.nombre);
    if (producto.marca) parts.push(producto.marca);
    if (producto.categoria) parts.push(producto.categoria);
    const precioArs = formatCurrencyLabel(producto.precioARS, 'ARS');
    if (precioArs) parts.push(precioArs);
    return parts.filter(Boolean).join(' • ');
  }

  const mainLabel =
    tipo === 'multimarca'
      ? [producto.marca, producto.modelo].filter(Boolean).join(' ').trim()
      : producto.modelo || producto.marca || '';

  if (mainLabel) parts.push(mainLabel);

  if (producto.almacenamiento) {
    parts.push(producto.almacenamiento);
  }

  if (tipo === 'usado' && producto.bateria) {
    parts.push(`Batería ${producto.bateria}`);
  }

  if (tipo === 'multimarca' && producto.ram) {
    parts.push(`${producto.ram} RAM`);
  }

  if (tipo === 'multimarca') {
    const precioArs = formatCurrencyLabel(producto.precioARS, 'ARS');
    if (precioArs) parts.push(precioArs);
    const ofertaTarjetaArs = formatCurrencyLabel(producto.oferta_tarjeta, 'ARS');
    if (ofertaTarjetaArs) parts.push(`Tarjeta ${ofertaTarjetaArs}`);
  } else {
    const precioUsd = formatCurrencyLabel(producto.precioUSD, 'USD');
    if (precioUsd) parts.push(precioUsd);
    const ofertaTarjeta = formatCurrencyLabel(producto.oferta_tarjeta, 'USD');
    if (ofertaTarjeta) parts.push(`Tarjeta ${ofertaTarjeta}`);
  }

  return parts.filter(Boolean).join(' • ');
};

// Función helper para prevenir el cambio de valor al hacer scroll en inputs numéricos
const preventScrollOnNumberInput = (e) => {
  e.target.blur();
  e.preventDefault();
  e.stopPropagation();
};

const NuevoPresupuesto = ({ isOpen, onClose, sucursalId }) => {
  const { usdBlue } = useDollarBlue();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [sucursal, setSucursal] = useState(null);
  const [vendedores, setVendedores] = useState([]);
  const [productos, setProductos] = useState({
    usados: [],
    sellados: [],
    multimarca: [],
    productos: []
  });
  const [numero, setNumero] = useState(buildPresupuestoNumber(sucursalId));
  const [fecha, setFecha] = useState(() => new Date().toISOString().split('T')[0]);
  const [selectedVendedor, setSelectedVendedor] = useState('');
  const [items, setItems] = useState([]);
  const [descuentoPesos, setDescuentoPesos] = useState('');
  const [descuentoUSD, setDescuentoUSD] = useState('');
  const [adelantoPesos, setAdelantoPesos] = useState('');
  const [adelantoUSD, setAdelantoUSD] = useState('');
  const [currentItem, setCurrentItem] = useState(initialItemState);
  const [costoReferencia, setCostoReferencia] = useState(null);
  const [costosNave, setCostosNave] = useState(null);
  const [financiaciones, setFinanciaciones] = useState([]);
  const [financiacionesCuotaSimple, setFinanciacionesCuotaSimple] = useState([]);
  const [selectedFinancingPlans, setSelectedFinancingPlans] = useState([]);
  const [selectedCuotaSimplePlans, setSelectedCuotaSimplePlans] = useState([]);
  const [financiacionError, setFinanciacionError] = useState(null);
  const [habilitarCuotaSimple, setHabilitarCuotaSimple] = useState(true);
  const [productSearch, setProductSearch] = useState('');
  const [habilitarFinanciacion, setHabilitarFinanciacion] = useState(true);
  const [shouldGeneratePDF, setShouldGeneratePDF] = useState(false);
  const [descripcion, setDescripcion] = useState('');
  
  // Cotización usada para convertir USD -> ARS en el momento del presupuesto.
  const [cotizacion, setCotizacion] = useState(usdBlue && usdBlue > 0 ? usdBlue : 1);
  const [cotizacionEditada, setCotizacionEditada] = useState(false);

  const usdFormatter = useMemo(
    () =>
      new Intl.NumberFormat('es-AR', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 2
      }),
    []
  );

  const formatUSD = useCallback(
    value => {
      const numericValue = Number(value);
      if (!Number.isFinite(numericValue)) {
        return usdFormatter.format(0);
      }
      return usdFormatter.format(numericValue);
    },
    [usdFormatter]
  );

  const vendedorNombre = useMemo(() => {
    const vendedor = vendedores.find(v => String(v.id_vendedor) === String(selectedVendedor));
    if (!vendedor) return '';
    return capitalize(`${vendedor.nombre} ${vendedor.apellido}`.trim());
  }, [vendedores, selectedVendedor]);

  const allProductos = useMemo(() => {
    const withTipo = (list, tipo) =>
      (Array.isArray(list) ? list : []).map(prod => ({ ...prod, __tipo: tipo }));
    return [
      ...withTipo(productos.usados, 'usado'),
      ...withTipo(productos.sellados, 'sellado'),
      ...withTipo(productos.multimarca, 'multimarca'),
      ...withTipo(productos.productos, 'producto')
    ];
  }, [productos]);

  const filteredProductos = useMemo(() => {
    const productosValidos = allProductos.filter(prod => {
      if (!prod.__tipo || !['usado', 'sellado', 'multimarca', 'producto'].includes(prod.__tipo)) {
        return false;
      }
      
      if (prod.__tipo === 'producto') {
        return !!(prod.nombre && (prod.precioARS !== null && prod.precioARS !== undefined));
      }
      if (prod.__tipo === 'multimarca') {
        return !!(prod.marca && prod.modelo && (prod.precioARS !== null && prod.precioARS !== undefined));
      }
      return !!(prod.modelo && prod.almacenamiento && (prod.precioUSD !== null && prod.precioUSD !== undefined));
    });
    
    const query = productSearch.trim().toLowerCase();
    if (!query) return productosValidos.slice(0, 30);
    
    return productosValidos.filter(prod => {
      const values = [
        prod.nombre,
        prod.categoria,
        prod.marca,
        prod.modelo,
        prod.almacenamiento,
        prod.ram,
        prod.bateria,
        prod.color,
        prod.estado,
        prod.precioUSD,
        prod.precioARS,
        prod.oferta_tarjeta
      ]
        .filter(Boolean)
        .map(val => String(val).toLowerCase());
      return values.some(val => val.includes(query));
    });
  }, [allProductos, productSearch]);

  const getTipoLabel = useCallback(
    tipo => ITEM_TYPES.find(item => item.value === tipo)?.label ?? tipo,
    []
  );

  const productoSeleccionado = useMemo(
    () =>
      allProductos.find(
        prod => String(prod.id) === String(currentItem.productoId) && prod.__tipo === currentItem.tipo
      ) || null,
    [allProductos, currentItem.productoId, currentItem.tipo]
  );

  const descuentoTotalUSD = useMemo(() => {
    const descuentoUSDNum = Number(descuentoUSD) || 0;
    const descuentoPesosNum = Number(descuentoPesos) || 0;
    const descuentoPesosEnUSD = cotizacion ? descuentoPesosNum / cotizacion : 0;
    return descuentoUSDNum + descuentoPesosEnUSD;
  }, [descuentoUSD, descuentoPesos, cotizacion]);

  const adelantoTotalUSD = useMemo(() => {
    const adelantoUSDNum = Number(adelantoUSD) || 0;
    const adelantoPesosNum = Number(adelantoPesos) || 0;
    const adelantoPesosEnUSD = cotizacion ? adelantoPesosNum / cotizacion : 0;
    return adelantoUSDNum + adelantoPesosEnUSD;
  }, [adelantoUSD, adelantoPesos, cotizacion]);

  const descuentoTotalARS = useMemo(() => {
    const descuentoPesosNum = Number(descuentoPesos) || 0;
    const descuentoUSDNum = Number(descuentoUSD) || 0;
    const descuentoUSDEnPesos = cotizacion ? descuentoUSDNum * cotizacion : 0;
    return descuentoPesosNum + descuentoUSDEnPesos;
  }, [descuentoPesos, descuentoUSD, cotizacion]);

  const adelantoTotalARS = useMemo(() => {
    const adelantoPesosNum = Number(adelantoPesos) || 0;
    const adelantoUSDNum = Number(adelantoUSD) || 0;
    const adelantoUSDEnPesos = cotizacion ? adelantoUSDNum * cotizacion : 0;
    return adelantoPesosNum + adelantoUSDEnPesos;
  }, [adelantoPesos, adelantoUSD, cotizacion]);

  // Calcular el subtotal del presupuesto en USD (sin descuentos ni adelantos)
  const subtotalPresupuestoUSD = useMemo(() => {
    return items.reduce((total, item) => {
      if (item.moneda === 'USD') {
        return total + (item.precio * item.cantidad);
      }
      return total;
    }, 0);
  }, [items]);

  // Calcular el subtotal del presupuesto en ARS (sin descuentos ni adelantos)
  const subtotalPresupuestoARS = useMemo(() => {
    return items.reduce((total, item) => {
      if (item.moneda === 'ARS') {
        return total + (item.precio * item.cantidad);
      }
      return total;
    }, 0);
  }, [items]);

  const subtotalUSDEnARS = useMemo(() => {
    if (!cotizacion || subtotalPresupuestoUSD <= 0) return 0;
    return subtotalPresupuestoUSD * cotizacion;
  }, [subtotalPresupuestoUSD, cotizacion]);

  const subtotalGeneralARS = useMemo(() => {
    return subtotalPresupuestoARS + subtotalUSDEnARS;
  }, [subtotalPresupuestoARS, subtotalUSDEnARS]);

  const pagosAplicadosUSD = useMemo(() => {
    return descuentoTotalUSD + adelantoTotalUSD;
  }, [descuentoTotalUSD, adelantoTotalUSD]);

  const pagosAplicadosARS = useMemo(() => {
    return descuentoTotalARS + adelantoTotalARS;
  }, [descuentoTotalARS, adelantoTotalARS]);

  const getItemSubtotalAjustado = useCallback(
    item => {
      const baseSubtotal = item.precio * item.cantidad;
      if (item.moneda === 'USD') {
        if (subtotalPresupuestoUSD <= 0) return baseSubtotal;
        const proporcion = baseSubtotal / subtotalPresupuestoUSD;
        const ajuste = pagosAplicadosUSD > 0 ? pagosAplicadosUSD * proporcion : 0;
        return Math.max(0, baseSubtotal - ajuste);
      }
      if (item.moneda === 'ARS') {
        if (subtotalPresupuestoARS <= 0) return baseSubtotal;
        const proporcion = baseSubtotal / subtotalPresupuestoARS;
        const ajuste = pagosAplicadosARS > 0 ? pagosAplicadosARS * proporcion : 0;
        return Math.max(0, baseSubtotal - ajuste);
      }
      return baseSubtotal;
    },
    [subtotalPresupuestoUSD, subtotalPresupuestoARS, pagosAplicadosUSD, pagosAplicadosARS]
  );

  const getPrecioARS = useCallback(
    (item) => {
      if (item.moneda === 'ARS') {
        return formatCurrencyLabel(item.precio, 'ARS');
      }
      if (!cotizacion) return '—';
      return formatCurrencyLabel(item.precio * cotizacion, 'ARS');
    },
    [cotizacion]
  );

  const getPrecioUSD = useCallback((item) => {
    return item.moneda === 'USD' ? formatCurrencyLabel(item.precio, 'USD') : '—';
  }, []);

  // Calcular el total del presupuesto en USD (después de descuentos y adelantos)
  const totalPresupuestoUSD = useMemo(() => {
    return Math.max(0, subtotalPresupuestoUSD - descuentoTotalUSD - adelantoTotalUSD);
  }, [subtotalPresupuestoUSD, descuentoTotalUSD, adelantoTotalUSD]);

  // Calcular el total del presupuesto en ARS (después de descuentos y adelantos)
  const totalPresupuestoARS = useMemo(() => {
    return Math.max(0, subtotalGeneralARS - descuentoTotalARS - adelantoTotalARS);
  }, [subtotalGeneralARS, descuentoTotalARS, adelantoTotalARS]);

  // Calcular el total de ofertas en tarjeta USD (sin descuentos ni adelantos)
  const totalOfertaTarjetaUSD = useMemo(() => {
    return items.reduce((total, item) => {
      if (item.moneda === 'USD' && item.oferta_tarjeta) {
        return total + (item.oferta_tarjeta * item.cantidad);
      }
      return total;
    }, 0);
  }, [items]);
  
  // Calcular el total de ofertas después de descuentos y adelantos
  const totalOfertaTarjetaUSDFinal = useMemo(() => {
    if (totalOfertaTarjetaUSD <= 0) return 0;
    // Aplicar descuentos y adelantos proporcionales si hay ofertas
    if (subtotalPresupuestoUSD > 0) {
      const proporcionOferta = totalOfertaTarjetaUSD / subtotalPresupuestoUSD;
      return Math.max(
        0,
        totalOfertaTarjetaUSD -
          (descuentoTotalUSD * proporcionOferta) -
          (adelantoTotalUSD * proporcionOferta)
      );
    }
    return totalOfertaTarjetaUSD;
  }, [totalOfertaTarjetaUSD, subtotalPresupuestoUSD, descuentoTotalUSD, adelantoTotalUSD]);

  const totalOfertaTarjetaARS = useMemo(() => {
    return items.reduce((total, item) => {
      if (item.moneda === 'ARS' && item.oferta_tarjeta) {
        return total + (item.oferta_tarjeta * item.cantidad);
      }
      return total;
    }, 0);
  }, [items]);

  const totalOfertaTarjetaARSFinal = useMemo(() => {
    if (totalOfertaTarjetaARS <= 0) return 0;
    if (subtotalPresupuestoARS > 0) {
      const proporcionOferta = totalOfertaTarjetaARS / subtotalPresupuestoARS;
      return Math.max(
        0,
        totalOfertaTarjetaARS -
          (descuentoTotalARS * proporcionOferta) -
          (adelantoTotalARS * proporcionOferta)
      );
    }
    return totalOfertaTarjetaARS;
  }, [totalOfertaTarjetaARS, subtotalPresupuestoARS, descuentoTotalARS, adelantoTotalARS]);

  const hasMultimarca = useMemo(() => {
    return items.some(item => item.tipo === 'multimarca');
  }, [items]);

  const hasProducto = useMemo(() => {
    return items.some(item => item.tipo === 'producto');
  }, [items]);

  const hasItemsConRecargo = hasMultimarca || hasProducto;

  const totalMultimarcaARS = useMemo(() => {
    if (!hasMultimarca) return 0;
    return items.reduce((total, item) => {
      if (item.tipo !== 'multimarca' || item.moneda !== 'ARS') return total;
      return total + getItemSubtotalAjustado(item);
    }, 0);
  }, [items, hasMultimarca, getItemSubtotalAjustado]);

  const totalProductoARS = useMemo(() => {
    if (!hasProducto) return 0;
    return items.reduce((total, item) => {
      if (item.tipo !== 'producto' || item.moneda !== 'ARS') return total;
      return total + getItemSubtotalAjustado(item);
    }, 0);
  }, [items, hasProducto, getItemSubtotalAjustado]);

  const totalItemsConRecargoARS = totalMultimarcaARS + totalProductoARS;

  const soloMultimarca = useMemo(() => {
    return items.length > 0 && items.every(item => item.tipo === 'multimarca' || item.tipo === 'producto');
  }, [items]);

  const soloEquiposMoviles = useMemo(() => {
    return items.length > 0 && items.every(item => item.tipo === 'usado' || item.tipo === 'sellado');
  }, [items]);

  // Verificar si hay ofertas en tarjeta
  const hasOfertaTarjeta = useMemo(() => {
    return totalOfertaTarjetaUSD > 0;
  }, [totalOfertaTarjetaUSD]);

  // Verificar si todos los items en USD tienen oferta_tarjeta
  const todosItemsTienenOferta = useMemo(() => {
    const itemsUSD = items.filter(item => item.moneda === 'USD');
    if (itemsUSD.length === 0) return false;
    return itemsUSD.every(item => item.oferta_tarjeta && item.oferta_tarjeta > 0);
  }, [items]);

  // Verificar si hay adelantos
  const tieneAdelantos = useMemo(() => {
    return (Number(adelantoPesos) || 0) > 0 || (Number(adelantoUSD) || 0) > 0;
  }, [adelantoPesos, adelantoUSD]);

  // Determinar si usar financiación especial (todos tienen oferta Y no hay adelantos)
  const usarFinanciacionEspecial = useMemo(() => {
    return todosItemsTienenOferta && !tieneAdelantos && totalOfertaTarjetaUSDFinal > 0;
  }, [todosItemsTienenOferta, tieneAdelantos, totalOfertaTarjetaUSDFinal]);

  const calculateFinancing = useCallback(
    (plan) => {
      if (!plan || !costoReferencia || !cotizacion) return null;
      
      // Función auxiliar para calcular recargos
      const calcularRecargos = () => {
        const cobroPercent = Number(costoReferencia.cobro_credito ?? 0) / 100;
        const cuotaPercent = plan.key === 'cuotas_1' ? 0 : Number(costoReferencia[plan.key] ?? 0) / 100;
        const cobroRecargo = cobroPercent * 1.21;
        const cuotaRecargo = cuotaPercent * 1.21;
        const retenciones = (RETENCION_IMPUESTO_CRED_DEB + RETENCION_IIBB) / 100;
        return cobroRecargo + cuotaRecargo + retenciones;
      };

      const sumaRecargos = calcularRecargos();
      
      if (soloMultimarca) {
        if (totalItemsConRecargoARS <= 0) return null;

        const precioCon30Porciento = totalItemsConRecargoARS * 1.3;
        const precioOfertaTarjetaARS = totalOfertaTarjetaARSFinal > 0 ? totalOfertaTarjetaARSFinal : null;
        const precioCon47Porciento = precioOfertaTarjetaARS ? precioOfertaTarjetaARS * 1.47 : null;
        const usarOferta =
          precioCon47Porciento !== null && precioCon47Porciento > precioCon30Porciento;

        const baseSeleccionadaARS = usarOferta ? precioCon47Porciento : precioCon30Porciento;

        // 2. Calcular total financiado y valor de cuota en ARS
        const totalFinanciadoARS = baseSeleccionadaARS / (1 - sumaRecargos);
        const valorCuotaARS = totalFinanciadoARS / plan.cuotas;

        // Referencia en USD
        const totalFinanciadoUSD = totalFinanciadoARS / cotizacion;

        return {
          totalBaseUSD: totalItemsConRecargoARS / cotizacion,
          montoMas20USD: totalItemsConRecargoARS / cotizacion,
          montoMas20ARS: totalItemsConRecargoARS,
          montoMasOchoARS: baseSeleccionadaARS,
          cobroRecargo: (Number(costoReferencia.cobro_credito ?? 0) / 100) * 1.21,
          cuotaRecargo: (plan.key === 'cuotas_1' ? 0 : Number(costoReferencia[plan.key] ?? 0) / 100) * 1.21,
          totalUSD: totalFinanciadoUSD,
          totalARS: totalFinanciadoARS,
          cuotaARS: valorCuotaARS,
          usandoOferta: usarOferta
        };
      }
      
      if (totalPresupuestoUSD <= 0 && totalItemsConRecargoARS <= 0) return null;

      // ===== MÉTODO 1: Precio normal + 21% =====
      // Usa totalPresupuestoUSD que ya tiene descuentos y adelantos restados
      const montoMas21PorcientoUSD = totalPresupuestoUSD * 1.21;
      const montoMas21PorcientoARS = montoMas21PorcientoUSD * cotizacion;
      const totalFinanciadoARS_Normal = montoMas21PorcientoARS / (1 - sumaRecargos);
      const valorCuotaARS_Normal = totalFinanciadoARS_Normal / plan.cuotas;
      const totalFinanciadoUSD_Normal = totalFinanciadoARS_Normal / cotizacion;

      // ===== MÉTODO 2: Oferta + 47% (si hay ofertas disponibles) =====
      // totalOfertaTarjetaUSDFinal ya tiene descuentos y adelantos restados proporcionalmente
      let totalFinanciadoARS_Oferta = null;
      let valorCuotaARS_Oferta = null;
      let totalFinanciadoUSD_Oferta = null;
      let precioOfertaARS = null;
      let precioCon47Porciento = null;

      // Calcular con oferta si hay ofertas disponibles (los adelantos ya están restados en totalOfertaTarjetaUSDFinal)
      if (totalOfertaTarjetaUSDFinal > 0) {
        precioOfertaARS = totalOfertaTarjetaUSDFinal * cotizacion;
        precioCon47Porciento = precioOfertaARS * 1.47;
        totalFinanciadoARS_Oferta = precioCon47Porciento / (1 - sumaRecargos);
        valorCuotaARS_Oferta = totalFinanciadoARS_Oferta / plan.cuotas;
        totalFinanciadoUSD_Oferta = totalFinanciadoARS_Oferta / cotizacion;
      }

      // ===== ELEGIR EL MÁS CARO =====
      let resultado;
      let baseUSDSeleccionado = montoMas21PorcientoUSD;
      let baseARSSeleccionado = montoMas21PorcientoARS;
      
      if (totalFinanciadoARS_Oferta !== null && totalFinanciadoARS_Oferta > totalFinanciadoARS_Normal) {
        // El método con oferta es más caro
        baseUSDSeleccionado = totalOfertaTarjetaUSDFinal * 1.47;
        baseARSSeleccionado = precioCon47Porciento;
        resultado = {
          totalBaseUSD: totalOfertaTarjetaUSDFinal,
          montoMas20USD: totalOfertaTarjetaUSDFinal,
          montoMas20ARS: precioOfertaARS,
          montoMasOchoARS: precioCon47Porciento,
          cobroRecargo: (Number(costoReferencia.cobro_credito ?? 0) / 100) * 1.21,
          cuotaRecargo: (plan.key === 'cuotas_1' ? 0 : Number(costoReferencia[plan.key] ?? 0) / 100) * 1.21,
          totalUSD: totalFinanciadoUSD_Oferta,
          totalARS: totalFinanciadoARS_Oferta,
          cuotaARS: valorCuotaARS_Oferta,
          usandoOferta: true
        };
      } else {
        // El método normal es más caro (o no hay oferta)
        resultado = {
          totalBaseUSD: totalPresupuestoUSD,
          montoMas20USD: montoMas21PorcientoUSD,
          montoMas20ARS: montoMas21PorcientoARS,
          montoMasOchoARS: montoMas21PorcientoARS,
          cobroRecargo: (Number(costoReferencia.cobro_credito ?? 0) / 100) * 1.21,
          cuotaRecargo: (plan.key === 'cuotas_1' ? 0 : Number(costoReferencia[plan.key] ?? 0) / 100) * 1.21,
          totalUSD: totalFinanciadoUSD_Normal,
          totalARS: totalFinanciadoARS_Normal,
          cuotaARS: valorCuotaARS_Normal,
          usandoOferta: false
        };
      }

      if (!hasItemsConRecargo || totalItemsConRecargoARS <= 0) {
        return resultado;
      }

      const multimarcaNormalARS = totalItemsConRecargoARS * 1.3;
      const multimarcaOfertaARS = totalOfertaTarjetaARSFinal > 0 ? totalOfertaTarjetaARSFinal * 1.47 : null;
      const multimarcaBaseARS =
        multimarcaOfertaARS !== null && multimarcaOfertaARS > multimarcaNormalARS
          ? multimarcaOfertaARS
          : multimarcaNormalARS;
      const totalBaseARS = baseARSSeleccionado + multimarcaBaseARS;
      const totalFinanciadoARS = totalBaseARS / (1 - sumaRecargos);
      const valorCuotaARS = totalFinanciadoARS / plan.cuotas;

      return {
        ...resultado,
        totalUSD: totalFinanciadoARS / cotizacion,
        totalARS: totalFinanciadoARS,
        cuotaARS: valorCuotaARS
      };
    },
    [
      costoReferencia,
      cotizacion,
      totalPresupuestoUSD,
      hasItemsConRecargo,
      totalOfertaTarjetaUSDFinal,
      totalOfertaTarjetaARSFinal,
      tieneAdelantos,
      soloMultimarca,
      totalItemsConRecargoARS
    ]
  );

  const calculateCuotaSimple = useCallback(
    (plan) => {
      if (!totalPresupuestoARS || totalPresupuestoARS <= 0) return null;

      const sinRecargoARS = totalPresupuestoARS - totalItemsConRecargoARS;
      const conRecargo30 = totalItemsConRecargoARS * 1.3;
      const baseParaNave = sinRecargoARS + conRecargo30;

      const conIVA = baseParaNave * (1 + IVA_NAVE);

      if (plan.cuotas === 1) {
        return {
          totalARS: conIVA,
          cuotaARS: conIVA,
          conIVA
        };
      }

      if (!costosNave) return null;

      const cuotaKey = plan.cuotas === 3 ? 'cuotas_3' : plan.cuotas === 6 ? 'cuotas_6' : null;
      if (!cuotaKey) return null;

      const cuotaRate = (Number(costosNave[cuotaKey]) || 0) / 100;
      if (cuotaRate <= 0) return null;

      const conCuotas = conIVA * (1 + cuotaRate);
      const valorCuota = conCuotas / plan.cuotas;

      return {
        totalARS: conCuotas,
        cuotaARS: valorCuota,
        conIVA
      };
    },
    [costosNave, totalPresupuestoARS, totalItemsConRecargoARS]
  );

  const loadData = useCallback(async () => {
    if (!sucursalId) return;
    try {
      setLoading(true);
      setError(null);
      const [sucursalData, vendedoresList, usados, sellados, multimarca, productosList, costosList, costosNaveList] = await Promise.all([
        presupuestosGeneratorService.getSucursal(sucursalId),
        presupuestosGeneratorService.getVendedores(sucursalId),
        presupuestosGeneratorService.getUsados(sucursalId),
        presupuestosGeneratorService.getSellados(sucursalId),
        presupuestosGeneratorService.getMultimarca(sucursalId),
        presupuestosGeneratorService.getProductos(sucursalId),
        costosService.getAll(),
        costosService.getAllNave()
      ]);
      setSucursal(sucursalData);
      setVendedores(vendedoresList);
      setProductos({
        usados,
        sellados,
        multimarca,
        productos: productosList
      });
      const referencia =
        (Array.isArray(costosList) ? costosList : []).find(
          costo => Number(costo.id_costos) === 1
        ) ?? (Array.isArray(costosList) ? costosList[0] : null);
      setCostoReferencia(referencia ?? null);

      const naveRef =
        (Array.isArray(costosNaveList) ? costosNaveList : []).find(
          c => Number(c.id_costos_nave) === 1
        ) ?? (Array.isArray(costosNaveList) ? costosNaveList[0] : null);
      setCostosNave(naveRef ?? null);

      if (vendedoresList.length === 1) {
        setSelectedVendedor(String(vendedoresList[0].id_vendedor));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [sucursalId]);

  useEffect(() => {
    if (!isOpen) return;
    setNumero(buildPresupuestoNumber(sucursalId));
    setFecha(new Date().toISOString().split('T')[0]);
    setCurrentItem(initialItemState);
    setItems([]);
    setFinanciaciones([]);
    setFinanciacionesCuotaSimple([]);
    setFinanciacionError(null);
    setSelectedFinancingPlans([]);
    setSelectedCuotaSimplePlans([]);
    setProductSearch('');
    setHabilitarFinanciacion(true);
    setHabilitarCuotaSimple(true);
    setCostoReferencia(null);
    setCostosNave(null);
    setSelectedVendedor('');
    setError(null);
    setCotizacion(usdBlue && usdBlue > 0 ? usdBlue : 1);
    setCotizacionEditada(false);
    setDescripcion('');
    void loadData();
  }, [isOpen, loadData, sucursalId, usdBlue]);

  useEffect(() => {
    if (!isOpen) {
      setError(null);
      setFinanciacionError(null);
      setShouldGeneratePDF(false);
    }
  }, [isOpen]);

  // Si la cotización de referencia cambia y el usuario no la tocó, sincronizamos.
  useEffect(() => {
    if (!cotizacionEditada && isOpen) {
      setCotizacion(usdBlue && usdBlue > 0 ? usdBlue : 1);
    }
  }, [usdBlue, cotizacionEditada, isOpen]);

  // Limpiar financiaciones cuando cambian los items ya que dependen del total
  useEffect(() => {
    setFinanciaciones([]);
    setFinanciacionesCuotaSimple([]);
  }, [items]);

  // Modal solo se cierra con el botón de cruz, no al hacer clic fuera

  const handleProductoPick = producto => {
    if (!producto) return;
    
    const tipo = producto.__tipo;
    if (!tipo || !['usado', 'sellado', 'multimarca', 'producto'].includes(tipo)) {
      console.warn('Tipo de producto inválido:', tipo, producto);
      return;
    }
    
    // Validar que el producto tiene un ID válido
    if (!producto.id && producto.id !== 0) {
      console.warn('Producto sin ID válido:', producto);
      return;
    }
    
    let productoEnTabla = allProductos.find(
      p => String(p.id) === String(producto.id) && p.__tipo === tipo
    );
    
    if (!productoEnTabla && (tipo === 'sellado' || tipo === 'usado')) {
      productoEnTabla = allProductos.find(
        p => p.__tipo === tipo &&
             p.modelo === producto.modelo &&
             p.almacenamiento === producto.almacenamiento &&
             (tipo === 'sellado' ? !p.bateria : p.bateria)
      );
    }
    
    if (!productoEnTabla && tipo === 'multimarca') {
      productoEnTabla = allProductos.find(
        p => p.__tipo === tipo &&
             p.marca === producto.marca &&
             p.modelo === producto.modelo
      );
    }

    if (!productoEnTabla && tipo === 'producto') {
      productoEnTabla = allProductos.find(
        p => p.__tipo === tipo && p.nombre === producto.nombre
      );
    }
    
    if (!productoEnTabla) {
      console.error('Producto no encontrado en las tablas de presupuestos:', {
        buscado: { 
          id: producto.id, 
          tipo: tipo,
          modelo: producto.modelo,
          almacenamiento: producto.almacenamiento,
          marca: producto.marca,
          bateria: producto.bateria
        },
        disponibles: allProductos
          .filter(p => p.modelo === producto.modelo || p.marca === producto.marca)
          .map(p => ({ 
            id: p.id, 
            tipo: p.__tipo, 
            modelo: p.modelo,
            almacenamiento: p.almacenamiento,
            marca: p.marca,
            bateria: p.bateria
          }))
      });
      setError(`No se pudo encontrar el producto seleccionado en las tablas de presupuestos.`);
      return;
    }
    
    // Validación crítica: asegurar que el tipo coincide exactamente
    if (productoEnTabla.__tipo !== tipo) {
      console.error('ERROR CRÍTICO: El tipo del producto encontrado no coincide:', {
        esperado: tipo,
        encontrado: productoEnTabla.__tipo,
        producto: {
          id: productoEnTabla.id,
          modelo: productoEnTabla.modelo,
          almacenamiento: productoEnTabla.almacenamiento,
          bateria: productoEnTabla.bateria
        }
      });
      setError(`Error: El tipo de producto no coincide. Se esperaba ${tipo} pero se encontró ${productoEnTabla.__tipo}.`);
      return;
    }
    
    if (tipo === 'sellado' && productoEnTabla.bateria) {
      setError('Error: El producto seleccionado parece ser un iPhone usado, no sellado.');
      return;
    }
    
    if (tipo === 'usado' && !productoEnTabla.bateria) {
      setError('Error: El producto seleccionado parece ser un iPhone sellado, no usado.');
      return;
    }
    
    if (tipo === 'multimarca') {
      if (productoEnTabla.marca !== producto.marca || productoEnTabla.modelo !== producto.modelo) {
        setError('Los datos del producto seleccionado no coinciden con los de la tabla.');
        return;
      }
    } else if (tipo !== 'producto') {
      if (productoEnTabla.modelo !== producto.modelo || productoEnTabla.almacenamiento !== producto.almacenamiento) {
        setError('Los datos del producto seleccionado no coinciden con los de la tabla.');
        return;
      }
    }
    
    const productoValido = productoEnTabla;
    const moneda = (tipo === 'multimarca' || tipo === 'producto') ? 'ARS' : 'USD';
    const precio = (tipo === 'multimarca' || tipo === 'producto')
      ? (productoValido.precioARS ?? '') 
      : (productoValido.precioUSD ?? '');

    setCurrentItem({
      ...initialItemState,
      tipo,
      productoId: String(productoValido.id), // Asegurar que es string para comparaciones consistentes
      precio: precio || '',
      moneda,
      cantidad: 1
    });
    setProductSearch(buildProductoLabel(productoValido, tipo));
    setError(null); // Limpiar errores previos
  };

  const handleItemFieldChange = event => {
    const { name, value } = event.target;
    setCurrentItem(prev => ({ ...prev, [name]: value }));
  };

  const handleAddItem = event => {
    event.preventDefault();
    if (!currentItem.tipo || !currentItem.productoId) {
      setError('Por favor selecciona un producto antes de agregarlo');
      return;
    }
    
    // Buscar el producto en las tablas de presupuestos usando tipo + id
    let selectedProducto = allProductos.find(
      opt => String(opt.id) === String(currentItem.productoId) && opt.__tipo === currentItem.tipo
    );
    
    // Si no se encuentra con tipo + id, intentar buscar por campos específicos para iPhone
    if (!selectedProducto && (currentItem.tipo === 'sellado' || currentItem.tipo === 'usado')) {
      // Buscar usando productoSeleccionado que debería tener los datos correctos
      const productoSeleccionadoActual = allProductos.find(
        p => String(p.id) === String(currentItem.productoId) && p.__tipo === currentItem.tipo
      );
      if (productoSeleccionadoActual) {
        selectedProducto = productoSeleccionadoActual;
      }
    }
    
    if (!selectedProducto) {
      console.error('Producto no encontrado al agregar item:', {
        buscado: { 
          id: currentItem.productoId, 
          tipo: currentItem.tipo 
        },
        disponibles: allProductos
          .filter(p => p.__tipo === currentItem.tipo)
          .map(p => ({ 
            id: p.id, 
            tipo: p.__tipo, 
            modelo: p.modelo, 
            marca: p.marca,
            almacenamiento: p.almacenamiento,
            bateria: p.bateria
          }))
      });
      setError('El producto seleccionado no se encuentra en las tablas de presupuestos. Por favor selecciona otro producto.');
      return;
    }

    // Validar que el tipo coincide exactamente
    const tipo = selectedProducto.__tipo;
    if (tipo !== currentItem.tipo) {
      console.error('ERROR CRÍTICO: Tipo no coincide al agregar item:', { 
        esperado: currentItem.tipo, 
        encontrado: tipo,
        producto: {
          id: selectedProducto.id,
          modelo: selectedProducto.modelo,
          almacenamiento: selectedProducto.almacenamiento,
          bateria: selectedProducto.bateria
        }
      });
      setError(`Error: El tipo de producto no coincide. Se esperaba ${currentItem.tipo} pero se encontró ${tipo}.`);
      return;
    }
    
    // Validación crítica para iPhone: verificar que sellados NO tienen batería y usados SÍ tienen
    if (tipo === 'sellado' && selectedProducto.bateria) {
      console.error('ERROR CRÍTICO: Un iPhone sellado no debería tener información de batería:', {
        producto: selectedProducto,
        currentItem: currentItem
      });
      setError('Error: El producto seleccionado parece ser un iPhone usado, no sellado. Por favor selecciona un iPhone sellado.');
      return;
    }
    
    if (tipo === 'usado' && !selectedProducto.bateria) {
      console.error('ERROR CRÍTICO: Un iPhone usado debería tener información de batería:', {
        producto: selectedProducto,
        currentItem: currentItem
      });
      setError('Error: El producto seleccionado parece ser un iPhone sellado, no usado. Por favor selecciona un iPhone usado.');
      return;
    }
    
    if (tipo === 'producto') {
      if (!selectedProducto.nombre) {
        setError('El producto seleccionado no tiene nombre válido');
        return;
      }
    } else if (tipo === 'multimarca') {
      if (!selectedProducto.marca || !selectedProducto.modelo) {
        setError('El producto multimarca seleccionado no tiene marca o modelo válidos');
        return;
      }
    } else {
      if (!selectedProducto.modelo || !selectedProducto.almacenamiento) {
        setError('El producto iPhone seleccionado no tiene modelo o almacenamiento válidos');
        return;
      }
    }
    
    const moneda = (tipo === 'multimarca' || tipo === 'producto') ? 'ARS' : 'USD';
    const precio = Number(currentItem.precio) || 0;
    const cantidad = Number(currentItem.cantidad) || 1;

    if (tipo === 'multimarca' || tipo === 'producto') {
      if (!selectedProducto.precioARS && precio <= 0) {
        setError('El precio en ARS es requerido');
        return;
      }
    } else {
      if (!selectedProducto.precioUSD && precio <= 0) {
        setError('El precio en USD es requerido para productos iPhone');
        return;
      }
    }

    const infoExtra =
      tipo === 'usado'
        ? `Batería ${selectedProducto.bateria ?? '—'}`
        : tipo === 'multimarca'
        ? `RAM ${selectedProducto.ram ?? '—'}`
        : tipo === 'producto'
        ? selectedProducto.categoria ?? '—'
        : '—';

    const modeloDescripcion = tipo === 'producto'
      ? selectedProducto.nombre ?? ''
      : selectedProducto.modelo ?? '';

    const nextItem = {
      id: generateItemId(),
      tipo,
      tipoLabel: getTipoLabel(tipo),
      modelo: modeloDescripcion || selectedProducto.marca || '',
      marca: selectedProducto.marca ?? '',
      almacenamiento: selectedProducto.almacenamiento ?? '',
      bateria: selectedProducto.bateria ?? null,
      ram: selectedProducto.ram ?? null,
      infoExtra,
      precio,
      cantidad,
      moneda,
      oferta_tarjeta: selectedProducto.oferta_tarjeta ?? null
    };

    setItems(prev => [...prev, nextItem]);
    setCurrentItem(initialItemState);
    setProductSearch('');
    setError(null);
  };

  const removeItem = id => {
    setItems(prev => prev.filter(item => item.id !== id));
    // Si se elimina un item, recalcular financiaciones ya que dependen del total
    setFinanciaciones([]);
  };

  const handleFinanciacionToggle = checked => {
    setHabilitarFinanciacion(checked);
    if (!checked) {
      setSelectedFinancingPlans([]);
      setFinanciaciones([]);
      setFinanciacionError(null);
    }
  };

  const handleFinancingPlanChange = (planKey, checked) => {
    if (planKey === 'todas') {
      if (checked) {
        // Seleccionar todas las cuotas
        setSelectedFinancingPlans(FINANCING_PLANS.map(plan => plan.key));
      } else {
        // Deseleccionar todas
        setSelectedFinancingPlans([]);
      }
    } else {
      if (checked) {
        const newPlans = [...selectedFinancingPlans, planKey];
        setSelectedFinancingPlans(newPlans);
        // Si todas las cuotas están seleccionadas, no hacer nada más
      } else {
        setSelectedFinancingPlans(prev => prev.filter(key => key !== planKey));
      }
    }
    setFinanciacionError(null);
  };

  // Calcular financiaciones automáticamente cuando cambian los planes seleccionados
  useEffect(() => {
    if (!habilitarFinanciacion) {
      setFinanciaciones([]);
      return;
    }

    if (!costoReferencia || !cotizacion) {
      setFinanciaciones([]);
      return;
    }

    if (
      totalPresupuestoUSD <= 0 &&
      !usarFinanciacionEspecial &&
      !(soloMultimarca && totalMultimarcaARS > 0) &&
      !(hasMultimarca && totalMultimarcaARS > 0)
    ) {
      setFinanciaciones([]);
      return;
    }

    if (selectedFinancingPlans.length === 0) {
      setFinanciaciones([]);
      return;
    }

    const nuevasFinanciaciones = selectedFinancingPlans
      .map(planKey => {
        const plan = FINANCING_PLANS.find(p => p.key === planKey);
        if (!plan) return null;

        const calculo = calculateFinancing(plan);
        if (!calculo) return null;

        return {
          id: `${planKey}-${Date.now()}`,
          planKey: plan.key,
          planLabel: plan.label,
          cuotas: plan.cuotas,
          totalUSD: calculo.totalUSD,
          totalARS: calculo.totalARS,
          cuotaARS: calculo.cuotaARS
        };
      })
      .filter(Boolean);

    setFinanciaciones(nuevasFinanciaciones);
  }, [
    selectedFinancingPlans,
    costoReferencia,
    cotizacion,
    totalPresupuestoUSD,
    usarFinanciacionEspecial,
    calculateFinancing,
    habilitarFinanciacion,
    soloMultimarca,
    totalPresupuestoARS,
    totalMultimarcaARS,
    hasMultimarca
  ]);

  // Calcular financiaciones Cuota Simple (Nave) automáticamente
  useEffect(() => {
    if (!habilitarCuotaSimple || totalPresupuestoARS <= 0 || selectedCuotaSimplePlans.length === 0) {
      setFinanciacionesCuotaSimple([]);
      return;
    }

    const nuevas = selectedCuotaSimplePlans
      .map(planKey => {
        const plan = CUOTA_SIMPLE_PLANS.find(p => p.key === planKey);
        if (!plan) return null;
        const calculo = calculateCuotaSimple(plan);
        if (!calculo) return null;
        return {
          id: `${planKey}-${Date.now()}`,
          planKey: plan.key,
          planLabel: plan.label,
          cuotas: plan.cuotas,
          totalARS: calculo.totalARS,
          cuotaARS: calculo.cuotaARS,
          precioParaPosnet: calculo.conIVA,
          tipo: 'cuota_simple'
        };
      })
      .filter(Boolean);

    setFinanciacionesCuotaSimple(nuevas);
  }, [
    selectedCuotaSimplePlans,
    costosNave,
    totalPresupuestoARS,
    calculateCuotaSimple,
    habilitarCuotaSimple
  ]);

  const removeFinanciacion = id => {
    setFinanciaciones(prev => prev.filter(fin => fin.id !== id));
  };

  const pdfReady = items.length > 0 && Boolean(selectedVendedor);

  // Memoizar el documento PDF solo cuando cambien los datos relevantes
  // Esto evita recrear el documento en cada render, mejorando el rendimiento
  const presupuestoDocument = useMemo(() => {
    if (!pdfReady) return null;
    
    return (
      <PresupuestoPDF
        sucursal={sucursal}
        vendedor={vendedorNombre}
        items={items}
        fecha={fecha}
        numero={numero}
        financiaciones={financiaciones}
        financiacionesCuotaSimple={financiacionesCuotaSimple}
        usdBlue={cotizacion}
        descuentoPesos={Number(descuentoPesos) || 0}
        descuentoUSD={Number(descuentoUSD) || 0}
        adelantoPesos={Number(adelantoPesos) || 0}
        adelantoUSD={Number(adelantoUSD) || 0}
        descripcion={descripcion}
      />
    );
  }, [
    pdfReady,
    sucursal,
    vendedorNombre,
    items,
    fecha,
    numero,
    financiaciones,
    financiacionesCuotaSimple,
    cotizacion,
    descuentoPesos,
    descuentoUSD,
    adelantoPesos,
    adelantoUSD,
    descripcion
  ]);

  if (!isOpen) {
    return null;
  }

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal-content nuevo-presupuesto-modal">
        <header className="modal-header">
          <h2>Nuevo Presupuesto</h2>
          <button type="button" className="btn-close" onClick={onClose} aria-label="Cerrar modal">
            <FiX />
          </button>
        </header>

        {error && (
          <div className="error-message compact">
            {error}
          </div>
        )}

        {loading ? (
          <div className="loading">Cargando datos de sucursal...</div>
        ) : (
          <div className="nuevo-presupuesto-body">
            <section className="nuevo-presupuesto-section">
              <h3>Información básica</h3>
              <div className="nuevo-presupuesto-grid">
                <div>
                  <label>Sucursal</label>
                  <p>{sucursal?.nombre ?? '—'}</p>
                  {sucursal?.direccion && (
                    <small style={{ display: 'block', marginTop: '0.25rem', color: '#666' }}>
                      {sucursal.direccion}
                    </small>
                  )}
                </div>
                <div>
                  <label>Vendedor asignado *</label>
                  <select 
                    value={selectedVendedor} 
                    onChange={event => setSelectedVendedor(event.target.value)}
                    required
                    style={{ width: '100%', padding: '0.5rem' }}
                  >
                    <option value="">Seleccionar vendedor</option>
                    {vendedores.map(vendedor => (
                      <option key={vendedor.id_vendedor} value={vendedor.id_vendedor}>
                        {capitalize(`${vendedor.nombre} ${vendedor.apellido}`)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label>Número de presupuesto</label>
                  <input 
                    value={numero} 
                    onChange={event => setNumero(event.target.value)}
                    style={{ width: '100%' }}
                  />
                </div>
                <div>
                  <label>Fecha</label>
                  <input 
                    type="date" 
                    value={fecha} 
                    onChange={event => setFecha(event.target.value)}
                    style={{ width: '100%' }}
                  />
                </div>
              </div>
            </section>

            <section className="nuevo-presupuesto-section">
              <h3>Cotización del dólar</h3>
              <div className="nuevo-presupuesto-grid">
                <div>
                  <label>Cotización (ARS por 1 USD) *</label>
                  <input
                    type="number"
                    min="0.0001"
                    step="0.0001"
                    value={cotizacion > 0 ? cotizacion : ''}
                    onWheel={preventScrollOnNumberInput}
                    onChange={event => {
                      const value = event.target.value;
                      if (value === '') {
                        setCotizacion(1);
                        setCotizacionEditada(true);
                        return;
                      }
                      const parsed = Number(value);
                      if (Number.isFinite(parsed) && parsed > 0) {
                        setCotizacion(parsed);
                        setCotizacionEditada(true);
                      }
                    }}
                    required
                    style={{ width: '100%' }}
                  />
                  <small style={{ display: 'block', marginTop: '0.5rem', color: '#666', fontSize: '0.875rem' }}>
                    Se usa para convertir USD a ARS en los cálculos del presupuesto. Podés ajustarla manualmente si corresponde.
                  </small>
                </div>
              </div>
            </section>

            <section className="nuevo-presupuesto-section">
              <h3>Items del presupuesto</h3>
              <form className="presupuestos-item-form" onSubmit={handleAddItem}>
                <div className="presupuestos-item-grid">
                  <div className="presupuestos-item-field full-width">
                    <div className="presupuestos-buscador-header">
                      <label>Buscar equipo o producto</label>
                      <div className="presupuestos-buscador-helper">
                        {productoSeleccionado ? (
                          <>
                            <span className="presupuestos-chip chip-success">Seleccionado</span>
                            <span className="presupuestos-chip chip-soft">
                              {buildProductoLabel(productoSeleccionado, productoSeleccionado.__tipo)}
                            </span>
                            <span className="presupuestos-chip chip-muted">
                              {getTipoLabel(productoSeleccionado.__tipo)}
                            </span>
                          </>
                        ) : (
                          <span className="presupuestos-chip chip-muted">
                            Escribí para buscar por cualquier atributo y elegí un resultado
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="presupuestos-autocomplete">
                      <FiSearch className="presupuestos-search-icon" />
                      <input
                        type="text"
                        value={productSearch}
                        onChange={event => {
                          const value = event.target.value;
                          setProductSearch(value);
                          if (!value) {
                            setCurrentItem(initialItemState);
                          } else {
                            setCurrentItem(prev => ({
                              ...prev,
                              productoId: '',
                              tipo: '',
                              precio: '',
                              moneda: 'USD'
                            }));
                          }
                        }}
                        placeholder="Buscar por nombre, modelo, almacenamiento, precio..."
                        autoComplete="off"
                        className="presupuestos-autocomplete-input"
                      />
                      {productSearch.trim() ? (
                        <div className="presupuestos-suggestions">
                          {filteredProductos.length === 0 ? (
                            <p className="presupuestos-suggestion-empty">
                              {allProductos.length === 0 
                                ? 'No hay productos disponibles en las tablas de presupuestos de esta sucursal.'
                                : 'Sin coincidencias en las tablas de presupuestos.'}
                            </p>
                          ) : (
                            filteredProductos.slice(0, 30).map(producto => {
                              // Asegurarse de que el producto tiene todos los campos necesarios
                              if (!producto.__tipo || (!producto.id && producto.id !== 0)) {
                                return null;
                              }
                              
                              // Buscar el producto completo en allProductos para asegurar que tenemos todos los datos
                              const productoCompleto = allProductos.find(
                                p => String(p.id) === String(producto.id) && p.__tipo === producto.__tipo
                              );
                              
                              if (!productoCompleto) {
                                return null;
                              }
                              
                              const precioUsd = formatCurrencyLabel(productoCompleto.precioUSD, 'USD');
                              const ofertaTarjeta = formatCurrencyLabel(
                                productoCompleto.oferta_tarjeta,
                                productoCompleto.__tipo === 'multimarca' ? 'ARS' : 'USD'
                              );
                              const precioArs = formatCurrencyLabel(productoCompleto.precioARS, 'ARS');
                              const tipoLabel = getTipoLabel(productoCompleto.__tipo);

                              const titulo =
                                productoCompleto.__tipo === 'producto'
                                  ? productoCompleto.nombre || 'Producto'
                                  : productoCompleto.__tipo === 'multimarca'
                                  ? [productoCompleto.marca, productoCompleto.modelo].filter(Boolean).join(' ') || productoCompleto.modelo || productoCompleto.marca
                                  : productoCompleto.modelo || productoCompleto.marca || 'Producto';

                              const detalles = [];
                              detalles.push(tipoLabel);
                              if (productoCompleto.__tipo === 'producto' && productoCompleto.categoria) {
                                detalles.push(productoCompleto.categoria);
                              }
                              if (productoCompleto.__tipo === 'producto' && productoCompleto.marca) {
                                detalles.push(productoCompleto.marca);
                              }
                              if (productoCompleto.almacenamiento) {
                                detalles.push(productoCompleto.almacenamiento);
                              }
                              if (productoCompleto.__tipo === 'usado' && productoCompleto.bateria) {
                                detalles.push(`Batería ${productoCompleto.bateria}`);
                              }
                              if (productoCompleto.__tipo === 'multimarca' && productoCompleto.ram) {
                                detalles.push(`RAM ${productoCompleto.ram}`);
                              }
                              
                              const detallesTexto = detalles.filter(Boolean).join(' · ');

                              return (
                                <button
                                  key={`${productoCompleto.__tipo}-${productoCompleto.id}`}
                                  type="button"
                                  onClick={() => handleProductoPick(productoCompleto)}
                                  className="presupuestos-suggestion-item"
                                >
                                  <div className="presupuestos-suggestion-main">
                                    <div className="presupuestos-suggestion-header">
                                      <span className="presupuestos-suggestion-title">{titulo}</span>
                                      <span className="presupuestos-suggestion-type">{tipoLabel}</span>
                                    </div>
                                    {detallesTexto ? (
                                      <span className="presupuestos-suggestion-desc">{detallesTexto}</span>
                                    ) : null}
                                  </div>
                                  <div className="presupuestos-suggestion-prices">
                                    {precioUsd && (
                                      <div className="presupuestos-price-item">
                                        <span className="presupuestos-price-label">Contado</span>
                                        <span className="presupuestos-price-value">{precioUsd}</span>
                                      </div>
                                    )}
                                    {ofertaTarjeta && (
                                      <div className="presupuestos-price-item presupuestos-price-item-offer">
                                        <span className="presupuestos-price-label">Tarjeta</span>
                                        <span className="presupuestos-price-value">{ofertaTarjeta}</span>
                                      </div>
                                    )}
                                    {precioArs && (
                                      <div className="presupuestos-price-item presupuestos-price-item-ars">
                                        <span className="presupuestos-price-label">ARS</span>
                                        <span className="presupuestos-price-value">{precioArs}</span>
                                      </div>
                                    )}
                                  </div>
                                </button>
                              );
                            })
                          )}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div className="presupuestos-item-field">
                    <label>Cantidad</label>
                    <input
                      name="cantidad"
                      type="number"
                      min="1"
                      value={currentItem.cantidad}
                      onWheel={preventScrollOnNumberInput}
                      onChange={handleItemFieldChange}
                      required
                    />
                  </div>

                  <div className="presupuestos-item-field">
                    <label>Precio unitario ({currentItem.moneda})</label>
                    <input
                      name="precio"
                      type="number"
                      step="0.01"
                      min="0"
                      value={currentItem.precio}
                      onWheel={preventScrollOnNumberInput}
                      onChange={handleItemFieldChange}
                      required
                    />
                  </div>

                  <div className="presupuestos-item-actions">
                    <button type="submit" className="btn-primary">
                      <FiPlus /> Agregar item
                    </button>
                  </div>
                </div>
              </form>

              <div className="nuevo-presupuesto-items">
                {items.length === 0 ? (
                  <p className="empty-state">Sin items cargados.</p>
                ) : (
                  <div className="presupuestos-items-table-wrapper">
                    <table className="presupuestos-items-table">
                    <thead>
                      <tr>
                        <th>Modelo</th>
                        <th>Almacenamiento</th>
                        <th>Info extra</th>
                        <th>Precio USD</th>
                        <th>Precio ARS</th>
                        <th>Cantidad</th>
                        <th>Total restante</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {items.map(item => {
                        const modeloDisplay = item.tipo === 'multimarca' && item.marca
                          ? `${item.marca} ${item.modelo}`.trim()
                          : item.modelo;
                        return (
                        <tr key={item.id}>
                          <td data-label="Modelo">{modeloDisplay}</td>
                          <td data-label="Almacenamiento">{item.almacenamiento || '—'}</td>
                          <td data-label="Info extra">{item.infoExtra}</td>
                          <td data-label="Precio USD">
                            {getPrecioUSD(item)}
                          </td>
                          <td data-label="Precio ARS">
                            {getPrecioARS(item)}
                          </td>
                          <td data-label="Cantidad">{item.cantidad}</td>
                          <td data-label="Total restante">
                            {formatCurrencyLabel(getItemSubtotalAjustado(item), item.moneda)}
                          </td>
                          <td>
                            <button type="button" className="icon-button" onClick={() => removeItem(item.id)} aria-label="Eliminar item">
                              <FiTrash2 />
                            </button>
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>

            <section className="nuevo-presupuesto-section nuevo-presupuesto-resumen">
              <h3>Resumen del presupuesto</h3>
              <div className="nuevo-presupuesto-grid">
                <div>
                  <label>Subtotal USD</label>
                  <p>{items.length ? formatCurrencyLabel(subtotalPresupuestoUSD, 'USD') : '—'}</p>
                </div>
                <div>
                  <label>Pagos aplicados (USD)</label>
                  <p>
                    {pagosAplicadosUSD > 0
                      ? `- ${formatCurrencyLabel(pagosAplicadosUSD, 'USD')}`
                      : formatCurrencyLabel(0, 'USD')}
                  </p>
                  {cotizacion && (Number(descuentoPesos) || Number(adelantoPesos)) ? (
                    <small>Incluye montos en pesos convertidos con dólar blue</small>
                  ) : null}
                </div>
                <div>
                  <label>Total restante en USD</label>
                  <p>{items.length ? formatCurrencyLabel(totalPresupuestoUSD, 'USD') : '—'}</p>
                </div>
                <div>
                  <label>Subtotal ARS</label>
                  <p>{items.length ? formatCurrencyLabel(subtotalGeneralARS, 'ARS') : '—'}</p>
                  {cotizacion ? <small>Incluye equivalencia de items en USD</small> : null}
                </div>
                <div>
                  <label>Pagos aplicados (ARS)</label>
                  <p>
                    {pagosAplicadosARS > 0
                      ? `- ${formatCurrencyLabel(pagosAplicadosARS, 'ARS')}`
                      : formatCurrencyLabel(0, 'ARS')}
                  </p>
                </div>
                <div>
                  <label>Total restante en ARS</label>
                  <p>{items.length ? formatCurrencyLabel(totalPresupuestoARS, 'ARS') : '—'}</p>
                </div>
                <div style={{ gridColumn: '1 / -1', marginTop: '0.5rem' }}>
                  <label>Descripción (opcional)</label>
                  <textarea
                    value={descripcion}
                    onChange={event => setDescripcion(event.target.value)}
                    placeholder="Agregá una descripción o notas adicionales para este presupuesto..."
                    rows={4}
                    style={{
                      width: '100%',
                      padding: '0.625rem 0.875rem',
                      border: '1px solid #E5E7EB',
                      borderRadius: '6px',
                      fontSize: '0.9375rem',
                      fontFamily: 'inherit',
                      resize: 'vertical',
                      minHeight: '100px',
                      marginTop: '0.5rem'
                    }}
                  />
                </div>
              </div>
            </section>

            <section className="nuevo-presupuesto-section">
              <h3>Ajustes y pagos (Opcional)</h3>
              <div style={{ marginBottom: '1.5rem' }}>
                <h4 style={{ marginBottom: '1rem', fontSize: '1rem', fontWeight: '600', color: '#333' }}>
                  Descuentos
                </h4>
                <div className="nuevo-presupuesto-grid">
                  <div>
                    <label>Descuento en Pesos (ARS)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={descuentoPesos}
                      onWheel={preventScrollOnNumberInput}
                      onChange={event => setDescuentoPesos(event.target.value)}
                      placeholder="0"
                      style={{ width: '100%' }}
                    />
                  </div>
                  <div>
                    <label>Descuento en Dólares (USD)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={descuentoUSD}
                      onWheel={preventScrollOnNumberInput}
                      onChange={event => setDescuentoUSD(event.target.value)}
                      placeholder="0"
                      style={{ width: '100%' }}
                    />
                  </div>
                </div>
              </div>
              <div>
                <h4 style={{ marginBottom: '1rem', fontSize: '1rem', fontWeight: '600', color: '#333' }}>
                  Adelantos
                </h4>
                <div className="nuevo-presupuesto-grid">
                  <div>
                    <label>Adelanto en Pesos (ARS)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={adelantoPesos}
                      onWheel={preventScrollOnNumberInput}
                      onChange={event => setAdelantoPesos(event.target.value)}
                      placeholder="0"
                      style={{ width: '100%' }}
                    />
                  </div>
                  <div>
                    <label>Adelanto en Dólares (USD)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={adelantoUSD}
                      onWheel={preventScrollOnNumberInput}
                      onChange={event => setAdelantoUSD(event.target.value)}
                      placeholder="0"
                      style={{ width: '100%' }}
                    />
                  </div>
                </div>
              </div>
            </section>

            <section className="nuevo-presupuesto-section">
              <div style={{ marginBottom: '1rem' }}>
                <h3>Opciones de financiación</h3>
                <p className="financiacion-helper">
                  Calculá cuotas para los items cargados en este presupuesto (iPhone o multimarca).
                </p>
              </div>

              <div className="financiacion-toggle-wrapper">
                <div className="financiacion-toggle-header">
                  <div>
                    <span className="financiacion-toggle-label">Calcular financiación</span>
                    <span className="financiacion-toggle-subtitle">Opcional</span>
                  </div>
                  <label className="toggle-switch">
                    <input
                      type="checkbox"
                      checked={habilitarFinanciacion}
                      onChange={e => handleFinanciacionToggle(e.target.checked)}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>
              </div>

              {!habilitarFinanciacion ? (
                <p className="empty-state">
                  Financiación desactivada. El presupuesto mostrará solo valores de contado.
                </p>
              ) : !costoReferencia ? (
                <p className="financiacion-alert">
                  Configurá los costos en la sección de Configuración para habilitar la financiación.
                </p>
              ) : !cotizacion ? (
                <p className="financiacion-alert">
                  No se pudo obtener la cotización del dólar blue.
                </p>
              ) : totalPresupuestoUSD <= 0 && !usarFinanciacionEspecial && !(hasMultimarca && totalMultimarcaARS > 0) ? (
                <p className="empty-state">Agregá items en USD o con oferta en tarjeta al presupuesto para calcular financiación.</p>
              ) : (
                <div className="financiacion-cuotas-selector">
                  <div className="financiacion-cuotas-header">
                    <span className="financiacion-cuotas-label">Seleccioná las opciones de cuotas</span>
                    <button
                      type="button"
                      className={`financiacion-select-all-btn ${
                        selectedFinancingPlans.length === FINANCING_PLANS.length && selectedFinancingPlans.length > 0
                          ? 'active'
                          : ''
                      }`}
                      onClick={() =>
                        handleFinancingPlanChange(
                          'todas',
                          !(selectedFinancingPlans.length === FINANCING_PLANS.length && selectedFinancingPlans.length > 0)
                        )
                      }
                    >
                      {selectedFinancingPlans.length === FINANCING_PLANS.length && selectedFinancingPlans.length > 0
                        ? 'Deseleccionar todas'
                        : 'Seleccionar todas'}
                    </button>
                  </div>
                  <div className="financiacion-cuotas-grid">
                    {FINANCING_PLANS.map(plan => (
                      <button
                        key={plan.key}
                        type="button"
                        className={`financiacion-cuota-chip ${
                          selectedFinancingPlans.includes(plan.key) ? 'selected' : ''
                        }`}
                        onClick={() => handleFinancingPlanChange(plan.key, !selectedFinancingPlans.includes(plan.key))}
                      >
                        <span className="financiacion-cuota-number">{plan.cuotas}</span>
                        <span className="financiacion-cuota-label">{plan.cuotas === 1 ? 'cuota' : 'cuotas'}</span>
                        {selectedFinancingPlans.includes(plan.key) && (
                          <span className="financiacion-cuota-check">✓</span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {financiacionError ? <p className="financiacion-alert">{financiacionError}</p> : null}

              {habilitarFinanciacion && selectedFinancingPlans.length > 0 && (
                <div className="nuevo-presupuesto-items" style={{ marginTop: '16px' }}>
                  {financiaciones.length === 0 ? (
                    <p className="empty-state">Calculando financiación...</p>
                  ) : (
                    <>
                      <h4 style={{ margin: '0 0 8px 0', fontSize: '0.95rem', color: '#475569' }}>Mercado Pago</h4>
                      <table className={soloEquiposMoviles ? 'financiacion-moviles' : ''}>
                        <thead>
                          <tr>
                            <th>Plan</th>
                            <th>Valor cuota ARS</th>
                            <th>Total ARS</th>
                          </tr>
                        </thead>
                        <tbody>
                          {financiaciones.map(financiacion => (
                            <tr key={financiacion.id}>
                              <td data-label="Plan">{financiacion.planLabel}</td>
                              <td data-label="Cuota">{formatCurrencyLabel(financiacion.cuotaARS, 'ARS')}</td>
                              <td data-label="Total">{formatCurrencyLabel(financiacion.totalARS, 'ARS')}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </>
                  )}
                </div>
              )}
            </section>

            <section className="nuevo-presupuesto-section">
              <div style={{ marginBottom: '1rem' }}>
                <h3>Cuota Simple (POS Nave)</h3>
              </div>

              <div className="financiacion-toggle-wrapper">
                <div className="financiacion-toggle-header">
                  <div>
                    <span className="financiacion-toggle-label">Calcular Cuota Simple</span>
                    <span className="financiacion-toggle-subtitle">Opcional</span>
                  </div>
                  <label className="toggle-switch">
                    <input
                      type="checkbox"
                      checked={habilitarCuotaSimple}
                      onChange={e => {
                        setHabilitarCuotaSimple(e.target.checked);
                        if (!e.target.checked) {
                          setSelectedCuotaSimplePlans([]);
                          setFinanciacionesCuotaSimple([]);
                        }
                      }}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>
              </div>

              {!habilitarCuotaSimple ? (
                <p className="empty-state">
                  Cuota Simple desactivada.
                </p>
              ) : !costosNave ? (
                <p className="financiacion-alert">
                  No se encontraron los costos de Nave. Verificá que estén configurados.
                </p>
              ) : totalPresupuestoARS <= 0 ? (
                <p className="empty-state">Agregá items al presupuesto para calcular Cuota Simple.</p>
              ) : (
                <div className="financiacion-cuotas-selector">
                  <div className="financiacion-cuotas-header">
                    <span className="financiacion-cuotas-label">Seleccioná las cuotas</span>
                    <button
                      type="button"
                      className={`financiacion-select-all-btn ${
                        selectedCuotaSimplePlans.length === CUOTA_SIMPLE_PLANS.length && selectedCuotaSimplePlans.length > 0
                          ? 'active'
                          : ''
                      }`}
                      onClick={() => {
                        if (selectedCuotaSimplePlans.length === CUOTA_SIMPLE_PLANS.length) {
                          setSelectedCuotaSimplePlans([]);
                        } else {
                          setSelectedCuotaSimplePlans(CUOTA_SIMPLE_PLANS.map(p => p.key));
                        }
                      }}
                    >
                      {selectedCuotaSimplePlans.length === CUOTA_SIMPLE_PLANS.length && selectedCuotaSimplePlans.length > 0
                        ? 'Deseleccionar todas'
                        : 'Seleccionar todas'}
                    </button>
                  </div>
                  <div className="financiacion-cuotas-grid">
                    {CUOTA_SIMPLE_PLANS.map(plan => (
                      <button
                        key={plan.key}
                        type="button"
                        className={`financiacion-cuota-chip ${
                          selectedCuotaSimplePlans.includes(plan.key) ? 'selected' : ''
                        }`}
                        onClick={() => {
                          setSelectedCuotaSimplePlans(prev =>
                            prev.includes(plan.key)
                              ? prev.filter(k => k !== plan.key)
                              : [...prev, plan.key]
                          );
                        }}
                      >
                        <span className="financiacion-cuota-number">{plan.cuotas}</span>
                        <span className="financiacion-cuota-label">cuotas</span>
                        {selectedCuotaSimplePlans.includes(plan.key) && (
                          <span className="financiacion-cuota-check">✓</span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {habilitarCuotaSimple && selectedCuotaSimplePlans.length > 0 && (
                <div className="nuevo-presupuesto-items" style={{ marginTop: '16px' }}>
                  {financiacionesCuotaSimple.length === 0 ? (
                    <p className="empty-state">Calculando Cuota Simple...</p>
                  ) : (
                    <>
                      <table>
                        <thead>
                          <tr>
                            <th>Plan</th>
                            <th>Valor cuota ARS</th>
                            <th>Total ARS</th>
                          </tr>
                        </thead>
                        <tbody>
                          {financiacionesCuotaSimple.map(f => (
                            <tr key={f.id}>
                              <td data-label="Plan">{f.planLabel}</td>
                              <td data-label="Cuota">{formatCurrencyLabel(f.cuotaARS, 'ARS')}</td>
                              <td data-label="Total">{formatCurrencyLabel(f.totalARS, 'ARS')}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {financiacionesCuotaSimple[0]?.precioParaPosnet > 0 && (
                        <p style={{
                          marginTop: '8px',
                          fontSize: '0.85rem',
                          color: '#2563eb',
                          fontWeight: 500,
                          padding: '6px 10px',
                          backgroundColor: '#eff6ff',
                          borderRadius: '6px',
                          border: '1px solid #bfdbfe'
                        }}>
                          Cobrar por POS Nave: {formatCurrencyLabel(financiacionesCuotaSimple[0].precioParaPosnet, 'ARS')}
                          <span style={{ fontWeight: 400, fontSize: '0.78rem', color: '#6b7280', marginLeft: '6px' }}>
                            (precio +23%, sin recargo cuotas)
                          </span>
                        </p>
                      )}
                    </>
                  )}
                </div>
              )}
            </section>

            {pdfReady && (
              <section className="nuevo-presupuesto-section">
                <h3>Descargar / Imprimir PDF</h3>
                <div className="pdf-controls" style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                  {shouldGeneratePDF && presupuestoDocument ? (
                    <BlobProvider document={presupuestoDocument}>
                      {({ url, loading: blobLoading }) => {
                        const isMobile = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

                        const handlePrint = () => {
                          if (!url) return;

                          if (isMobile) {
                            const link = document.createElement('a');
                            link.href = url;
                            link.download = `${numero || 'presupuesto'}.pdf`;
                            link.style.display = 'none';
                            document.body.appendChild(link);
                            link.click();
                            setTimeout(() => {
                              if (document.body.contains(link)) {
                                document.body.removeChild(link);
                              }
                            }, 200);
                            return;
                          }

                          const iframe = document.createElement('iframe');
                          iframe.style.position = 'fixed';
                          iframe.style.right = '0';
                          iframe.style.bottom = '0';
                          iframe.style.width = '0';
                          iframe.style.height = '0';
                          iframe.style.border = 'none';
                          iframe.src = url;
                          
                          document.body.appendChild(iframe);
                          
                          iframe.onload = () => {
                            try {
                              iframe.contentWindow.focus();
                              iframe.contentWindow.print();
                              
                              setTimeout(() => {
                                if (document.body.contains(iframe)) {
                                  document.body.removeChild(iframe);
                                }
                              }, 1000);
                            } catch (error) {
                              console.error('Error al imprimir:', error);
                              window.open(url, '_blank');
                              if (document.body.contains(iframe)) {
                                document.body.removeChild(iframe);
                              }
                            }
                          };
                        };
                        
                        return (
                          <button
                            type="button"
                            className="btn-primary"
                            disabled={blobLoading || !url}
                            onClick={handlePrint}
                          >
                            {blobLoading ? (
                              <>
                                <FiLoader className="spinning-icon" />
                                Preparando...
                              </>
                            ) : (
                              isMobile ? 'Descargar e Imprimir' : 'Imprimir'
                            )}
                          </button>
                        );
                      }}
                    </BlobProvider>
                  ) : (
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => setShouldGeneratePDF(true)}
                    >
                      Imprimir
                    </button>
                  )}

                  {shouldGeneratePDF && presupuestoDocument ? (
                    <PDFDownloadLink document={presupuestoDocument} fileName={`${numero}.pdf`}>
                      {({ loading: pdfLoading, blob }) => (
                        <span 
                          className={`btn-download-subtle ${pdfLoading ? 'disabled' : ''}`}
                          style={{ 
                            display: 'inline-flex', 
                            alignItems: 'center', 
                            gap: '0.5rem',
                            cursor: pdfLoading ? 'wait' : 'pointer'
                          }}
                        >
                          {pdfLoading ? (
                            <>
                              <FiLoader className="spinning-icon" />
                              Generando PDF...
                            </>
                          ) : (
                            'Descargar PDF'
                          )}
                        </span>
                      )}
                    </PDFDownloadLink>
                  ) : (
                    <span
                      className="btn-download-subtle"
                      onClick={() => setShouldGeneratePDF(true)}
                      style={{ cursor: 'pointer' }}
                    >
                      Descargar PDF
                    </span>
                  )}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default NuevoPresupuesto;

