
import API from "./api";

const BASE_URL = "/anomaly-review";

export const getPendingAnomalyReviews = async () => {
  const response = await API.get(`${BASE_URL}/pending`);
  return response.data;
};

export const getAnomalyReviewDetails = async (id) => {
  const response = await API.get(`${BASE_URL}/${id}`);
  return response.data;
};

export const approveAnomaly = async (id, request) => {
  const response = await API.post(
    `${BASE_URL}/${id}/approve`,
    request
  );
  return response.data;
};

export const rejectAnomaly = async (id, request) => {
  const response = await API.post(
    `${BASE_URL}/${id}/reject`,
    request
  );
  return response.data;
};

export const getAnomalyReviewHistory = async () => {
  const response = await API.get(`${BASE_URL}/history`);
  return response.data;
};
