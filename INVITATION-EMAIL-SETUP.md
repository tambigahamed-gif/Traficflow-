# Envoi des invitations par e-mail

TrafficFlow envoie maintenant les invitations de Workspace avec l’API transactionnelle Resend. Le serveur génère un jeton aléatoire, n’enregistre que son hash dans `workspace_invitations` et place le jeton brut uniquement dans le lien transmis au fournisseur. Le navigateur ne reçoit pas ce jeton.

## Variables serveur

Configurer dans l’environnement serveur utilisé par TrafficFlow :

- `APP_URL` : origine canonique de l’application, par exemple `https://app.exemple.com`, sans chemin.
- `RESEND_API_KEY` : clé API Resend autorisée à envoyer des e-mails.
- `INVITATION_EMAIL_FROM` : expéditeur vérifié dans Resend, par exemple `TrafficFlow <invitations@exemple.com>`.

Ne pas préfixer ces variables par `VITE_`. Ne pas les placer dans le code, le navigateur, Git ou un fichier public. En production, `APP_URL` doit être HTTPS. Après avoir ajouté les variables dans Vercel ou dans l’environnement d’hébergement, redéployer le serveur.

## Préparer Resend

1. Créer ou ouvrir un compte Resend et ajouter le domaine d’envoi.
2. Publier les enregistrements DNS demandés par Resend, puis attendre la vérification du domaine.
3. Créer une clé API avec les droits d’envoi nécessaires.
4. Ajouter les trois variables serveur ci-dessus dans l’environnement de déploiement.
5. Créer une invitation de test vers une boîte que vous contrôlez. Vérifier la réception, le dossier indésirable, l’expéditeur et le lien.

En développement, utiliser un domaine d’envoi autorisé par Resend pour le compte; le domaine de test fourni par Resend est limité à ses destinations de test.

## Parcours d’envoi et d’acceptation

Dans **Équipe & VA**, le propriétaire ou administrateur saisit l’adresse, le rôle et, pour une VA, les permissions du Workspace. Supabase vérifie les places disponibles dans l’abonnement de ce Workspace et crée l’invitation. Le serveur transmet ensuite un e-mail contenant le lien d’acceptation. L’invitation reste liée à l’adresse saisie, au Workspace et à la place réservée dans son abonnement.

Le destinataire ouvre le lien, puis se connecte ou crée un compte avec cette adresse. Après son authentification, Supabase vérifie le hash du jeton, l’adresse e-mail, l’expiration de sept jours et l’absence de révocation ou d’acceptation antérieure. L’invité rejoint le Workspace de l’émetteur; son forfait personnel n’attribue pas la place.

Si Resend renvoie un refus explicite ou si la configuration est absente, TrafficFlow révoque l’invitation créée et affiche une erreur. Un problème réseau peut laisser le résultat de l’envoi incertain; dans ce cas, vérifier le journal des e-mails Resend et la liste des invitations avant de réessayer. L’application ne prétend pas vérifier la livraison finale dans la boîte du destinataire.

## Limites

Resend accepte la demande d’envoi; TrafficFlow ne suit pas les événements de livraison, de rebond ou d’ouverture. Les invitations en attente ne disposent pas d’un bouton de renvoi, car la base ne conserve que le hash du jeton. Pour renvoyer une invitation déjà créée, la révoquer puis en créer une nouvelle.

L’appel d’envoi inclut une clé d’idempotence dérivée de l’identifiant d’invitation afin d’éviter les doublons lors d’une répétition immédiate de la même requête. La clé API reste exclusivement côté serveur.

## Référence

- [API officielle Resend — Send Email](https://resend.com/docs/api-reference/emails/send-email)
