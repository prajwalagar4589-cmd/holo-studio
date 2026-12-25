FROM node:20-alpine AS frontend
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.ts tsconfig.json ./
COPY src ./src
RUN npm run build

# The hosted service serves only the browser UI. AI inference remains on the user's computer.
FROM python:3.12-slim AS runtime
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 HOST=0.0.0.0
WORKDIR /app
COPY preview_server.py ./preview_server.py
COPY --from=frontend /app/dist ./dist
EXPOSE 10000
CMD ["python", "preview_server.py"]
