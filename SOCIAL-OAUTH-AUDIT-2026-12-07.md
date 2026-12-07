# Audit OAuth social TrafficFlow — 7 décembre 2026

## Périmètre et précautions

Audit et corrections statiques réalisés dans la copie isolée `/home/ubuntu/trafficflow-media-linkpages-20261205`, branche `feature/media-library-link-pages-20261205`, HEAD initial `dfe66d240334c34e6f04250a03e82ea855d08f2d`. Le code source local a été modifié uniquement dans cette copie. Aucun push, déploiement Vercel, changement Supabase, lecture de valeurs secrètes ou application de migration n’a été effectué.

## Diagnostic confirmé

- Les routes Express `GET /api/social/oauth/:platform/start` et `GET /callback` existaient, mais l’interface appelait auparavant un message « Configuration API requise » au lieu de ces routes.
- La route de démarrage acceptait un Workspace/compte provenant de la requête sans authentifier la session Supabase.
- Le callback utilisait le client `service_role` pour modifier le compte et ne revalidait pas l’utilisateur, son appartenance au Workspace ni sa permission sur le compte.
- Le state contenait des valeurs lisibles et n’était pas temporellement expirant; le code X/PKCE était inclus dans ce state. Une clé de signature fixe de secours permettait un état prévisible en cas d’absence de secrets.
- `redirect_uri` était dérivée de l’en-tête Host en l’absence d’`APP_URL`, ce qui peut produire une URL qui ne correspond pas à celle enregistrée chez le fournisseur.
- L’URL d’autorisation TikTok utilisait `client_id` à la place de `client_key`.
- La configuration d’une variable seule ne crée pas l’application OAuth chez le fournisseur, n’autorise pas son callback, ne crée pas/relie une fiche de compte et n’accorde pas les scopes/API nécessaires.

La comparaison statique du commit production Vercel indiqué dans l’audit antérieur (`47f768fd8d0797bedb63ec04a4f16101e53eff30`, `main`) avec le HEAD local de la branche feature confirme que le fichier `server/integrations/social-oauth.ts` était identique dans les deux versions avant correction. Cette version contenait donc les défauts ci-dessus. Le HEAD local `dfe66d2` n’est pas le commit déployé. Les corrections ci-dessous ne sont donc pas dans le déploiement courant tant qu’elles ne sont pas intégrées à la branche déployée puis redéployées.

## Corrections locales réalisées

- Authentification Bearer Supabase obligatoire avant démarrage et avant finalisation OAuth.
- Vérification côté serveur, puis nouvelle vérification avant mise à jour : membre actif dans le Workspace, compte exact, plateforme attendue et permission effective. Les règles correspondent à `private.can_access_account` et `private.has_workspace_permission` de `0001_trafficflow_v2.sql` : owner/admin; manager affecté au compte; VA active avec `manage_social_accounts` dans permissions de Workspace et de l’affectation.
- Mise à jour du compte via le client Supabase authentifié, donc sous RLS, et non par la clé `service_role` pour cette action utilisateur.
- State opaque chiffré/authentifié avec AES-256-GCM, durée de 10 minutes, secret serveur obligatoire d’au moins 32 caractères, nonce associé à un cookie HttpOnly `SameSite=Lax`; le code fournisseur et le verifier PKCE X passent par un cookie HttpOnly éphémère. Le code est échangé uniquement après nouvelle authentification et vérification des droits.
- `APP_URL` canonique obligatoire en production et HTTPS exigé. Réponses d’erreur navigateur génériques; les corps d’erreur fournisseur et tokens ne sont pas renvoyés au navigateur.
- Correction de `client_key` pour TikTok.
- UI reliée aux routes OAuth, avec gestion des retours succès/erreur, rafraîchissement des comptes, états de chargement, explications des prérequis et droits manager/VA. La création d’une fiche est explicitement distinguée de la connexion réelle.
- Documentation des variables par fournisseur et des URI de retour exactes.
- Tests couvrant le refus sans session, le refus des accès étrangers/suspendus/incomplets, l’expiration et l’altération du state et la répétition du callback sans le cookie transaction.

## Limite à ne pas masquer

Aucune migration ni stockage persistant de nonce n’a été ajouté, conformément au périmètre. Le cookie de transaction est consommé/effacé dans le navigateur et le code d’autorisation fournisseur est normalement à usage unique; ce mécanisme n’est pas un registre global atomique multi-instance en cas de vol/duplication préalable de tous les éléments du navigateur. Un nonce consommable global nécessiterait un stockage serveur partagé et une migration/autorisation distincte.

## Vérifications

- `pnpm check` : réussi.
- `pnpm exec vitest run --exclude server/supabase.credentials.test.ts` : **19 fichiers, 72 tests réussis**.
- `pnpm build` : réussi (Vite, serveur Node, bundle API Vercel). Avertissement non bloquant : le bundle JS frontal dépasse 500 kB minifié.
- `pnpm test` complet : 72 tests réussis; l’unique échec est le test réseau existant `server/supabase.credentials.test.ts`, qui échoue avec `ENOTFOUND mhwvpwbjngeevgvskyuq.supabase.co`. Cela ne valide ni n’invalide les credentials du projet distant; DNS n’était pas résoluble depuis cet environnement.
- Pas de test réel avec les consoles développeur, comptes sociaux ou la base Supabase de production. Les migrations locales `0015` et `0016` ne sont pas vérifiées comme appliquées à la base cible.

## Étapes nécessaires avant connexion réelle

1. Intégrer ces changements dans une branche déployée et redéployer séparément — aucune de ces actions n’a été réalisée.
2. Configurer l’origine canonique `APP_URL`, `SOCIAL_OAUTH_STATE_SECRET` (32+ caractères), `SOCIAL_TOKEN_ENCRYPTION_KEY` et les bons identifiants développeur du réseau dans l’environnement serveur concerné; redéployer après mise à jour des variables.
3. Enregistrer dans l’application développeur l’URI exacte `APP_URL/api/social/oauth/<Plateforme>/callback` (respecter casse et chemin) et demander les permissions/scopes requis.
4. Vérifier sans réappliquer aveuglément que la base cible possède les champs OAuth utilisés, notamment ceux des migrations `0015` et `0016`; aucune migration n’a été exécutée ici.
5. Se connecter dans TrafficFlow, créer ou choisir une fiche autorisée, cliquer **Connecter avec [réseau]**, autoriser le fournisseur et vérifier le retour, le statut et le stockage chiffré sans afficher de token.

Une réussite de build ou de tests unitaires ne signifie pas qu’une intégration OAuth fournisseur est opérationnelle. Chaque réseau doit être essayé avec ses identifiants, permissions et un vrai compte de test avant toute promesse de fonctionnement.
