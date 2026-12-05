import { useMemo, useState, type FormEvent } from "react";
import { ArrowRight, BookOpen, CalendarDays, CheckCircle2, LifeBuoy, Search, Send, ShieldCheck, Sparkles, Users } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

type HelpView = "dashboard" | "accounts" | "content" | "link-pages" | "calendar" | "posts" | "interactions" | "assistants" | "analytics" | "intelligence" | "automations" | "team" | "business" | "notifications" | "billing" | "settings";

type HelpArticle = {
  category: string;
  question: string;
  answer: string;
};

const categories = ["Tout", "Démarrage", "Comptes", "Publications", "IA & Analytics", "Équipe & forfaits", "Sécurité"];

const articles: HelpArticle[] = [
  {
    category: "Démarrage",
    question: "Par où commencer avec TrafficFlow ?",
    answer: "Choisissez votre Workspace, ajoutez ou sélectionnez vos comptes, puis préparez un contenu dans la Bibliothèque ou la section Publications. Le Calendrier vous aide à organiser les brouillons et les publications prévues.",
  },
  {
    category: "Comptes",
    question: "Ajouter un compte signifie-t-il que le réseau social est connecté ?",
    answer: "Pas nécessairement. La fiche du compte indique son état de connexion et les actions disponibles. Utilisez uniquement le parcours de connexion proposé dans TrafficFlow; ne saisissez jamais un mot de passe ou un jeton social dans un ticket de support.",
  },
  {
    category: "Publications",
    question: "Comment préparer ou programmer une publication ?",
    answer: "Ouvrez Publications ou le Calendrier, créez un contenu, sélectionnez le compte concerné et choisissez brouillon ou programmation lorsqu’elle est disponible. Vérifiez ensuite le statut affiché dans TrafficFlow.",
  },
  {
    category: "Publications",
    question: "Pourquoi une publication ne part-elle pas comme prévu ?",
    answer: "Vérifiez son statut, la date et l’heure prévues ainsi que l’état du compte social. La publication dépend également de la disponibilité du connecteur officiel et des autorisations accordées au réseau concerné.",
  },
  {
    category: "IA & Analytics",
    question: "L’assistant IA publie-t-il automatiquement le contenu ?",
    answer: "Non. L’assistant propose du texte à relire. La génération ne publie pas à votre place; une publication ou une automatisation reste soumise aux commandes et autorisations disponibles dans votre Workspace.",
  },
  {
    category: "IA & Analytics",
    question: "Où trouver mes statistiques ?",
    answer: "La section Analytics regroupe les mesures disponibles. Certaines statistiques ne s’affichent qu’après collecte par un connecteur fournisseur; TrafficFlow distingue ces données des valeurs de référence saisies dans un compte.",
  },
  {
    category: "Équipe & forfaits",
    question: "Comment inviter un membre dans mon Workspace ?",
    answer: "Ouvrez Équipe, créez une invitation et attribuez le rôle et les permissions adaptés. Le nombre de membres dépend de l’offre et des invitations déjà actives; consultez Abonnement pour les limites de votre Workspace.",
  },
  {
    category: "Équipe & forfaits",
    question: "Où consulter mon offre et mes quotas ?",
    answer: "Ouvrez Abonnement pour consulter l’offre effective, l’utilisation et les limites disponibles pour ce Workspace. Les données existantes ne sont pas supprimées lorsqu’une limite est atteinte; certains nouveaux ajouts peuvent être bloqués.",
  },
  {
    category: "Équipe & forfaits",
    question: "À quoi sert la section Business ?",
    answer: "Business regroupe des fonctions d’équipe et de validation lorsqu’elles sont disponibles pour votre rôle et votre offre. Si une fonction est restreinte, l’écran indique les conditions d’accès.",
  },
  {
    category: "Sécurité",
    question: "Que faut-il inclure dans une demande au support ?",
    answer: "Décrivez l’écran concerné, ce que vous essayiez de faire et le message d’erreur exact. N’incluez jamais de mot de passe, code de vérification, jeton, clé API ou secret de réseau social.",
  },
];

const guides = [
  { title: "Gérer mes comptes", text: "Consulter les comptes et leurs statuts.", icon: Users, target: "accounts" as HelpView, action: "Ouvrir les comptes" },
  { title: "Préparer un contenu", text: "Créer un brouillon ou consulter les publications.", icon: BookOpen, target: "posts" as HelpView, action: "Ouvrir les publications" },
  { title: "Organiser mon calendrier", text: "Voir les contenus prévus par date.", icon: CalendarDays, target: "calendar" as HelpView, action: "Ouvrir le calendrier" },
  { title: "Comprendre les suggestions IA", text: "Générer du texte à relire avant utilisation.", icon: Sparkles, target: "assistants" as HelpView, action: "Ouvrir les assistants" },
];

const contextualHelp: Record<HelpView, { eyebrow: string; title: string; body: string; action: string; target: HelpView }> = {
  dashboard: { eyebrow: "VUE D’ENSEMBLE", title: "Retrouvez l’essentiel de votre Workspace", body: "Consultez vos comptes, contenus et activités récentes. Les actions restent rattachées au Workspace sélectionné.", action: "Voir les comptes", target: "accounts" },
  accounts: { eyebrow: "COMPTES SOCIAUX", title: "Vérifiez le statut avant d’agir", body: "Chaque compte affiche son état et les fonctionnalités disponibles. Une fiche de compte n’équivaut pas à une autorisation auprès du réseau.", action: "Préparer une publication", target: "posts" },
  content: { eyebrow: "BIBLIOTHÈQUE", title: "Organisez vos médias par Workspace", body: "Ajoutez vos fichiers, classez-les dans des dossiers et liez-les aux comptes qui les utiliseront.", action: "Ouvrir les publications", target: "posts" },
  "link-pages": { eyebrow: "LINK PAGES", title: "Gérez les liens associés à votre page", body: "Modifiez vos pages et vérifiez les liens avant de les partager. Les contenus restent rattachés à votre Workspace.", action: "Voir les paramètres", target: "settings" },
  calendar: { eyebrow: "CALENDRIER", title: "Planifiez et vérifiez les statuts", body: "Utilisez le calendrier pour consulter les publications prévues. La disponibilité de l’envoi dépend du statut du compte et de ses autorisations.", action: "Voir les publications", target: "posts" },
  posts: { eyebrow: "PUBLICATIONS", title: "Gardez le contrôle de chaque contenu", body: "Vérifiez le compte associé, le statut et l’horaire. Les suggestions IA sont à relire avant utilisation.", action: "Ouvrir les assistants", target: "assistants" },
  interactions: { eyebrow: "INTERACTIONS", title: "Les interactions dépendent des connecteurs", body: "Les interactions affichées varient selon le réseau et les autorisations officielles disponibles pour le compte.", action: "Voir les comptes", target: "accounts" },
  assistants: { eyebrow: "ASSISTANTS IA", title: "Des suggestions à relire avant usage", body: "Précisez le compte et le contexte souhaité, puis vérifiez le résultat avant de le reprendre dans une publication.", action: "Créer une publication", target: "posts" },
  analytics: { eyebrow: "ANALYTICS", title: "Distinguez mesures et valeurs de référence", body: "Les statistiques collectées par un fournisseur sont présentées séparément des valeurs de référence saisies dans TrafficFlow.", action: "Voir les comptes", target: "accounts" },
  intelligence: { eyebrow: "INTELLIGENCE", title: "Explorez les pistes liées à votre contenu", body: "Les indications dépendent des données présentes dans votre Workspace et ne remplacent pas la vérification de vos résultats.", action: "Voir Analytics", target: "analytics" },
  automations: { eyebrow: "AUTOMATISATIONS", title: "Vérifiez permissions et état avant activation", body: "Les actions automatiques dépendent du connecteur disponible, des permissions accordées et des règles de votre Workspace.", action: "Consulter l’équipe", target: "team" },
  team: { eyebrow: "ÉQUIPE", title: "Attribuez uniquement les droits nécessaires", body: "Les rôles et permissions définissent les actions permises dans le Workspace. Consultez l’offre pour vérifier la capacité de membres.", action: "Voir l’abonnement", target: "billing" },
  business: { eyebrow: "BUSINESS", title: "Les validations dépendent de votre accès", body: "Les actions disponibles tiennent compte de votre rôle, du Workspace et de l’offre. Les écrans restreints précisent les conditions d’accès.", action: "Consulter l’équipe", target: "team" },
  notifications: { eyebrow: "NOTIFICATIONS", title: "Suivez les mises à jour de votre Workspace", body: "Les notifications peuvent signaler des changements, des statuts ou des erreurs de traitement.", action: "Voir le calendrier", target: "calendar" },
  billing: { eyebrow: "ABONNEMENT", title: "Consultez offre, utilisation et limites", body: "Les quotas sont propres au Workspace sélectionné. Vérifiez l’offre et l’utilisation affichées avant de demander un changement.", action: "Retour au tableau", target: "dashboard" },
  settings: { eyebrow: "PARAMÈTRES", title: "Gérez votre profil et vos préférences", body: "Vérifiez l’adresse du compte et les réglages disponibles. Ne partagez jamais de codes de connexion ou de secrets.", action: "Voir les comptes", target: "accounts" },
};

function normalize(value: string) {
  return value.toLocaleLowerCase("fr-FR").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export default function HelpCenter({
  open,
  onOpenChange,
  currentView,
  onNavigate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentView: HelpView;
  onNavigate: (view: HelpView) => void;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Tout");
  const [contactOpen, setContactOpen] = useState(false);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const createTicket = trpc.support.createTicket.useMutation({
    onSuccess: () => {
      toast.success("Votre demande a été transmise à l’équipe TrafficFlow.");
      setSubject("");
      setMessage("");
      setContactOpen(false);
    },
    onError: error => toast.error(error.message),
  });

  const currentHelp = contextualHelp[currentView] ?? contextualHelp.dashboard;
  const filteredArticles = useMemo(() => {
    const search = normalize(query.trim());
    return articles.filter(article => {
      const inCategory = category === "Tout" || article.category === category;
      const inSearch = !search || normalize(`${article.category} ${article.question} ${article.answer}`).includes(search);
      return inCategory && inSearch;
    });
  }, [category, query]);

  const filteredGuides = useMemo(() => {
    const search = normalize(query.trim());
    return guides.filter(guide => !search || normalize(`${guide.title} ${guide.text}`).includes(search));
  }, [query]);

  function submitTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    createTicket.mutate({ subject, message });
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto p-0 sm:max-w-[540px]">
        <SheetHeader className="border-b border-border px-6 pt-7 pb-5 pr-14 text-left">
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><LifeBuoy size={20} /></div>
          <SheetTitle className="text-xl">Centre d’aide</SheetTitle>
          <SheetDescription>Guides, réponses rapides et conseils adaptés à l’écran ouvert.</SheetDescription>
        </SheetHeader>

        <div className="space-y-7 px-6 py-5">
          <label className="relative block">
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
            <Input aria-label="Rechercher dans l’aide" value={query} onChange={event => setQuery(event.target.value)} placeholder="Rechercher une question…" className="pl-9" />
          </label>

          <section className="rounded-xl border border-primary/20 bg-primary/5 p-4">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">{currentHelp.eyebrow}</div>
            <h3 className="text-sm font-semibold text-foreground">{currentHelp.title}</h3>
            <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{currentHelp.body}</p>
            <button type="button" onClick={() => onNavigate(currentHelp.target)} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
              {currentHelp.action}<ArrowRight size={14} />
            </button>
          </section>

          {filteredGuides.length > 0 && <section>
            <div className="mb-3 flex items-center gap-2"><BookOpen size={17} className="text-primary" /><h3 className="text-sm font-semibold">Guides rapides</h3></div>
            <div className="grid gap-2 sm:grid-cols-2">
              {filteredGuides.map(guide => <button key={guide.title} type="button" onClick={() => onNavigate(guide.target)} className="group rounded-xl border border-border bg-card p-3 text-left transition hover:border-primary/40 hover:bg-accent/40">
                <div className="mb-2 flex items-center justify-between"><guide.icon size={17} className="text-primary" /><ArrowRight size={14} className="text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" /></div>
                <div className="text-sm font-semibold">{guide.title}</div>
                <div className="mt-1 text-xs leading-5 text-muted-foreground">{guide.text}</div>
                <span className="sr-only">{guide.action}</span>
              </button>)}
            </div>
          </section>}

          <section>
            <div className="mb-3 flex items-center gap-2"><Search size={17} className="text-primary" /><h3 className="text-sm font-semibold">Questions fréquentes</h3></div>
            <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
              {categories.map(item => <button key={item} type="button" aria-pressed={category === item} onClick={() => setCategory(item)} className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition ${category === item ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-muted-foreground hover:text-foreground"}`}>
                {item}
              </button>)}
            </div>
            {filteredArticles.length ? <Accordion type="single" collapsible className="rounded-xl border border-border px-4">
              {filteredArticles.map((article, index) => <AccordionItem key={article.question} value={`faq-${index}`}>
                <AccordionTrigger className="text-left text-sm">{article.question}</AccordionTrigger>
                <AccordionContent className="text-sm leading-6 text-muted-foreground">{article.answer}</AccordionContent>
              </AccordionItem>)}
            </Accordion> : <div className="rounded-xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">Aucun résultat. Essayez un autre terme ou une autre rubrique.</div>}
          </section>

          <section className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground"><LifeBuoy size={17} /></span>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold">Besoin d’une aide personnalisée ?</h3>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">Décrivez le problème; la demande sera transmise à l’équipe TrafficFlow depuis votre compte.</p>
                {!contactOpen && <button type="button" onClick={() => setContactOpen(true)} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground transition hover:opacity-90"><LifeBuoy size={14} />Contacter le support</button>}
              </div>
            </div>
            {contactOpen && <form onSubmit={submitTicket} className="mt-4 space-y-3">
              <label className="block space-y-1.5 text-xs font-medium">Sujet
                <Input value={subject} onChange={event => setSubject(event.target.value)} required minLength={3} maxLength={200} placeholder="Ex. : une publication reste en attente" />
              </label>
              <label className="block space-y-1.5 text-xs font-medium">Description
                <Textarea value={message} onChange={event => setMessage(event.target.value)} required minLength={1} maxLength={10000} rows={5} placeholder="Indiquez la page, les étapes suivies et le message d’erreur éventuel." />
              </label>
              <div className="flex items-start gap-2 rounded-lg bg-muted/60 p-3 text-xs leading-5 text-muted-foreground"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-primary" /><span>N’incluez aucun mot de passe, code de vérification, jeton ou secret de réseau social.</span></div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="submit" disabled={createTicket.isPending} className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"><Send size={14} />{createTicket.isPending ? "Envoi…" : "Envoyer la demande"}</button>
                <button type="button" disabled={createTicket.isPending} onClick={() => setContactOpen(false)} className="rounded-lg border border-border px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground disabled:opacity-60">Annuler</button>
              </div>
            </form>}
          </section>

          <p className="flex items-center justify-center gap-1.5 pb-2 text-center text-[11px] text-muted-foreground"><CheckCircle2 size={13} />Les guides sont informatifs; vérifiez toujours le statut affiché dans votre Workspace.</p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
