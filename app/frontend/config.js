// API address. Locally the backend runs on port 3000.
// In Docker (Stage 5), Nginx will replace this with an empty string and proxy /api instead.
window.API_BASE = 'http://localhost:3000';