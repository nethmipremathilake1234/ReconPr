
import API from "./api";

const BASE_URL = "/anomaly-review";

// Get pending anomaly reviews
export const getPendingAnomalyReviews = async () => {
  const response = await API.get(`${BASE_URL}/pending`);
  return response.data;
};

// Get individual anomaly details
export const getAnomalyReviewDetails = async (id) => {
  const response = await API.get(`${BASE_URL}/${id}`);
  return response.data;
};

// Approve an anomaly
export const approveAnomaly = async (id, request) => {
  const response = await API.post(
    `${BASE_URL}/${id}/approve`,
    request
  );
  return response.data;
};

// Reject an anomaly
export const rejectAnomaly = async (id, request) => {
  const response = await API.post(
    `${BASE_URL}/${id}/reject`,
    request
  );
  return response.data;
};

// Get anomaly review history
export const getAnomalyReviewHistory = async () => {
  const response = await API.get(`${BASE_URL}/history`);
  return response.data;
};
