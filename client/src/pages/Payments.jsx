import React, { useState, useEffect } from 'react';
import axios from 'axios';
import ConfirmDialog from '../components/ConfirmDialog';
import RowActions from '../components/RowActions';
function Payments() {
  const [payments, setPayments] = useState([]);
  const [orders, setOrders] = useState([]);
  const [formData, setFormData] = useState({ order_id: '', amount: '', method: 'Cash' });
  const [message, setMessage] = useState(null);
  const [editingPayment, setEditingPayment] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const fetchData = async () => {
    try {
      const payRes = await axios.get('/api/payments');
      setPayments(payRes.data);

      const ordersRes = await axios.get('/api/orders');
      setOrders(ordersRes.data);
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
      await axios.post('/api/payments', formData);
      setMessage({ type: 'success', text: 'Payment recorded successfully!' });
      setFormData({ order_id: '', amount: '', method: 'Cash' });
      fetchData();
    } catch (err) {
      setMessage({ type: 'danger', text: 'Error recording payment' });
    }
  };

  const startEdit = (payment) => {
    setEditingPayment({ order_id: payment.order_id, payment_no: payment.payment_no });
    setFormData({ order_id: payment.order_id, amount: payment.amount, method: payment.method });
  };

  const savePayment = async (e) => {
    e.preventDefault();
    try {
      await axios.put(`/api/payments/${editingPayment.order_id}/${editingPayment.payment_no}`, {
        amount: formData.amount,
        method: formData.method
      });
      setMessage({ type: 'success', text: 'Payment updated successfully!' });
      setEditingPayment(null);
      setFormData({ order_id: '', amount: '', method: 'Cash' });
      fetchData();
    } catch (err) {
      setMessage({ type: 'danger', text: err.response?.data?.error || 'Error updating payment' });
    }
  };

  const deletePayment = async (payment) => {
    setDeleteTarget(payment);
  };

  const confirmDeletePayment = async () => {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    try {
      await axios.delete(`/api/payments/${deleteTarget.order_id}/${deleteTarget.payment_no}`);
      setMessage({ type: 'success', text: 'Payment deleted successfully!' });
      setDeleteTarget(null);
      fetchData();
    } catch (err) {
      setMessage({ type: 'danger', text: err.response?.data?.error || 'Error deleting payment' });
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div>
      <h2>Payments</h2>
      
      {message && <div className={`alert alert-${message.type}`}>{message.text}</div>}

      <div className="card mb-4">
        <div className="card-body">
          <h5 className="card-title">{editingPayment ? 'Update Payment' : 'Record New Payment'}</h5>
          <form onSubmit={editingPayment ? savePayment : handleSubmit} className="row g-3">
            <div className="col-md-4">
              <select className="form-select" required
                value={formData.order_id} onChange={(e) => setFormData({...formData, order_id: e.target.value})}>
                <option value="">Select Order...</option>
                {orders.map(o => (
                  <option key={o.order_id} value={o.order_id}>
                    Order #{o.order_id} - {o.customer_name}
                  </option>
                ))}
              </select>
            </div>
            
            <div className="col-md-3">
              <input type="number" step="0.01" min="0.01" className="form-control" placeholder="Amount" required
                value={formData.amount} onChange={(e) => setFormData({...formData, amount: e.target.value})} />
            </div>

            <div className="col-md-3">
              <select className="form-select" 
                value={formData.method} onChange={(e) => setFormData({...formData, method: e.target.value})}>
                <option value="Cash">Cash</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Card">Card</option>
              </select>
            </div>

            <div className="col-md-2">
              <button type="submit" className={`btn w-100 ${editingPayment ? 'btn-success' : 'btn-primary'}`}>{editingPayment ? 'Save' : 'Pay'}</button>
            </div>
          </form>
        </div>
      </div>

      {payments.length === 0 ? (
        <div className="alert alert-info">No payments available.</div>
      ) : (
        <div className="table-responsive">
          <table className="table table-striped table-bordered">
            <thead className="table-dark"><tr><th>Order</th><th>Payment No</th><th>Customer</th><th>Amount</th><th>Method</th><th>Date</th><th>Actions</th></tr></thead>
            <tbody>{payments.map(p => (
              <tr key={`${p.order_id}-${p.payment_no}`}>
                <td>{p.order_id}</td><td>{p.payment_no}</td><td>{p.customer_name}</td><td>{p.amount}</td><td>{p.method}</td><td>{new Date(p.payment_date).toLocaleDateString()}</td>
                <td><RowActions onEdit={() => startEdit(p)} onDelete={() => deletePayment(p)} /></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        message={deleteTarget ? `Are you sure you want to delete payment #${deleteTarget.payment_no} from order #${deleteTarget.order_id}?` : ''}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDeletePayment}
        busy={deleteBusy}
      />
    </div>
  );
}

export default Payments;