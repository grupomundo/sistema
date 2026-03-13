import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { sucursalService } from '../../../services/sucursalService.js';
import { ROUTES } from '../../../utils/constants.js';

const initialForm = {
  nombre: '',
  direccion: '',
};

export default function SucursalEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const loadSucursal = async () => {
      setLoading(true);
      try {
        const sucursal = await sucursalService.getById(id);
        if (!sucursal) {
          window.alert('Sucursal no encontrada');
          navigate(ROUTES.SUCURSALES);
          return;
        }
        setForm({
          nombre: sucursal.nombre ?? '',
          direccion: sucursal.direccion ?? '',
        });
      } catch (error) {
        window.alert(error.message);
        navigate(ROUTES.SUCURSALES);
      } finally {
        setLoading(false);
      }
    };
    loadSucursal();
  }, [id, navigate]);

  const validate = () => {
    const nextErrors = {};
    if (!form.nombre.trim()) nextErrors.nombre = 'El nombre es obligatorio';
    return nextErrors;
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const validation = validate();
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    setSubmitting(true);
    try {
      await sucursalService.update(id, {
        nombre: form.nombre.trim(),
        direccion: form.direccion.trim() || null,
      });
      window.alert('Sucursal actualizada');
      navigate(ROUTES.SUCURSALES);
    } catch (error) {
      window.alert(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="loader">Cargando sucursal...</div>;
  }

  return (
    <section className="crud-page">
      <header className="crud-header">
        <div>
          <h1>Editar sucursal</h1>
          <p>Actualizá la información de la sucursal seleccionada.</p>
        </div>
      </header>

      <form className="crud-form" onSubmit={handleSubmit}>
        <label>
          Nombre
          <input type="text" name="nombre" value={form.nombre} onChange={handleChange} required />
          {errors.nombre && <span className="error-message">{errors.nombre}</span>}
        </label>

        <label>
          Dirección
          <textarea
            name="direccion"
            value={form.direccion}
            onChange={handleChange}
            rows={3}
            placeholder="Actualizar domicilio, referencias..."
          />
        </label>

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Guardando...' : 'Guardar cambios'}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => navigate(ROUTES.SUCURSALES)}
          >
            Cancelar
          </button>
        </div>
      </form>
    </section>
  );
}

