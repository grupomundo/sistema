import { useEffect, useState } from 'react';
import { FiRefreshCw, FiX, FiExternalLink, FiSearch, FiCopy, FiPlusCircle } from 'react-icons/fi';
import { SiMercadopago } from 'react-icons/si';
import mercadoPagoService from '../services/mercadoPagoService';
import './MercadoPago.css';

const formatCurrency = (value) => {
  if (!Number.isFinite(value)) return '$ 0,00';
  return value.toLocaleString('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 2,
  });
};

const formatDate = (value) => {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return '--';
  return date.toLocaleString('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour12: false, // Formato 24 horas
  });
};

const formatDateShort = (value) => {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return '--';
  return date.toLocaleDateString('es-AR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const getStatusBadge = (status) => {
  switch (status) {
    case 'approved':
      return 'mp-badge success';
    case 'pending':
      return 'mp-badge warning';
    case 'rejected':
      return 'mp-badge danger';
    case 'cancelled':
      return 'mp-badge neutral';
    default:
      return 'mp-badge neutral';
  }
};

const formatPaymentMethod = (payment) => {
  const method = payment?.payment_method_id;
  const type = payment?.payment_type_id?.replace(/_/g, ' ');
  if (method && type) {
    return `${method.toUpperCase()} · ${type}`;
  }
  if (method) return method.toUpperCase();
  if (type) return type;
  return '--';
};

const getPayerName = (payer) => {
  if (!payer) return '--';
  if (payer.name) return payer.name;
  const full = [payer.first_name, payer.last_name].filter(Boolean).join(' ').trim();
  return full || '--';
};

const getPayerEmail = (payer) => {
  return payer?.email || '--';
};

export default function MercadoPago() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [accountInfo, setAccountInfo] = useState(null);
  const [balance, setBalance] = useState(null);
  const [movements, setMovements] = useState([]);
  const [selectedMovement, setSelectedMovement] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [dateRange, setDateRange] = useState(null);
  const [searchId, setSearchId] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentInstallments, setPaymentInstallments] = useState('1');
  const [paymentTitle, setPaymentTitle] = useState('');
  const [generatingLink, setGeneratingLink] = useState(false);
  const [paymentError, setPaymentError] = useState(null);
  const [generatedLink, setGeneratedLink] = useState(null);
  const [copyFeedback, setCopyFeedback] = useState(null);
  const [showPOSMovements, setShowPOSMovements] = useState(false);
  const [posMovements, setPosMovements] = useState([]);
  const [posList, setPosList] = useState([]);
  const [loadingPOS, setLoadingPOS] = useState(false);
  const [pointDevices, setPointDevices] = useState([]);
  const [loadingPointDevices, setLoadingPointDevices] = useState(false);
  const [showPointDevices, setShowPointDevices] = useState(false);

  const fetchData = async (fromDate = null, toDate = null) => {
    setLoading(true);
    setError(null);
    try {
      // Convertir fechas a ISO strings si son objetos Date
      const fromISO = fromDate instanceof Date ? fromDate.toISOString() : fromDate;
      const toISO = toDate instanceof Date ? toDate.toISOString() : toDate;
      
      // Obtener información de cuenta primero
      let accountData;
      try {
        accountData = await mercadoPagoService.getAccount();
        setAccountInfo(accountData?.account || null);
        setBalance(accountData?.balance || null);
      } catch (accountErr) {
        console.warn('Error al cargar información de cuenta:', accountErr);
        // Continuar aunque falle la cuenta
      }
      
      // Obtener movimientos con límite más conservador para evitar errores HTTP2
      try {
        const movementsData = await mercadoPagoService.getMovements({ 
          getAll: true,
          from: fromISO,
          to: toISO,
          maxRecords: 2000 // Límite muy conservador para evitar errores HTTP2
        });

        // Guardar rango de fechas
        if (movementsData?.dateRange) {
          setDateRange(movementsData.dateRange);
        }
        
        // Ordenar movimientos por fecha (más recientes primero)
        const sortedMovements = (movementsData?.results || []).sort((a, b) => {
          const dateA = new Date(a.date_last_updated || a.date_created || 0);
          const dateB = new Date(b.date_last_updated || b.date_created || 0);
          return dateB - dateA;
        });

        setMovements(sortedMovements);
      } catch (movementsErr) {
        // El mensaje de error ya viene normalizado desde el interceptor de axios
        setError(movementsErr.message || 'Error al cargar los movimientos de MercadoPago');
        setMovements([]); // Limpiar movimientos en caso de error
        console.error('Error al cargar movimientos:', movementsErr);
      }
    } catch (err) {
      setError(err.message || 'Error al cargar los datos de MercadoPago');
      setMovements([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchPOSMovements = async (fromDate = null, toDate = null) => {
    setLoadingPOS(true);
    setError(null);
    try {
      // Convertir fechas a ISO strings si son objetos Date
      const fromISO = fromDate instanceof Date ? fromDate.toISOString() : fromDate;
      const toISO = toDate instanceof Date ? toDate.toISOString() : toDate;
      
      const [posListData, posMovementsData] = await Promise.all([
        mercadoPagoService.getPOSList(),
        mercadoPagoService.getPOSMovements({
          from: fromISO,
          to: toISO,
          maxRecords: 10000
        })
      ]);

      setPosList(Array.isArray(posListData) ? posListData : (posListData?.results || []));
      
      // Ordenar movimientos por fecha (más recientes primero)
      const sortedMovements = (posMovementsData?.results || []).sort((a, b) => {
        const dateA = new Date(a.date_created || a.created_at || 0);
        const dateB = new Date(b.date_created || b.created_at || 0);
        return dateB - dateA;
      });
      
      setPosMovements(sortedMovements);
    } catch (err) {
      setError(err.message || 'Error al cargar los movimientos de POS');
    } finally {
      setLoadingPOS(false);
    }
  };

  useEffect(() => {
    // Cargar datos con rango de fechas por defecto (últimos 30 días) para evitar errores HTTP2
    const toDate = new Date();
    const fromDate = new Date();
    fromDate.setDate(fromDate.getDate() - 30); // Últimos 30 días
    
    fetchData(fromDate, toDate);
  }, []);

  const fetchPointDevices = async () => {
    setLoadingPointDevices(true);
    setError(null);
    try {
      const devicesData = await mercadoPagoService.getPointDevices({ limit: 100 });
      const devices = Array.isArray(devicesData) ? devicesData : (devicesData?.results || devicesData?.devices || []);
      setPointDevices(devices);
    } catch (err) {
      setError(err.message || 'Error al cargar los dispositivos Point');
    } finally {
      setLoadingPointDevices(false);
    }
  };

  useEffect(() => {
    if (showPOSMovements) {
      fetchPOSMovements();
    }
  }, [showPOSMovements]);

  useEffect(() => {
    if (showPointDevices) {
      fetchPointDevices();
    }
  }, [showPointDevices]);

  const handleMovementClick = (movement) => {
    setSelectedMovement(movement);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setSelectedMovement(null);
  };

  const handleSearch = async () => {
    if (!searchId.trim()) {
      setSearchError('Por favor ingresa un ID de movimiento');
      return;
    }

    setSearching(true);
    setSearchError(null);
    try {
      const movement = await mercadoPagoService.getMovementById(searchId.trim());
      setSelectedMovement(movement);
      setIsModalOpen(true);
      setSearchId(''); // Limpiar el campo de búsqueda
    } catch (err) {
      setSearchError(err.message || 'No se encontró el movimiento con ese ID');
    } finally {
      setSearching(false);
    }
  };

  const handleSearchKeyPress = (e) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  const openPaymentModal = () => {
    setIsPaymentModalOpen(true);
    setPaymentError(null);
    setCopyFeedback(null);
    setGeneratedLink(null);
  };

  const closePaymentModal = () => {
    setIsPaymentModalOpen(false);
    setGeneratingLink(false);
    setPaymentError(null);
  };

  const handleGenerateLink = async (event) => {
    event.preventDefault();
    setGeneratingLink(true);
    setPaymentError(null);
    setCopyFeedback(null);

    try {
      const response = await mercadoPagoService.createPaymentLink({
        amount: Number(paymentAmount),
        installments: Number(paymentInstallments),
        title: paymentTitle.trim()
      });
      const data = response?.data ?? response;
      const link = data?.init_point || data?.sandbox_init_point;
      if (!link) {
        throw new Error('No se pudo obtener el link de pago');
      }
      setGeneratedLink(link);
    } catch (err) {
      setPaymentError(err.message || 'Error al generar el link de pago');
    } finally {
      setGeneratingLink(false);
    }
  };

  const handleCopyLink = async () => {
    if (!generatedLink) return;
    try {
      await navigator.clipboard.writeText(generatedLink);
      setCopyFeedback('Link copiado al portapapeles');
    } catch (err) {
      setCopyFeedback('No se pudo copiar el link');
    }
  };

  // Calcular resumen de movimientos
  const resumen = movements.reduce(
    (acc, mov) => {
      const amount = Number(mov.transaction_amount || 0);
      acc.total += amount;
      acc.count += 1;
      if (mov.status === 'approved') {
        acc.approved += 1;
        acc.approvedAmount += amount;
      }
      if (mov.status === 'pending') {
        acc.pending += 1;
        acc.pendingAmount += amount;
      }
      if (mov.status === 'rejected') {
        acc.rejected += 1;
      }
      return acc;
    },
    { total: 0, count: 0, approved: 0, pending: 0, rejected: 0, approvedAmount: 0, pendingAmount: 0 }
  );

  const promedio = resumen.count > 0 ? resumen.total / resumen.count : 0;

  return (
    <section className="mp-page">
      <header className="mp-header">
        <div className="mp-title">
          <h1>
            <SiMercadopago className="mp-icon" />
            Mercado Pago
          </h1>
          <p className="mp-subtitle">Resumen de cuenta y movimientos</p>
        </div>
        <div className="mp-header-actions">
          <button className="btn-primary mp-generate-link-button" onClick={openPaymentModal}>
            <FiPlusCircle />
            Generar link de pago
          </button>
          <div className="mp-search-container">
            <input
              type="text"
              className="mp-search-input"
              placeholder="Buscar por ID de movimiento..."
              value={searchId}
              onChange={(e) => {
                setSearchId(e.target.value);
                setSearchError(null);
              }}
              onKeyPress={handleSearchKeyPress}
              disabled={searching}
            />
            <button
              className="btn-primary mp-search-button"
              onClick={handleSearch}
              disabled={searching || !searchId.trim()}
            >
              <FiSearch />
              {searching ? 'Buscando...' : 'Buscar'}
            </button>
          </div>
          <button
            className="btn-refresh"
            onClick={fetchData}
            disabled={loading}
          >
            <FiRefreshCw className={loading ? 'spinning' : ''} />
            Actualizar
          </button>
        </div>
      </header>

      {error && (
        <div className="error-message">
          <span>{error}</span>
          {(error.includes('HTTP2') || error.includes('conexión') || error.includes('timeout') || error.includes('red')) && (
            <div style={{ marginTop: '10px', fontSize: '0.9em', opacity: 0.9 }}>
              <p><strong>Sugerencias:</strong></p>
              <ul style={{ marginLeft: '20px', marginTop: '5px' }}>
                <li>Intenta con un rango de fechas más corto (por ejemplo, últimos 7 o 15 días)</li>
                <li>Verifica tu conexión a internet</li>
                <li>Espera unos momentos y vuelve a intentar</li>
                <li>Si el problema persiste, contacta al administrador del sistema</li>
              </ul>
            </div>
          )}
        </div>
      )}

      {searchError && (
        <div className="error-message">
          <span>{searchError}</span>
        </div>
      )}

      {isPaymentModalOpen && (
        <div className="mp-modal" onClick={closePaymentModal}>
          <div className="mp-modal-content mp-payment-modal" onClick={(e) => e.stopPropagation()}>
            <button
              className="mp-modal-close"
              onClick={closePaymentModal}
              aria-label="Cerrar"
            >
              <FiX />
            </button>
            <h2>Generar link de pago</h2>
            <form className="mp-payment-form" onSubmit={handleGenerateLink}>
              <label className="mp-form-field">
                Monto a cobrar
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  placeholder="Ej: 1500"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  required
                />
              </label>
              <label className="mp-form-field">
                Concepto o título del cobro
                <input
                  type="text"
                  placeholder="Ej: Servicio de consultoría"
                  value={paymentTitle}
                  onChange={(e) => setPaymentTitle(e.target.value)}
                  maxLength={256}
                />
              </label>
              <label className="mp-form-field">
                Cuotas a ofrecer
                <input
                  type="number"
                  min="1"
                  max="24"
                  step="1"
                  placeholder="Ej: 3"
                  value={paymentInstallments}
                  onChange={(e) => setPaymentInstallments(e.target.value)}
                  required
                />
              </label>
              {paymentError && <p className="mp-form-error">{paymentError}</p>}
              <div className="mp-form-actions">
                <button type="button" className="btn-refresh" onClick={closePaymentModal}>
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={generatingLink}
                >
                  {generatingLink ? 'Generando...' : 'Generar link'}
                </button>
              </div>
            </form>

            {generatedLink && (
              <div className="mp-payment-result">
                <div className="mp-payment-link">
                  <span>Link generado</span>
                  <a href={generatedLink} target="_blank" rel="noopener noreferrer">
                    {generatedLink}
                  </a>
                </div>
                <div className="mp-payment-actions">
                  <button className="btn-primary" onClick={handleCopyLink}>
                    <FiCopy />
                    Copiar link
                  </button>
                  <a
                    className="btn-refresh mp-open-link"
                    href={generatedLink}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <FiExternalLink />
                    Abrir link
                  </a>
                </div>
                {copyFeedback && <p className="mp-copy-feedback">{copyFeedback}</p>}
                <div className="mp-qr-container">
                  <p>Escaneá el QR para abrir el link en tu celular</p>
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
                      generatedLink
                    )}`}
                    alt="QR de link de pago"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Información de la cuenta */}
      {accountInfo && (
        <div className="mp-account-card">
          <div>
            <span>ID de cuenta</span>
            <strong>{accountInfo.id || '--'}</strong>
          </div>
          <div>
            <span>Nickname</span>
            <strong>{accountInfo.nickname || '--'}</strong>
          </div>
          <div>
            <span>Email</span>
            <strong>{accountInfo.email || '--'}</strong>
          </div>
          {balance && (
            <>
              <div>
                <span>Balance disponible</span>
                <strong>{formatCurrency(balance.available_balance || 0)}</strong>
              </div>
              <div>
                <span>Balance pendiente</span>
                <strong>{formatCurrency(balance.pending_balance || 0)}</strong>
              </div>
            </>
          )}
        </div>
      )}

      {/* Resumen de movimientos */}
      <div className="mp-stats-grid">
        <article className="mp-card">
          <span>Total movimientos</span>
          <strong>{resumen.count}</strong>
          <small>Todos los registros</small>
        </article>
        <article className="mp-card">
          <span>Monto total</span>
          <strong>{formatCurrency(resumen.total)}</strong>
          <small>Suma de todos los movimientos</small>
        </article>
        <article className="mp-card">
          <span>Monto promedio</span>
          <strong>{formatCurrency(promedio)}</strong>
          <small>Ticket promedio</small>
        </article>
        <article className="mp-card">
            <span>Aprobados</span>
            <strong>{resumen.approved}</strong>
          <small>{formatCurrency(resumen.approvedAmount)}</small>
        </article>
        <article className="mp-card mp-card-pending">
            <span>Pendientes</span>
            <strong>{resumen.pending}</strong>
          <small>{formatCurrency(resumen.pendingAmount)}</small>
        </article>
        <article className="mp-card">
          <span>Rechazados</span>
          <strong>{resumen.rejected}</strong>
          <small>Movimientos rechazados</small>
        </article>
      </div>

      {/* Toggle para mostrar movimientos de POS y Point */}
      <div className="mp-view-toggle">
        <button
          className={`mp-toggle-button ${!showPOSMovements && !showPointDevices ? 'active' : ''}`}
          onClick={() => {
            setShowPOSMovements(false);
            setShowPointDevices(false);
          }}
        >
          Movimientos Online
        </button>
        <button
          className={`mp-toggle-button ${showPOSMovements && !showPointDevices ? 'active' : ''}`}
          onClick={() => {
            setShowPOSMovements(true);
            setShowPointDevices(false);
          }}
        >
          Movimientos POS
        </button>
        <button
          className={`mp-toggle-button ${showPointDevices ? 'active' : ''}`}
          onClick={() => {
            setShowPOSMovements(false);
            setShowPointDevices(true);
          }}
        >
          Dispositivos Point
        </button>
      </div>

      {/* Tabla de movimientos o dispositivos Point */}
      <section className="mp-table-card">
        <div className="mp-card-header">
          <div>
            <h2>
              {showPointDevices ? 'Dispositivos Point Físicos' : 
               showPOSMovements ? 'Movimientos de POS' : 
               'Todos los movimientos'}
            </h2>
            {!showPOSMovements && dateRange && (
              <p className="mp-date-range">
                Desde {formatDateShort(dateRange.from)} hasta {formatDateShort(dateRange.to)}
              </p>
            )}
            {showPOSMovements && posList.length > 0 && (
              <p className="mp-date-range">
                {posList.length} POS configurado{posList.length !== 1 ? 's' : ''}
              </p>
            )}
            {showPointDevices && pointDevices.length > 0 && (
              <p className="mp-date-range">
                {pointDevices.length} dispositivo{pointDevices.length !== 1 ? 's' : ''} Point encontrado{pointDevices.length !== 1 ? 's' : ''}
              </p>
            )}
          </div>
          <div className="mp-header-info">
            <span>
              {showPointDevices ? pointDevices.length : 
               showPOSMovements ? posMovements.length : 
               movements.length} registros
            </span>
            {!showPOSMovements && movements.length >= 2000 && (
              <small className="mp-limit-warning">
                Límite de 2,000 registros alcanzado. Considera usar un rango de fechas más específico.
              </small>
            )}
          </div>
        </div>
        {(loading || (showPOSMovements && loadingPOS) || (showPointDevices && loadingPointDevices)) ? (
          <div className="loading">
            <p>{showPointDevices ? 'Cargando dispositivos Point...' : 'Cargando movimientos...'}</p>
          </div>
        ) : showPointDevices ? (
          pointDevices.length === 0 ? (
            <div className="mp-empty">
              <p>No se encontraron dispositivos Point físicos.</p>
              <div className="mp-empty-info">
                <p><strong>No tienes dispositivos Point registrados.</strong></p>
                <p>Para registrar tus dispositivos Point:</p>
                <ol>
                  <li>Enciende tu dispositivo Point y conéctalo a Wi-Fi</li>
                  <li>Abre la app de MercadoPago en tu celular</li>
                  <li>Escanea el código QR que aparece en la pantalla del dispositivo</li>
                  <li>Esto vinculará el dispositivo a tu cuenta</li>
                </ol>
              </div>
            </div>
          ) : (
            <div className="mp-table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Nombre</th>
                    <th>Estado</th>
                    <th>Modo Operación</th>
                    <th>Store ID</th>
                  </tr>
                </thead>
                <tbody>
                  {pointDevices.map((device) => (
                    <tr
                      key={device.id}
                      onClick={() => handleMovementClick(device)}
                      className="mp-row-clickable"
                    >
                      <td data-label="ID">#{device.id || '--'}</td>
                      <td data-label="Nombre">{device.name || device.device_name || '--'}</td>
                      <td data-label="Estado">
                        <span className={getStatusBadge(device.status || device.state || 'active')}>
                          {device.status || device.state || 'activo'}
                        </span>
                      </td>
                      <td data-label="Modo">{device.operating_mode || '--'}</td>
                      <td data-label="Store ID">{device.store_id || '--'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : showPOSMovements ? (
          posMovements.length === 0 ? (
            <div className="mp-empty">
              <p>No hay movimientos de POS registrados.</p>
              {posList.length === 0 && (
                <div className="mp-empty-info">
                  <p><strong>No tienes POS configurados.</strong></p>
                  <p>Para crear un POS:</p>
                  <ol>
                    <li>Ve a tu cuenta de MercadoPago en <a href="https://www.mercadopago.com.ar" target="_blank" rel="noopener noreferrer">mercadopago.com.ar</a></li>
                    <li>Ingresa a la sección de "Puntos de venta" o "QR"</li>
                    <li>Crea una tienda (store) y luego asocia un POS a ella</li>
                    <li>También puedes usar la app de MercadoPago en tu celular para crear POS</li>
                  </ol>
                  <p className="mp-note">Los POS se crean desde la plataforma de MercadoPago, no desde esta aplicación.</p>
                </div>
              )}
            </div>
          ) : (
            <div className="mp-table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>POS</th>
                    <th>Estado</th>
                    <th>Monto</th>
                    <th>Fecha</th>
                  </tr>
                </thead>
                <tbody>
                  {posMovements.map((mov) => (
                    <tr
                      key={mov.id || `${mov.pos_id}-${mov.external_reference}`}
                      onClick={() => handleMovementClick(mov)}
                      className="mp-row-clickable"
                    >
                      <td data-label="ID">#{mov.id || mov.external_reference || '--'}</td>
                      <td data-label="POS">{mov.pos_name || mov.pos_external_id || '--'}</td>
                      <td data-label="Estado">
                        <span className={getStatusBadge(mov.status || mov.state)}>
                          {mov.status || mov.state || 'desconocido'}
                        </span>
                      </td>
                      <td data-label="Monto">{formatCurrency(mov.total_amount || mov.amount || 0)}</td>
                      <td data-label="Fecha">{formatDate(mov.date_created || mov.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : movements.length === 0 ? (
          <div className="mp-empty">
            <p>No hay movimientos registrados.</p>
          </div>
        ) : (
          <div className="mp-table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Estado</th>
                  <th>Método de pago</th>
                  <th>Cliente</th>
                  <th>Monto</th>
                  <th>Fecha</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((mov) => (
                  <tr
                    key={mov.id}
                    onClick={() => handleMovementClick(mov)}
                    className="mp-row-clickable"
                  >
                    <td data-label="ID">#{mov.id}</td>
                    <td data-label="Estado">
                      <span className={getStatusBadge(mov.status)}>
                        {mov.status || 'desconocido'}
                      </span>
                    </td>
                    <td data-label="Método">{formatPaymentMethod(mov)}</td>
                    <td data-label="Cliente">
                      {getPayerEmail(mov.payer) || getPayerName(mov.payer) || '--'}
                    </td>
                    <td data-label="Monto">{formatCurrency(mov.transaction_amount)}</td>
                    <td data-label="Fecha">{formatDate(mov.date_last_updated || mov.date_created)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal de detalle */}
      {isModalOpen && selectedMovement && (
        <div className="mp-modal" onClick={closeModal}>
          <div className="mp-modal-content" onClick={(e) => e.stopPropagation()}>
            <button
              className="mp-modal-close"
              onClick={closeModal}
              aria-label="Cerrar"
            >
              <FiX />
            </button>
            <h2>Detalle del movimiento</h2>

            <div className="mp-detail-content">
              <div className="mp-detail-section">
                <p className="mp-detail-section-title">Información general</p>
                <div className="mp-detail-row">
                  <span>ID de pago</span>
                  <strong>#{selectedMovement.id}</strong>
                </div>
                <div className="mp-detail-row">
                  <span>Monto</span>
                  <strong>{formatCurrency(selectedMovement.transaction_amount)}</strong>
                </div>
                <div className="mp-detail-row">
                  <span>Estado</span>
                  <span className={getStatusBadge(selectedMovement.status)}>
                    {selectedMovement.status || 'desconocido'}
                  </span>
                </div>
                <div className="mp-detail-row">
                  <span>Fecha de creación</span>
                  <strong>{formatDate(selectedMovement.date_created)}</strong>
                </div>
                <div className="mp-detail-row">
                  <span>Última actualización</span>
                  <strong>{formatDate(selectedMovement.date_last_updated)}</strong>
                </div>
                <div className="mp-detail-row">
                  <span>Tipo de operación</span>
                  <strong>{selectedMovement.operation_type || '--'}</strong>
                </div>
                {selectedMovement.external_reference && (
                  <div className="mp-detail-row">
                    <span>Referencia externa</span>
                    <strong>{selectedMovement.external_reference}</strong>
                  </div>
                )}
                {selectedMovement.description && (
                  <div className="mp-detail-note">
                    <span>Descripción</span>
                    <p>{selectedMovement.description}</p>
                  </div>
                )}
              </div>

              <div className="mp-detail-section">
                <p className="mp-detail-section-title">Medio de pago</p>
                <div className="mp-detail-row">
                  <span>Método</span>
                  <strong>{formatPaymentMethod(selectedMovement)}</strong>
                </div>
                {selectedMovement.installments > 1 && (
                  <div className="mp-detail-row">
                    <span>Cuotas</span>
                    <strong>{selectedMovement.installments} cuotas</strong>
                  </div>
                )}
                {selectedMovement.transaction_details?.net_received_amount && (
                  <div className="mp-detail-row">
                    <span>Monto acreditado</span>
                    <strong>
                      {formatCurrency(selectedMovement.transaction_details.net_received_amount)}
                    </strong>
                  </div>
                )}
              </div>

              <div className="mp-detail-section">
                <p className="mp-detail-section-title">Datos del pagador</p>
                <div className="mp-detail-row">
                  <span>Nombre</span>
                  <strong>{getPayerName(selectedMovement.payer)}</strong>
                </div>
                <div className="mp-detail-row">
                  <span>Email</span>
                  <strong>{getPayerEmail(selectedMovement.payer)}</strong>
                </div>
              </div>

              {selectedMovement.ticket_url && (
                <div className="mp-detail-actions">
                  <a
                    href={selectedMovement.ticket_url}
                    className="btn-primary"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <FiExternalLink />
                    Ver en Mercado Pago
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

