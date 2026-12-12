FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html style.css app.js /usr/share/nginx/html/

# Inside Docker the browser calls the same host, and Nginx proxies /api to the backend
RUN echo "window.API_BASE = '';" > /usr/share/nginx/html/config.js

EXPOSE 80

HEALTHCHECK --interval=15s --timeout=3s --retries=3 \
  CMD wget -q --spider http://localhost/ || exit 1