# TrafficFlow — connexions OAuth sociales

Ce document décrit le parcours OAuth présent dans le code local de la branche `feature/media-library-link-pages-20261205`. Cela ne prouve pas que les applications développeur, leurs permissions, les variables de production ou le projet Supabase soient correctement configurés. Aucune connexion fournisseur n’a été validée de bout en bout avec de vrais comptes dans le cadre de cette correction.

## Parcours utilisateur

1. Connectez-vous à TrafficFlow avec Supabase Auth et ouvrez le Workspace voulu.
2. Dans **Comptes sociaux**, ajoutez une fiche en choisissant la plateforme, le nom et le handle. La fiche seule ne connecte pas le compte.
3. Cliquez sur **Connecter avec [réseau]**. Le serveur vérifie le Bearer Supabase, l’appartenance active au Workspace, la plateforme et le droit de gérer cette fiche.
4. TrafficFlow redirige vers la page d’autorisation officielle du réseau. L’utilisateur choisit les autorisations demandées et revient vers TrafficFlow.
5. Le callback vérifie un state chiffré et authentifié, expirant après 10 minutes et lié à un cookie HttpOnly propre à la session navigateur. Le code du fournisseur reste dans un cookie HttpOnly à courte durée; le navigateur rappelle ensuite l’API avec le Bearer Supabase de l’utilisateur.
6. Le serveur revalide l’identité et les permissions, échange le code fournisseur, demande l’identité du compte et met à jour uniquement la fiche et le Workspace désignés. Les jetons sont chiffrés côté serveur. L’écran rafraîchit la fiche et présente le résultat.

Pour un rôle `manager`, le membre doit être actif et affecté à ce compte. Pour une VA, le membre doit être actif, disposer de `manage_social_accounts` dans ses permissions Workspace et avoir la même permission dans l’affectation du compte. Owner et admin suivent les règles existantes du SQL/RLS.

## Routes locales

- `GET /api/social/oauth/:platform/start?workspaceId=…&accountId=…` — requiert `Authorization: Bearer <access_token Supabase>`; retourne une URL d’autorisation si la session et les droits sont valides.
- `GET /api/social/oauth/:platform/callback` — destination enregistrée chez le fournisseur; valide le state et le cookie transaction, puis redirige vers l’interface sans laisser le code OAuth dans l’URL de destination.
- `POST /api/social/oauth/:platform/complete` — requiert à nouveau un Bearer Supabase valide et le cookie HttpOnly temporaire; contrôle l’utilisateur et les droits avant l’échange et la mise à jour sous les politiques RLS du client authentifié.

Les erreurs renvoyées au navigateur sont des codes génériques; les corps d’erreur fournisseur et les jetons ne sont pas transmis à l’interface. Le serveur n’utilise pas le client `service_role` pour le démarrage ou la finalisation déclenchés par l’utilisateur.

## Configuration serveur à fournir

Variables publiques déjà attendues par l’application :

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY` — jamais une clé service-role côté navigateur

Variables serveur communes :

- `APP_URL` — origine canonique complète, sans chemin, par exemple `https://app.exemple.com`; HTTPS est obligatoire en production.
- `SOCIAL_OAUTH_STATE_SECRET` — secret aléatoire dédié, au moins 32 caractères. Il n’y a volontairement aucun secret de secours codé en dur.
- `SOCIAL_TOKEN_ENCRYPTION_KEY` — secret utilisé pour chiffrer et déchiffrer les jetons sociaux; conserver la même valeur pour les instances qui doivent les lire.
- `SUPABASE_SERVICE_ROLE_KEY` — réservé aux tâches serveur privilégiées déjà existantes; ne pas la mettre dans une variable `VITE_*` ni dans le navigateur. Le callback OAuth mis à jour utilise un client utilisateur soumis à RLS.

Identifiants développeur des réseaux (ID et secret uniquement côté serveur) :

| Réseau | Variables acceptées |
|---|---|
| Instagram | `INSTAGRAM_CLIENT_ID` + `INSTAGRAM_CLIENT_SECRET`, ou `META_APP_ID` + `META_APP_SECRET` |
| Facebook | `FACEBOOK_CLIENT_ID` + `FACEBOOK_CLIENT_SECRET`, ou Meta |
| Threads | `THREADS_CLIENT_ID` + `THREADS_CLIENT_SECRET`, ou Meta |
| TikTok | `TIKTOK_CLIENT_KEY` + `TIKTOK_CLIENT_SECRET` |
| YouTube | `YOUTUBE_CLIENT_ID` + `YOUTUBE_CLIENT_SECRET`, ou `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` |
| LinkedIn | `LINKEDIN_CLIENT_ID` + `LINKEDIN_CLIENT_SECRET` |
| X | `X_CLIENT_ID` + `X_CLIENT_SECRET` |

La présence d’un nom de variable dans Vercel ne prouve ni que sa valeur soit correcte, ni qu’elle soit disponible dans le bon environnement (Production/Preview/Development). Après toute modification de variable, il faut redéployer l’environnement concerné.

## URL de retour à enregistrer

Dans chaque application développeur, autorisez exactement l’URL correspondant à `APP_URL` :

- `https://<domaine>/api/social/oauth/Instagram/callback`
- `https://<domaine>/api/social/oauth/Facebook/callback`
- `https://<domaine>/api/social/oauth/Threads/callback`
- `https://<domaine>/api/social/oauth/TikTok/callback`
- `https://<domaine>/api/social/oauth/YouTube/callback`
- `https://<domaine>/api/social/oauth/LinkedIn/callback`
- `https://<domaine>/api/social/oauth/X/callback`

Respectez casse, protocole, domaine et chemin. `APP_URL` doit être la même origine que celle autorisée, sans slash final nécessaire. Les URL Vercel de preview ne sont pas interchangeables avec l’URL de production : chaque URI utilisée doit être autorisée par le fournisseur.

## Supabase et base de données

Le callback écrit maintenant avec le client Supabase de la session utilisateur et est donc soumis aux politiques RLS de `social_accounts`. Les champs OAuth/chiffrement apparaissent dans la migration locale `0015_social_oauth_publication_worker.sql`; des champs d’état/renouvellement sont ajoutés dans `0016_social_oauth_refresh_status.sql`. **Ces migrations n’ont pas été appliquées ni vérifiées dans le cadre de cette correction.** Vérifiez leur présence et leur compatibilité dans la base cible avant de tester une vraie connexion. Aucune migration n’a été exécutée pendant ce travail.

Les clés réseau seules ne suffisent donc pas : il faut aussi l’URL de retour autorisée dans la console du réseau, `APP_URL`, le secret de state, la clé de chiffrement, une session TrafficFlow encore valide, une fiche de compte, les droits Workspace, les champs de base et les permissions approuvées par le fournisseur.

## Notes et limites

- TikTok utilise `client_key` dans la demande d’autorisation et l’échange de code.
- X utilise PKCE; le verifier est gardé dans le cookie de transaction HttpOnly, pas dans le state lisible.
- Le state est chiffré/authentifié par AES-256-GCM, lié à un cookie du navigateur et expirant; le cookie est effacé au callback. Sans migration ni stockage serveur de nonce, la consommation à usage unique est liée au navigateur/cookie et n’est pas un registre global atomique multi-instance.
- Le renouvellement automatique des jetons n’est pas pris en charge ici pour Instagram, Facebook et Threads par le helper commun actuel.
- Les scopes demandés, les types de compte admissibles, les audits de publication et l’accès aux API changent selon les programmes fournisseurs. Les permissions doivent être confirmées dans chaque console et auprès des fournisseurs.
- Une connexion OAuth réussie ne prouve pas que la publication automatique, les interactions ou les analytics sont disponibles. Ces capacités dépendent des APIs, scopes, formats, revues et tests réels séparés.
- Ne publiez jamais les secrets d’application ou jetons dans le navigateur, un ticket, une capture d’écran ou le dépôt Git.

## Vérification après configuration

1. Confirmez les variables dans le bon environnement serveur sans afficher leurs valeurs.
2. Confirmez que l’URI de retour exacte de chaque application correspond à `APP_URL`.
3. Confirmez les migrations requises dans la base cible sans les réappliquer aveuglément.
4. Vérifiez que la connexion Supabase de l’utilisateur fonctionne et que le Workspace/compte est accessible selon son rôle.
5. Depuis une fiche de test autorisée, lancez une seule connexion, acceptez les permissions, puis vérifiez le retour UI et le statut du compte.
6. Vérifiez côté serveur/base que le jeton est présent uniquement sous forme chiffrée; ne l’affichez ni dans les logs ni dans le navigateur.
7. Testez séparément l’expiration/renouvellement et chaque capacité fournisseur avant d’activer la publication réelle.

## Références fournisseurs

- [Instagram Platform](https://developers.facebook.com/documentation/instagram-platform/overview)
- [Facebook Pages API](https://developers.facebook.com/documentation/pages-api/overview)
- [Threads API](https://developers.facebook.com/documentation/threads)
- [TikTok Login Kit](https://developers.tiktok.com/doc/login-kit-web)
- [TikTok Content Posting API](https://developers.tiktok.com/doc/content-posting-api-get-started)
- [YouTube OAuth](https://developers.google.com/youtube/v3/guides/authentication)
- [LinkedIn authorization code flow](https://learn.microsoft.com/en-us/linkedin/shared/authentication/authorization-code-flow)
- [X OAuth 2.0 PKCE](https://docs.x.com/fundamentals/authentication/oauth-2-0/authorization-code.md)

Vérifiez les URLs, scopes et exigences directement dans les consoles développeur des plateformes avant une mise en production.
