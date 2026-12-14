import React, { useState, useEffect } from 'react';
import axios from 'axios';
import ConfirmDialog from '../components/ConfirmDialog';
import RowActions from '../components/RowActions';

function Customers() {
  const [customers, setCustomers] = useState([]);
  const [formData, setFormData] = useState({ name: '', area: '', street: '', city: '', credit_limit: '', phone: '', referred_by: '' });
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const fetchCustomers = () => {
    axios.get('/api/customers')
      .then(res => setCustomers(res.data))
      .catch(err => console.error(err));
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        await axios.put(`/api/customers/${editingId}`, formData);
        setMessage({ type: 'success', text: 'Customer updated successfully!' });
      } else {
        await axios.post('/api/customers', formData);
        setMessage({ type: 'success', text: 'Customer added successfully!' });
      }
      setEditingId(null);
      setFormData({ name: '', area: '', street: '', city: '', credit_limit: '', phone: '', referred_by: '' });
      fetchCustomers();
    } catch (err) {
      setMessage({ type: 'danger', text: err.response?.data?.error || 'Error saving customer' });
    }
  };

  const startEdit = (customer) => {
    setEditingId(customer.customer_id);
    setFormData({
      name: customer.name || '',
      area: customer.area || '',
      street: customer.street || '',
      city: customer.city || '',
      credit_limit: customer.credit_limit || 0,
      phone: customer.phones || '',
      referred_by: customer.referred_by || ''
    });
  };

  const deleteCustomer = async (customer) => {
    setDeleteTarget(customer);
  };

  const confirmDeleteCustomer = async () => {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    try {
      await axios.delete(`/api/customers/${deleteTarget.customer_id}`);
      setMessage({ type: 'success', text: 'Customer deleted successfully!' });
      setDeleteTarget(null);
      fetchCustomers();
    } catch (err) {
      setMessage({ type: 'danger', text: err.response?.data?.error || 'Error deleting customer' });
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div>
      <h2>Customers</h2>
      {message && <div className={`alert alert-${message.type}`}>{message.text}</div>}
      <div className="card mb-4">
        <div className="card-body">
          <h5 className="card-title">{editingId ? 'Update Customer' : 'Add New Customer'}</h5>
          <form onSubmit={handleSubmit} className="row g-3">
            <div className="col-md-3">
              <input className="form-control" placeholder="Name" required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
            </div>
            <div className="col-md-2">
              <input className="form-control" placeholder="Area" value={formData.area} onChange={e => setFormData({...formData, area: e.target.value})} />
            </div>
            <div className="col-md-2">
              <input className="form-control" placeholder="Street" value={formData.street} onChange={e => setFormData({...formData, street: e.target.value})} />
            </div>
            <div className="col-md-2">
              <input className="form-control" placeholder="City" value={formData.city} onChange={e => setFormData({...formData, city: e.target.value})} />
            </div>
            <div className="col-md-2">
              <input type="number" min="0" step="0.01" className="form-control" placeholder="Credit Limit" value={formData.credit_limit} onChange={e => setFormData({...formData, credit_limit: e.target.value})} />
            </div>
            <div className="col-md-3">
              <input className="form-control" placeholder="Phone (comma-separated)" title="Separate multiple phone numbers with commas" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} />
            </div>
            <div className="col-md-3">
              <select
                className="form-select"
                value={formData.referred_by || ''}
                onChange={e => setFormData({...formData, referred_by: e.target.value})}
              >
                <option value="">Referred By (optional)</option>
                {customers
                  .filter(c => c.customer_id !== editingId)
                  .map(c => (
                    <option key={c.customer_id} value={c.customer_id}>{c.name}</option>
                  ))}
              </select>
            </div>
            <div className="col-md-2">
              <button type="submit" className={`btn w-100 ${editingId ? 'btn-success' : 'btn-primary'}`}>{editingId ? 'Save' : 'Add'}</button>
            </div>
          </form>
        </div>
      </div>
      {customers.length > 0 && (
        <div className="table-responsive mt-2">
          <table className="table table-striped table-bordered">
            <thead className="table-dark">
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Area</th>
                <th>Street</th>
                <th>City</th>
                <th>Credit Limit</th>
                <th>Phones</th>
                <th>Referred By</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {customers.map(c => (
                <tr key={c.customer_id}>
                  <td>{c.customer_id}</td>
                  <td>{c.name}</td>
                  <td>{c.area}</td>
                  <td>{c.street}</td>
                  <td>{c.city}</td>
                  <td>{c.credit_limit}</td>
                  <td>{c.phones}</td>
                  <td>{c.referred_by_name || '—'}</td>
                  <td><RowActions onEdit={() => startEdit(c)} onDelete={() => deleteCustomer(c)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        message={deleteTarget ? `Are you sure you want to delete "${deleteTarget.name}"?` : ''}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteCustomer}
        busy={deleteBusy}
      />
    </div>
  );
}

export default Customers;