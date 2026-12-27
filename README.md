# Économia — Plateforme Économique Africaine

> L'écosystème numérique qui inspire, connecte et développe les acteurs économiques africains : marketplace, services, opportunités et contenu entrepreneurial.

## 🧱 Stack

- **Frontend** — React 19, TypeScript, Vite 7, Tailwind CSS 4, Framer Motion, Leaflet, lucide-react
- **Backend** — Supabase (PostgreSQL + Auth + RLS + Edge Functions), projet **MyBUsinessAI** (`nisvrlubbushjzzhjrcc`, eu-west-3)
- **Déploiement** — Vercel (projet `economia`, équipe visiontech1) : https://economia-visiontech1.vercel.app

## 📂 Structure

```
src/
  App.tsx              Application complète (SPA, onglets : accueil, recherche, publier, messages, profil…)
  main.tsx             Point d'entrée React
  components/          Stories.tsx, LeafletMap.tsx
  lib/                 supabase.ts (client), database.ts, orders.ts, messages.ts,
                       notifications.ts, stories.ts, geo.ts, ai.ts, cn.ts
supabase/
  migrations/          Migrations SQL (schéma MVP, stories, vérification, escrow, wallet…)
  functions/           Edge Functions : wallet, order-escrow (déployées), admin-create-user (déployée)
  config.toml          verify_jwt par fonction
```

## ▶️ Développement local

```bash
cp .env.example .env.local   # renseigner VITE_SUPABASE_URL et VITE_SUPABASE_PUBLISHABLE_KEY
npm ci
npm run dev
```

## 🏗️ Build & déploiement

```bash
npm run build      # produit dist/index.html (single-file)
npm run typecheck  # tsc --noEmit
```

Le déploiement production est fait depuis la branche via l'API Vercel (projet `economia`,
build `npm run build`, output `dist`, Node 26.x). Les variables `VITE_SUPABASE_URL` et
`VITE_SUPABASE_PUBLISHABLE_KEY` sont définies sur le projet Vercel (production + preview).

## 🔐 Sécurité

- `.env.local` et les fichiers d'état Supabase CLI ne sont **pas** versionnés.
- La clé publishable Supabase est conçue pour le navigateur (RLS côté base). La clé
  `service_role` ne doit jamais être exposée au frontend.
- Les Edge Functions sensibles vérifient elles-mêmes l'appelant (JWT + rôle `admin`).
- Ne jamais committer de secrets : utilisez `.env.local` / les secrets Vercel.
