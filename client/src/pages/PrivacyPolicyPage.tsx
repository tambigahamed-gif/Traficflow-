import { ArrowLeft, ExternalLink, Mail, ShieldCheck } from "lucide-react";
import { Link } from "wouter";
import { useEffect } from "react";

const sections = [
  ["responsable", "Responsable et contact"],
  ["donnees", "Données traitées"],
  ["comptes", "Comptes et espaces de travail"],
  ["reseaux", "Connexions aux réseaux sociaux"],
  ["tokens", "Jetons OAuth et sécurité"],
  ["contenus", "Contenus, médias et pages publiques"],
  ["cookies", "Cookies et stockage du navigateur"],
  ["statistiques", "Statistiques et analyses"],
  ["prestataires", "Prestataires et services tiers"],
  ["conservation", "Durée de conservation"],
  ["droits", "Vos droits"],
  ["suppression", "Suppression des données et du compte"],
];

export default function PrivacyPolicyPage() {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Politique de confidentialité | TrafficFlow";
    return () => { document.title = previousTitle; };
  }, []);

  return <div className="min-h-screen bg-slate-50 text-slate-800 dark:bg-slate-950 dark:text-slate-200">
    <header className="border-b border-slate-200/80 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
        <Link href="/" className="text-lg font-black tracking-tight text-slate-950 dark:text-white">Traffic<span className="text-violet-600">Flow</span></Link>
        <Link href="/" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 transition hover:border-violet-300 hover:text-violet-700 dark:border-slate-700 dark:text-slate-300 dark:hover:text-violet-300"><ArrowLeft size={15} />Retour au site</Link>
      </div>
    </header>

    <main className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-14">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-violet-700 via-indigo-700 to-slate-900 px-6 py-9 text-white shadow-xl shadow-violet-950/10 sm:px-10 sm:py-12">
        <div className="absolute -right-12 -top-20 h-64 w-64 rounded-full border border-white/10" />
        <div className="absolute -right-1 top-14 h-36 w-36 rounded-full border border-white/10" />
        <div className="relative max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-violet-100"><ShieldCheck size={14} />TRANSPARENCE ET VIE PRIVÉE</div>
          <h1 className="mt-5 text-3xl font-black tracking-tight sm:text-5xl">Politique de confidentialité</h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-indigo-100 sm:text-base">Cette page explique quelles données TrafficFlow traite, pourquoi elles le sont et comment demander leur accès ou leur suppression.</p>
          <p className="mt-5 text-xs font-medium text-indigo-200">Dernière mise à jour : 8 décembre 2026</p>
        </div>
      </section>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
        <nav aria-label="Sommaire de la politique" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:sticky lg:top-6">
          <p className="px-3 pb-2 text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Dans cette page</p>
          <div className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-1">{sections.map(([id, title]) => <a key={id} href={`#${id}`} className="rounded-lg px-3 py-2 text-xs font-medium leading-5 text-slate-600 transition hover:bg-violet-50 hover:text-violet-700 dark:text-slate-300 dark:hover:bg-violet-950/40 dark:hover:text-violet-200">{title}</a>)}</div>
        </nav>

        <article className="min-w-0 rounded-3xl border border-slate-200 bg-white px-6 py-7 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:px-10 sm:py-10">
          <div className="mb-8 rounded-2xl border border-violet-100 bg-violet-50/70 p-4 text-sm leading-6 text-violet-950 dark:border-violet-900/50 dark:bg-violet-950/30 dark:text-violet-100">TrafficFlow traite les données nécessaires au fonctionnement de votre espace, aux contenus que vous y ajoutez et aux intégrations que vous choisissez d’autoriser. Les connexions aux réseaux sociaux restent soumises à votre consentement et aux autorisations accordées par chaque plateforme.</div>

          <section id="responsable" className="scroll-mt-8 border-b border-slate-100 pb-7 dark:border-slate-800">
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">Responsable et contact</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">TrafficFlow est le service qui traite les données décrites dans cette politique. Pour toute question relative à la vie privée ou pour exercer vos droits, écrivez à <a className="font-semibold text-violet-700 underline decoration-violet-300 underline-offset-4 dark:text-violet-300" href="mailto:shoppingchariow@gmail.com">shoppingchariow@gmail.com</a>. Indiquez l’adresse e-mail associée à votre compte et l’espace de travail concerné. N’envoyez jamais votre mot de passe ni vos jetons d’accès.</p>
          </section>

          <section id="donnees" className="scroll-mt-8 border-b border-slate-100 py-7 dark:border-slate-800">
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">Données traitées</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Selon les fonctions que vous utilisez, TrafficFlow peut traiter :</p>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-slate-600 marker:text-violet-500 dark:text-slate-300">
              <li>les identifiants de compte, l’adresse e-mail, le nom de profil et les informations nécessaires à l’authentification;</li>
              <li>les espaces de travail, rôles, invitations et paramètres d’équipe;</li>
              <li>les profils sociaux ajoutés, leurs identifiants et noms publics, leur état de connexion et les statistiques renvoyées par leurs plateformes;</li>
              <li>les textes de publications, brouillons, dates de programmation, médias téléversés et métadonnées associées;</li>
              <li>les réglages et instructions de vos assistants IA, ainsi que les demandes envoyées à une fonction IA;</li>
              <li>les contenus de Link Pages, les visites et clics associés, et un identifiant de visite pseudonyme lorsqu’il est fourni par le navigateur;</li>
              <li>les demandes de support que vous soumettez, les notifications, les données d’abonnement et les événements techniques nécessaires au fonctionnement du service;</li>
              <li>lorsqu’une transaction est enregistrée, ses métadonnées telles que le forfait, le montant, la devise, la référence et le statut. Le schéma actuel ne contient pas de numéro de carte bancaire.</li>
            </ul>
          </section>

          <section id="comptes" className="scroll-mt-8 border-b border-slate-100 py-7 dark:border-slate-800">
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">Comptes et espaces de travail</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Vous pouvez créer un compte avec une adresse e-mail et un mot de passe, ou utiliser Google lorsque cette option est activée. Supabase Auth gère la session d’authentification. TrafficFlow reçoit l’identifiant du compte et les informations de profil disponibles, comme le nom et l’adresse e-mail.</p>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Les membres d’un espace de travail peuvent voir les données auxquelles leur rôle et leurs permissions leur donnent accès. Les invitations peuvent contenir l’adresse e-mail du destinataire, le rôle proposé et l’état de l’invitation.</p>
          </section>

          <section id="reseaux" className="scroll-mt-8 border-b border-slate-100 py-7 dark:border-slate-800">
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">Connexions aux réseaux sociaux</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Quand une connexion est disponible et que vous la choisissez, le parcours OAuth de la plateforme vous demande d’autoriser certains accès. TrafficFlow ne reçoit que les informations et permissions accordées par vous et par la plateforme. Une intégration affichée dans l’interface ne signifie pas qu’un compte est déjà connecté.</p>
            <ul className="mt-3 space-y-3 text-sm leading-7 text-slate-600 dark:text-slate-300">
              <li><strong className="text-slate-900 dark:text-white">Instagram :</strong> informations de base du compte professionnel, médias et statistiques; la publication peut être demandée si elle est activée et autorisée.</li>
              <li><strong className="text-slate-900 dark:text-white">Facebook :</strong> informations de Pages, liste et engagement des Pages, statistiques et, si autorisé, gestion de publications.</li>
              <li><strong className="text-slate-900 dark:text-white">TikTok :</strong> informations de profil, vidéos et statistiques de compte; l’accès de publication dépend des permissions accordées et de l’approbation TikTok.</li>
              <li><strong className="text-slate-900 dark:text-white">YouTube :</strong> informations de chaîne, consultation ou téléversement de vidéos et statistiques YouTube Analytics selon les permissions accordées.</li>
              <li><strong className="text-slate-900 dark:text-white">Threads :</strong> informations de base, statistiques et publication de contenu si ces accès sont accordés.</li>
              <li><strong className="text-slate-900 dark:text-white">X :</strong> profil, consultation ou publication de contenus et accès aux médias selon les permissions accordées.</li>
              <li><strong className="text-slate-900 dark:text-white">LinkedIn :</strong> profil et publication autorisée par l’application et les produits approuvés par LinkedIn.</li>
            </ul>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Les plateformes peuvent limiter les permissions disponibles, demander une vérification de l’application ou modifier leurs conditions. Vous pouvez retirer l’autorisation depuis les réglages de sécurité ou d’applications connectées du réseau concerné.</p>
          </section>

          <section id="tokens" className="scroll-mt-8 border-b border-slate-100 py-7 dark:border-slate-800">
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">Jetons OAuth et sécurité</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Lorsqu’un compte social est relié, TrafficFlow peut traiter un jeton d’accès, un jeton de renouvellement, l’identifiant du compte externe, les permissions accordées et leurs dates d’expiration. Le serveur chiffre les jetons sociaux avant leur enregistrement dans la base de données. Le code actuel utilise AES-256-GCM et une clé d’environnement gardée côté serveur.</p>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Les mots de passe d’authentification sont gérés par Supabase Auth et ne sont pas utilisés comme jetons OAuth. Les clés privées des applications sociales et les clés d’administration ne doivent pas être exposées dans le navigateur. Les contrôles d’accès reposent notamment sur l’authentification, les rôles, les permissions et les politiques RLS configurées dans Supabase. TrafficFlow ne revendique pas de certification de sécurité.</p>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">La suppression locale d’une fiche de compte ne révoque pas nécessairement l’autorisation auprès du réseau social. Pour interrompre l’accès externe, retirez aussi TrafficFlow des applications autorisées dans les réglages du réseau.</p>
          </section>

          <section id="contenus" className="scroll-mt-8 border-b border-slate-100 py-7 dark:border-slate-800">
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">Contenus, médias et pages publiques</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Les brouillons, textes, médias, calendriers, assistants et paramètres que vous enregistrez restent associés à votre espace de travail. Les fichiers sont conservés dans un espace de stockage configuré comme privé. Des liens d’accès temporaires peuvent être créés pour les afficher dans l’application.</p>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Quand vous publiez une Link Page, son titre, sa biographie, son avatar, ses liens et les médias que vous choisissez d’y afficher deviennent accessibles aux visiteurs de cette page. TrafficFlow enregistre des événements de visite et de clic pour fournir des statistiques. Ne publiez pas d’informations que vous ne souhaitez pas rendre publiques.</p>
          </section>

          <section id="cookies" className="scroll-mt-8 border-b border-slate-100 py-7 dark:border-slate-800">
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">Cookies et stockage du navigateur</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Le client TrafficFlow conserve la session Supabase dans le stockage local du navigateur afin de maintenir votre connexion. Il peut aussi y enregistrer des préférences d’interface comme le thème, le mode d’utilisation, l’espace choisi ou l’état du menu. Ces éléments servent au fonctionnement et à la personnalisation de l’application.</p>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Les parcours d’authentification ou les prestataires peuvent utiliser des cookies ou mécanismes similaires nécessaires à la sécurité et à la redirection OAuth. Le code actuel charge un script d’analyse externe uniquement lorsque son adresse et son identifiant de site sont configurés. Ce script peut utiliser des technologies de stockage ou de mesure qui lui sont propres. TrafficFlow ne configure pas directement de publicité ciblée dans l’application.</p>
          </section>

          <section id="statistiques" className="scroll-mt-8 border-b border-slate-100 py-7 dark:border-slate-800">
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">Statistiques et analyses</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Les statistiques de Link Pages portent notamment sur les vues, visiteurs uniques estimés et clics. Si un compte social est connecté et que les autorisations le permettent, TrafficFlow peut récupérer les statistiques fournies par ce réseau et conserver des snapshots associés au compte, à la date et à la source.</p>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Un script d’analyse du site peut être activé par l’exploitant au moyen des variables de configuration prévues à cet effet. Quand il est absent ou non configuré, TrafficFlow ne le charge pas. Les données traitées par ce service dépendent de l’outil et du point de terminaison configurés.</p>
          </section>

          <section id="prestataires" className="scroll-mt-8 border-b border-slate-100 py-7 dark:border-slate-800">
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">Prestataires et services tiers</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-slate-600 marker:text-violet-500 dark:text-slate-300">
              <li><strong className="text-slate-900 dark:text-white">Supabase</strong> fournit l’authentification, la base de données et le stockage de fichiers.</li>
              <li><strong className="text-slate-900 dark:text-white">Vercel</strong> héberge le site et exécute les fonctions serveur. Son infrastructure peut traiter des données techniques de requête et de diagnostic.</li>
              <li><strong className="text-slate-900 dark:text-white">Instagram, Facebook, TikTok, YouTube, Threads, X et LinkedIn</strong> reçoivent les demandes d’autorisation et fournissent les données que vous leur permettez de partager.</li>
              <li><strong className="text-slate-900 dark:text-white">Google</strong> peut traiter les demandes de connexion Google par l’intermédiaire de Supabase Auth.</li>
              <li><strong className="text-slate-900 dark:text-white">Gemini ou Groq</strong> peuvent recevoir le texte nécessaire à une demande IA lorsque l’un de ces fournisseurs est configuré et utilisé.</li>
              <li><strong className="text-slate-900 dark:text-white">Le service d’analyse configuré</strong> reçoit des données d’usage lorsque ses paramètres facultatifs sont activés.</li>
            </ul>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Chaque fournisseur traite certaines données selon ses propres conditions et règles de confidentialité. Les données peuvent être traitées dans les pays où ces prestataires exploitent leurs services. L’adaptateur SASPay présent dans le dépôt n’est pas implémenté et n’est pas décrit ici comme un service de paiement actif.</p>
          </section>

          <section id="conservation" className="scroll-mt-8 border-b border-slate-100 py-7 dark:border-slate-800">
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">Durée de conservation</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">TrafficFlow ne définit pas actuellement une durée automatique unique pour toutes les catégories de données. Les données de compte et de travail sont conservées pour fournir le service et tant que l’espace concerné reste actif. Les jetons sociaux restent associés à la fiche du compte tant qu’ils ne sont pas supprimés ou rendus inutilisables.</p>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Les journaux techniques, sauvegardes et données conservées par les prestataires peuvent suivre leurs propres cycles de conservation. Certaines informations peuvent être gardées plus longtemps lorsqu’une obligation légale, la résolution d’un litige ou la sécurité du service l’exige.</p>
          </section>

          <section id="droits" className="scroll-mt-8 border-b border-slate-100 py-7 dark:border-slate-800">
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">Vos droits</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Selon la législation applicable à votre situation, vous pouvez demander l’accès à vos données, leur rectification, leur suppression, une copie dans un format exploitable, la limitation ou l’opposition à certains traitements, et le retrait d’un consentement lorsque le traitement repose sur celui-ci. Vous pouvez aussi saisir l’autorité de protection des données compétente dans votre pays.</p>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Pour faire une demande, écrivez à <a className="font-semibold text-violet-700 underline decoration-violet-300 underline-offset-4 dark:text-violet-300" href="mailto:shoppingchariow@gmail.com">shoppingchariow@gmail.com</a>. Nous pouvons vous demander des informations raisonnables pour vérifier que la demande concerne bien votre compte.</p>
          </section>

          <section id="suppression" className="scroll-mt-8 pt-7">
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">Suppression des données et du compte</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">TrafficFlow ne propose pas actuellement de commande intégrée pour supprimer entièrement un compte utilisateur. Pour demander la fermeture de votre compte et la suppression des données associées, écrivez à <a className="font-semibold text-violet-700 underline decoration-violet-300 underline-offset-4 dark:text-violet-300" href="mailto:shoppingchariow@gmail.com?subject=Demande%20de%20suppression%20TrafficFlow">shoppingchariow@gmail.com</a> depuis l’adresse liée au compte. Précisez le ou les espaces de travail concernés. La demande est traitée manuellement après vérification de votre identité.</p>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">La suppression complète en libre-service et un délai automatique de suppression ne sont pas encore disponibles. Nous vous indiquerons les données qui peuvent être supprimées et celles qui doivent être conservées pour une raison légale ou de sécurité. Pensez aussi à révoquer TrafficFlow depuis les paramètres des réseaux sociaux que vous avez connectés.</p>
          </section>

          <div className="mt-9 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700 dark:bg-slate-800/60">
            <div><p className="text-sm font-semibold text-slate-900 dark:text-white">Une question sur vos données ?</p><p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">Contactez l’équipe TrafficFlow à l’adresse indiquée.</p></div>
            <a href="mailto:shoppingchariow@gmail.com?subject=Confidentialit%C3%A9%20TrafficFlow" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-800"><Mail size={15} />Nous écrire <ExternalLink size={13} /></a>
          </div>
        </article>
      </div>
    </main>

    <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-8 dark:text-slate-400">
        <span>© 2026 TrafficFlow</span>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2"><a className="hover:text-violet-700 dark:hover:text-violet-300" href="mailto:shoppingchariow@gmail.com">Contact</a><Link className="font-semibold text-violet-700 dark:text-violet-300" href="/privacy-policy">Politique de confidentialité</Link><Link className="hover:text-violet-700 dark:hover:text-violet-300" href="/">Retour au site</Link></div>
      </div>
    </footer>
  </div>;
}
