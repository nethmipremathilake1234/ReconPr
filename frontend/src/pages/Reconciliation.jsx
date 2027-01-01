
import { useEffect, useMemo, useState } from 'react';
import {
  FiGitMerge,
  FiRefreshCw,
  FiPlay,
  FiDatabase,
  FiCheckCircle,
  FiAlertCircle,
  FiClock,
  FiLoader,
  FiChevronLeft,
  FiChevronRight,
  FiSearch,
  FiFileText
} from 'react-icons/fi';

import api from '../services/api';

const PAGE_SIZE = 10;

const formatAmount = (amount, currency = 'LKR') => {
  if (amount === null || amount === undefined) return '-';

  return `${currency} ${Number(amount).toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
};

const formatDate = (date) => {
  if (!date) return '-';

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return date;

  return parsed.toLocaleDateString();
};

const getTransaction = (item, type) => {
  if (type === 'sales') {
    return item?.sales ||
      item?.transactionA ||
      item?.salesTransaction ||
      item?.transaction ||
      {};
  }

  return item?.payment ||
    item?.transactionB ||
    item?.paymentTransaction ||
    item?.closestPaymentCandidate ||
    {};
};

const getScore = (item) => {
  const score =
    item?.matchScore ??
    item?.matchProbability ??
    item?.confidenceScore;

  if (score === null || score === undefined) return '-';

  const number = Number(score);

  if (!Number.isFinite(number)) return '-';

  return `${(number <= 1 ? number * 100 : number).toFixed(2)}%`;
};

export default function Reconciliation() {
  const [datasets, setDatasets] = useState([]);
  const [salesDatasetId, setSalesDatasetId] = useState('');
  const [paymentDatasetId, setPaymentDatasetId] = useState('');

  const [loadingDatasets, setLoadingDatasets] = useState(true);
  const [running, setRunning] = useState(false);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const [result, setResult] = useState(null);
  const [detailedResults, setDetailedResults] = useState(null);

  const [error, setError] = useState('');
  const [detailsError, setDetailsError] = useState('');

  const [activeTab, setActiveTab] = useState('unmatched');
  const [paymentPage, setPaymentPage] = useState(1);
  const [unmatchedPage, setUnmatchedPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');

  const salesDatasets = datasets.filter(
    (d) => d.sourceSystem === 'SalesSystem'
  );

  const paymentDatasets = datasets.filter(
    (d) => d.sourceSystem === 'PaymentSystem'
  );

  const selectedSales = salesDatasets.find(
    (d) => String(d.datasetId) === salesDatasetId
  );

  const selectedPayment = paymentDatasets.find(
    (d) => String(d.datasetId) === paymentDatasetId
  );

  // Load datasets
  const loadDatasets = async () => {
    try {
      setLoadingDatasets(true);
      setError('');

      const response = await api.get('/datasets');
      const data = Array.isArray(response.data)
        ? response.data
        : response.data?.data ?? [];

      setDatasets(data);

      const sales = data.find(
        (d) => d.sourceSystem === 'SalesSystem'
      );

      const payment = data.find(
        (d) => d.sourceSystem === 'PaymentSystem'
      );

      setSalesDatasetId((previous) => {
        const existing = data.some(
          (d) =>
            String(d.datasetId) === previous &&
            d.sourceSystem === 'SalesSystem'
        );

        return existing
          ? previous
          : sales
            ? String(sales.datasetId)
            : '';
      });

      setPaymentDatasetId((previous) => {
        const existing = data.some(
          (d) =>
            String(d.datasetId) === previous &&
            d.sourceSystem === 'PaymentSystem'
        );

        return existing
          ? previous
          : payment
            ? String(payment.datasetId)
            : '';
      });
    } catch (err) {
      console.error('Dataset loading error:', err);

      setError(
        err.response?.data?.message ||
        'Unable to load datasets. Check the backend connection.'
      );
    } finally {
      setLoadingDatasets(false);
    }
  };

  useEffect(() => {
    loadDatasets();
  }, []);

  // Fetch detailed reconciliation results
  const loadDetailedResults = async (runId) => {
    try {
      setLoadingDetails(true);
      setDetailsError('');
      setDetailedResults(null);

      const response = await api.get(
        `/reconciliation/${runId}/results`
      );

      const data = response.data?.data ?? response.data;

      setDetailedResults(data);

      setActiveTab('unmatched');
      setPaymentPage(1);
      setUnmatchedPage(1);
    } catch (err) {
      console.error('Detailed results error:', err);
      console.error('Detailed API response:', err.response?.data);

      setDetailsError(
        err.response?.data?.message ||
        'Reconciliation completed, but detailed transaction results could not be loaded.'
      );
    } finally {
      setLoadingDetails(false);
    }
  };

  // Start reconciliation
  const startReconciliation = async () => {
    setError('');
    setDetailsError('');
    setResult(null);
    setDetailedResults(null);

    if (!salesDatasetId || !paymentDatasetId) {
      setError('Please select both Sales and Payment datasets.');
      return;
    }

    if (salesDatasetId === paymentDatasetId) {
      setError('Please select two different datasets.');
      return;
    }

    try {
      setRunning(true);

      const response = await api.post('/reconciliation/run', {
        salesDatasetId: Number(salesDatasetId),
        paymentDatasetId: Number(paymentDatasetId)
      });

      console.log('Reconciliation response:', response.data);

      setResult(response.data);

      const data = response.data?.data ?? response.data;

      const runId = data?.runId ?? data?.RunId;

      if (runId !== undefined && runId !== null) {
        await loadDetailedResults(runId);
      } else {
        setDetailsError(
          'Reconciliation completed, but the API did not return a Run ID.'
        );
      }
    } catch (err) {
      console.error('Reconciliation error:', err);
      console.error('API response:', err.response?.data);

      const errorDetails = err.response?.data
        ? JSON.stringify(err.response.data, null, 2)
        : err.message;

      setError(`Reconciliation failed:\n${errorDetails}`);
    } finally {
      setRunning(false);
    }
  };

  // Extract summary information
  const resultData = result?.data ?? result;

  const matchedCount =
    resultData?.matchedCount ??
    resultData?.MatchedCount ?? 0;

  const potentialCount =
    resultData?.potentialMatchCount ??
    resultData?.PotentialMatchCount ?? 0;

  const unmatchedCount =
    resultData?.unmatchedCount ??
    resultData?.UnmatchedCount ?? 0;

  const unassignedCount =
    resultData?.unassignedPaymentCount ??
    resultData?.UnassignedPaymentCount ?? 0;

  const runId =
    resultData?.runId ??
    resultData?.RunId;

  const salesCount =
    resultData?.salesTransactionCount ??
    resultData?.SalesTransactionCount;

  const paymentCount =
    resultData?.paymentTransactionCount ??
    resultData?.PaymentTransactionCount;

  // Detailed result collections
  const matchedTransactions =
    detailedResults?.matchedTransactions ?? [];

  const potentialMatches =
    detailedResults?.potentialMatches ?? [];

  const unmatchedSales =
    detailedResults?.unmatchedSales ?? [];

  const unassignedPayments =
    detailedResults?.unassignedPayments ?? [];

  const statistics = [
    {
      title: 'Matched',
      value: matchedCount,
      color: 'success'
    },
    {
      title: 'Potential Matches',
      value: potentialCount,
      color: 'warning'
    },
    {
      title: 'Unmatched',
      value: unmatchedCount,
      color: 'danger'
    },
    {
      title: 'Unassigned Payments',
      value: unassignedCount,
      color: 'secondary'
    }
  ];

  const tabs = [
    {
      id: 'matched',
      label: 'Matched',
      count: matchedTransactions.length,
      color: 'success'
    },
    {
      id: 'potential',
      label: 'Potential Matches',
      count: potentialMatches.length,
      color: 'warning'
    },
    {
      id: 'unmatched',
      label: 'Unmatched Sales',
      count: unmatchedSales.length,
      color: 'danger'
    },
    {
      id: 'payments',
      label: 'Unassigned Payments',
      count: unassignedPayments.length,
      color: 'secondary'
    }
  ];

  // Search filtering for unassigned payments
  const filteredPayments = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();

    if (!search) return unassignedPayments;

    return unassignedPayments.filter((payment) =>
      [
        payment.transactionReference,
        payment.customerReference,
        payment.paymentMethod,
        payment.branchCode,
        payment.transactionStatus
      ]
        .filter(Boolean)
        .some((value) =>
          String(value).toLowerCase().includes(search)
        )
    );
  }, [unassignedPayments, searchTerm]);

  const paymentTotalPages = Math.max(
    1,
    Math.ceil(filteredPayments.length / PAGE_SIZE)
  );

  const paymentStartIndex = (paymentPage - 1) * PAGE_SIZE;

  const paginatedPayments = filteredPayments.slice(
    paymentStartIndex,
    paymentStartIndex + PAGE_SIZE
  );

  // Pagination for unmatched sales
  const unmatchedTotalPages = Math.max(
    1,
    Math.ceil(unmatchedSales.length / PAGE_SIZE)
  );

  const unmatchedStartIndex = (unmatchedPage - 1) * PAGE_SIZE;

  const paginatedUnmatched = unmatchedSales.slice(
    unmatchedStartIndex,
    unmatchedStartIndex + PAGE_SIZE
  );

  const renderPagination = (
    currentPage,
    totalPages,
    setPage
  ) => (
    <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mt-3">
      <small className="text-secondary">
        Page {currentPage} of {totalPages}
      </small>

      <div className="d-flex gap-2">
        <button
          className="btn btn-sm btn-outline-secondary"
          disabled={currentPage <= 1}
          onClick={() => setPage((page) => page - 1)}
        >
          <FiChevronLeft /> Previous
        </button>

        <button
          className="btn btn-sm btn-outline-secondary"
          disabled={currentPage >= totalPages}
          onClick={() => setPage((page) => page + 1)}
        >
          Next <FiChevronRight />
        </button>
      </div>
    </div>
  );

  // Transaction details table
  const renderTransactionTable = (items, type) => {
    if (!items.length) {
      return (
        <div className="text-center py-5">
          <FiFileText size={32} className="text-secondary mb-2" />
          <h6>No transactions found</h6>
          <p className="text-secondary small mb-0">
            There are no records in this category for this run.
          </p>
        </div>
      );
    }

    return (
      <div className="table-responsive">
        <table className="table table-hover align-middle">
          <thead className="table-light">
            <tr>
              <th>Reference</th>
              <th>Customer</th>
              <th>Amount</th>
              <th>Currency</th>
              <th>Date</th>
              <th>Payment Method</th>
              <th>Status</th>
              <th>Branch</th>
            </tr>
          </thead>

          <tbody>
            {items.map((item, index) => {
              const transaction =
                type === 'sales' || type === 'payment'
                  ? item
                  : getTransaction(item, type);

              return (
                <tr
                  key={
                    item.matchingResultId ??
                    transaction.transactionId ??
                    index
                  }
                >
                  <td>
                    <strong>
                      {transaction.transactionReference ?? '-'}
                    </strong>
                  </td>

                  <td>
                    {transaction.customerReference ?? '-'}
                  </td>

                  <td>
                    {formatAmount(
                      transaction.transactionAmount,
                      transaction.currency
                    )}
                  </td>

                  <td>{transaction.currency ?? '-'}</td>

                  <td>
                    {formatDate(transaction.transactionDate)}
                  </td>

                  <td>{transaction.paymentMethod ?? '-'}</td>

                  <td>
                    <span className="badge bg-light text-dark">
                      {transaction.transactionStatus ?? '-'}
                    </span>
                  </td>

                  <td>{transaction.branchCode ?? '-'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  // Matched transactions
  const renderMatchedTransactions = () => {
    if (!matchedTransactions.length) {
      return (
        <div className="text-center py-5">
          <FiCheckCircle size={34} className="text-secondary mb-2" />
          <h6>No matched transactions</h6>
          <p className="text-secondary small">
            No approved matched transactions were found in this run.
          </p>
        </div>
      );
    }

    return (
      <div className="table-responsive">
        <table className="table table-hover align-middle">
          <thead className="table-light">
            <tr>
              <th>Sales Reference</th>
              <th>Sales Amount</th>
              <th>Payment Reference</th>
              <th>Payment Amount</th>
              <th>Match Score</th>
              <th>Matching Method</th>
              <th>Status</th>
            </tr>
          </thead>

          <tbody>
            {matchedTransactions.map((item, index) => {
              const sales = getTransaction(item, 'sales');
              const payment = getTransaction(item, 'payment');

              return (
                <tr key={item.matchingResultId ?? index}>
                  <td>{sales.transactionReference ?? '-'}</td>
                  <td>
                    {formatAmount(
                      sales.transactionAmount,
                      sales.currency
                    )}
                  </td>
                  <td>{payment.transactionReference ?? '-'}</td>
                  <td>
                    {formatAmount(
                      payment.transactionAmount,
                      payment.currency
                    )}
                  </td>
                  <td>{getScore(item)}</td>
                  <td>{item.matchingMethod ?? '-'}</td>
                  <td>
                    <span className="badge bg-success">
                      Matched
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  // Potential matches
  const renderPotentialMatches = () => {
    if (!potentialMatches.length) {
      return (
        <div className="text-center py-5">
          <FiClock size={34} className="text-secondary mb-2" />
          <h6>No potential matches</h6>
          <p className="text-secondary small">
            There are no AI matching suggestions awaiting manual review.
          </p>
        </div>
      );
    }

    return (
      <div className="table-responsive">
        <table className="table table-hover align-middle">
          <thead className="table-light">
            <tr>
              <th>Sales Reference</th>
              <th>Sales Amount</th>
              <th>Payment Reference</th>
              <th>Payment Amount</th>
              <th>Match Score</th>
              <th>Matching Method</th>
              <th>Status</th>
            </tr>
          </thead>

          <tbody>
            {potentialMatches.map((item, index) => {
              const sales = getTransaction(item, 'sales');
              const payment = getTransaction(item, 'payment');

              return (
                <tr key={item.matchingResultId ?? index}>
                  <td>{sales.transactionReference ?? '-'}</td>
                  <td>
                    {formatAmount(
                      sales.transactionAmount,
                      sales.currency
                    )}
                  </td>
                  <td>{payment.transactionReference ?? '-'}</td>
                  <td>
                    {formatAmount(
                      payment.transactionAmount,
                      payment.currency
                    )}
                  </td>
                  <td>{getScore(item)}</td>
                  <td>{item.matchingMethod ?? '-'}</td>
                  <td>
                    <span className="badge bg-warning text-dark">
                      Awaiting Review
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  // Unmatched sales with closest payment candidate
  const renderUnmatchedSales = () => {
    if (!unmatchedSales.length) {
      return (
        <div className="text-center py-5">
          <FiCheckCircle size={34} className="text-success mb-2" />
          <h6>No unmatched Sales transactions</h6>
          <p className="text-secondary small">
            All Sales transactions have been matched or are awaiting review.
          </p>
        </div>
      );
    }

    return (
      <>
        <div className="table-responsive">
          <table className="table table-hover align-middle">
            <thead className="table-light">
              <tr>
                <th>Sales Reference</th>
                <th>Sales Amount</th>
                <th>Sales Date</th>
                <th>Closest Payment</th>
                <th>Payment Amount</th>
                <th>Payment Date</th>
                <th>Match Score</th>
              </tr>
            </thead>

            <tbody>
              {paginatedUnmatched.map((item, index) => {
                const sales = item.sales ?? {};
                const payment =
                  item.closestPaymentCandidate ?? {};

                return (
                  <tr key={item.matchingResultId ?? index}>
                    <td>
                      <strong>
                        {sales.transactionReference ?? '-'}
                      </strong>
                    </td>

                    <td>
                      {formatAmount(
                        sales.transactionAmount,
                        sales.currency
                      )}
                    </td>

                    <td>
                      {formatDate(sales.transactionDate)}
                    </td>

                    <td>
                      {payment.transactionReference ?? 'No candidate'}
                    </td>

                    <td>
                      {payment.transactionAmount !== undefined
                        ? formatAmount(
                            payment.transactionAmount,
                            payment.currency
                          )
                        : '-'}
                    </td>

                    <td>
                      {formatDate(payment.transactionDate)}
                    </td>

                    <td>{getScore(item)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {renderPagination(
          unmatchedPage,
          unmatchedTotalPages,
          setUnmatchedPage
        )}

        <div className="alert alert-light border mt-3 mb-0">
          <strong>Why are these transactions unmatched?</strong>

          <p className="small text-secondary mb-0 mt-1">
            The AI did not identify a sufficiently confident match.
            The closest Payment candidate is displayed for investigation.
          </p>

          <div className="mt-2">
            {paginatedUnmatched.map((item) => (
              <div
                key={item.matchingResultId}
                className="small mb-2"
              >
                <strong>
                  {item.sales?.transactionReference ?? 'Sales transaction'}:
                </strong>{' '}
                {item.reason ?? 'No matching explanation available.'}
              </div>
            ))}
          </div>
        </div>
      </>
    );
  };

  // Unassigned payments with search and pagination
  const renderUnassignedPayments = () => {
    return (
      <>
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
          <div>
            <h6 className="mb-1">Unassigned Payment Transactions</h6>
            <small className="text-secondary">
              Payment records not assigned to a confirmed or potential match.
            </small>
          </div>

          <div style={{ minWidth: '220px' }}>
            <div className="input-group">
              <span className="input-group-text">
                <FiSearch />
              </span>

              <input
                type="text"
                className="form-control"
                placeholder="Search payments..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPaymentPage(1);
                }}
              />
            </div>
          </div>
        </div>

        {filteredPayments.length === 0 ? (
          <div className="text-center py-5">
            <FiDatabase size={34} className="text-secondary mb-2" />

            <h6>No Payment transactions found</h6>

            <p className="text-secondary small">
              No records match your search.
            </p>
          </div>
        ) : (
          <>
            <div className="d-flex justify-content-between mb-2">
              <small className="text-secondary">
                Showing {paymentStartIndex + 1}–
                {Math.min(
                  paymentStartIndex + PAGE_SIZE,
                  filteredPayments.length
                )}{' '}
                of {filteredPayments.length} records
              </small>
            </div>

            {renderTransactionTable(
              paginatedPayments,
              'payment'
            )}

            {renderPagination(
              paymentPage,
              paymentTotalPages,
              setPaymentPage
            )}
          </>
        )}
      </>
    );
  };

  return (
    <div>
      {/* Page Header */}
      <div className="page-heading">
        <div>
          <h2>Reconciliation Management</h2>

          <p>
            Match Sales and Payment transactions using the AI matching service.
          </p>
        </div>

        <button
          className="btn btn-outline-primary"
          onClick={loadDatasets}
          disabled={loadingDatasets || running}
        >
          <FiRefreshCw className="me-2" />
          Refresh Datasets
        </button>
      </div>

      {/* Error Message */}
      {error && (
        <div
          className="alert alert-danger d-flex align-items-center gap-2"
          style={{ whiteSpace: 'pre-wrap' }}
        >
          <FiAlertCircle />
          <span>{error}</span>
        </div>
      )}

      {/* Dataset Selection */}
      <div className="content-card mb-4">
        <div className="d-flex align-items-center gap-2 mb-3">
          <FiGitMerge size={21} className="text-primary" />

          <div>
            <h5 className="mb-1">
              Create Reconciliation Run
            </h5>

            <p className="text-secondary small mb-0">
              Select the two datasets you want to compare.
            </p>
          </div>
        </div>

        {loadingDatasets ? (
          <div className="text-center py-5">
            <FiLoader className="spin-animation" size={25} />

            <p className="text-secondary mt-2">
              Loading datasets...
            </p>
          </div>
        ) : (
          <>
            <div className="row g-4 mt-1">
              {/* Sales Dataset */}
              <div className="col-md-6">
                <div className="dataset-selection-card">
                  <div className="selection-card-heading">
                    <div className="stat-icon blue">
                      <FiDatabase size={21} />
                    </div>

                    <div>
                      <h6>Sales Dataset</h6>
                      <small>Source: Sales System</small>
                    </div>
                  </div>

                  <label className="form-label mt-3">
                    Select Sales Dataset
                  </label>

                  <select
                    className="form-select"
                    value={salesDatasetId}
                    onChange={(e) => {
                      setSalesDatasetId(e.target.value);
                      setResult(null);
                      setDetailedResults(null);
                    }}
                    disabled={running}
                  >
                    <option value="">
                      Choose Sales Dataset
                    </option>

                    {salesDatasets.map((dataset) => (
                      <option
                        key={dataset.datasetId}
                        value={dataset.datasetId}
                      >
                        {dataset.datasetName} — ID {dataset.datasetId}
                      </option>
                    ))}
                  </select>

                  {selectedSales && (
                    <div className="dataset-selection-info">
                      <span>
                        File: {selectedSales.fileName}
                      </span>

                      <strong>
                        {(selectedSales.transactionCount || 0).toLocaleString()}
                        {' '}transactions
                      </strong>
                    </div>
                  )}

                  {salesDatasets.length === 0 && (
                    <small className="text-danger d-block mt-2">
                      No Sales datasets available.
                    </small>
                  )}
                </div>
              </div>

              {/* Payment Dataset */}
              <div className="col-md-6">
                <div className="dataset-selection-card">
                  <div className="selection-card-heading">
                    <div className="stat-icon purple">
                      <FiDatabase size={21} />
                    </div>

                    <div>
                      <h6>Payment Dataset</h6>
                      <small>Source: Payment System</small>
                    </div>
                  </div>

                  <label className="form-label mt-3">
                    Select Payment Dataset
                  </label>

                  <select
                    className="form-select"
                    value={paymentDatasetId}
                    onChange={(e) => {
                      setPaymentDatasetId(e.target.value);
                      setResult(null);
                      setDetailedResults(null);
                    }}
                    disabled={running}
                  >
                    <option value="">
                      Choose Payment Dataset
                    </option>

                    {paymentDatasets.map((dataset) => (
                      <option
                        key={dataset.datasetId}
                        value={dataset.datasetId}
                      >
                        {dataset.datasetName} — ID {dataset.datasetId}
                      </option>
                    ))}
                  </select>

                  {selectedPayment && (
                    <div className="dataset-selection-info">
                      <span>
                        File: {selectedPayment.fileName}
                      </span>

                      <strong>
                        {(selectedPayment.transactionCount || 0).toLocaleString()}
                        {' '}transactions
                      </strong>
                    </div>
                  )}

                  {paymentDatasets.length === 0 && (
                    <small className="text-danger d-block mt-2">
                      No Payment datasets available.
                    </small>
                  )}
                </div>
              </div>
            </div>

            {/* Start Reconciliation */}
            <div className="reconciliation-action">
              <div>
                <strong>Ready to reconcile?</strong>

                <p className="text-secondary small mb-0">
                  The selected transactions will be processed by the existing
                  reconciliation engine.
                </p>
              </div>

              <button
                className="btn btn-primary px-4"
                onClick={startReconciliation}
                disabled={
                  running ||
                  !salesDatasetId ||
                  !paymentDatasetId ||
                  salesDatasetId === paymentDatasetId
                }
              >
                {running ? (
                  <>
                    <FiLoader className="me-2 spin-animation" />
                    Processing...
                  </>
                ) : (
                  <>
                    <FiPlay className="me-2" />
                    Start Reconciliation
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </div>

      {/* Processing Indicator */}
      {running && (
        <div className="alert alert-info d-flex align-items-center gap-3">
          <FiLoader className="spin-animation" size={22} />

          <div>
            <strong>Reconciliation in progress</strong>

            <div className="small">
              Transactions are being compared using the AI matching service.
              Please keep this page open.
            </div>
          </div>
        </div>
      )}

      {/* Reconciliation Results */}
      {result && (
        <div className="content-card reconciliation-result">
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
            <div>
              <div className="d-flex align-items-center gap-2">
                <FiCheckCircle className="text-success" size={22} />

                <h5 className="mb-0">
                  Reconciliation Completed
                </h5>
              </div>

              <p className="text-secondary small mt-2 mb-0">
                Detailed transaction results for this reconciliation run.
              </p>
            </div>

            {runId !== undefined && (
              <span className="run-id-badge">
                Run ID: {runId}
              </span>
            )}
          </div>

          {/* Transaction Summary */}
          <div className="row g-3 mb-3">
            <div className="col-6">
              <div className="dataset-selection-info">
                <span>Sales Transactions Processed</span>

                <strong>
                  {(salesCount ?? 0).toLocaleString()}
                </strong>
              </div>
            </div>

            <div className="col-6">
              <div className="dataset-selection-info">
                <span>Payment Transactions Available</span>

                <strong>
                  {(paymentCount ?? 0).toLocaleString()}
                </strong>
              </div>
            </div>
          </div>

          {/* Result Statistics */}
          <div className="row g-3 mb-4">
            {statistics.map((item) => (
              <div
                className="col-6 col-xl-3"
                key={item.title}
              >
                <div className="result-stat-card">
                  <small>{item.title}</small>

                  <h3 className={`text-${item.color}`}>
                    {Number(item.value).toLocaleString()}
                  </h3>
                </div>
              </div>
            ))}
          </div>

          {/* Detailed Results Loading */}
          {loadingDetails && (
            <div className="alert alert-info d-flex align-items-center gap-2">
              <FiLoader className="spin-animation" />
              Loading detailed transaction results...
            </div>
          )}

          {/* Detailed Results Error */}
          {detailsError && (
            <div className="alert alert-warning d-flex align-items-center justify-content-between flex-wrap gap-2">
              <span>
                <FiAlertCircle className="me-2" />
                {detailsError}
              </span>

              {runId !== undefined && (
                <button
                  className="btn btn-sm btn-outline-primary"
                  onClick={() => loadDetailedResults(runId)}
                  disabled={loadingDetails}
                >
                  <FiRefreshCw className="me-1" />
                  Retry
                </button>
              )}
            </div>
          )}

          {/* Four Detailed Result Tabs */}
          {detailedResults && !loadingDetails && (
            <div className="mt-4">
              <h5 className="mb-3">
                Detailed Reconciliation Results
              </h5>

              <div className="d-flex flex-wrap gap-2 mb-3">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    className={`btn ${
                      activeTab === tab.id
                        ? 'btn-primary'
                        : 'btn-outline-secondary'
                    }`}
                    onClick={() => setActiveTab(tab.id)}
                  >
                    {tab.label}

                    <span className="badge bg-light text-dark ms-2">
                      {tab.count.toLocaleString()}
                    </span>
                  </button>
                ))}
              </div>

              <div className="border rounded p-3">
                {activeTab === 'matched' &&
                  renderMatchedTransactions()}

                {activeTab === 'potential' &&
                  renderPotentialMatches()}

                {activeTab === 'unmatched' &&
                  renderUnmatchedSales()}

                {activeTab === 'payments' &&
                  renderUnassignedPayments()}
              </div>
            </div>
          )}

          {/* API Response for debugging */}
          <div className="mt-4">
            <details>
              <summary className="text-secondary small">
                View reconciliation API summary
              </summary>

              <pre className="api-response mt-2">
                {JSON.stringify(result, null, 2)}
              </pre>
            </details>
          </div>
        </div>
      )}

      {/* Empty State */}
      {!result && !running && (
        <div className="content-card reconciliation-empty">
          <FiClock size={34} />

          <h6>No new reconciliation results</h6>

          <p>
            Select your datasets and start a reconciliation run to see results.
          </p>
        </div>
      )}
    </div>
  );
}
