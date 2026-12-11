import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import { updateProduct, toggleProductActive } from '../api';
import { getProductsFiltered, getPriceHistory } from '../utils/productsApi';
import { fmtDateTime } from '../utils/dates';
import { useAuth } from '../context/AuthContext';

const ORG_ID = 1;
const money = (v) => `$${Number(v || 0).toFixed(2)}`;

export default function ProductsPage() {
  const { user } = useAuth();
  const [data, setData] = useState({ products: [], total: 0, page: 1, totalPages: 1 });
  const [filters, setFilters] = useState({ q: '', status: 'all', price: 'with' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState(null); // { product, rows, loading, error }

  const load = async (page = 1, f = filters) => {
    setLoading(true);
    setError('');
    try {
      const res = await getProductsFiltered(ORG_ID, { page, limit: 20, ...f });
      setData(res);
    } catch (e) {
      setError(e.message || 'No se pudieron cargar los productos');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Los selects aplican al instante; el texto de búsqueda con Enter o botón
  const changeFilter = (key, value) => {
    const next = { ...filters, [key]: value };
    setFilters(next);
    if (key !== 'q') load(1, next);
  };

  const openEdit = (p) => {
    setEditing({
      id: p.id,
      name: p.name,
      description: p.description || '',
      category: p.category || '',
      unit_type: p.unit_type || 'pieza',
      pieces_per_box: p.pieces_per_box || 1,
      stock_alert_limit: p.stock_alert_limit || 5,
      price_with_tax: p.price_with_tax || '',
      cost_no_tax: p.cost_no_tax || '',
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateProduct(editing.id, {
        name: editing.name,
        description: editing.description,
        category: editing.category,
        unit_type: editing.unit_type,
        pieces_per_box: Number(editing.pieces_per_box),
        stock_alert_limit: Number(editing.stock_alert_limit),
        org_id: ORG_ID,
        price_with_tax: editing.price_with_tax ? Number(editing.price_with_tax) : undefined,
        cost_no_tax: editing.cost_no_tax ? Number(editing.cost_no_tax) : undefined,
        user_id: user?.id,
      });
      setEditing(null);
      load(data.page);
    } catch (e) {
      alert(e.message || 'No se pudo guardar');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (p) => {
    try {
      await toggleProductActive(p.id, ORG_ID, !p.is_active);
      load(data.page);
    } catch (e) {
      alert(e.message || 'No se pudo cambiar el estado');
    }
  };

  const openHistory = async (p) => {
    setHistory({ product: p, rows: [], loading: true, error: '' });
    try {
      const rows = await getPriceHistory(p.id, ORG_ID);
      setHistory({ product: p, rows, loading: false, error: '' });
    } catch (e) {
      setHistory({ product: p, rows: [], loading: false, error: e.message || 'Error al cargar historial' });
    }
  };

  // Variación contra el precio anterior (las filas vienen de la más nueva a la más vieja)
  const variation = (rows, i) => {
    const prev = rows[i + 1];
    if (!prev) return null;
    const a = Number(rows[i].price_with_tax), b = Number(prev.price_with_tax);
    if (!b) return null;
    return ((a - b) / b) * 100;
  };

  return (
    <Layout>
      <h1 className="page-title">Productos — Tienda</h1>

      <div className="card" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          className="input"
          style={{ flex: '1 1 220px' }}
          placeholder="Buscar por nombre o SKU..."
          value={filters.q}
          onChange={(e) => changeFilter('q', e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && load(1, filters)}
        />
        <select className="input" style={{ width: 'auto' }} value={filters.status} onChange={(e) => changeFilter('status', e.target.value)}>
          <option value="all">Estatus: todos</option>
          <option value="active">Solo activos</option>
          <option value="inactive">Solo inactivos</option>
        </select>
        <select className="input" style={{ width: 'auto' }} value={filters.price} onChange={(e) => changeFilter('price', e.target.value)}>
          <option value="with">Con precio</option>
          <option value="without">Sin precio</option>
          <option value="all">Con y sin precio</option>
        </select>
        <button className="btn btn-primary" onClick={() => load(1, filters)}>Buscar</button>
      </div>

      <div className="card">
        {error && (
          <p style={{ color: '#c0392b', marginTop: 0 }}>
            ⚠️ {error} <button className="btn btn-outline btn-small" onClick={() => load(data.page)}>Reintentar</button>
          </p>
        )}
        {loading ? (
          <p>Cargando...</p>
        ) : (
          <>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 0 }}>
              {data.total} producto{data.total === 1 ? '' : 's'}
            </p>
            <div style={{ overflowX: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Nombre</th>
                    <th>Categoría</th>
                    <th>Precio (c/IVA)</th>
                    <th>Costo</th>
                    <th>Estado</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {data.products.map((p) => (
                    <tr key={p.id}>
                      <td>{p.sku}</td>
                      <td>{p.name}</td>
                      <td>{p.category || '—'}</td>
                      <td>
                        {Number(p.price_with_tax) > 0
                          ? money(p.price_with_tax)
                          : <span className="badge badge-red">Sin precio</span>}
                      </td>
                      <td>{money(p.cost_no_tax)}</td>
                      <td>
                        <span className={p.is_active ? 'badge badge-green' : 'badge badge-red'}>
                          {p.is_active ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                      <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button className="btn btn-outline btn-small" onClick={() => openHistory(p)}>📈 Historial</button>
                        <button className="btn btn-outline btn-small" onClick={() => openEdit(p)}>Editar</button>
                        <button className="btn btn-outline btn-small" onClick={() => handleToggle(p)}>
                          {p.is_active ? 'Desactivar' : 'Activar'}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {data.products.length === 0 && (
                    <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>Sin resultados con estos filtros</td></tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex-between" style={{ marginTop: 16 }}>
              <button className="btn btn-outline btn-small" disabled={data.page <= 1} onClick={() => load(data.page - 1)}>◀ Anterior</button>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Página {data.page} de {data.totalPages}</span>
              <button className="btn btn-outline btn-small" disabled={data.page >= data.totalPages} onClick={() => load(data.page + 1)}>Siguiente ▶</button>
            </div>
          </>
        )}
      </div>

      {history && (
        <div className="modal-overlay" onClick={() => setHistory(null)}>
          <div className="modal-box" style={{ maxWidth: 760, width: '95%' }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>Historial de precios</h3>
            <p style={{ marginTop: 0, color: 'var(--text-muted)' }}>{history.product.sku} — {history.product.name}</p>

            {history.loading && <p>Cargando...</p>}
            {history.error && <p style={{ color: '#c0392b' }}>⚠️ {history.error}</p>}
            {!history.loading && !history.error && history.rows.length === 0 && <p>Este producto no tiene precios capturados.</p>}

            {history.rows.length > 0 && (
              <div style={{ overflowX: 'auto', maxHeight: '60vh' }}>
                <table>
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Precio c/IVA</th>
                      <th>Cambio</th>
                      <th>Precio s/IVA</th>
                      <th>Costo</th>
                      <th>Utilidad</th>
                      <th>Capturó</th>
                      <th>Nota</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.rows.map((r, i) => {
                      const v = variation(history.rows, i);
                      return (
                        <tr key={r.id} style={i === 0 ? { fontWeight: 600 } : undefined}>
                          <td>{fmtDateTime(r.created_at)}{i === 0 && ' · vigente'}</td>
                          <td>{money(r.price_with_tax)}</td>
                          <td style={{ color: v == null ? undefined : v > 0 ? '#27ae60' : v < 0 ? '#c0392b' : undefined }}>
                            {v == null ? '—' : `${v > 0 ? '▲' : v < 0 ? '▼' : ''} ${Math.abs(v).toFixed(1)}%`}
                          </td>
                          <td>{money(r.price_no_tax)}</td>
                          <td>{money(r.cost_no_tax)}</td>
                          <td>{Number(r.profit_pct || 0).toFixed(1)}%</td>
                          <td>{r.user_name || '—'}</td>
                          <td>{r.notes || '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div style={{ marginTop: 16 }}>
              <button className="btn btn-outline" onClick={() => setHistory(null)}>Cerrar</button>
            </div>
          </div>
        </div>
      )}

      {editing && (
        <div className="modal-overlay" onClick={() => setEditing(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>Editar producto</h3>

            <div className="form-row">
              <label>Nombre</label>
              <input className="input" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Descripción</label>
              <input className="input" value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
            </div>
            <div className="form-row">
              <label>Categoría</label>
              <input className="input" value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })} />
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <div className="form-row" style={{ flex: 1 }}>
                <label>Precio con IVA</label>
                <input className="input" type="number" step="0.01" value={editing.price_with_tax} onChange={(e) => setEditing({ ...editing, price_with_tax: e.target.value })} />
              </div>
              <div className="form-row" style={{ flex: 1 }}>
                <label>Costo (sin IVA)</label>
                <input className="input" type="number" step="0.01" value={editing.cost_no_tax} onChange={(e) => setEditing({ ...editing, cost_no_tax: e.target.value })} />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <div className="form-row" style={{ flex: 1 }}>
                <label>Piezas por caja</label>
                <input className="input" type="number" value={editing.pieces_per_box} onChange={(e) => setEditing({ ...editing, pieces_per_box: e.target.value })} />
              </div>
              <div className="form-row" style={{ flex: 1 }}>
                <label>Alerta de stock mínimo</label>
                <input className="input" type="number" value={editing.stock_alert_limit} onChange={(e) => setEditing({ ...editing, stock_alert_limit: e.target.value })} />
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
              <button className="btn btn-green" style={{ flex: 1 }} disabled={saving} onClick={handleSave}>
                {saving ? 'Guardando...' : '✓ Guardar cambios'}
              </button>
              <button className="btn btn-outline" onClick={() => setEditing(null)}>Cancelar</button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}