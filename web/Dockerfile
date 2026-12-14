# 1. Compila la app con Node: el mismo `npm run build` que en tu PC.
#    dist/ sale completo, con YoWASP adentro (lo copia vite.config.ts).
#    BASE_PATH es el prefijo público sin barra final; vacío = raíz del dominio.
FROM node:24-alpine AS build
WORKDIR /web
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG BASE_PATH=
RUN VITE_BASE_PATH="${BASE_PATH}/" npm run build

# 2. El nginx del Hub con lo compilado. Nada más.
FROM nginx:1.30-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /web/dist /usr/share/nginx/html
