# ShopSphere

E-commerce platform used to practise DevOps: Terraform, Docker, GitHub Actions, Kubernetes and monitoring.

Status: Stage 6 - branching practice and GitHub workflow

## Run locally

1. Create `.env` in the project root with `DB_PASSWORD` and `JWT_SECRET` (random values).
2. Start everything: `docker compose up -d --build`
3. Open http://localhost:8080

## Structure

- `app/backend`: Node.js API
- `app/frontend`: static storefront served by Nginx
- `terraform/`: AWS infrastructure (state bucket, network)
- `docker-compose.yml`: local full stack