// Production assets use the same origin as the page behind the HTTPS proxy.
const defaultOrigin = import.meta.env.PROD ? '' : 'http://localhost:5000'
export const apiBaseUrl = import.meta.env.MODE === 'portfolio' ? '' : (import.meta.env.VITE_API_BASE_URL || defaultOrigin).replace(/\/+$/, '')
