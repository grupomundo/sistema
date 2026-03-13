import { useEffect, useState } from 'react';
import { FiPackage, FiDollarSign, FiTrendingUp, FiClock, FiBarChart2 } from 'react-icons/fi';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { stockService } from '../services/stockService';
import ventasService from '../services/ventasService';
import productosService from '../services/productosService';
import { useSocket } from '../hooks/useSocket';
import { useAuth } from '../contexts/AuthContext';
import './Dashboard.css';

export default function Dashboard() {
  const { sucursalId } = useAuth();
  const [stats, setStats] = useState({
    stockTotal: 0,
    ventasHoy: 0,
    productos: 0,
  });
  const [ventasData, setVentasData] = useState([]);
  const [movimientos, setMovimientos] = useState([]);
  const [loading, setLoading] = useState(true);
  const { connected, socket } = useSocket();

  useEffect(() => {
    if (sucursalId) {
      loadStats();
      loadVentasData();
      loadMovimientos();
    }
  }, [sucursalId]);

  useEffect(() => {
    if (socket && sucursalId) {
      socket.on('venta:created', () => {
        loadStats();
        loadVentasData();
      });

      socket.on('stock:movimiento', () => {
        loadStats();
        loadMovimientos();
      });

      return () => {
        socket.off('venta:created');
        socket.off('stock:movimiento');
      };
    }
  }, [socket, sucursalId]);

  const loadStats = async () => {
    if (!sucursalId) {
      setLoading(false);
      return;
    }

    try {
      const [stock, ventas, productos] = await Promise.all([
        stockService.getStockBySucursal(sucursalId).catch(() => []),
        ventasService.getBySucursal(sucursalId).catch(() => []),
        productosService.getAll().catch(() => []),
      ]);

      // Calcular stock total sumando cantidades
      const stockTotal = Array.isArray(stock)
        ? stock.reduce((sum, item) => sum + (item.cantidad || 0), 0)
        : 0;

      // Ventas de hoy
      const hoy = new Date();
      hoy.setHours(0, 0, 0, 0);
      const ventasHoy = Array.isArray(ventas)
        ? ventas.filter((v) => {
            const fechaVenta = new Date(v.fecha || v.createdAt);
            fechaVenta.setHours(0, 0, 0, 0);
            return fechaVenta.getTime() === hoy.getTime();
          }).length
        : 0;

      setStats({
        stockTotal,
        ventasHoy,
        productos: Array.isArray(productos) ? productos.length : 0,
      });
    } catch (error) {
      console.error('Error al cargar estadísticas:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadVentasData = async () => {
    if (!sucursalId) return;

    try {
      const ventas = await ventasService.getBySucursal(sucursalId).catch(() => []);
      
      if (!Array.isArray(ventas)) return;

      // Agrupar ventas por día (últimos 7 días)
      const ultimos7Dias = [];
      for (let i = 6; i >= 0; i--) {
        const fecha = new Date();
        fecha.setDate(fecha.getDate() - i);
        fecha.setHours(0, 0, 0, 0);
        
        const ventasDelDia = ventas.filter((v) => {
          const fechaVenta = new Date(v.fecha || v.createdAt);
          fechaVenta.setHours(0, 0, 0, 0);
          return fechaVenta.getTime() === fecha.getTime();
        });

        const totalVentas = ventasDelDia.reduce((sum, v) => sum + (v.total || 0), 0);

        ultimos7Dias.push({
          fecha: fecha.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric' }),
          ventas: ventasDelDia.length,
          total: totalVentas,
        });
      }

      setVentasData(ultimos7Dias);
    } catch (error) {
      console.error('Error al cargar datos de ventas:', error);
    }
  };

  const loadMovimientos = async () => {
    if (!sucursalId) return;

    try {
      const movimientosData = await stockService.getMovimientos().catch(() => []);
      
      if (Array.isArray(movimientosData)) {
        // Filtrar movimientos por sucursal
        const movimientosFiltrados = movimientosData.filter((mov) => {
          const movSucursalId = mov.id_sucursal ?? mov.sucursal?.id_sucursal ?? mov.sucursal;
          return movSucursalId === sucursalId;
        });

        // Ordenar por fecha más reciente y tomar los últimos 10
        const movimientosOrdenados = movimientosFiltrados
          .sort((a, b) => {
            const fechaA = new Date(a.fecha || a.createdAt);
            const fechaB = new Date(b.fecha || b.createdAt);
            return fechaB - fechaA;
          })
          .slice(0, 10);
        
        setMovimientos(movimientosOrdenados);
      }
    } catch (error) {
      console.error('Error al cargar movimientos:', error);
    }
  };

  const statCards = [
    {
      title: 'Stock Total',
      value: stats.stockTotal,
      icon: FiPackage,
      color: '#16426e',
    },
    {
      title: 'Ventas Hoy',
      value: stats.ventasHoy,
      icon: FiDollarSign,
      color: '#10b981',
    },
    {
      title: 'Productos',
      value: stats.productos,
      icon: FiTrendingUp,
      color: '#f59e0b',
    },
  ];

  return (
    <div className="dashboard">
      <div className="page-header">
        <div className="page-header-title">
          <h1>
            <FiBarChart2 className="page-icon" />
            Dashboard
          </h1>
          <p className="page-subtitle">Visualiza estadísticas y métricas del sistema</p>
        </div>
        <div className="header-actions">
          <div className={`connection-status ${connected ? 'connected' : 'disconnected'}`}>
            <span className="status-dot"></span>
            {connected ? 'Conectado' : 'Desconectado'}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="loading">Cargando estadísticas...</div>
      ) : (
        <>
          <div className="stats-grid">
            {statCards.map((card, index) => {
              const Icon = card.icon;
              return (
                <div key={index} className="stat-card">
                  <div className="stat-icon" style={{ backgroundColor: `${card.color}20`, color: card.color }}>
                    <Icon />
                  </div>
                  <div className="stat-content">
                    <h3>{card.title}</h3>
                    <p className="stat-value">{card.value.toLocaleString()}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Gráficos de Ventas */}
          <div className="charts-section">
            <div className="chart-card">
              <h2>Ventas de los Últimos 7 Días</h2>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={ventasData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="fecha" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="ventas" stroke="#16426e" name="Cantidad de Ventas" strokeWidth={2} />
                  <Line type="monotone" dataKey="total" stroke="#10b981" name="Total ($)" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="chart-card">
              <h2>Ventas por Día (Barras)</h2>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={ventasData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="fecha" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="ventas" fill="#16426e" name="Cantidad de Ventas" />
                  <Bar dataKey="total" fill="#10b981" name="Total ($)" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Resumen de Movimientos Recientes */}
          <div className="dashboard-section">
            <div className="section-header">
              <FiClock className="section-icon" />
              <h2>Movimientos Recientes</h2>
            </div>
            {movimientos.length === 0 ? (
              <p className="empty-state">No hay movimientos recientes</p>
            ) : (
              <div className="movimientos-list">
                {movimientos.map((movimiento, index) => (
                  <div key={index} className="movimiento-item">
                    <div className="movimiento-info">
                      <div className="movimiento-header">
                        <span className="movimiento-tipo">{movimiento.tipo || 'Movimiento'}</span>
                        <span className="movimiento-fecha">
                          {new Date(movimiento.fecha || movimiento.createdAt).toLocaleString('es-ES')}
                        </span>
                      </div>
                      <div className="movimiento-details">
                        {movimiento.producto && (
                          <span className="movimiento-producto">
                            <strong>Producto:</strong> {movimiento.producto.nombre || movimiento.producto}
                          </span>
                        )}
                        {movimiento.sucursal && (
                          <span className="movimiento-sucursal">
                            <strong>Sucursal:</strong> {movimiento.sucursal.nombre || movimiento.sucursal}
                          </span>
                        )}
                        {movimiento.cantidad !== undefined && (
                          <span className="movimiento-cantidad">
                            <strong>Cantidad:</strong> {movimiento.cantidad}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className={`movimiento-badge ${movimiento.tipo?.toLowerCase() || 'default'}`}>
                      {movimiento.tipo || 'Movimiento'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

