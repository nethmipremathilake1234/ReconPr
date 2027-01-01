
import API from "./api";

export const getAnomalies = async (runId = null) => {
  const response = await API.get("/anomaly-detection", {
    params: runId ? { runId } : {},
  });

  return response.data;
};

export const runAnomalyDetection = async (runId) => {
  const response = await API.post(
    `/anomaly-detection/run/${runId}`
  );

  return response.data;
};
