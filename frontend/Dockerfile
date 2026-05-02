FROM --platform=$BUILDPLATFORM node:18-bullseye-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --legacy-peer-deps

COPY . .
ENV VITE_JAVA_API_URL=http://localhost:8080
ENV VITE_PYTHON_API_URL=http://localhost:8000
RUN npm run build

FROM nginx:1.25-bullseye
COPY --from=build /app/build /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 3000
CMD ["nginx", "-g", "daemon off;"]
