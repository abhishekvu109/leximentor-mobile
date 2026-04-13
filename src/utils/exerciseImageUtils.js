import { getAuthToken } from '../services/dataService';
import { API_FM_EXERCISE_RESOURCE } from '../constants/api';

/**
 * Fetch an exercise image resource (THUMBNAIL or GIF) and return a base64 data URI.
 * Returns null if the request fails or no image is available.
 */
export const fetchExerciseImage = async (refId, placeholder = 'THUMBNAIL') => {
  if (!refId) return null;
  try {
    const token = await getAuthToken();
    const url = `${API_FM_EXERCISE_RESOURCE}?refId=${refId}&placeholder=${placeholder}&resourceId=`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
};
