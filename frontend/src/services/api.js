
import axios from "axios";

const API = axios.create({
  baseURL: "http://localhost:5024/api",
});

export default API;
