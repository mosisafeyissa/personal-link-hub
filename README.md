# Personal Link Hub

A personal website and link hub built as a component-based system (SWEG5107) with an nginx API gateway, PostgreSQL database, and independent backend microservices.

## Prerequisites

- Docker and Docker Compose
- Node.js 22+ (for local service development and running tests without Docker)

## Quick Start

1. Copy the example environment file:

   ```bash
   cp .env.example .env
   ```

2. Build and start the stack:

   ```bash
   docker compose up --build
   ```

3. Access the API through the gateway:

   - Gateway base URL: `http://localhost:8080`
   - Auth health check: `http://localhost:8080/api/auth/health`
   - Content health check: `http://localhost:8080/api/content/health`
   - Link Hub health check: `http://localhost:8080/api/links/health`
   - Planned internal service ports: `report-service` on `4006`
   - Content health check: `http://localhost:8080/api/content/health`
