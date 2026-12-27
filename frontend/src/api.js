const API_BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const detail = data?.detail;
    if (Array.isArray(detail)) {
      const msg = detail.map((d) => d.msg || d.message || JSON.stringify(d)).join(' · ');
      throw new Error(msg);
    }
    throw new Error(typeof detail === 'string' ? detail : `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  health: () => request('/health'),
  metadata: () => request('/metadata'),
  predict: (payload) =>
    request('/predict', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  compare: (property_a, property_b) =>
    request('/compare', {
      method: 'POST',
      body: JSON.stringify({ property_a, property_b }),
    }),
  history: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.area_type && params.area_type !== 'All') qs.set('area_type', params.area_type);
    if (params.bhk && params.bhk !== 'All') qs.set('bhk', params.bhk);
    if (params.sort_by) qs.set('sort_by', params.sort_by);
    if (params.sort_dir) qs.set('sort_dir', params.sort_dir);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/history${suffix}`);
  },
  deleteHistory: (id) =>
    request(`/history/${id}`, {
      method: 'DELETE',
    }),
  analytics: () => request('/analytics'),
  modelMetrics: () => request('/model-metrics'),
};
