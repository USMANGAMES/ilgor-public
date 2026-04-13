/** Backend API manzili (.env: VITE_API_BASE_URL yoki JOBBOT_API_BASE_URL) */
export function getApiBaseMain(): string {
  return (
    process.env.VITE_API_BASE_URL?.trim() ||
    process.env.JOBBOT_API_BASE_URL?.trim() ||
    'http://127.0.0.1:3001'
  ).replace(/\/$/, '')
}
