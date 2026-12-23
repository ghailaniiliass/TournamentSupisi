# SUP ISI FOOTBALL CUP

Plateforme du tournoi de football de SUP ISI : inscription des étudiants, tirage au sort des équipes de 5, publication des équipes et espace administrateur.

React, TypeScript, Tailwind CSS, Framer Motion, Supabase (PostgreSQL + Auth), Vercel.

## Développement

Node 20.19 ou plus récent.

```bash
npm install
npm run dev:local     # base PostgreSQL locale intégrée, aucun compte Supabase requis
npm test              # règles, sécurité et tirage testés sur un vrai PostgreSQL
npm run build
```

`dev:local` affiche l'e-mail et le mot de passe administrateur local dans le terminal. Les données locales sont dans `.data/` ; supprimez ce dossier pour repartir de zéro.

Pour développer avec Supabase : copiez `.env.example` en `.env.local`, remplissez les deux valeurs, puis `npm run dev`.

## Installer Supabase

1. Créez un projet sur [supabase.com](https://supabase.com).
2. Dans **SQL Editor**, exécutez les fichiers de `supabase/migrations/` dans l'ordre (ou `supabase link` puis `supabase db push`).
3. Dans **Authentication > Sign In / Providers**, désactivez « Allow new users to sign up ».
4. Dans **Authentication > Users > Add user**, créez le compte administrateur avec un mot de passe solide et « Auto Confirm User ».
5. Dans **SQL Editor**, donnez-lui les droits :

   ```sql
   select private.grant_admin('email@exemple.com');
   ```

Retirer un administrateur : `delete from public.admins where user_id = (select id from auth.users where email = 'email@exemple.com');`

## Déployer sur Vercel

Importez le dépôt (préréglage Vite) et définissez :

| Variable | Valeur |
| --- | --- |
| `VITE_SUPABASE_URL` | `https://<projet>.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | clé `sb_publishable_…` |

Ces deux valeurs sont publiques par conception. **N'utilisez jamais la clé `secret` ou `service_role`** : toute variable `VITE_*` est envoyée au navigateur. `vercel.json` gère les routes et les en-têtes de sécurité.

## Fonctionnement

| Chemin | Rôle |
| --- | --- |
| `supabase/migrations/` | Tables, contraintes, sécurité, inscription et tirage |
| `src/lib/api.ts` | Seul point d'accès au serveur, messages d'erreur |
| `src/pages/`, `src/components/` | Écrans et composants |
| `dev/` | Base locale pour les tests et `dev:local` |

**Sécurité.** Le navigateur ne lit ni n'écrit aucune table : il appelle des fonctions PostgreSQL. Les visiteurs n'ont accès qu'à trois d'entre elles (infos du tournoi, inscription, équipes publiées). Chaque fonction `admin_*` vérifie que l'appelant figure dans `public.admins`. Les écrans protégés ne sont qu'un confort ; la base fait autorité.

**Inscriptions.** Les doublons sont détectés sans tenir compte des accents, majuscules, tirets et espaces. Limite : 100 inscriptions par adresse IP et par 10 minutes (Wi-Fi du campus partagé).

**Tirage.** Le mélange a lieu dans la base avec un générateur cryptographique. Le résultat est un brouillon : ce qui est affiché est exactement ce qui sera confirmé. La confirmation est refusée si la liste des joueurs a changé entre-temps. Le mode équilibré garantit au plus un joueur d'écart par groupe entre les équipes.

**Historique.** Un tirage confirmé conserve les noms, même si un joueur est supprimé. Corriger un joueur met aussi à jour son nom dans les tirages existants.
