import { useState, useEffect } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import ConfirmDialog from '../components/ConfirmDialog';
import RowActions from '../components/RowActions';

function Orders() {
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [staff, setStaff] = useState([]);
  const [formData, setFormData] = useState({ 
    customer_id: '', 
    staff_id: '', 
    promised_date: '', 
    status: 'Placed' 
  });
  const [message, setMessage] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const fetchData = async () => {
    try {
      const ordersRes = await axios.get('/api/orders');
      setOrders(ordersRes.data);

      const dropdownsRes = await axios.get('/api/orders/dropdowns');
      setCustomers(dropdownsRes.data.customers);
      setStaff(dropdownsRes.data.staff);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post('/api/orders', formData);
      setMessage({ type: 'success', text: 'Order created successfully!' });
      setFormData({ customer_id: '', staff_id: '', promised_date: '', status: 'Placed' });
      fetchData();
    } catch (err) {
      setMessage({ type: 'danger', text: 'Error creating order' });
    }
  };

  const startEdit = (order) => {
    setEditingId(order.order_id);
    setFormData({
      customer_id: order.customer_id || '',
      staff_id: order.staff_id || '',
      promised_date: order.promised_date ? new Date(order.promised_date).toISOString().slice(0, 10) : '',
      status: order.status
    });
  };

  const saveOrder = async (e) => {
    e.preventDefault();
    try {
      await axios.put(`/api/orders/${editingId}`, formData);
      setMessage({ type: 'success', text: 'Order updated successfully!' });
      setEditingId(null);
      setFormData({ customer_id: '', staff_id: '', promised_date: '', status: 'Placed' });
      fetchData();
    } catch (err) {
      setMessage({ type: 'danger', text: err.response?.data?.error || 'Error updating order' });
    }
  };

  const deleteOrder = async (order) => {
    setDeleteTarget(order);
  };

  const confirmDeleteOrder = async () => {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    try {
      await axios.delete(`/api/orders/${deleteTarget.order_id}`);
      setMessage({ type: 'success', text: 'Order deleted successfully!' });
      setDeleteTarget(null);
      fetchData();
    } catch (err) {
      setMessage({ type: 'danger', text: err.response?.data?.error || 'Error deleting order' });
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div>
      <h2>Orders</h2>
      
      {message && <div className={`alert alert-${message.type}`}>{message.text}</div>}

      <div className="card mb-4">
        <div className="card-body">
          <h5 className="card-title">{editingId ? `Update Order #${editingId}` : 'Create New Order'}</h5>
          <form onSubmit={editingId ? saveOrder : handleSubmit} className="row g-3">
            <div className="col-md-3">
              <select className="form-select" required
                value={formData.customer_id} onChange={(e) => setFormData({...formData, customer_id: e.target.value})}>
                <option value="">Select Customer...</option>
                {customers.map(c => (
                  <option key={c.customer_id} value={c.customer_id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="col-md-3">
              <select className="form-select"
                value={formData.staff_id} onChange={(e) => setFormData({...formData, staff_id: e.target.value})}>
                <option value="">No staff assigned</option>
                {staff.map(s => (
                  <option key={s.staff_id} value={s.staff_id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div className="col-md-3">
              <input type="date" className="form-control" required
                value={formData.promised_date} onChange={(e) => setFormData({...formData, promised_date: e.target.value})} />
            </div>
            <div className="col-md-2">
              <select className="form-select" 
                value={formData.status} onChange={(e) => setFormData({...formData, status: e.target.value})}>
                <option value="Placed">Placed</option>
                <option value="Confirmed">Confirmed</option>
                <option value="Ready">Ready</option>
                <option value="Delivered">Delivered</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
            <div className="col-md-1">
              <button type="submit" className={`btn w-100 ${editingId ? 'btn-success' : 'btn-primary'}`}>{editingId ? 'Save' : 'Create'}</button>
            </div>
          </form>
        </div>
        <ConfirmDialog
          open={Boolean(deleteTarget)}
          message={deleteTarget ? `Are you sure you want to delete order #${deleteTarget.order_id}?` : ''}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={confirmDeleteOrder}
          busy={deleteBusy}
        />
      </div>

      {/* Custom Table with View Details Button */}
      <div className="table-responsive">
        <table className="table table-striped table-bordered">
          <thead className="table-dark">
            <tr>
              <th>Order ID</th>
              <th>Customer</th>
              <th>Status</th>
              <th>Date</th>
              <th>Action</th>
              <th>View Details</th>
            </tr>
          </thead>
          <tbody>
            {orders.map(o => (
              <tr key={o.order_id}>
                <td>{o.order_id}</td>
                <td>{o.customer_name}</td>
                <td>{o.status}</td>
                <td>{new Date(o.order_date).toLocaleDateString()}</td>
                <td>
                  <RowActions onEdit={() => startEdit(o)} onDelete={() => deleteOrder(o)} />
                </td>
                <td>
                  <Link to={`/orders/${o.order_id}`} className="btn btn-sm btn-info">View Details</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default Orders;