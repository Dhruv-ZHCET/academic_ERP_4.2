import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { ApiError, request } from '../api/client';
import type { Department, Employee } from '../api/types';

interface Props {
  employee: Employee | null;
  departments: Department[];
  onClose: () => void;
  onSaved: () => void;
}

interface FormValues {
  employeeId: string;
  firstName: string;
  lastName: string;
  email: string;
  title: string;
  departmentId: string;
}

const NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

export function EmployeeFormModal({ employee, departments, onClose, onSaved }: Props) {
  const editing = Boolean(employee);
  const [values, setValues] = useState<FormValues>({
    employeeId: employee?.employeeId || '',
    firstName: employee?.firstName || '',
    lastName: employee?.lastName || '',
    email: employee?.email || '',
    title: employee?.title || '',
    departmentId: employee ? String(employee.departmentId) : '',
  });
  const [photo, setPhoto] = useState<File | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!photo) {
      setPhotoPreview(null);
      return;
    }
    const preview = URL.createObjectURL(photo);
    setPhotoPreview(preview);
    return () => URL.revokeObjectURL(preview);
  }, [photo]);

  const currentDepartment = departments.find((department) => department.id === Number(values.departmentId));
  const availableDepartments = useMemo(() => departments.filter((department) =>
    department.availableSlots > 0 || (editing && department.id === employee?.departmentId)),
  [departments, editing, employee?.departmentId]);

  function update<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: '' }));
    setGeneralError('');
  }

  function validate(): boolean {
    const next: Record<string, string> = {};
    const firstName = values.firstName.trim();
    const lastName = values.lastName.trim();
    const email = values.email.trim();
    const title = values.title.trim();

    if (!firstName) next.firstName = 'First name is required.';
    else if (firstName.length > 60 || !NAME_PATTERN.test(firstName)) next.firstName = 'Use letters, spaces, apostrophes, dots or hyphens (max 60).';
    if (!lastName) next.lastName = 'Last name is required.';
    else if (lastName.length > 60 || !NAME_PATTERN.test(lastName)) next.lastName = 'Use letters, spaces, apostrophes, dots or hyphens (max 60).';
    if (!email) next.email = 'Email is required.';
    else if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) next.email = 'Enter a valid email address.';
    if (!title) next.title = 'Job title is required.';
    else if (title.length > 100) next.title = 'Job title must be at most 100 characters.';
    if (!values.departmentId || !Number.isInteger(Number(values.departmentId)) || Number(values.departmentId) <= 0) {
      next.departmentId = 'Select a department.';
    } else {
      const selected = departments.find((department) => department.id === Number(values.departmentId));
      if (!selected) next.departmentId = 'Selected department does not exist.';
      else if (!editing && selected.availableSlots <= 0) next.departmentId = 'This department is at full capacity.';
      else if (editing && selected.availableSlots <= 0 && selected.id !== employee?.departmentId) {
        next.departmentId = 'This department is at full capacity.';
      }
    }
    if (editing && !/^EMP-[0-9]{6,}$/.test(values.employeeId.trim())) {
      next.employeeId = 'Use the format EMP-000001.';
    }
    if (!editing && !photo) next.photo = 'A photograph is required for a new employee.';
    if (photo) {
      if (!['image/jpeg', 'image/png'].includes(photo.type)) next.photo = 'Upload a JPEG or PNG image.';
      else if (photo.size > MAX_PHOTO_BYTES) next.photo = 'Photograph must be 5 MB or smaller.';
      else if (photo.size === 0) next.photo = 'The selected file is empty.';
    }
    if (photo && removePhoto) next.photo = 'Choose a replacement photograph or remove the existing one, not both.';

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validate()) return;
    setSaving(true);
    setGeneralError('');
    const body = new FormData();
    body.append('firstName', values.firstName.trim());
    body.append('lastName', values.lastName.trim());
    body.append('email', values.email.trim());
    body.append('title', values.title.trim());
    body.append('departmentId', values.departmentId);
    body.append('removePhoto', String(removePhoto));
    if (editing) body.append('employeeId', values.employeeId.trim());
    if (photo) body.append('photo', photo);

    try {
      await request<Employee>(editing
        ? `/api/employees/${encodeURIComponent(employee!.employeeId)}`
        : '/api/employees', {
          method: editing ? 'PUT' : 'POST',
          body,
        });
      onSaved();
    } catch (error) {
      if (error instanceof ApiError) {
        setErrors((current) => ({ ...current, ...error.fieldErrors }));
        setGeneralError(error.message);
      } else {
        setGeneralError('Could not save employee. Please try again.');
      }
    } finally {
      setSaving(false);
    }
  }

  const displayPhoto = photoPreview || (!removePhoto ? employee?.photographPath : null);

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !saving) onClose();
    }}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="employee-form-title">
        <div className="modal-header">
          <div>
            <span className="eyebrow">HUMAN RESOURCES</span>
            <h2 id="employee-form-title">{editing ? 'Edit employee' : 'Register employee'}</h2>
            <p className="muted">{editing ? 'Update the employee record and save your changes.' : 'Add a new employee to an existing department.'}</p>
          </div>
          <button type="button" className="icon-button" onClick={onClose} disabled={saving} aria-label="Close">×</button>
        </div>

        <form className="employee-form" onSubmit={submit} noValidate>
          {generalError && <div className="form-alert" role="alert">{generalError}</div>}
          <div className="form-grid">
            {editing && <div className="field full-width">
              <label htmlFor="employeeId">Employee ID <span className="required">*</span></label>
              <input id="employeeId" value={values.employeeId} onChange={(event) => update('employeeId', event.target.value)} />
              {errors.employeeId && <small className="field-error">{errors.employeeId}</small>}
            </div>}
            {!editing && <div className="generated-id full-width"><span className="generated-id-icon">#</span><div><strong>Employee ID is generated automatically</strong><small>The server assigns the next unique EMP number after validation.</small></div></div>}

            <div className="field">
              <label htmlFor="firstName">First name <span className="required">*</span></label>
              <input id="firstName" value={values.firstName} maxLength={60} onChange={(event) => update('firstName', event.target.value)} placeholder="e.g. Aditi" />
              {errors.firstName && <small className="field-error">{errors.firstName}</small>}
            </div>
            <div className="field">
              <label htmlFor="lastName">Last name <span className="required">*</span></label>
              <input id="lastName" value={values.lastName} maxLength={60} onChange={(event) => update('lastName', event.target.value)} placeholder="e.g. Sharma" />
              {errors.lastName && <small className="field-error">{errors.lastName}</small>}
            </div>
            <div className="field full-width">
              <label htmlFor="email">Email address <span className="required">*</span></label>
              <input id="email" type="email" value={values.email} maxLength={254} onChange={(event) => update('email', event.target.value)} placeholder="employee@university.edu" />
              {errors.email && <small className="field-error">{errors.email}</small>}
            </div>
            <div className="field full-width">
              <label htmlFor="title">Job title <span className="required">*</span></label>
              <input id="title" value={values.title} maxLength={100} onChange={(event) => update('title', event.target.value)} placeholder="e.g. Assistant Registrar" />
              {errors.title && <small className="field-error">{errors.title}</small>}
            </div>
            <div className="field full-width">
              <label htmlFor="departmentId">Department <span className="required">*</span></label>
              <select id="departmentId" value={values.departmentId} onChange={(event) => update('departmentId', event.target.value)}>
                <option value="">Choose a department</option>
                {availableDepartments.map((department) => <option key={department.id} value={department.id}>
                  {department.name} · {department.availableSlots} slot{department.availableSlots === 1 ? '' : 's'} available
                </option>)}
              </select>
              {currentDepartment && <small className="field-hint">{currentDepartment.employeeCount} of {currentDepartment.capacity} positions occupied.</small>}
              {errors.departmentId && <small className="field-error">{errors.departmentId}</small>}
            </div>
            <div className="field full-width">
              <label htmlFor="photo">Photograph {!editing && <span className="required">*</span>}</label>
              <div className="photo-picker-row">
                <div className="photo-preview">
                  {displayPhoto ? <img src={displayPhoto.startsWith('/uploads/') ? `${(import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '')}${displayPhoto}` : displayPhoto} alt="Employee photograph preview" /> : <span>IMG</span>}
                </div>
                <div className="photo-picker-actions">
                  <input id="photo" type="file" accept="image/jpeg,image/png" onChange={(event) => {
                    setPhoto(event.target.files?.[0] || null);
                    setRemovePhoto(false);
                    setErrors((current) => ({ ...current, photo: '' }));
                  }} />
                  <small>JPEG or PNG · Maximum 5 MB · Stored as a file, not a database BLOB.</small>
                  {editing && employee?.photographPath && !photo && <label className="remove-photo-check">
                    <input type="checkbox" checked={removePhoto} onChange={(event) => setRemovePhoto(event.target.checked)} /> Remove current photograph
                  </label>}
                </div>
              </div>
              {errors.photo && <small className="field-error">{errors.photo}</small>}
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="button button-secondary" onClick={onClose} disabled={saving}>Cancel</button>
            <button type="submit" className="button button-primary" disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Create employee'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
