import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { sucursalService } from '../../services/sucursalService.js';
import { ROUTES } from '../../utils/constants.js';

const initialForm = {
  nombre: '',
  direccion: '',
};

export default function SucursalesCreatePage() {
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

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
      await sucursalService.create({
        nombre: form.nombre.trim(),
        direccion: form.direccion.trim() || null,
      });
      window.alert('Sucursal creada correctamente');
      navigate(ROUTES.SUCURSALES);
    } catch (error) {
      window.alert(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="crud-page">
      <header className="crud-header">
        <div>
          <h1>Nueva sucursal</h1>
          <p>Creá una sucursal para asignar personal y operaciones.</p>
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
            placeholder="Domicilio, localidad..."
          />
        </label>

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Guardando...' : 'Crear sucursal'}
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

