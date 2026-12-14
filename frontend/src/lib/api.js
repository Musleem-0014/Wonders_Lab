import axios from 'axios';

// Configure Axios with the base URL of our backend
const api = axios.create({
    baseURL: `http://${window.location.hostname}:5000/api`, // Dynamic LAN IP
    headers: {
        'Content-Type': 'application/json',
    },
});

// Interceptor to inject Admin JWT or Student Access config if needed
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('admin_token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

export default api;
