import React, { useState } from 'react';
import axios from 'axios';

function Reports() {
  const [selectedReport, setSelectedReport] = useState('');
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showSql, setShowSql] = useState(false);

  const reportOptions = [
    { id: 'equi-join', label: '1. Equi Join (Orders & Customers)' },
    { id: 'theta-join', label: '2. Theta Join (Price Bands)' },
    { id: 'natural-join', label: '3. Inner Equi-Join (Products & Categories)' },
    { id: 'left-join', label: '4. Left Join (All Customers)' },
    { id: 'right-join', label: '5. Right Join (All Products)' },
    { id: 'full-join', label: '6. Full Outer Join (Products & Suppliers)' },
    { id: 'self-join', label: '7. Self Join (Referrals)' },
    { id: 'high-balance', label: '8. GROUP BY with HAVING (High Balances)' },
    { id: 'subquery', label: '9. Subquery (No Recent Orders)' },
    { id: 'best-sellers', label: '10. Best Sellers' }
  ];

  const runReport = async (e) => {
    const reportId = e.target.value;
    setSelectedReport(reportId);
    
    if (!reportId) {
      setReportData(null);
      return;
    }

    setLoading(true);
    try {
      const res = await axios.get(`/api/reports/${reportId}`);
      setReportData(res.data);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  return (
    <div>
      <h2>Reports Dashboard</h2>
      <p className="text-muted">Select a report from the dropdown to run it against the live database.</p>

      <div className="card mb-4">
        <div className="card-body">
          <select className="form-select form-select-lg" value={selectedReport} onChange={runReport}>
            <option value="">-- Select a Report --</option>
            {reportOptions.map(opt => (
              <option key={opt.id} value={opt.id}>{opt.label}</option>
            ))}
          </select>
        </div>
      </div>

      {loading && <div className="alert alert-info">Running query...</div>}

      {reportData && (
        <div>
          <h4>{reportData.title}</h4>
          
          {/* View SQL Collapsible */}
          <div className="mb-3">
            <button className="btn btn-sm btn-outline-secondary" onClick={() => setShowSql(!showSql)}>
              {showSql ? 'Hide SQL Query' : 'View SQL Query'}
            </button>
            {showSql && (
              <div className="mt-2 p-3 bg-dark text-light rounded" style={{ fontFamily: 'monospace', overflowX: 'auto' }}>
                {reportData.sql}
              </div>
            )}
          </div>

          {/* Results Table */}
          {reportData.rows.length === 0 ? (
            <div className="alert alert-warning">This report returned no data.</div>
          ) : (
            <div className="table-responsive">
              <table className="table table-striped table-bordered table-hover">
                <thead className="table-dark">
                  <tr>
                    {Object.keys(reportData.rows[0]).map((col) => (
                      <th key={col} style={{ textTransform: 'capitalize' }}>
                        {col.replace(/_/g, ' ')}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {reportData.rows.map((row, index) => (
                    <tr key={index}>
                      {Object.values(row).map((val, i) => (
                        <td key={i}>{val}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default Reports;