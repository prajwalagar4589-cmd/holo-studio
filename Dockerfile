# Build the browser workspace with a pinned Node major version.
FROM node:20-alpine AS frontend
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY index.html vite.config.ts tsconfig.json ./
COPY src ./src
RUN npm run build

# Serve the static app and Python API from one origin.
FROM python:3.12-slim AS runtime
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 HOST=0.0.0.0
WORKDIR /app
COPY service ./service
COPY --from=frontend /app/dist ./dist
EXPOSE 8000
CMD ["python", "service/scene_service.py"]
