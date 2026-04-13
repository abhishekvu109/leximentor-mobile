// Update these to match your server IP / domain
const BASE_URL = 'http://192.168.1.90:31372/api';

export const API_AUTH_URL = `${BASE_URL}/auth/v1`;
export const API_CASHFLOW_BASE_URL = `${BASE_URL}/cashflow`;

// Auth
export const API_LOGIN_URL = `${API_AUTH_URL}/login`;
export const API_REGISTER_URL = `${API_AUTH_URL}/register`;
export const API_REFRESH_URL = `${API_AUTH_URL}/refresh`;
export const API_LOGOUT_URL = `${API_AUTH_URL}/logout`;

// Cashflow
export const API_HOUSEHOLDS = `${API_CASHFLOW_BASE_URL}/households/household`;
export const API_HOUSEHOLD_MEMBERS = `${API_CASHFLOW_BASE_URL}/households/household-members/household-member`;
export const API_EXPENSES = `${API_CASHFLOW_BASE_URL}/households/expenses/expense`;
export const API_EARNINGS = `${API_CASHFLOW_BASE_URL}/earnings/earning`;
export const API_DEPOSITS = `${API_CASHFLOW_BASE_URL}/households/deposits/deposit`;
export const API_BUDGETS = `${API_CASHFLOW_BASE_URL}/households/budgets/budget`;
export const API_CATEGORIES = `${API_CASHFLOW_BASE_URL}/categories/category`;
export const API_DASHBOARD = `${API_CASHFLOW_BASE_URL}/dashboard`;
export const API_HOUSEHOLD_OVERVIEW = `${API_CASHFLOW_BASE_URL}/dashboard/household`;
export const API_ANALYTICS = `${API_CASHFLOW_BASE_URL}/households/analytics`;

// ─── Local LLM (Ollama) ──────────────────────────────────────────────────────
export const OLLAMA_BASE = 'http://192.168.1.90:11434';

// ─── FitMate ────────────────────────────────────────────────────────────────
const FITMATE_BASE = 'http://192.168.1.90:31372/api/fitmate';

export const API_FM_ROUTINES = `${FITMATE_BASE}/routines/routine`;
export const API_FM_ROUTINES_GENERATE = `${FITMATE_BASE}/routines/routine/generate`;
export const API_FM_EXERCISES = `${FITMATE_BASE}/exercises/exercise`;
export const API_FM_EXERCISES_LIST = `${FITMATE_BASE}/exercises`;
export const API_FM_TRAININGS = `${FITMATE_BASE}/trainings`;
export const API_FM_BODY_PARTS = `${FITMATE_BASE}/bodyparts`;
export const API_FM_MUSCLES = `${FITMATE_BASE}/muscles`;
export const API_FM_DRILLS = `${FITMATE_BASE}/drills/drill`;
export const API_FM_NUTRITION = `${FITMATE_BASE}/nutrition`;
export const API_FM_ANALYTICS = `${FITMATE_BASE}/analytics`;
export const API_FM_EXERCISE_RESOURCE = `${FITMATE_BASE}/exercises/exercise/resources/resource`;
