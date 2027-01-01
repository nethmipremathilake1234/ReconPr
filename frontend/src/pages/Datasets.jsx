
import { useEffect, useRef, useState } from 'react';
import {
  FiUploadCloud,
  FiDatabase,
  FiRefreshCw,
  FiFileText,
  FiTrash2,
  FiSearch,
  FiCheckCircle,
  FiAlertCircle
} from 'react-icons/fi';
import api from '../services/api';

export default function Datasets() {
  const [datasets, setDatasets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState(null);

  const [form, setForm] = useState({
    datasetName: '',
    sourceSystem: 'SalesSystem',
    file: null
  });

  const fileInputRef = useRef(null);

  const loadDatasets = async () => {
    try {
      setLoading(true);
      const response = await api.get('/datasets');
      setDatasets(response.data);
    } catch (error) {
      setMessage({
        type: 'error',
        text: error.response?.data?.message ||
          'Unable to load datasets. Check that the backend is running.'
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDatasets();
  }, []);

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.csv')) {
      setMessage({
        type: 'error',
        text: 'Please select a CSV file.'
      });
      event.target.value = '';
      return;
    }

    setForm((previous) => ({
      ...previous,
      file
    }));

    setMessage(null);
  };

  const handleUpload = async (event) => {
    event.preventDefault();
    setMessage(null);

    if (!form.datasetName.trim()) {
      setMessage({
        type: 'error',
        text: 'Please enter a dataset name.'
      });
      return;
    }

    if (!form.file) {
      setMessage({
        type: 'error',
        text: 'Please select a CSV file.'
      });
      return;
    }

    const formData = new FormData();

    formData.append('file', form.file);
    formData.append('datasetName', form.datasetName.trim());
    formData.append('sourceSystem', form.sourceSystem);
    formData.append('uploadedBy', '1');

    try {
      setUploading(true);
      setProgress(0);

      const response = await api.post(
        '/datasets/upload',
        formData,
        {
          onUploadProgress: (event) => {
            if (event.total) {
              setProgress(
                Math.round((event.loaded * 100) / event.total)
              );
            }
          }
        }
      );

      setMessage({
        type: 'success',
        text: `${response.data.message} ${response.data.transactionCount} transactions imported.`
      });

      setForm({
        datasetName: '',
        sourceSystem: 'SalesSystem',
        file: null
      });

      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }

      await loadDatasets();
    } catch (error) {
      setMessage({
        type: 'error',
        text: error.response?.data?.message ||
          'Dataset upload failed. Please check the API.'
      });
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  const filteredDatasets = datasets.filter((dataset) => {
    const term = search.toLowerCase();

    return (
      dataset.datasetName?.toLowerCase().includes(term) ||
      dataset.sourceSystem?.toLowerCase().includes(term) ||
      dataset.fileName?.toLowerCase().includes(term)
    );
  });

  const totalTransactions = datasets.reduce(
    (total, dataset) => total + (dataset.transactionCount || 0),
    0
  );

  const formatDate = (date) =>
    new Date(date).toLocaleString();

  return (
    <div>
      <div className="page-heading">
        <div>
          <h2>Dataset Management</h2>
          <p>Upload, manage and monitor transaction datasets.</p>
        </div>

        <button
          className="btn btn-outline-primary"
          onClick={loadDatasets}
          disabled={loading}
        >
          <FiRefreshCw className="me-2" />
          Refresh
        </button>
      </div>

      {message && (
        <div className={`alert ${
          message.type === 'success'
            ? 'alert-success'
            : 'alert-danger'
        } d-flex align-items-center gap-2`}>
          {message.type === 'success'
            ? <FiCheckCircle />
            : <FiAlertCircle />}
          <span>{message.text}</span>
          <button
            className="btn-close ms-auto"
            onClick={() => setMessage(null)}
          />
        </div>
      )}

      <div className="row g-4 mb-4">
        <div className="col-md-6 col-xl-4">
          <div className="stat-card">
            <div className="stat-card-top">
              <div>
                <p>Total Datasets</p>
                <h3>{datasets.length}</h3>
              </div>
              <div className="stat-icon blue">
                <FiDatabase size={23} />
              </div>
            </div>
            <small>Available datasets in SQL Server</small>
          </div>
        </div>

        <div className="col-md-6 col-xl-4">
          <div className="stat-card">
            <div className="stat-card-top">
              <div>
                <p>Total Transactions</p>
                <h3>{totalTransactions.toLocaleString()}</h3>
              </div>
              <div className="stat-icon purple">
                <FiFileText size={23} />
              </div>
            </div>
            <small>Imported transaction records</small>
          </div>
        </div>

        <div className="col-md-6 col-xl-4">
          <div className="stat-card">
            <div className="stat-card-top">
              <div>
                <p>Sales / Payment Datasets</p>
                <h3>
                  {datasets.filter(d => d.sourceSystem === 'SalesSystem').length}
                  {' / '}
                  {datasets.filter(d => d.sourceSystem === 'PaymentSystem').length}
                </h3>
              </div>
              <div className="stat-icon orange">
                <FiDatabase size={23} />
              </div>
            </div>
            <small>Datasets by source system</small>
          </div>
        </div>
      </div>

      <div className="content-card mb-4">
        <div className="mb-4">
          <h5>Upload New Dataset</h5>
          <p className="text-secondary small mb-0">
            Import Sales System or Payment System transaction data using CSV files.
          </p>
        </div>

        <form onSubmit={handleUpload}>
          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label">Dataset Name *</label>
              <input
                className="form-control"
                type="text"
                placeholder="e.g. January Sales Transactions"
                value={form.datasetName}
                onChange={(e) =>
                  setForm({ ...form, datasetName: e.target.value })
                }
                disabled={uploading}
              />
            </div>

            <div className="col-md-6">
              <label className="form-label">Source System *</label>
              <select
                className="form-select"
                value={form.sourceSystem}
                onChange={(e) =>
                  setForm({ ...form, sourceSystem: e.target.value })
                }
                disabled={uploading}
              >
                <option value="SalesSystem">Sales System</option>
                <option value="PaymentSystem">Payment System</option>
              </select>
            </div>

            <div className="col-12">
              <label className="form-label">CSV File *</label>

              <div className="upload-area">
                <FiUploadCloud size={35} />
                <h6>Choose a transaction CSV file</h6>
                <p className="text-secondary small">
                  Select a CSV file from your computer.
                </p>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  className="form-control"
                  onChange={handleFileChange}
                  disabled={uploading}
                />

                {form.file && (
                  <div className="selected-file">
                    <FiFileText />
                    <span>{form.file.name}</span>
                    <small>
                      {(form.file.size / 1024).toFixed(1)} KB
                    </small>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger"
                      onClick={() => {
                        setForm({ ...form, file: null });
                        fileInputRef.current.value = '';
                      }}
                      disabled={uploading}
                    >
                      <FiTrash2 />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {uploading && (
              <div className="col-12">
                <div className="d-flex justify-content-between mb-2">
                  <small>Uploading CSV file...</small>
                  <small>{progress}%</small>
                </div>
                <div className="progress">
                  <div
                    className="progress-bar"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="col-12 d-flex justify-content-end">
              <button
                type="submit"
                className="btn btn-primary px-4"
                disabled={uploading}
              >
                <FiUploadCloud className="me-2" />
                {uploading ? 'Uploading...' : 'Upload Dataset'}
              </button>
            </div>
          </div>
        </form>
      </div>

      <div className="content-card">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
          <div>
            <h5>Uploaded Datasets</h5>
            <p className="text-secondary small mb-0">
              Datasets retrieved directly from the backend.
            </p>
          </div>

          <div className="dataset-search">
            <FiSearch />
            <input
              type="text"
              placeholder="Search datasets..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="table-responsive">
          <table className="table align-middle dataset-table">
            <thead>
              <tr>
                <th>Dataset</th>
                <th>Source System</th>
                <th>File Name</th>
                <th>Transactions</th>
                <th>Uploaded Date</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="5" className="text-center py-5">
                    Loading datasets...
                  </td>
                </tr>
              ) : filteredDatasets.length === 0 ? (
                <tr>
                  <td colSpan="5" className="text-center py-5 text-secondary">
                    No datasets found.
                  </td>
                </tr>
              ) : (
                filteredDatasets.map((dataset) => (
                  <tr key={dataset.datasetId}>
                    <td>
                      <strong>{dataset.datasetName}</strong>
                      <small className="d-block text-secondary">
                        ID: {dataset.datasetId}
                      </small>
                    </td>

                    <td>
                      <span className={`source-badge ${
                        dataset.sourceSystem === 'SalesSystem'
                          ? 'sales'
                          : 'payment'
                      }`}>
                        {dataset.sourceSystem}
                      </span>
                    </td>

                    <td>{dataset.fileName}</td>

                    <td>
                      <strong>
                        {(dataset.transactionCount || 0).toLocaleString()}
                      </strong>
                    </td>

                    <td>{formatDate(dataset.uploadedAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
