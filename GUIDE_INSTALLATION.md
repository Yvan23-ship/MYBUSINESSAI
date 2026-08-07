# Installation de la base de données et de l'IA Économia

Cette version utilise deux services disposant d'une offre gratuite :

- Supabase : PostgreSQL, authentification, stockage et fonctions backend.
- Google AI Studio : API Gemini avec le modèle `gemini-2.5-flash-lite`.

## 1. Créer la base Supabase

1. Créez un compte sur https://supabase.com.
2. Créez un nouveau projet.
3. Ouvrez `SQL Editor` dans Supabase.
4. Copiez tout le fichier `supabase/migrations/202608010001_economia_initial_schema.sql`.
5. Collez-le dans l'éditeur SQL puis cliquez sur `Run`.
6. Exécutez ensuite `supabase/migrations/202608010002_economia_educational_videos.sql` de la même manière.
7. Exécutez `supabase/migrations/202608010003_admin_security.sql`.
8. Exécutez enfin `supabase/migrations/202608010004_verification_requests.sql`.

Les scripts créent les profils, boutiques, catégories, annonces, stories, vidéos éducatives, suivi de visionnage, messages, commandes, avis, notifications, signalements, historique IA, espaces de stockage et règles de sécurité RLS.

## Vidéos éducatives

- Formats acceptés : MP4, WebM et MOV.
- Taille maximale : 50 Mo, pour rester adaptée à l'offre gratuite.
- Une nouvelle vidéo reçoit le statut `pending` et doit être validée depuis l'administration.
- Les fichiers sont stockés dans le bucket public `educational-videos`, mais seul le propriétaire peut les ajouter, les modifier ou les supprimer.
- Pour réduire la consommation de bande passante, conseillez aux créateurs d'exporter en 720p ou 1080p avec une compression web.

## Créer votre compte administrateur

1. Créez d'abord un compte normal dans Économia avec votre adresse e-mail.
2. Ouvrez le SQL Editor de Supabase.
3. Exécutez cette commande en remplaçant l'adresse :

```sql
update public.profiles
set role = 'admin'
where id = (
  select id from auth.users
  where email = 'admin@votre-domaine.com'
);
```

4. Ouvrez l'adresse privée d'administration : `https://votre-domaine.com/?admin=1`.
5. Utilisez l'e-mail du compte promu et le mot de passe choisi lors de son inscription.

Aucun bouton administrateur n'est affiché sur le site public. Il n'existe plus de code administrateur de démonstration. Conservez l'adresse d'administration et vos identifiants dans un gestionnaire de mots de passe.

## Certification des utilisateurs

- Un membre connecté peut ouvrir son profil et cliquer sur `Demander le badge`.
- Il présente son activité et envoie sa demande.
- L'administrateur examine la demande dans `Certifications`, puis la valide ou la refuse.
- L'administrateur peut aussi créer directement un compte certifié depuis `Utilisateurs`.
- Déployez la fonction sécurisée nécessaire :

```bash
supabase functions deploy admin-create-user --no-verify-jwt
```

Cette fonction vérifie le rôle administrateur côté serveur avant de créer le compte. Un utilisateur normal ne peut ni se certifier lui-même ni s'attribuer le rôle administrateur.

## Partager une publication

- Ouvrez une offre ou une vidéo et cliquez sur `Partager`.
- Sur téléphone, le menu de partage natif s'ouvre. Sur ordinateur, le lien est copié.
- Le lien utilise `?offre=...` ou `?video=...` et ouvre directement la publication.
- Une publication Supabase n'est visible par les autres utilisateurs qu'après sa validation dans l'administration.
- Une publication créée uniquement en mode démonstration local ne peut pas être consultée depuis un autre appareil. Configurez Supabase pour le partage public réel.

## 2. Connecter React à Supabase

1. Copiez `.env.example` vers un nouveau fichier nommé `.env.local`.
2. Dans Supabase, ouvrez `Project Settings`, puis `API`.
3. Copiez l'URL du projet dans `VITE_SUPABASE_URL`.
4. Copiez la clé publishable dans `VITE_SUPABASE_PUBLISHABLE_KEY`.
5. Redémarrez le serveur de développement.

La clé publishable peut être utilisée dans React parce que la base est protégée par RLS. N'utilisez jamais une clé `secret` ou `service_role` dans React.

## 3. Activer gratuitement Gemini

1. Ouvrez https://aistudio.google.com/apikey.
2. Créez une clé API Gemini gratuite.
3. Installez la CLI Supabase si nécessaire : `npm install -g supabase`.
4. Connectez la CLI : `supabase login`.
5. Liez le projet : `supabase link --project-ref VOTRE_REFERENCE`.
6. Enregistrez le secret : `supabase secrets set GEMINI_API_KEY=VOTRE_CLE_GEMINI`.
7. Déployez la fonction : `supabase functions deploy ai-assistant --no-verify-jwt`.

La clé Gemini reste uniquement dans la fonction backend. Elle n'est pas incluse dans le code React ni dans le navigateur.

## 4. Sécuriser la production

- Utilisez uniquement un vrai compte dont `profiles.role = 'admin'`.
- Configurez `ALLOWED_ORIGIN` avec le domaine du site : `supabase secrets set ALLOWED_ORIGIN=https://votre-domaine.com`.
- Vérifiez les quotas gratuits dans Google AI Studio avant le lancement.
- Activez la confirmation des e-mails et choisissez les pays autorisés pour l'authentification téléphonique.
- Testez chaque politique RLS avec un acheteur, un vendeur et un administrateur.

## Fonctionnement sans configuration

Le prototype continue à afficher ses données locales. L'assistant IA indique simplement que Supabase doit être configuré. Dès que les variables et la fonction sont déployées, l'application utilise l'API réelle.