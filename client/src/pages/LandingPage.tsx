import {
  ArrowDown,
  ArrowRight,
  BarChart3,
  CalendarDays,
  Check,
  ChevronDown,
  CircleHelp,
  Image,
  LayoutDashboard,
  Link2,
  Mail,
  Menu,
  ShieldCheck,
  Sparkles,
  Users,
  Workflow,
  X,
  Zap,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { Link } from "wouter";
import { PLANS } from "@shared/plans";
import BrandMark from "@/components/BrandMark";
import {
  SOCIAL_PLATFORM_COLORS,
  SOCIAL_PLATFORM_DARK_COLORS,
  SocialPlatformIcon,
  type SocialPlatform,
} from "@/components/SocialPlatformIcon";

const features = [
  {
    icon: LayoutDashboard,
    title: "Social Control Center",
    text: "Comptes sociaux, publications et calendrier réunis dans un cockpit clair.",
    href: "/dashboard",
  },
  {
    icon: Link2,
    title: "Link Pages vivantes",
    text: "Créez et mesurez des pages de liens avec aperçu live et QR code.",
    href: "/link-pages",
  },
  {
    icon: Image,
    title: "Bibliothèque média",
    text: "Classez vos images et vidéos et réutilisez-les dans vos contenus.",
    href: "/contenus",
  },
  {
    icon: Sparkles,
    title: "Assistant IA",
    text: "Générez des idées et des légendes à relire avant utilisation.",
    href: "/assistants",
  },
  {
    icon: Workflow,
    title: "Automatisations",
    text: "Organisez vos routines selon les connexions et permissions disponibles.",
    href: "/automatisations",
  },
  {
    icon: Users,
    title: "Gestion d’équipe",
    text: "Invitez vos collaborateurs et gérez leurs accès au Workspace.",
    href: "/equipe",
  },
  {
    icon: BarChart3,
    title: "Analytics utiles",
    text: "Consultez les mesures disponibles et identifiez les chiffres synchronisés.",
    href: "/analytics",
  },
] as const;

const workflowSteps = [
  {
    number: "01",
    icon: Users,
    title: "Créez votre espace et connectez vos réseaux",
    text: "Créez votre compte et votre Workspace, puis ajoutez vos profils. Autorisez TrafficFlow sur le site officiel du réseau : le statut « connecté » s’affiche seulement après validation.",
  },
  {
    number: "02",
    icon: Image,
    title: "Préparez votre contenu",
    text: "Importez une image ou une vidéo dans la Bibliothèque — ou directement dans le compositeur — puis écrivez votre légende, ajoutez vos éléments et choisissez le compte concerné.",
  },
  {
    number: "03",
    icon: CalendarDays,
    title: "Enregistrez ou programmez",
    text: "Gardez le contenu en brouillon ou choisissez une date lorsque la programmation est disponible pour votre offre et ce réseau. Vérifiez ensuite le statut dans Publications ou le Calendrier; l’envoi dépend aussi du connecteur et des autorisations officiels.",
  },
  {
    number: "04",
    icon: BarChart3,
    title: "Suivez les résultats réels",
    text: "Consultez les statistiques effectivement renvoyées par les réseaux connectés. Les données en attente de collecte restent identifiées comme telles : TrafficFlow ne les invente pas.",
  },
];

const audiences = [
  ["Créateurs", "Une présence sociale mieux organisée et une Link Page claire pour chaque projet."],
  ["Marques", "Une vue structurée des contenus, des campagnes et des points d’entrée de votre audience."],
  ["Agences", "Des espaces de travail et des rôles pour collaborer sans perdre le contrôle des accès."],
];

const planNotes: Record<string, string> = {
  free: "Essai de 7 jours puis plan gratuit",
  standard: "Pour les indépendants",
  pro: "Le plus populaire",
  business: "Pour les équipes ambitieuses",
};

const plans = PLANS.map(plan => ({
  code: plan.code,
  name: plan.name,
  price: plan.priceUsd === 0 ? "Gratuit" : `$${plan.priceUsd}`,
  note: planNotes[plan.code],
  popular: plan.code === "pro",
  items: [
    `${plan.socialAccounts} comptes sociaux`,
    plan.linkPages === null
      ? "Link Pages illimitées"
      : `${plan.linkPages} Link Page${plan.linkPages > 1 ? "s" : ""}`,
    `${plan.members} membres`,
    `${plan.virtualAssistants} sièges VA`,
    `${plan.scheduledPosts.toLocaleString("fr-FR")} publications programmées`,
    `${plan.aiMessages.toLocaleString("fr-FR")} messages IA / mois`,
    `${plan.automations} automatisations`,
    ...plan.features,
  ],
}));

const socialPlatforms: { name: SocialPlatform; description: string; upcoming?: boolean }[] = [
  { name: "Instagram", description: "Réseau visuel · OAuth à configurer" },
  { name: "Facebook", description: "Pages sociales · OAuth à configurer" },
  { name: "TikTok", description: "Vidéos courtes · OAuth à configurer" },
  { name: "YouTube", description: "Chaînes vidéo · OAuth à configurer" },
  { name: "Threads", description: "Conversations · OAuth à configurer" },
  { name: "X", description: "Posts texte · OAuth à configurer" },
  { name: "LinkedIn", description: "Pages et profils · OAuth à configurer" },
];

const faqs = [
  [
    "TrafficFlow publie-t-il automatiquement ?",
    "Les connexions sociales et la publication réelle nécessitent la configuration des applications officielles. TrafficFlow n’affiche jamais un compte comme connecté sans autorisation valide.",
  ],
  [
    "Puis-je commencer gratuitement ?",
    "Oui. L’essai dure 7 jours, puis le plan Free reste disponible et permet d’explorer les fonctions principales sans paiement simulé.",
  ],
  [
    "Mes données sont-elles isolées ?",
    "Oui. Les données sont rattachées à votre Workspace et protégées par Supabase Auth et les politiques RLS.",
  ],
];

export default function LandingPage() {
  const landingRef = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  useEffect(() => {
    const root = landingRef.current;
    if (!root || !("IntersectionObserver" in window)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const targets = Array.from(root.querySelectorAll<HTMLElement>("[data-reveal]"));
    const observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -32px 0px" },
    );

    root.classList.add("reveal-ready");
    for (const target of targets) {
      const siblings = target.parentElement
        ? Array.from(target.parentElement.querySelectorAll<HTMLElement>(":scope > [data-reveal]"))
        : [];
      const stagger = Math.max(0, siblings.indexOf(target));
      target.style.setProperty("--reveal-delay", `${Math.min(stagger, 5) * 70}ms`);
      observer.observe(target);
    }

    return () => observer.disconnect();
  }, []);

  return (
    <div className="tf-landing" ref={landingRef}>
      <div className="landing-announcement">
        <span><Sparkles size={13} /> Le cockpit social qui met de l’ordre dans votre quotidien</span>
        <a className="landing-how-link" href="#comment-ca-marche" aria-label="Voir comment fonctionne TrafficFlow">
          Comment ça marche <ArrowDown size={14} />
        </a>
      </div>

      <header className="landing-nav">
        <Link href="/" className="landing-brand"><BrandMark large /><span>Traffic<span>Flow</span></span></Link>
        <button
          className="landing-menu-button"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
          aria-expanded={menuOpen}
        >{menuOpen ? <X /> : <Menu />}</button>
        <nav className={menuOpen ? "open" : ""}>
          <a href="#fonctionnalites" onClick={() => setMenuOpen(false)}>Fonctionnalités</a>
          <a href="#reseaux" onClick={() => setMenuOpen(false)}>Réseaux</a>
          <a href="#link-pages" onClick={() => setMenuOpen(false)}>Link Pages</a>
          <a href="#tarifs" onClick={() => setMenuOpen(false)}>Tarifs</a>
          <a href="#faq" onClick={() => setMenuOpen(false)}>FAQ</a>
          <Link href="/connexion" className="landing-login">Connexion</Link>
          <Link href="/inscription" className="landing-cta">Commencer gratuitement <ArrowRight size={15} /></Link>
        </nav>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-hero-copy">
            <div className="landing-kicker"><span className="landing-kicker-dot" /> SOCIAL CONTROL CENTER</div>
            <h1>Publiez mieux.<br /><em>Gardez le contrôle.</em></h1>
            <p>TrafficFlow réunit vos réseaux sociaux, votre calendrier éditorial, vos Link Pages et vos routines d’équipe dans un espace simple à piloter.</p>
            <div className="landing-actions">
              <Link href="/inscription" className="landing-cta landing-cta-large">Commencer gratuitement <ArrowRight size={17} /></Link>
              <a href="#comment-ca-marche" className="landing-secondary">Voir le parcours <ArrowDown size={15} /></a>
            </div>
            <div className="landing-trial"><Check size={14} /> 7 jours gratuits · Sans carte bancaire</div>
            <div className="landing-hero-proof">
              <span><ShieldCheck size={14} /> Données isolées par Workspace</span>
              <span><Zap size={14} /> Routines sans dispersion</span>
              <span><Check size={14} /> Limites lisibles</span>
            </div>
          </div>
          <div className="landing-hero-visual">
            <div className="hero-orbit orbit-a" /><div className="hero-orbit orbit-b" />
            <div className="hero-dashboard">
              <div className="hero-window-bar"><span /><span /><span /><b>trafficflow / overview</b></div>
              <div className="hero-dashboard-inner">
                <div className="hero-mini-sidebar"><BrandMark /><i /><i /><i /><i /></div>
                <div className="hero-main">
                  <small>APERÇU DE L’INTERFACE</small>
                  <h3>Bonjour, votre espace avance.</h3>
                  <div className="hero-metrics">
                    <div><span>Comptes sociaux</span><b>—</b><i>à connecter</i></div>
                    <div><span>Publications</span><b>—</b><i>à planifier</i></div>
                    <div><span>Analytics</span><b>—</b><i>données réelles</i></div>
                  </div>
                  <div className="hero-chart">
                    <div className="hero-chart-head"><span>Tendances du Workspace</span><em>En attente de données</em></div>
                    <div className="hero-chart-grid"><i /><i /><i /><i /></div>
                    <div className="hero-chart-line" />
                    <div className="hero-chart-empty">Connectez un compte pour afficher vos statistiques réelles</div>
                    <div className="hero-chart-labels"><span>Planifier</span><span>Publier</span><span>Mesurer</span><span>Améliorer</span></div>
                  </div>
                </div>
              </div>
            </div>
            <div className="hero-float hero-float-one"><Sparkles size={15} /><span>Assistant IA<br /><b>Proposition à relire</b></span></div>
            <div className="hero-float hero-float-two"><Link2 size={15} /><span>Link Page<br /><b>Votre point d’entrée</b></span></div>
          </div>
        </section>

        <section className="landing-proof"><span>Un espace pour</span><b>CRÉATEURS</b><b>MARQUES</b><b>AGENCES</b><b>ÉQUIPES SOCIALES</b></section>

        <section id="reseaux" className="landing-platforms">
          <div className="landing-platforms-heading" data-reveal>
            <span className="landing-eyebrow">RÉSEAUX SOCIAUX</span>
            <h2>Vos plateformes, <em>en toute clarté.</em></h2>
            <p>Ouvrez la gestion des comptes pour vérifier les intégrations disponibles. Un logo ne signifie pas qu’un compte est déjà connecté.</p>
          </div>
          <div className="landing-platform-grid">
            {socialPlatforms.map(({ name, description, upcoming }) => (
              <Link
                key={name}
                href="/comptes"
                className="landing-platform-card"
                data-reveal
                aria-label={`Ouvrir la gestion des comptes sociaux pour ${name}`}
                style={{ "--platform-color": SOCIAL_PLATFORM_COLORS[name], "--platform-dark-color": SOCIAL_PLATFORM_DARK_COLORS[name] } as CSSProperties}
              >
                <span className="landing-platform-icon"><SocialPlatformIcon platform={name} size={24} /></span>
                <strong>{name}</strong>
                <small>{description}</small>
                <span className={`landing-platform-status${upcoming ? " is-upcoming" : ""}`}>{upcoming ? "Bientôt disponible" : "Voir les comptes"}</span>
              </Link>
            ))}
          </div>
          <p className="landing-platform-note" data-reveal>Les sept plateformes disposent d’un connecteur OAuth préparé. La publication dépend de la configuration des applications officielles, des permissions et des limites propres à chaque réseau.</p>
        </section>

        <section id="plateforme" className="landing-section landing-intro">
          <div className="landing-section-heading" data-reveal>
            <span className="landing-eyebrow">LA PLATEFORME</span>
            <h2>Tout ce qu’il faut pour<br /><em>avancer avec intention.</em></h2>
          </div>
          <p data-reveal>Une vision claire de votre présence sociale, des outils utiles au quotidien et une architecture qui respecte vos données.</p>
        </section>

        <section id="fonctionnalites" className="landing-feature-grid">
          {features.map(({ icon: Icon, title, text, href }) => (
            <Link key={title} href={href} className="landing-feature-card" data-reveal>
              <span className="landing-feature-icon"><Icon size={20} aria-hidden="true" /></span>
              <h3>{title}</h3>
              <p>{text}</p>
              <span className="landing-feature-link" aria-hidden="true"><ArrowRight size={16} /></span>
            </Link>
          ))}
        </section>

        <section id="comment-ca-marche" className="landing-workflow">
          <div className="landing-section-heading centered" data-reveal>
            <span className="landing-eyebrow">COMMENT ÇA MARCHE</span>
            <h2>De l’idée à la mesure,<br /><em>sans perdre le fil.</em></h2>
            <p>Suivez ces étapes pour découvrir les principaux usages de TrafficFlow.</p>
          </div>
          <div className="landing-workflow-grid">
            {workflowSteps.map(({ number, icon: Icon, title, text }) => (
              <article key={number} className="landing-workflow-card" data-reveal>
                <span className="landing-workflow-number">{number}</span>
                <span className="landing-feature-icon"><Icon size={19} /></span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="link-pages" className="landing-link-showcase" data-reveal>
          <div className="link-showcase-copy">
            <span className="landing-eyebrow">LINK PAGES</span>
            <h2>Votre audience n’a pas besoin de chercher.</h2>
            <p>Une page élégante, rapide et personnalisée pour transformer chaque bio, QR code et campagne en point d’entrée.</p>
            <ul>
              <li><Check size={16} /> Aperçu live Mobile et Ordinateur</li>
              <li><Check size={16} /> Boutons, sections texte/image/vidéo et ordre personnalisables</li>
              <li><Check size={16} /> Bibliothèque média, brouillon, publication et QR code</li>
              <li><Check size={16} /> Vues, visiteurs, clics et CTR sans données inventées</li>
            </ul>
            <Link href="/link-pages" className="landing-text-link">Ouvrir Link Pages <ArrowRight size={15} /></Link>
          </div>
          <div className="link-phone">
            <div className="phone-notch" /><div className="phone-live-pill"><span /> APERÇU LIVE</div>
            <div className="phone-avatar">T</div><b>talia.studio</b>
            <span className="phone-bio">Création · stratégie · coulisses</span>
            <div className="phone-link">Découvrir le studio <ArrowRight size={14} /></div>
            <div className="phone-link">Réserver un appel <ArrowRight size={14} /></div>
            <div className="phone-link">Instagram <ArrowRight size={14} /></div>
            <div className="phone-media-strip"><span /><span /><span /></div>
            <small>Propulsé par <b>TrafficFlow</b></small>
          </div>
        </section>

        <section className="landing-audiences">
          <div className="landing-section-heading centered" data-reveal>
            <span className="landing-eyebrow">POUR QUI ?</span>
            <h2>Un cockpit adapté à<br /><em>votre façon de travailler.</em></h2>
          </div>
          <div className="landing-audience-grid">
            {audiences.map(([title, text]) => (
              <article key={title} data-reveal>
                <span className="landing-audience-mark"><Check size={15} /></span>
                <h3>{title}</h3>
                <p>{text}</p>
                <Link href="/inscription" aria-label={`Créer un compte TrafficFlow pour ${title}`}>Commencer avec TrafficFlow <ArrowRight size={14} /></Link>
              </article>
            ))}
          </div>
        </section>

        <section id="tarifs" className="landing-pricing">
          <div className="landing-section-heading centered" data-reveal>
            <span className="landing-eyebrow">TARIFS SIMPLES</span>
            <h2>Commencez petit.<br /><em>Pensez grand.</em></h2>
            <p>Des limites lisibles, appliquées côté serveur. Aucun changement de plan silencieux.</p>
          </div>
          <div className="landing-plan-grid">
            {plans.map(plan => (
              <article key={plan.code} className={`landing-plan ${plan.popular ? "popular" : ""}`} data-reveal>
                {plan.popular && <span className="popular-label">LE PLUS POPULAIRE</span>}
                <h3>{plan.name}</h3><p>{plan.note}</p>
                <strong>{plan.price}{plan.code !== "free" && <small>/mois</small>}</strong>
                <ul>{plan.items.map(item => <li key={item}><Check size={14} />{item}</li>)}</ul>
                <Link href={`/inscription?plan=${plan.code}`} className={plan.popular ? "landing-cta" : "landing-plan-button"}>
                  {plan.code === "free" ? "Commencer gratuitement" : `Choisir ${plan.name}`}<ArrowRight size={14} />
                </Link>
              </article>
            ))}
          </div>
        </section>

        <section id="faq" className="landing-faq">
          <div className="landing-section-heading" data-reveal>
            <span className="landing-eyebrow">FAQ</span>
            <h2>Les réponses<br /><em>sans détour.</em></h2>
            <p>Les fonctions dépendent de votre formule et de la configuration des connecteurs officiels.</p>
          </div>
          <div>
            {faqs.map(([question, answer], index) => (
              <button className="landing-faq-row" key={question} onClick={() => setOpenFaq(openFaq === index ? null : index)} aria-expanded={openFaq === index}>
                <span><b>{question}</b>{openFaq === index && <small>{answer}</small>}</span>
                <ChevronDown className={openFaq === index ? "rotated" : ""} size={18} />
              </button>
            ))}
            <p className="landing-help-note">Vous ne trouvez pas la réponse ? Contactez l’équipe depuis le pied de page.</p>
          </div>
        </section>

        <section className="landing-final" data-reveal>
          <div><span className="landing-eyebrow">PRÊT À REPRENDRE LE CONTRÔLE ?</span><h2>Vos idées méritent<br /><em>un meilleur système.</em></h2></div>
          <Link href="/inscription" className="landing-cta landing-cta-large">Commencer gratuitement <ArrowRight size={17} /></Link>
        </section>
      </main>

      <footer className="landing-footer">
        <Link href="/" className="landing-brand"><BrandMark /><span>Traffic<span>Flow</span></span></Link>
        <div className="landing-footer-main">
          <div className="landing-footer-links" aria-label="Navigation du pied de page">
            <a href="#fonctionnalites">Fonctionnalités</a>
            <a href="#reseaux">Réseaux</a>
            <a href="#link-pages">Link Pages</a>
            <a href="#tarifs">Tarifs</a>
            <Link href="/terms-of-use">Conditions d’utilisation</Link>
            <Link href="/privacy-policy">Politique de confidentialité</Link>
          </div>
          <div className="landing-footer-support" aria-label="Options de support">
            <strong>Support</strong>
            <a href="mailto:shoppingchariow@gmail.com?subject=Support%20TrafficFlow"><Mail size={15} />Email</a>
            <a href="/dashboard?openHelp=1" aria-label="Accéder au Centre d’aide TrafficFlow"><CircleHelp size={15} />Centre d’aide</a>
          </div>
        </div>
        <small>© 2026 TrafficFlow. Conçu pour avancer.</small>
      </footer>
    </div>
  );
}
