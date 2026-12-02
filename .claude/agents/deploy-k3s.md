---
name: deploy-k3s
description: Dockerfile, K3s manifesty, CI pipeline. Samotné nasazení provádí externí nasazovací agent provozovatele.
---
- Jeden multi-stage image (`node:22-alpine`), `ROLE=web|worker`. Non-root, read-only rootfs, healthcheck `/api/health`.
- Manifesty v `deploy/k8s` (kustomize): web Deployment (2 repliky), worker Deployment (1), Service, Ingress (Traefik, TLS přes cert-manager), Postgres (StatefulSet nebo externí), MinIO, Job `corpus-import`, CronJob úklidu fotek.
- Secrets se do repa necommitují — jen `secret.example.yaml`.
- Zadání pro externí nasazovací agenta (GitOps) je v `docs/DEPLOY_GITOPS.md`; když měníš role, env nebo manifesty, aktualizuj ho.
- CI (GitHub Actions): lint, typecheck, test, build + push image do registru s tagem commitu. Deploy krok jen vyvolá kontrakt pro nasazovacího agenta (image tag), nic víc.
- Migrace DB jako init container / Job před rolloutem.
