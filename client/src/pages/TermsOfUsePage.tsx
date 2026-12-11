import { ArrowLeft, FileText, Mail } from "lucide-react";
import { Link } from "wouter";
import { useEffect } from "react";

const sections = [
  ["objet", "Objet et acceptation"],
  ["service", "Le service TrafficFlow"],
  ["compte", "Compte et espace de travail"],
  ["reseaux", "Réseaux sociaux et publications"],
  ["contenus", "Vos contenus et droits"],
  ["ia", "Fonctions d’intelligence artificielle"],
  ["offres", "Offres, abonnements et paiements"],
  ["usage", "Usages interdits"],
  ["disponibilite", "Disponibilité et évolutions"],
  ["responsabilite", "Responsabilité"],
  ["suspension", "Suspension et fin d’utilisation"],
  ["propriete", "Propriété intellectuelle"],
  ["modifications", "Modification des conditions"],
  ["contact", "Contact"],
];

export default function TermsOfUsePage() {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Conditions d’utilisation | TrafficFlow";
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
          <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-violet-100"><FileText size={14} />RÈGLES D’UTILISATION</div>
          <h1 className="mt-5 text-3xl font-black tracking-tight sm:text-5xl">Conditions d’utilisation</h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-indigo-100 sm:text-base">Ces conditions encadrent l’accès à TrafficFlow et son utilisation. Lisez-les avant de créer un compte ou d’utiliser le service.</p>
          <p className="mt-5 text-xs font-medium text-indigo-200">Dernière mise à jour : 11 décembre 2026</p>
        </div>
      </section>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
        <nav aria-label="Sommaire des conditions d’utilisation" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:sticky lg:top-6">
          <p className="px-3 pb-2 text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Dans cette page</p>
          <div className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-1">{sections.map(([id, title]) => <a key={id} href={`#${id}`} className="rounded-lg px-3 py-2 text-xs font-medium leading-5 text-slate-600 transition hover:bg-violet-50 hover:text-violet-700 dark:text-slate-300 dark:hover:bg-violet-950/40 dark:hover:text-violet-200">{title}</a>)}</div>
        </nav>

        <article className="min-w-0 rounded-3xl border border-slate-200 bg-white px-6 py-7 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:px-10 sm:py-10">
          <div className="mb-8 rounded-2xl border border-violet-100 bg-violet-50/70 p-4 text-sm leading-6 text-violet-950 dark:border-violet-900/50 dark:bg-violet-950/30 dark:text-violet-100">TrafficFlow est un outil de gestion de contenus et de comptes sociaux. Les actions disponibles dépendent des fonctions activées, de votre formule, de la configuration technique et des autorisations accordées par les plateformes tierces.</div>

          <section id="objet" className="scroll-mt-8 border-b border-slate-100 pb-7 dark:border-slate-800">
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">1. Objet et acceptation</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Les présentes conditions régissent votre accès au site TrafficFlow et l’utilisation de ses fonctions. En créant un compte, en vous connectant ou en utilisant le service, vous acceptez ces conditions et la <Link className="font-semibold text-violet-700 underline decoration-violet-300 underline-offset-4 dark:text-violet-300" href="/privacy-policy">politique de confidentialité</Link>. Si vous n’acceptez pas les conditions, n’utilisez pas TrafficFlow.</p>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Si vous utilisez TrafficFlow au nom d’une organisation, vous déclarez être autorisé à l’engager et à accepter ces conditions pour elle.</p>
          </section>

          <section id="service" className="scroll-mt-8 border-b border-slate-100 py-7 dark:border-slate-800">
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">2. Le service TrafficFlow</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">TrafficFlow fournit un espace de travail pour organiser des comptes sociaux, préparer et programmer des contenus, gérer des médias, consulter certaines statistiques et créer des Link Pages. Des fonctions d’équipe, d’assistance IA et d’administration peuvent aussi être proposées selon la formule et leur état de disponibilité.</p>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Les fonctions visibles peuvent nécessiter une configuration, une autorisation OAuth, un forfait admissible ou l’activation d’un fournisseur tiers. Une fonction affichée comme en préparation, limitée ou indisponible n’est pas une promesse qu’elle est déjà opérationnelle.</p>
          </section>

          <section id="compte" className="scroll-mt-8 border-b border-slate-100 py-7 dark:border-slate-800">
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">3. Compte et espace de travail</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Vous devez fournir des informations exactes et garder vos moyens de connexion confidentiels. Vous êtes responsable des activités réalisées depuis votre compte et devez nous signaler sans délai toute utilisation non autorisée à <a className="font-semibold text-violet-700 underline decoration-violet-300 underline-offset-4 dark:text-violet-300" href="mailto:shoppingchariow@gmail.com">shoppingchariow@gmail.com</a>.</p>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Dans un espace partagé, le propriétaire et les administrateurs peuvent inviter des membres et leur attribuer des rôles. Vous devez vous assurer que les personnes invitées sont autorisées à accéder aux contenus de l’espace.</p>
          </section>

          <section id="reseaux" className="scroll-mt-8 border-b border-slate-100 py-7 dark:border-slate-800">
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">4. Réseaux sociaux et publications</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">La connexion à Instagram, Facebook, TikTok, YouTube, Threads, X ou LinkedIn passe par les outils d’autorisation de chaque plateforme. Vous devez être autorisé à gérer les comptes reliés et respecter les règles, licences, limites et conditions propres à chaque réseau.</p>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Les plateformes contrôlent leurs API et peuvent modifier ou retirer leurs accès, imposer des limites, refuser un contenu ou interrompre une intégration. TrafficFlow ne garantit donc ni une connexion continue, ni la disponibilité d’une statistique, ni la publication ou la diffusion d’un contenu. Vérifiez directement sur le réseau concerné qu’une publication a bien été publiée et qu’elle est conforme à vos attentes.</p>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Vous restez responsable du contenu, des comptes ciblés, des horaires et des autorisations accordées. Retirer un compte de TrafficFlow ne révoque pas nécessairement son autorisation auprès du réseau social; vous pouvez aussi devoir la retirer dans les réglages de ce réseau.</p>
          </section>

          <section id="contenus" className="scroll-mt-8 border-b border-slate-100 py-7 dark:border-slate-800">
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">5. Vos contenus et droits</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Vous conservez les droits que vous détenez sur les textes, images, vidéos, marques et autres éléments que vous soumettez. Vous accordez à TrafficFlow une autorisation limitée, non exclusive et nécessaire pour héberger, traiter, afficher et transmettre ces éléments afin de fournir les fonctions que vous demandez, notamment vers les plateformes que vous avez connectées.</p>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Vous déclarez disposer des droits et autorisations nécessaires pour utiliser ces éléments et les partager ou publier. Vous devez éviter d’ajouter des données confidentielles ou des informations personnelles de tiers sans base et autorisation appropriées. Les Link Pages que vous rendez publiques peuvent être consultées par toute personne disposant de leur adresse.</p>
          </section>

          <section id="ia" className="scroll-mt-8 border-b border-slate-100 py-7 dark:border-slate-800">
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">6. Fonctions d’intelligence artificielle</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Les fonctions IA peuvent produire des textes ou suggestions à partir de vos instructions. Ces résultats peuvent être inexacts, incomplets, similaires à des contenus existants ou inadaptés à votre audience. Vous devez les vérifier et les modifier avant de les utiliser ou de les publier.</p>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Vous restez responsable des décisions prises à partir des résultats IA et du respect des droits de tiers. Les demandes nécessaires à la fonction peuvent être transmises au fournisseur IA configuré, conformément à la politique de confidentialité.</p>
          </section>

          <section id="offres" className="scroll-mt-8 border-b border-slate-100 py-7 dark:border-slate-800">
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">7. Offres, abonnements et paiements</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">TrafficFlow peut proposer des formules Free, Standard, Pro et Business. Les fonctions, quotas, prix et périodes applicables sont ceux affichés dans TrafficFlow au moment de la souscription. Les limites d’une formule s’appliquent à l’espace de travail concerné et peuvent restreindre certaines opérations lorsque le quota est atteint.</p>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Une souscription payante n’est effective qu’après confirmation indiquée dans le service. Les options de paiement peuvent dépendre de leur activation et de la configuration du prestataire. Avant tout paiement, vérifiez le prix, la devise, la durée, le renouvellement éventuel et les modalités de résiliation affichés au parcours de commande. Les remboursements sont soumis aux règles affichées lors de l’achat et aux droits impératifs applicables.</p>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">La résiliation ou le changement de formule suit les commandes disponibles dans votre espace ou, si elles ne sont pas proposées, peut être demandé à <a className="font-semibold text-violet-700 underline decoration-violet-300 underline-offset-4 dark:text-violet-300" href="mailto:shoppingchariow@gmail.com">shoppingchariow@gmail.com</a>. Les effets d’un changement sont ceux présentés dans l’interface au moment de la demande.</p>
          </section>

          <section id="usage" className="scroll-mt-8 border-b border-slate-100 py-7 dark:border-slate-800">
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">8. Usages interdits</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Vous ne devez pas utiliser TrafficFlow pour enfreindre la loi, porter atteinte aux droits d’autrui, diffuser des contenus illicites ou trompeurs, envoyer des communications non sollicitées, contourner les limites des plateformes ou perturber le service. Vous ne devez pas tenter d’accéder aux comptes, données ou systèmes d’une autre personne sans autorisation.</p>
          </section>

          <section id="disponibilite" className="scroll-mt-8 border-b border-slate-100 py-7 dark:border-slate-800">
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">9. Disponibilité et évolutions</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">TrafficFlow peut être momentanément indisponible, notamment en raison d’une maintenance, d’un incident, d’une mise à jour ou d’un problème chez un prestataire. Les fonctions et intégrations peuvent évoluer. Nous pouvons suspendre temporairement une fonction pour des raisons de sécurité, de conformité ou de fiabilité.</p>
          </section>

          <section id="responsabilite" className="scroll-mt-8 border-b border-slate-100 py-7 dark:border-slate-800">
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">10. Responsabilité</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Dans la mesure permise par la loi, TrafficFlow est fourni selon les fonctions disponibles, sans garantie que le service répondra à tous vos besoins ou fonctionnera sans interruption. TrafficFlow n’est pas responsable des décisions prises sur la base de statistiques ou de contenus générés, des actions des plateformes tierces, ni d’une publication que celles-ci n’ont pas acceptée.</p>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Vous devez conserver vos propres copies des éléments importants et vérifier les résultats des opérations sensibles. Aucune disposition de ces conditions n’exclut une responsabilité qui ne peut être écartée ou limitée en vertu de la loi applicable, ni les droits impératifs dont vous bénéficiez.</p>
          </section>

          <section id="suspension" className="scroll-mt-8 border-b border-slate-100 py-7 dark:border-slate-800">
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">11. Suspension et fin d’utilisation</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Vous pouvez cesser d’utiliser TrafficFlow à tout moment. Si vous pensez qu’un compte a été compromis, contactez-nous rapidement. Nous pouvons limiter ou suspendre l’accès lorsqu’une activité présente un risque pour le service, un utilisateur ou un tiers, ou semble enfreindre ces conditions. Lorsque cela est raisonnablement possible, nous vous informerons du motif et des démarches à suivre.</p>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">La fermeture du compte et la suppression des données doivent être demandées par courriel à <a className="font-semibold text-violet-700 underline decoration-violet-300 underline-offset-4 dark:text-violet-300" href="mailto:shoppingchariow@gmail.com?subject=Fermeture%20du%20compte%20TrafficFlow">shoppingchariow@gmail.com</a>. La procédure de suppression est décrite dans la politique de confidentialité. La fin d’utilisation de TrafficFlow ne ferme pas automatiquement vos comptes sur les réseaux sociaux.</p>
          </section>

          <section id="propriete" className="scroll-mt-8 border-b border-slate-100 py-7 dark:border-slate-800">
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">12. Propriété intellectuelle</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">TrafficFlow et ses éléments d’interface, marques, logiciels et contenus, hors éléments appartenant à des tiers ou aux utilisateurs, restent protégés par les droits applicables. Ces conditions vous accordent un droit personnel, limité, non exclusif et révocable d’utiliser le service conformément à sa fonction. Aucun droit de propriété sur TrafficFlow ne vous est transféré.</p>
          </section>

          <section id="modifications" className="scroll-mt-8 border-b border-slate-100 py-7 dark:border-slate-800">
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">13. Modification des conditions</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Nous pouvons mettre à jour ces conditions pour refléter une évolution du service ou des exigences applicables. La date de mise à jour figure en haut de la page. En cas de changement important, nous chercherons à vous en informer par le service ou par courriel lorsque cela est possible. La poursuite de l’utilisation après la prise d’effet des nouvelles conditions vaut acceptation, dans la mesure permise par la loi.</p>
          </section>

          <section id="contact" className="scroll-mt-8 pt-7">
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">14. Contact</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">Pour toute question sur ces conditions, contactez TrafficFlow à l’adresse <a className="font-semibold text-violet-700 underline decoration-violet-300 underline-offset-4 dark:text-violet-300" href="mailto:shoppingchariow@gmail.com?subject=Conditions%20TrafficFlow">shoppingchariow@gmail.com</a>.</p>
          </section>

          <div className="mt-9 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700 dark:bg-slate-800/60">
            <div><p className="text-sm font-semibold text-slate-900 dark:text-white">Des questions sur les règles du service ?</p><p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">Écrivez à l’équipe TrafficFlow.</p></div>
            <a href="mailto:shoppingchariow@gmail.com?subject=Conditions%20TrafficFlow" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-800"><Mail size={15} />Nous écrire</a>
          </div>
        </article>
      </div>
    </main>

    <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-8 dark:text-slate-400">
        <span>© 2026 TrafficFlow</span>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2"><a className="hover:text-violet-700 dark:hover:text-violet-300" href="mailto:shoppingchariow@gmail.com">Contact</a><Link className="hover:text-violet-700 dark:hover:text-violet-300" href="/privacy-policy">Politique de confidentialité</Link><Link className="font-semibold text-violet-700 dark:text-violet-300" href="/terms-of-use">Conditions d’utilisation</Link><Link className="hover:text-violet-700 dark:hover:text-violet-300" href="/">Retour au site</Link></div>
      </div>
    </footer>
  </div>;
}
