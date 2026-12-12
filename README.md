# El Fogón Barbacoa — Docker End-to-End DevOps Project

An interactive **pit-smoked barbacoa storefront & REST API** built with **Node.js 24**, packaged with a hardened **multi-stage `Dockerfile`**, orchestrated via **Docker Compose**, automated with **GitHub Actions CI/CD**, and published to **Docker Hub** (`tjodingo/el-fogon-barbacoa`).

```mermaid
flowchart LR
    Code["GitHub Repo<br/>Node.js 24 + Storefront"] --> Test["Unit & API Tests<br/>node --test"]
    Test --> Build["Multi-Stage Docker Build<br/>node:24-alpine (non-root)"]
    Build --> Scan["Trivy Image Scan<br/>HIGH & CRITICAL CVEs"]
    Scan --> Hub["Docker Hub<br/>tjodingo/el-fogon-barbacoa"]
```

---

## Project Structure

| Path | Purpose |
|------|---------|
| `src/server.js` | HTTP server, security headers, static asset serving, graceful shutdown, `/api/*` endpoints |
| `src/store.js` | Barbacoa menu catalog, category/spice filtering, `FOGON10` promo, and 8.5% tax order math |
| `public/index.html` | Interactive storefront UI (menu search, Pit Box Builder, Salsa Bar, Cart Drawer, Pit Tracker) |
| `public/images/` | Custom food photography for hero, quesabarbacoa tacos, pit platters, and elote/consomé |
| `tests/server.test.js` | Integration tests for `/api/health`, `/api/menu`, and `/api/orders` |
| `Dockerfile` | Multi-stage Alpine build (`test` stage + hardened non-root `production` stage + `HEALTHCHECK`) |
| `compose.yaml` | Local/production Compose config (`read_only`, `cap_drop: [ALL]`, `no-new-privileges`) |
| `.github/workflows/docker-cicd.yml` | End-to-end CI/CD: test → build → Trivy scan → multi-arch push to Docker Hub |

---

## 1. Run Locally (Node.js 24+)

```bash
npm test
npm start
# Open http://localhost:8080
```

## 2. Docker End-to-End Workflow

### Build the Image

```bash
docker build -t tjodingo/el-fogon-barbacoa:1.0.0 -t tjodingo/el-fogon-barbacoa:latest .
```

### Run the Container

```bash
docker run -d --name el-fogon-barbacoa -p 8080:8080 --read-only --tmpfs /tmp tjodingo/el-fogon-barbacoa:latest
curl http://localhost:8080/api/health
```

Or run with **Docker Compose**:

```bash
docker compose up -d --build
docker compose logs -f
```

### Push to Docker Hub

```bash
docker login
docker push tjodingo/el-fogon-barbacoa:1.0.0
docker push tjodingo/el-fogon-barbacoa:latest
```

---

## 3. GitHub Actions CI/CD Secrets

To enable automated multi-arch pushes (`linux/amd64`, `linux/arm64`) in `.github/workflows/docker-cicd.yml`, add these repository secrets under **Settings → Secrets and variables → Actions**:

| Secret | Description |
|--------|-------------|
| `DOCKERHUB_USERNAME` | Docker Hub username (`tjodingo`) |
| `DOCKERHUB_TOKEN` | Docker Hub Access Token (Read & Write) |

---

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/health` | Container health status, Node.js version, uptime, and order count |
| `GET` | `/api/menu?category=<name>&spice=<level>` | Filter barbacoa menu items by category or spice level |
| `POST` | `/api/orders` | Place an order (`promoCode: "FOGON10"` gives 10% off before 8.5% tax) |
| `GET` | `/api/orders/:orderId` | Look up an existing order by ID |
