import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { StatusBar } from "expo-status-bar";
import { useTranslation } from "react-i18next";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Celebration, { CelebrationData } from "./src/components/Celebration";
import { ActivityIndicator, Alert, BackHandler, Linking, PanResponder, Platform, StyleSheet, View } from "react-native";
import Text from "./src/components/AppText";
import Button from "./src/ui/Button";
import * as api from "./src/api";
import { captureError, identify, resetAnalytics, screen as trackScreen, track } from "./src/analytics";
import ScreenGuard from "./src/components/ScreenGuard";
import * as ScreenOrientation from "expo-screen-orientation";
import { clubFrom, findClubByName, leagueFrom, loadLiveGrowth, loadLiveOrgs, loadOrgBySlug, loadOrgPage, restoreMockGrowth, restoreMockOrgs } from "./src/liveData";
import Animated, { FadeIn, SlideInLeft, SlideInRight } from "react-native-reanimated";
import { feedback, haptic } from "./src/ui/feedback";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import "./src/i18n";
import i18n from "./src/i18n";
import TabBar, { TabItem, TabKey } from "./src/components/TabBar";
import TopBar from "./src/components/TopBar";
import {
  ChatMessage,
  AgencyApplication,
  Folder,
  INITIAL_FOLDERS,
  EMPTY_ORG,
  AppNotification,
  ApplicationStatus,
  INITIAL_NOTIFICATIONS,
  INITIAL_PAGES,
  INITIAL_PLANS,
  INITIAL_PORTFOLIO,
  MONTHLY_CREDITS,
  OrgPage,
  Plans,
  PortfolioEntry,
  VerificationStatus,
  INITIAL_MY_OFFERS,
  INITIAL_PREFS,
  INITIAL_PROFILE,
  MOCK_OFFERS,
  MOCK_PLAYERS,
  MOCK_THREADS,
  MyOffer,
  NotificationPrefs,
  Offer,
  Player,
  Profile,
  Thread,
  User,
} from "./src/data";
import { tc } from "./src/i18n";
import AuthScreen from "./src/screens/AuthScreen";
import EditProfileScreen from "./src/screens/EditProfileScreen";
import MessagesScreen from "./src/screens/MessagesScreen";
import MyPositionsScreen from "./src/screens/MyPositionsScreen";
import MyPlayersScreen from "./src/screens/MyPlayersScreen";
import OpportunitiesScreen from "./src/screens/OpportunitiesScreen";
import FindAgentScreen from "./src/screens/FindAgentScreen";
import AgentProfileScreen from "./src/screens/AgentProfileScreen";
import LiveOrgPageScreen from "./src/screens/LiveOrgPageScreen";
import PortfolioPlayerWizard from "./src/screens/PortfolioPlayerWizard";
import type { TodoItem, ToolItem } from "./src/components/RecruitBits";
import { fromDemo, fromPortfolio, ShowPlayer } from "./src/recruit";
import ThreadScreen from "./src/screens/ThreadScreen";
import { isBlocked, onBlockedChange } from "./src/blocked";
import BuscarScreen from "./src/screens/BuscarScreen";
import CandidatesScreen from "./src/screens/CandidatesScreen";
import FoldersScreen from "./src/screens/FoldersScreen";
import MatchScreen from "./src/screens/MatchScreen";
import HomeScreen from "./src/screens/HomeScreen";
import { INITIAL_REP_REQUESTS, RepRequest } from "./src/representation";
import RepresentationScreen from "./src/screens/RepresentationScreen";
import { OfferDraft, offerToDraft } from "./src/offerDraft";
import CVScreen from "./src/screens/CVScreen";
import SuccessCasesScreen from "./src/screens/SuccessCasesScreen";
import { JobAlert, residenceCountry } from "./src/forYou";
import HelpScreen from "./src/screens/HelpScreen";
import GuidedTour, { TourStep } from "./src/components/GuidedTour";
import CoachScreen from "./src/screens/CoachScreen";
import MyApplicationsScreen from "./src/screens/MyApplicationsScreen";
import NotificationsScreen from "./src/screens/NotificationsScreen";
import OrgFormScreen from "./src/screens/OrgFormScreen";
import OrgPageScreen from "./src/screens/OrgPageScreen";
import OrgPagesScreen from "./src/screens/OrgPagesScreen";
import PlanScreen from "./src/screens/PlanScreen";
import VerificationScreen from "./src/screens/VerificationScreen";
import LiveMatchScreen, { resetMatchMemo } from "./src/screens/LiveMatchScreen";
import SendProposalSheet from "./src/components/SendProposalSheet";
import PlayerRepresentationScreen from "./src/screens/PlayerRepresentationScreen";
import CandidatesBoardScreen from "./src/screens/CandidatesBoardScreen";
import AgencyPortfolioScreen from "./src/screens/AgencyPortfolioScreen";
import PortfolioScreen from "./src/screens/PortfolioScreen";
import PanelScreen from "./src/screens/PanelScreen";
import SearchWizardScreen from "./src/screens/SearchWizardScreen";
import ProposalsScreen from "./src/screens/ProposalsScreen";
import InviteScreen from "./src/screens/InviteScreen";
import ReviewScreen from "./src/screens/ReviewScreen";
import ReportsScreen from "./src/screens/ReportsScreen";
import CompareScreen from "./src/screens/CompareScreen";
import MyClubScreen from "./src/screens/MyClubScreen";
import TryoutsScreen from "./src/screens/TryoutsScreen";
import GuidesScreen from "./src/screens/GuidesScreen";
import ExploreHubScreen, { ExploreSection } from "./src/screens/ExploreHubScreen";
import LeaguesScreen from "./src/screens/LeaguesScreen";
import OrgDetailScreen from "./src/screens/OrgDetailScreen";
import LiveOrgPagesScreen from "./src/screens/LiveOrgPagesScreen";
import LiveReportsScreen, { ReportTarget } from "./src/screens/LiveReportsScreen";
import LiveMyClubScreen from "./src/screens/LiveMyClubScreen";
import LiveCompareScreen from "./src/screens/LiveCompareScreen";
import AdminScreen from "./src/screens/AdminScreen";
import AdminApp, { CareerAdmin } from "./src/screens/AdminApp";
import FichajesScreen from "./src/screens/FichajesScreen";
import NoticiasScreen from "./src/screens/NoticiasScreen";
import PaisesScreen from "./src/screens/PaisesScreen";
import MercadoScreen from "./src/screens/MercadoScreen";
import { Club, League, clubByName, leagueByName } from "./src/orgs";
import ScreenHeader from "./src/components/ScreenHeader";
import NetBanner from "./src/components/NetBanner";
import UpdateBanner from "./src/components/UpdateBanner";
import { onBackOnline } from "./src/net";
import { parseLink, shareLinks } from "./src/deepLinks";
import { registerPush, setBadge, startPush, unregisterPush } from "./src/push";
import PublishedSheet, { PublishedInfo } from "./src/components/PublishedSheet";
import OnboardingScreen, { onboardingSteps } from "./src/screens/OnboardingScreen";
import { ClubNeeds, INITIAL_REPORTS, MAX_COMPARE, ScoutReport } from "./src/scouting";
import { INITIAL_SENT_PROPOSALS } from "./src/proposals";
import OfertaScreen from "./src/screens/OfertaScreen";
import PlayerProfileScreen from "./src/screens/PlayerProfileScreen";
import SearchScreen from "./src/screens/SearchScreen";
import { PlayerView, Season, viewOfProfile } from "./src/playerView";
import PerfilScreen from "./src/screens/PerfilScreen";
import SettingsScreen from "./src/screens/SettingsScreen";
import { COLORS } from "./src/theme";

// Modo demo: números de ejemplo para ver cómo queda el perfil.
const DEMO_OWN_STATS = { visits: 1284, interested: 38, saved: 21 };

export default function App() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  const { t, i18n } = useTranslation();
  const [user, setUser] = useState<User | null>(null);
  const [tab, setTab] = useState<TabKey>("inicio");
  const [selectedOffer, setSelectedOffer] = useState<Offer | null>(null);
  const [selectedPlayerView, setSelectedPlayerView] = useState<PlayerView | null>(null);
  // Sesión real con el servidor de FutboLink (null = modo demo con datos de ejemplo).
  const [session, setSession] = useState<{ userId: string } | null>(null);
  const [liveOffers, setLiveOffers] = useState<Offer[] | null>(null);
  const detailLoaded = useRef<Set<string>>(new Set());
  const [, setOrgsTick] = useState(0);
  const [countryStart, setCountryStart] = useState<string | null>(null);
  const [searchTab, setSearchTab] = useState<"people" | "pages" | "rep">("people");
  const [ownSeasons, setOwnSeasons] = useState<Season[]>([]);
  const [ownAgent, setOwnAgent] = useState<{ id: string; name: string; imgUrl: string | null; url: string } | null>(null);
  const [editingOfferId, setEditingOfferId] = useState<string | null>(null);
  const [publishSeed, setPublishSeed] = useState<Partial<OfferDraft> | null>(null); // oferta armada desde el Recruit Match
  // Editar con cuenta real: se trae la oferta completa del servidor antes de abrir el formulario
  // (si no, al guardar se podían pisar el deporte, el sueldo u otros datos).
  const [editDraft, setEditDraft] = useState<{ id: string; draft: OfferDraft | null; error: boolean } | null>(null);
  useEffect(() => {
    if (!session || !editingOfferId) return setEditDraft(null);
    if (editDraft?.id === editingOfferId && (editDraft.draft || !editDraft.error)) return;
    setEditDraft({ id: editingOfferId, draft: null, error: false });
    api
      .fetchJobDraft(editingOfferId)
      .then((draft) => setEditDraft((c) => (c?.id === editingOfferId ? { ...c, draft } : c)))
      .catch(() => setEditDraft((c) => (c?.id === editingOfferId ? { ...c, error: true } : c)));
  }, [session, editingOfferId]);
  const [repRequests, setRepRequests] = useState<RepRequest[]>(INITIAL_REP_REQUESTS);
  const [repAgentId, setRepAgentId] = useState<string | null>(null);
  const [buscarQuery, setBuscarQuery] = useState("");
  const [customAlerts, setCustomAlerts] = useState<JobAlert[]>([]);
  const [appliedIds, setAppliedIds] = useState<string[]>([]);
  // Estado de cada postulación (hoy "Postulado"; llega real con la plataforma conectada).
  const [appStatuses, setAppStatuses] = useState<Record<string, ApplicationStatus>>({});
  const [appliedOffers, setAppliedOffers] = useState<Offer[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const savedIdsRef = useRef<string[]>([]);
  savedIdsRef.current = savedIds;
  const [selectedPlayer, setSelectedPlayer] = useState<Player | null>(null);
  const [savedPlayerIds, setSavedPlayerIds] = useState<string[]>([]);
  const savedPlayerIdsRef = useRef<string[]>([]);
  savedPlayerIdsRef.current = savedPlayerIds;
  const [proposalIds, setProposalIds] = useState<string[]>([]);
  const [proposalFor, setProposalFor] = useState<{ id: string; name: string; imgUrl: string | null } | null>(null);
  const [overlay, setOverlay] = useState<
    "edit" | "settings" | "messages" | "publish" | "candidates" | "folders" | "portfolio" | "match" | "plan" | "verification" | "pages" | "pageForm" | "pageDetail" | "notifications" | "applications" | "help" | "coach" | "success" | "cv" | "representation" | "proposals" | "invite" | "review" | "reports" | "compare" | "myClub" | "tryouts" | "guides" | "leagues" | "clubs" | "signings" | "countries" | "news" | "search" | "board" | "admin" | "quickAdd" | "findAgent" | "agent" | null
  >(null);
  const [myOffers, setMyOffers] = useState<MyOffer[]>(INITIAL_MY_OFFERS);
  const [activeOfferId, setActiveOfferId] = useState<string | null>(null);
  const [publishedOffers, setPublishedOffers] = useState<Offer[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>(INITIAL_NOTIFICATIONS);
  const [pages, setPages] = useState<OrgPage[]>(INITIAL_PAGES);
  const [activePageId, setActivePageId] = useState<string | null>(null);
  const [editingPage, setEditingPage] = useState(false);
  const [plans, setPlans] = useState<Plans>(INITIAL_PLANS);
  const [verification, setVerification] = useState<VerificationStatus>("none");
  const [portfolio, setPortfolio] = useState<PortfolioEntry[]>(INITIAL_PORTFOLIO);
  const [agencyApps, setAgencyApps] = useState<AgencyApplication[]>([]);
  const [folders, setFolders] = useState<Folder[]>(INITIAL_FOLDERS);
  const [threads, setThreads] = useState<Thread[]>(MOCK_THREADS);
  // Tu mes (cuenta real): visitas o candidatos de los últimos 30 días, para el Inicio y el perfil.
  const [monthReview, setMonthReview] = useState<api.ReviewData | null>(null);
  // Tu perfil: totales de visitas, "me interesa" y guardados (se actualizan al entrar a Perfil).
  const [ownStats, setOwnStats] = useState<api.Engagement | null>(null);
  useEffect(() => {
    if (!session?.userId || tab !== "perfil") return;
    let alive = true;
    api.fetchEngagement(session.userId).then((e) => alive && setOwnStats(e));
    return () => {
      alive = false;
    };
  }, [session?.userId, tab]);
  // Conversaciones de usuarios bloqueados: no se muestran ni cuentan como no leídas.
  const [blockTick, setBlockTick] = useState(0);
  useEffect(() => onBlockedChange(() => setBlockTick((n) => n + 1)), []);
  const visibleThreads = useMemo(() => threads.filter((th) => !isBlocked(th.withId)), [threads, blockTick]);
  const [openThreadId, setOpenThreadId] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile>(INITIAL_PROFILE);
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const [prefs, setPrefs] = useState<NotificationPrefs>(INITIAL_PREFS);
  const [sentProposals] = useState(INITIAL_SENT_PROPOSALS);
  const [liveProposals, setLiveProposals] = useState<import("./src/proposals").SentProposal[] | null>(null);
  // Con cuenta real: las propuestas reales (al entrar y cada vez que se abre "Mis propuestas").
  useEffect(() => {
    if (!session || (overlay !== "proposals" && overlay !== null)) return;
    api.fetchMyProposals((k, o) => i18n.t(k, o)).then(setLiveProposals).catch(() => setLiveProposals([]));
  }, [overlay === "proposals", session?.userId]);
  const myProposals = session ? (liveProposals ?? []) : sentProposals;
  const [reports, setReports] = useState<ScoutReport[]>(INITIAL_REPORTS);
  const [reportPlayerId, setReportPlayerId] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [matchInitial, setMatchInitial] = useState<api.MatchQuery | null>(null);
  const [adminCount, setAdminCount] = useState(0);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [clubNeeds, setClubNeeds] = useState<ClubNeeds | null>(null);
  const [editStart, setEditStart] = useState<"photo" | "career" | null>(null);
  const [celebrate, setCelebrate] = useState<CelebrationData | null>(null);
  const [published, setPublished] = useState<PublishedInfo | null>(null); // pantalla final de "publicar oferta"
  const [onboarding, setOnboarding] = useState(false);
  const allOffersRef = useRef<Offer[]>([]);
  const [selectedLeague, setSelectedLeague] = useState<League | null>(null);
  const [pagesWizard, setPagesWizard] = useState(false);
  // Admin: editar la trayectoria del jugador que está mirando.
  const [adminCareerFor, setAdminCareerFor] = useState<{ id: string; name: string; imgUrl?: string | null } | null>(null);
  const [selectedClub, setSelectedClub] = useState<Club | null>(null);
  // Si el club se abrió desde el perfil de otra persona, al volver se vuelve a ese perfil.
  const playerBeforeClub = useRef<Player | null>(null);
  const openClubFromPlayer = (name: string) => {
    findClubByName(name).then((c) => {
      if (!c) return;
      playerBeforeClub.current = selectedPlayer;
      setSelectedPlayer(null);
      setSelectedClub(c);
    });
  };
  const endCelebrate = useCallback(() => setCelebrate(null), []);

  const apply = (offerId: string) => {
    // Como la web: tu propia oferta no se postula, y la agencia postula jugadores de su cartera.
    // En los dos casos se abre la oferta, que ya muestra los botones que corresponden.
    const target = allOffersRef.current.find((x) => x.id === offerId);
    if (target && ((session && (target.ownerId === session.userId || user?.role === "agency")) || myOffers.some((o) => o.id === offerId))) {
      haptic.tap();
      setSelectedOffer(target);
      return;
    }
    if (session && !appliedIds.includes(offerId) && liveOffers?.some((o) => o.id === offerId)) {
      // Postulación real: la recibe quien publicó la oferta, igual que en la web.
      api
        .applyToOffer(session.userId, offerId, t("api.applyMessage"))
        .then(() => {
          feedback.success();
          const o = allOffersRef.current.find((x) => x.id === offerId);
          setCelebrate({ title: t("celebrate.appliedTitle"), subtitle: t("celebrate.appliedSub") });
          setAppliedIds((c) => (c.includes(offerId) ? c : [...c, offerId]));
        })
        .catch((e: Error) => {
          haptic.error();
          Alert.alert(t("api.applyError"), e.message);
        });
      return;
    }
    if (!appliedIds.includes(offerId)) {
      feedback.success();
      const o = allOffersRef.current.find((x) => x.id === offerId);
      setCelebrate({ title: t("celebrate.appliedTitle"), subtitle: t("celebrate.appliedSub") });
    }
    setAppliedIds((current) =>
      current.includes(offerId) ? current : [...current, offerId],
    );
  };

  const toggleSave = (offerId: string) => {
    feedback.toggled();
    const willSave = !savedIdsRef.current.includes(offerId);
    setSavedIds((current) =>
      current.includes(offerId)
        ? current.filter((id) => id !== offerId)
        : [...current, offerId],
    );
    // Con sesión real se guarda en el servidor (aparece también en "Guardadas" de la web).
    if (session) {
      api.setJobSaved(offerId, willSave).catch(() =>
        setSavedIds((current) => (willSave ? current.filter((id) => id !== offerId) : [...current, offerId])),
      );
    }
  };

  // Mis ofertas reales (las que publicó en la web o desde la app).
  const reloadMyJobs = useCallback(() => {
    Promise.all([api.fetchMyJobs({ salaryOpen: t("api.salaryOpen") }), api.fetchMyDashboard().catch(() => ({ byJob: {}, alerted: {} }) as Awaited<ReturnType<typeof api.fetchMyDashboard>>)])
      .then(([list, dash]) => {
        setPublishedOffers(list.map((x) => x.offer));
        setMyOffers(
          list.map((x) => ({
            id: x.offer.id,
            type: x.offer.type,
            title: x.offer.title,
            status: x.status,
            postedHoursAgo: x.offer.postedHoursAgo,
            // Estado real de cada postulante (como el panel de la web).
            logo: x.offer.logo,
            country: x.offer.country,
            alerted: dash.alerted[x.offer.id] ?? 0,
            candidates: (dash.byJob[x.offer.id] ?? []).map((c) => ({
              playerId: c.playerId,
              hoursAgo: c.hoursAgo,
              inReview: c.status !== "PENDING",
              viewed: c.status === "PROFILE_VIEWED" || c.status === "INTERESTED",
              interested: c.status === "INTERESTED",
              shortlisted: false,
              name: c.name,
              photo: c.photo,
              position: c.position,
            })),
          })),
        );
      })
      .catch(() => undefined);
  }, [t]);
  const [publishBusy, setPublishBusy] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);

  // Alertas de empleo en vivo: se crean y borran en el servidor, como en la web.
  const [serverAlerts, setServerAlerts] = useState<JobAlert[] | null>(null);
  const changeAlerts = (nextCustom: JobAlert[]) => {
    if (!session || !serverAlerts) {
      setCustomAlerts(nextCustom);
      return;
    }
    const current = serverAlerts.filter((a) => a.kind === "CUSTOM");
    const added = nextCustom.find((a) => !current.some((c) => c.id === a.id));
    const removed = current.find((c) => !nextCustom.some((a) => a.id === c.id));
    const call = added
      ? api.createJobAlert(added.position, added.country)
      : removed
        ? api.deleteJobAlert(removed.id)
        : null;
    call?.then(setServerAlerts).catch((e: Error) => Alert.alert(t("api.errServer"), e.message));
  };

  const toggleSavePlayer = (playerId: string) => {
    feedback.toggled();
    const willSave = !savedPlayerIdsRef.current.includes(playerId);
    setSavedPlayerIds((current) =>
      current.includes(playerId)
        ? current.filter((id) => id !== playerId)
        : [...current, playerId],
    );
    // Con sesión real: guardar = agregarlo a "Mis candidatos" (como el marcador de la web).
    if (session) {
      const undo = () =>
        setSavedPlayerIds((c) => (willSave ? c.filter((id) => id !== playerId) : [...c, playerId]));
      if (willSave) api.addCandidate(playerId).catch(undo);
      else
        api
          .candidateRecords(playerId)
          .then((recs) => Promise.all(recs.map((r) => api.removeCandidate(r.id))))
          .catch(undo);
    }
  };
  // Al abrir un perfil en vivo se mira si ya está en "Mis candidatos".
  const syncSavedPlayer = (playerId: string) => {
    if (!session || !(user?.role === "agency" || (user?.role === "staff" && (user.intent === "RECRUIT" || user.intent === "BOTH")))) return;
    api
      .candidateRecords(playerId)
      .then((recs) =>
        setSavedPlayerIds((c) => (recs.length ? Array.from(new Set([...c, playerId])) : c.filter((id) => id !== playerId))),
      )
      .catch(() => undefined);
  };

  const addMessage = (
    threadId: string,
    message: Omit<ChatMessage, "id" | "fromMe" | "hoursAgo">,
    status?: Thread["status"],
  ) => {
    setThreads((current) =>
      current.map((th) =>
        th.id === threadId
          ? {
              ...th,
              status: status ?? th.status,
              hoursAgo: 0,
              messages: [
                ...th.messages,
                { ...message, id: `${th.id}-${th.messages.length + 1}`, fromMe: true, hoursAgo: 0 },
              ],
            }
          : th,
      ),
    );
  };

  // Trae los mensajes reales de una conversación; si llegó algo nuevo, suena.
  const syncThread = (id: string, notify: boolean) =>
    api
      .fetchThread(id)
      .then(({ thread: meta, messages }) => {
        setThreads((current) =>
          current.map((th) => {
            if (th.id !== id) return th;
            const fresh = messages.filter((m) => !m.fromMe && !th.messages.some((x) => x.id === m.id));
            if (notify && th.messages.length > 0 && fresh.length > 0) feedback.success();
            // Estado, condiciones y negociación vienen de la web (cambian al responder o contraofertar).
            return {
              ...th,
              unread: false,
              messages,
              status: meta.status,
              offer: meta.offer,
              negotiation: meta.negotiation,
              expiresAt: meta.expiresAt,
              requestId: meta.requestId,
              signing: meta.signing,
              withVerified: meta.withVerified,
              withId: meta.withId ?? th.withId,
            };
          }),
        );
      })
      .catch(() => {});

  // Abrir a alguien del buscador real: su perfil con los datos de la web.
  // Representación: con sesión real se usan las agencias reales (pestaña del buscador).
  const openRepresentation = () => setOverlay("representation");

  const openSearchUser = (su: api.SearchUser) => {
    // Agentes y agencias tienen su propio perfil (cartera, contacto, pedir representación).
    if (su.role === "AGENCY" || su.role === "RECRUITER") return openAgent(su.id);
    const v = api.viewFromSearch(su, t("career.present"));
    setSelectedPlayerView(v);
    setSelectedPlayer(v);
    syncSavedPlayer(su.id);
    // Después se completa con el perfil entero (videos, fotos, trayectoria…), como la web.
    if (session)
      api
        .fetchUserView(su.id, t("career.present"))
        .then((full) => {
          setSelectedPlayerView((cur) => (cur?.id === su.id ? full : cur));
          setSelectedPlayer((cur) => (cur?.id === su.id ? full : cur));
        })
        .catch(() => undefined);
  };

  // Abrir un perfil sabiendo solo su id (pedidos de representación, notificaciones…).
  function openAgent(id: string) {
    agentBack.current = overlay === "agent" ? agentBack.current : overlay;
    setSelectedPlayer(null);
    setSelectedOffer(null);
    setAgentView(id);
    setOverlay("agent");
  }
  const openFindAgent = () => {
    findAgentBack.current = overlay === "findAgent" ? findAgentBack.current : overlay;
    setOverlay("findAgent");
  };
  const openUserById = (id: string) => {
    if (!session) return;
    api
      .fetchUserView(id, t("career.present"))
      .then((v) => {
        setSelectedPlayerView(v);
        setSelectedPlayer(v);
        syncSavedPlayer(id);
      })
      .catch((e: Error) => Alert.alert(t("api.errServer"), e.message));
  };

  // Jugadores reales en la cartera de la agencia (para "Mi panel").
  const [livePortfolioCount, setLivePortfolioCount] = useState<number | null>(null);
  // Cartera real de la agencia: es su Inicio ("Mis jugadores") y sus "Oportunidades".
  const [liveRoster, setLiveRoster] = useState<api.PortfolioPlayerLive[] | null>(null);
  const [oppPlayer, setOppPlayer] = useState<string | null>(null); // Oportunidades filtradas por un jugador
  const [editInStep, setEditInStep] = useState(true); // Editar perfil: el menú de abajo solo en la lista
  // Representación: buscar agente y ver su perfil (y a dónde se vuelve).
  const [agentView, setAgentView] = useState<string | null>(null);
  const agentBack = useRef<typeof overlay>(null);
  const findAgentBack = useRef<typeof overlay>(null);
  const [quickAdd, setQuickAdd] = useState(false); // agencia: sumar jugador con una captura
  const [matchBack, setMatchBack] = useState<"myClub" | null>(null); // a dónde vuelve el Recruit Match
  const refreshPortfolioCount = () => {
    if (!session || user?.role !== "agency") return;
    api
      .fetchPortfolio(session.userId)
      .then((l) => {
        setLivePortfolioCount(l.length);
        setLiveRoster(l);
      })
      .catch(() => setLiveRoster((c) => c ?? []));
  };
  useEffect(refreshPortfolioCount, [session?.userId, user?.role]);

  // Admin: total de pendientes (la campanita de la web) para el acceso en Mi panel.
  const refreshAdminCount = () => {
    if (!session || !user?.admin) return;
    api
      .fetchAttention()
      .then((r) => setAdminCount(r.total))
      .catch(() => undefined);
  };
  useEffect(refreshAdminCount, [session?.userId, user?.admin]);

  const openThread = (thread: Thread) => {
    setThreads((current) =>
      current.map((th) => (th.id === thread.id ? { ...th, unread: false } : th)),
    );
    setOpenThreadId(thread.id);
    if (session) syncThread(thread.id, false);
  };

  // Tocar un aviso: se marca como leído y lleva a lo que corresponde (como la web).
  // Representación respondida desde el aviso: queda leída (la web la marca igual).
  const repAnswered = (n: AppNotification) => {
    setNotifications((c) => c.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
  };

  // Abrir un link de futbolink.net (o futbolink://) dentro de la app, como lo abriría la web.
  // Devuelve false si no es una ruta que la app conozca.
  const openLink = (url: string): boolean => {
    const l = parseLink(url);
    if (!l) return false;
    const fail = () => undefined;
    switch (l.kind) {
      case "offer":
        if (session) api.fetchJobById(l.id, t("api.salaryOpen")).then(setSelectedOffer).catch(fail);
        else {
          const local = allOffersRef.current.find((o) => o.id === l.id);
          if (local) setSelectedOffer(local);
        }
        return true;
      case "user":
        openUserById(l.id);
        return true;
      case "page":
        loadOrgBySlug(l.slug)
          .then((r) => {
            if (r.club) setSelectedClub(r.club);
            else if (r.league) setSelectedLeague(r.league);
          })
          .catch(fail);
        return true;
      case "signings":
        setOverlay("signings");
        return true;
      case "news":
        setOverlay("news");
        return true;
      case "market":
        setOverlay(null);
        setTab("mercado");
        return true;
      case "match":
        setOverlay("match");
        return true;
      case "settings":
        setOverlay("settings");
        return true;
      case "plans":
        setOverlay("plan");
        return true;
      case "board":
        setOverlay(session ? "board" : "folders");
        return true;
      case "proposals":
        setOverlay("proposals");
        return true;
      case "invite":
        setOverlay("invite");
        return true;
      case "home":
        setOverlay(null);
        setTab("inicio");
        return true;
    }
  };
  // Avisos para volver: abren directo la pantalla de la app (se arma más abajo, con todo cargado).
  const pushScreenRef = useRef<(d: { screen?: string; jobId?: string }) => boolean>(() => false);
  const openLinkRef = useRef(openLink);
  openLinkRef.current = openLink;

  const openNotification = (n: AppNotification) => {
    setNotifications((c) => c.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
    if (session && !n.read) api.markNotificationRead(n.id);
    const m = n.meta ?? {};
    const type = n.type as string;
    if (m.threadId) {
      setOverlay("messages");
      setOpenThreadId(String(m.threadId));
      if (session) syncThread(String(m.threadId), false);
      return;
    }
    if (type === "APPLICATION_RECEIVED" && m.jobId) {
      const mine = myOffers.find((o) => o.id === m.jobId);
      if (mine) return openOfferCandidates(mine);
    }
    if (m.path) {
      if (openLink(String(m.path))) return;
      return void Linking.openURL(`https://futbolink.net${m.path}`).catch(() => undefined);
    }
    if (m.isSigningOffer || m.isSigningApproved || m.signingId) return setOverlay("signings");
    if (type === "REPRESENTATION_REQUEST" && user?.role === "player") return setOverlay("representation");
    if (m.playerId && user?.role !== "player") return openUserById(String(m.playerId));
    if (m.jobId && session)
      return void api
        .fetchJobById(String(m.jobId), t("api.salaryOpen"))
        .then(setSelectedOffer)
        .catch(() => undefined);
  };

  const toggleCandidate = (playerId: string, field: "interested" | "shortlisted") => {
    setMyOffers((current) =>
      current.map((offer) =>
        offer.id === activeOfferId
          ? {
              ...offer,
              candidates: offer.candidates.map((c) =>
                c.playerId === playerId ? { ...c, viewed: true, [field]: !c[field] } : c,
              ),
            }
          : offer,
      ),
    );
  };

  // Al abrir la lista de postulantes, los que estaban "Postulados" pasan a "En revisión".
  // Borrar una oferta propia (DELETE /jobs/:id, como "Eliminar" en la web).
  const deleteMyOffer = async (id: string) => {
    if (session) {
      await api.deleteJob(id);
      reloadMyJobs();
      api.fetchOffers({ salaryOpen: t("api.salaryOpen") }).then(setLiveOffers).catch(() => undefined);
    }
    setMyOffers((c) => c.filter((x) => x.id !== id));
    setPublishedOffers((c) => c.filter((x) => x.id !== id));
  };

  const openOfferCandidates = (offer: MyOffer) => {
    setMyOffers((current) =>
      current.map((o) =>
        o.id === offer.id
          ? { ...o, candidates: o.candidates.map((c) => (c.viewed || c.interested ? c : { ...c, inReview: true })) }
          : o,
      ),
    );
    setActiveOfferId(offer.id);
    setOverlay("candidates");
  };

  const openCandidate = (player: Player) => {
    setMyOffers((current) =>
      current.map((offer) =>
        offer.id === activeOfferId
          ? {
              ...offer,
              candidates: offer.candidates.map((c) =>
                c.playerId === player.id ? { ...c, viewed: true } : c,
              ),
            }
          : offer,
      ),
    );
    setSelectedPlayer(player);
  };

  const createFolder = (name: string) => {
    setFolders((current) => [...current, { id: `f${Date.now()}`, name, playerIds: [] }]);
  };

  const removeFromFolder = (folderId: string, playerId: string) => {
    setFolders((current) =>
      current.map((f) =>
        f.id === folderId ? { ...f, playerIds: f.playerIds.filter((id) => id !== playerId) } : f,
      ),
    );
  };

  const toggleInFolder = (folderId: string, playerId: string) => {
    setFolders((current) =>
      current.map((f) =>
        f.id === folderId
          ? {
              ...f,
              playerIds: f.playerIds.includes(playerId)
                ? f.playerIds.filter((id) => id !== playerId)
                : [...f.playerIds, playerId],
            }
          : f,
      ),
    );
  };

  const changeTab = (next: TabKey) => {
    // "Publicar" no es una pestaña: abre el formulario de publicar búsqueda.
    if (next === "publicar") {
      setSelectedOffer(null);
      setSelectedPlayer(null);
      setOverlay("publish");
      return;
    }
    setSelectedClub(null);
    setSelectedLeague(null);
    setActiveOfferId(null);
    setOpenThreadId(null);
    setSelectedOffer(null);
    setSelectedPlayer(null);
    setOverlay(null);
    setTab(next);
  };

  // Pruebas automáticas: solo en la versión web abierta con ?e2e (nunca en el teléfono).
  // Permite a la lista fija de recorridos (carpeta e2e/) abrir cada pantalla directo.
  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined" || !window.location?.search?.includes("e2e")) return;
    (window as any).__e2e = {
      tab: (k: TabKey) => changeTab(k),
      open: (o: any) => {
        changeTab("inicio");
        setTimeout(() => setOverlay(o), 0);
      },
      role: () => user?.role ?? null,
      // Abre la página de un club o una liga por id (pruebas con cuenta real).
      page: (id: string, type: string) => {
        setOverlay(null);
        if (type === "LEAGUE") {
          setSelectedClub(null);
          setSelectedLeague(leagueFrom({ id, name: "" }));
        }
        else setSelectedClub(clubFrom({ id, name: "" }));
      },
      // Simula tocar un aviso del celular (los que llevan a una pantalla de la app).
      push: (d: any) => pushScreenRef.current(d),
      // Cuenta recién creada: sin búsquedas ni jugadores (para probar lo que ve la primera vez).
      fresh: () => {
        setMyOffers([]);
        setPortfolio([]);
        changeTab("inicio");
      },
    };
  });

  // Analítica: qué pantalla está mirando (para saber qué se usa y dónde se van).
  useEffect(() => {
    if (!user) return trackScreen("login");
    const name = selectedOffer
      ? "offer_detail"
      : selectedPlayer
        ? "player_profile"
        : selectedClub
          ? "club_page"
          : selectedLeague
            ? "league_page"
            : session && user.admin
              ? overlay === "publish" ? "admin_publish" : "admin"
              : overlay
                ? `overlay_${overlay}`
                : `tab_${tab}`;
    trackScreen(name, { role: user.role });
  }, [user, session, tab, overlay, selectedOffer, selectedPlayer, selectedClub, selectedLeague]);

  const logout = () => {
    track("logout");
    unregisterPush();
    resetAnalytics();
    resetMatchMemo();
    api.logout();
    restoreMockOrgs();
    restoreMockGrowth();
    setOwnSeasons([]);
    setOwnAgent(null);
    setAppStatuses({});
    setAppliedOffers([]);
    setNotifications(INITIAL_NOTIFICATIONS);
    setThreads(MOCK_THREADS);
    setSession(null);
    setLiveOffers(null);
    detailLoaded.current.clear();
    setUser(null);
    setTab("mercado");
    setSelectedOffer(null);
    setAppliedIds([]);
    setThreads(MOCK_THREADS);
    setOpenThreadId(null);
    setMyOffers(INITIAL_MY_OFFERS);
    setFolders(INITIAL_FOLDERS);
    setMonthReview(null);
    setOwnStats(null);
    setActiveOfferId(null);
    setSavedIds([]);
    setServerAlerts(null);
    setSavedPlayerIds([]);
    setProposalIds([]);
    setSelectedPlayer(null);
    setOverlay(null);
    setProfile(INITIAL_PROFILE);
    setPlans(INITIAL_PLANS);
    setPages(INITIAL_PAGES);
    setNotifications(INITIAL_NOTIFICATIONS);
    setPublishedOffers([]);
    setProposalIds([]);
    setMyOffers(INITIAL_MY_OFFERS);
    setTab("inicio");
    setVerification("none");
    setPrefs(INITIAL_PREFS);
  };

  // ---------------------------------------------------------------- navegación
  // Profundidad de la pantalla actual: 0 = pestaña, 1 = sección, 2 = detalle.
  const depth = selectedPlayer || selectedOffer || openThreadId || activeOfferId ? 3 : selectedClub ? 2.5 : selectedLeague ? 2 : overlay ? 1 : 0;
  const screenKey = selectedPlayer
    ? "player:" + selectedPlayer.id
    : selectedOffer
      ? "offer:" + selectedOffer.id
      : openThreadId
        ? "thread:" + openThreadId
        : activeOfferId
          ? "cand:" + activeOfferId
          : selectedClub
            ? "club:" + selectedClub.id
            : selectedLeague
              ? "league:" + selectedLeague.id
              : overlay
            ? "ov:" + overlay
            : "tab:" + tab;
  const nav = useRef<{ key: string; depth: number; entering: FadeIn | SlideInRight | SlideInLeft }>({ key: screenKey, depth, entering: FadeIn.duration(200) });
  if (nav.current.key !== screenKey) {
    // Hacia adentro entra desde la derecha, hacia atrás desde la izquierda; entre pestañas, fundido.
    const from = nav.current.depth;
    const entering =
      depth > from ? SlideInRight.duration(280) : depth < from ? SlideInLeft.duration(260) : depth === 0 ? FadeIn.duration(200) : SlideInRight.duration(280);
    nav.current = { key: screenKey, depth, entering };
  }
  const entering = nav.current.entering;

  // Volver un nivel (gesto desde el borde izquierdo y botón atrás de Android).
  const goBackRef = useRef<() => boolean>(() => false);
  goBackRef.current = () => {
    if (openThreadId) setOpenThreadId(null);
    else if (selectedPlayer) setSelectedPlayer(null);
    else if (selectedOffer) setSelectedOffer(null);
    else if (activeOfferId) setActiveOfferId(null);
    else if (selectedClub) setSelectedClub(null);
    else if (selectedLeague) setSelectedLeague(null);
    else if (overlay) setOverlay(null);
    else return false;
    return true;
  };
  useEffect(() => {
    // La app va vertical; solo el reproductor de video permite girar.
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
  }, []);
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => goBackRef.current());
    return () => sub.remove();
  }, []);
  // Con sesión real: ofertas y postulaciones del servidor.
  useEffect(() => {
    if (!session) return;
    let alive = true;
    api.fetchSavedJobIds().then((ids) => alive && setSavedIds(ids)).catch(() => undefined);
    api.fetchMonthReview().then((m) => alive && setMonthReview(m)).catch(() => undefined);
    api.fetchVerification(session.userId).then((v) => alive && setVerification(v.status)).catch(() => undefined);
    api.fetchNotificationPrefs(session.userId).then((p) => alive && setPrefs(p)).catch(() => undefined);
    // Plan de reclutamiento real (agencia / staff): el mismo de la web.
    if (user?.role !== "player")
      api.fetchRecruitCredits().then((c) => {
        if (alive && c && ["free", "basic", "pro", "match"].includes(c.tier)) setPlans((p) => ({ ...p, recruit: c.tier }));
      });
    if (user?.role === "agency" || (user?.role === "staff" && (user.intent === "RECRUIT" || user.intent === "BOTH"))) {
      setMyOffers([]);
      setPublishedOffers([]);
      reloadMyJobs();
      if (user?.role === "agency")
        api.fetchPortfolio(session.userId).then((l) => alive && setLivePortfolioCount(l.length)).catch(() => undefined);
    }
    if (user?.role !== "agency")
      api.fetchJobAlerts().then((r) => alive && setServerAlerts(r.alerts)).catch(() => undefined);
    api
      .fetchOffers({ salaryOpen: t("api.salaryOpen") })
      .then((list) => alive && setLiveOffers(list))
      .catch((e: Error) => {
        if (!alive) return;
        setLiveOffers([]);
        Alert.alert(t("api.errServer"), e.message);
      });
    // Escudos de la trayectoria: si la web no los guardó, se buscan por nombre del club.
    setTimeout(() => {
      const missing = profileRef.current.career.filter((c) => !c.logo && c.club).slice(0, 12);
      Promise.all(missing.map((c) => findClubByName(c.club).then((club) => [c.id, club?.logo ?? null] as const))).then((pairs) => {
        if (!alive) return;
        const found = new Map(pairs.filter(([, l]) => !!l));
        if (found.size) setProfile((p) => ({ ...p, career: p.career.map((c) => (found.has(c.id) ? { ...c, logo: found.get(c.id) } : c)) }));
      });
    }, 800);
    api.fetchCurrentAgent(session.userId).then((a) => alive && setOwnAgent(a));
    api
      .fetchSeasons(session.userId)
      .then((list) => alive && setOwnSeasons(list))
      .catch(() => {});
    api
      .fetchThreads()
      .then((list) => alive && setThreads(list))
      .catch(() => {});
    // Tu mes, Tu año e Invitar: números reales de la web.
    const tk = api.getToken();
    if (tk)
      loadLiveGrowth(tk)
        .then((ok) => alive && ok && setOrgsTick((n) => n + 1))
        .catch(() => {});
    // Lo secundario se carga un poco después, para que la app responda enseguida.
    const later = setTimeout(() => {
      loadLiveOrgs()
        .then((changed) => alive && changed && setOrgsTick((n) => n + 1))
        .catch(() => {});
    }, 1500);
    api
      .fetchNotifications(user?.role === "agency" ? "offerer" : "seeker")
      .then((list) => alive && setNotifications(list as AppNotification[]))
      .catch(() => {});
    if (user?.role === "player")
      api
        .fetchMyApplications(session.userId, { salaryOpen: t("api.salaryOpen") })
        .then((apps) => {
          if (!alive) return;
          setAppliedIds(apps.map((a) => a.jobId));
          setAppStatuses(Object.fromEntries(apps.map((a) => [a.jobId, a.status])));
          setAppliedOffers(apps.map((a) => a.offer).filter(Boolean) as Offer[]);
        })
        .catch(() => {});
    return () => {
      alive = false;
      clearTimeout(later);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);
  // Links que llegan de afuera (futbolink.net/… o futbolink://…): si todavía no entró, se guardan
  // y se abren apenas inicia sesión.
  const pendingLink = useRef<string | null>(null);
  useEffect(() => {
    Linking.getInitialURL()
      .then((u) => {
        if (u && parseLink(u)) pendingLink.current = u;
      })
      .catch(() => undefined);
    const sub = Linking.addEventListener("url", ({ url }) => {
      if (!parseLink(url)) return;
      if (userRef.current) openLinkRef.current(url);
      else pendingLink.current = url;
    });
    return () => sub.remove();
  }, []);
  const userRef = useRef(user);
  userRef.current = user;
  useEffect(() => {
    if (!user || !pendingLink.current) return;
    const u = pendingLink.current;
    pendingLink.current = null;
    setTimeout(() => openLinkRef.current(u), 600);
  }, [user, session]);

  // Avisos con la app cerrada: al entrar se pide permiso y se registra el teléfono; tocar el aviso
  // abre lo mismo que tocarlo en la lista de avisos.
  useEffect(() => {
    if (!session) return;
    startPush((d) => {
      if (d.screen && pushScreenRef.current(d)) return;
      if (d.threadId) {
        setOverlay("messages");
        setOpenThreadId(String(d.threadId));
        return;
      }
      if (d.path && openLinkRef.current(String(d.path))) return;
      if (d.jobId) openLinkRef.current(`/jobs/${d.jobId}`);
      else if (d.playerId) openLinkRef.current(`/user-viewer/${d.playerId}`);
      else setOverlay("notifications");
    });
    const id = setTimeout(() => registerPush(), 2500);
    return () => clearTimeout(id);
  }, [session]);
  useEffect(() => {
    setBadge(notifications.filter((n) => !n.read).length);
  }, [notifications]);

  // Volvió la conexión: se recargan solos las ofertas, los avisos y mis búsquedas.
  useEffect(() => {
    if (!session) return;
    return onBackOnline(() => {
      api.fetchOffers({ salaryOpen: t("api.salaryOpen") }).then(setLiveOffers).catch(() => undefined);
      api
        .fetchNotifications(user?.role === "agency" ? "offerer" : "seeker")
        .then((list) => setNotifications(list as AppNotification[]))
        .catch(() => undefined);
      if (user?.role !== "player") reloadMyJobs();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, user?.role]);
  // Mensajes en vivo: con una conversación abierta se revisa cada 8 s; si no, la lista cada 30 s.
  useEffect(() => {
    if (!session) return;
    const id = setInterval(
      () => {
        if (openThreadId) syncThread(openThreadId, true);
        else
          api
            .fetchThreads()
            .then((list) =>
              setThreads((cur) => {
                const before = new Map(cur.map((th) => [th.id, th]));
                if (list.some((th) => th.unread && !before.get(th.id)?.unread)) feedback.success();
                return list.map((th) => ({ ...th, messages: before.get(th.id)?.messages ?? [] }));
              }),
            )
            .catch(() => {});
      },
      openThreadId ? 8000 : 30000,
    );
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, openThreadId]);
  // El listado trae lo básico: al abrir una oferta real se completan todos sus datos.
  useEffect(() => {
    const id = selectedOffer?.id;
    if (!session || !id || detailLoaded.current.has(id) || !liveOffers?.some((o) => o.id === id)) return;
    detailLoaded.current.add(id);
    api
      .fetchOffer(id, { salaryOpen: t("api.salaryOpen") })
      .then((full) => {
        setLiveOffers((c) => c?.map((o) => (o.id === id ? full : o)) ?? c);
        setSelectedOffer((cur) => (cur?.id === id ? full : cur));
      })
      .catch(() => detailLoaded.current.delete(id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedOffer?.id, session]);
  const edgeSwipe = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dx > 12 && Math.abs(g.dy) < 20,
      onPanResponderRelease: (_, g) => {
        if (g.dx > 70 || g.vx > 0.6) {
          if (goBackRef.current()) haptic.tap();
        }
      },
    }),
  ).current;

  // Recorrido guiado de quien recluta (ver más abajo). Ya no se abre solo: la app está armada
  // alrededor de su trabajo y se entiende sola; queda en Ayuda por si lo quiere ver.
  const [tourOpen, setTourOpen] = useState(false);

  if (!fontsLoaded) {
    return <View style={styles.root} />;
  }

  if (!user) {
    return (
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <NetBanner />
        <View style={styles.root}>
          <AuthScreen
            onSubmit={(next, isNew, live) => {
              setUser(next);
              if (live) {
                setSession({ userId: live.userId });
                identify(live.userId, {
                  name: next.name,
                  email: next.email,
                  role: live.raw?.role,
                  app_role: next.role,
                  puesto: next.puesto,
                  plan: live.raw?.subscriptionType ?? "Amateur",
                  nationality: next.nationality,
                  admin: !!next.admin,
                  is_new: !!isNew,
                });
                // Plan y verificación reales (en la web "Amateur" es el plan gratis).
                const sub = String(live.raw?.subscriptionType ?? "Amateur").toLowerCase();
                setPlans((p) => ({
                  ...p,
                  visibility: api.visibilityFromTier(sub),
                }));
                if (live.raw?.trajectoryVerifiedAt) setVerification("verified");
                // Perfil real: se arranca vacío y se completa con lo que tiene en la web.
                setProfile({
                  ...INITIAL_PROFILE,
                  career: [],
                  social: "",
                  agent: "",
                  socials: {},
                  markets: [],
                  availability: "",
                  availabilityDate: "",
                  salary: "",
                  ...live.profile,
                });
                return;
              }
              if (isNew && onboardingSteps(next, next.intent, next.nationality ?? "").length > 0) setOnboarding(true);
              // Los datos del registro pasan al perfil.
              setProfile((p) => ({
                ...p,
                phone: next.phone ?? p.phone,
                nationality: next.nationality || p.nationality,
              }));
            }}
          />
        </View>
      </SafeAreaProvider>
    );
  }

  // Los avisos de quien publica ofertas (agencia) son distintos a los de quien busca.
  // Las ofertas que publicás aparecen en el Mercado junto con las de ejemplo.
  if (onboarding) {
    return (
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <View style={styles.root}>
          <OnboardingScreen
            user={user}
            profile={profile}
            onDone={(u, p) => {
              setUser(u);
              setProfile(p);
              setOnboarding(false);
              // Quien solo busca trabajo arranca en el Mercado; quien recluta, en su Panel.
              setTab("inicio");
            }}
          />
        </View>
      </SafeAreaProvider>
    );
  }

  // Puede reclutar (Panel, buscar jugadores): agencias y cuerpo técnico que recluta o hace las dos cosas.
  const adminMode = !!session && !!user.admin;
  const canRecruit = user.role === "agency" || (user.role === "staff" && (user.intent === "RECRUIT" || user.intent === "BOTH"));
  // ---------------------------------------------------------------- quien recluta: pestañas y recorrido
  // La app de quien recluta está armada alrededor de su trabajo: el staff ve "Mis puestos" (lo que
  // tiene que cubrir) y la agencia "Mis jugadores" (a quién tiene que ubicar) + "Oportunidades".
  const isAgencyUser = user.role === "agency";
  const recruiterTabs: TabItem[] | undefined = !canRecruit
    ? undefined
    : isAgencyUser
      ? [
          { key: "inicio", label: "tabs.players", icon: "people-outline", iconActive: "people" },
          { key: "oportunidades", label: "tabs.opportunities", icon: "flash-outline", iconActive: "flash" },
          { key: "buscar", label: "tabs.search", icon: "search-outline", iconActive: "search" },
          { key: "mensajes", label: "tabs.messages", icon: "chatbubbles-outline", iconActive: "chatbubbles" },
          { key: "perfil", label: "tabs.profile", icon: "person-outline", iconActive: "person" },
        ]
      : [
          { key: "inicio", label: "tabs.positions", icon: "clipboard-outline", iconActive: "clipboard" },
          { key: "buscar", label: "tabs.search", icon: "search-outline", iconActive: "search" },
          { key: "publicar", label: "tabs.publish", icon: "add", iconActive: "add" },
          { key: "mensajes", label: "tabs.messages", icon: "chatbubbles-outline", iconActive: "chatbubbles" },
          { key: "perfil", label: "tabs.profile", icon: "person-outline", iconActive: "person" },
        ];
  // Recorrido corto (se abre desde Ayuda): una pestaña por paso, en sus palabras.
  const tourSteps: TourStep[] = isAgencyUser
    ? [
        { key: "welcome", before: () => (setOverlay(null), setTab("inicio")) },
        { key: "players", target: "tab-inicio" },
        { key: "opps", target: "tab-oportunidades" },
        { key: "searchTab", target: "tab-buscar" },
        { key: "messagesTab", target: "tab-mensajes" },
        { key: "profilePro", target: "tab-perfil" },
        { key: "finishAgency", cta: { label: t("tour.addPlayerCta"), onPress: () => setOverlay("portfolio") } },
      ]
    : [
        { key: "welcome", before: () => (setOverlay(null), setTab("inicio")) },
        { key: "positions", target: "tab-inicio" },
        { key: "publish", target: "tab-publicar" },
        { key: "searchTab", target: "tab-buscar" },
        { key: "messagesTab", target: "tab-mensajes" },
        { key: "profilePro", target: "tab-perfil" },
        { key: "finishStaff", cta: { label: t("tour.publishCta"), onPress: () => setOverlay("publish") } },
      ];
  const startTour = () => {
    setOverlay(null);
    setTab("inicio");
    setTourOpen(true);
  };

  const allOffers = (session && liveOffers ? [...publishedOffers, ...liveOffers] : [...publishedOffers, ...MOCK_OFFERS]).filter(
    (o, i, arr) => arr.findIndex((x) => x.id === o.id) === i,
  );
  allOffersRef.current = allOffers;
  const myAudience = user.role === "agency" ? "offerer" : "seeker";
  const initials = user.name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const openThreadData = threads.find((th) => th.id === openThreadId) ?? null;

  // Quien recluta: jugadores para mostrar, lo pendiente y las herramientas del Inicio.
  const openShowPlayer = (p: ShowPlayer) => {
    if (p.su) openSearchUser(p.su);
    else if (p.demo) setSelectedPlayer(p.demo);
  };
  const roster: ShowPlayer[] | null = !isAgencyUser
    ? null
    : session
      ? liveRoster && liveRoster.map(fromPortfolio)
      : portfolio
          .filter((e) => e.status === "active")
          .map((e) => MOCK_PLAYERS.find((p) => p.id === e.playerId))
          .filter((p): p is Player => !!p)
          .map(fromDemo);
  const unreadThreads = visibleThreads.filter((th) => th.unread).length;
  const unreadNotifs = notifications.filter((n) => n.audience === myAudience && !n.read).length;
  const proposalsMyTurn = myProposals.filter((p) => p.status === "OPEN" && p.turn === "SENDER").length;
  const freshByOffer = myOffers
    .filter((m) => m.status !== "CLOSED")
    .map((m) => ({ m, n: m.candidates.filter((c) => !c.viewed && !c.interested).length }))
    .sort((a, b) => b.n - a.n);
  const freshTotal = freshByOffer.reduce((n, x) => n + x.n, 0);
  const recruiterTodo: TodoItem[] = [
    ...(freshTotal > 0 ? [{ key: "fresh", icon: "people" as const, urgent: true, label: t("rh.todoFresh", { count: freshTotal }), onPress: () => openOfferCandidates(freshByOffer[0].m) }] : []),
    ...(proposalsMyTurn > 0 ? [{ key: "props", icon: "paper-plane-outline" as const, label: t("rh.todoProposals", { count: proposalsMyTurn }), onPress: () => setOverlay("proposals") }] : []),
  ];
  const goSearchPlayers = () => {
    setBuscarQuery("");
    changeTab("buscar");
  };
  const openMatch = (q: api.MatchQuery | null) => {
    setMatchInitial(q);
    setMatchBack(null);
    setOverlay("match");
  };
  const toolMatch: ToolItem = { key: "match", icon: "sparkles-outline", title: t("match.title"), onPress: () => openMatch(null) };
  const toolFolders: ToolItem = { key: "folders", icon: "folder-open-outline", title: t("folders.title"), onPress: () => setOverlay(session ? "board" : "folders") };
  const toolProposals: ToolItem = { key: "proposals", icon: "paper-plane-outline", title: t("proposals.title"), onPress: () => setOverlay("proposals") };
  const toolReports: ToolItem = { key: "reports", icon: "document-text-outline", title: t("rh.toolReports"), onPress: () => setOverlay("reports") };
  const toolCompare: ToolItem = { key: "compare", icon: "git-compare-outline", title: t("rh.toolCompare"), onPress: () => setOverlay("compare") };
  pushScreenRef.current = (d) => {
    setSelectedOffer(null);
    setSelectedPlayer(null);
    switch (d.screen) {
      case "puesto": {
        const mine = d.jobId ? myOffers.find((m) => m.id === d.jobId) : undefined;
        if (mine) openOfferCandidates(mine);
        else changeTab("inicio");
        return true;
      }
      case "mercado":
      case "oportunidades":
      case "buscar":
      case "inicio":
        setOverlay(null);
        changeTab(d.screen === "oportunidades" && !isAgencyUser ? "mercado" : (d.screen as TabKey));
        return true;
      case "publicar":
        setPublishSeed(null);
        setEditingOfferId(null);
        setOverlay("publish");
        return true;
      case "portfolio":
        setOverlay("portfolio");
        return true;
    }
    return false;
  };
  // Herramientas del inicio: solo lo que no está ya en la barra de abajo ni en "Para hacer ahora".
  // Comparar aparece cuando hay jugadores elegidos para comparar.
  const compareTool: ToolItem[] = compareIds.length > 0 ? [{ ...toolCompare, title: `${t("rh.toolCompare")} (${compareIds.length})` }] : [];
  const recruiterTools: ToolItem[] = isAgencyUser
    ? [
        toolMatch,
        { key: "portfolio", icon: "briefcase-outline", title: t("portfolio.title"), onPress: () => setOverlay("portfolio") },
        toolFolders,
        toolReports,
        toolProposals,
        ...compareTool,
        { key: "manage", icon: "list-outline", title: t("rh.toolManage"), onPress: () => changeTab("panel") },
      ]
    : [
        toolMatch,
        toolFolders,
        toolReports,
        toolProposals,
        ...compareTool,
        { key: "myClub", icon: "shield-outline", title: t("scout.clubTitle"), onPress: () => setOverlay("myClub") },
        { key: "manage", icon: "list-outline", title: t("rh.toolManage"), onPress: () => changeTab("panel") },
      ];

  let content;
  if (adminCareerFor) {
    content = (
      <CareerAdmin
        initial={adminCareerFor}
        onOpenUser={() => setAdminCareerFor(null)}
        onBack={() => {
          const id = adminCareerFor.id;
          setAdminCareerFor(null);
          openUserById(id); // vuelve al perfil con la trayectoria actualizada
        }}
      />
    );
  } else if (selectedPlayer) {
    content = (
      <PlayerProfileScreen
        player={selectedPlayer}
        isOwn={selectedPlayer.id === "me"}
        onOpenCurrentClub={openClubFromPlayer}
        view={
          selectedPlayer.id === "me"
            ? viewOfProfile(user, profile, verification === "verified", t("career.present"))
            : selectedPlayerView?.id === selectedPlayer.id
              ? selectedPlayerView
              : undefined
        }
        onEdit={() => {
          setSelectedPlayer(null);
          setOverlay("edit");
        }}
        viewerRole={user.role}
        onAdminEditCareer={
          adminMode && selectedPlayer.id !== "me"
            ? () => setAdminCareerFor({ id: selectedPlayer.id, name: selectedPlayer.name, imgUrl: selectedPlayerView?.photoUri && /^https?:/.test(selectedPlayerView.photoUri) ? selectedPlayerView.photoUri : null })
            : undefined
        }
        saved={savedPlayerIds.includes(selectedPlayer.id)}
        proposalSent={proposalIds.includes(selectedPlayer.id)}
        onToggleSave={() => toggleSavePlayer(selectedPlayer.id)}
        onSendProposal={() => {
          if (session) {
            // Propuesta real: el formulario de la web (cupo, verificación y plan los controla el servidor).
            setProposalFor({ id: selectedPlayer.id, name: selectedPlayer.name, imgUrl: selectedPlayerView?.photoUri || null });
            return;
          }
          feedback.sent();
          if (proposalIds.includes(selectedPlayer.id)) return;
          setProposalIds((c) => [...c, selectedPlayer.id]);
          setThreads((c) => [
            {
              id: `tp-${selectedPlayer.id}-${Date.now()}`,
              kind: "PROPOSAL",
              subject: i18n.t("messages.proposalSubject", { name: selectedPlayer.name }),
              withName: selectedPlayer.name,
              status: "OPEN",
              unread: false,
              iAmRecipient: false,
              hoursAgo: 0,
              messages: [
                {
                  id: `tpm-${Date.now()}`,
                  fromMe: true,
                  body: i18n.t("messages.proposalBody", { name: selectedPlayer.name }),
                  hoursAgo: 0,
                },
              ],
            },
            ...c,
          ]);
        }}
        folders={folders}
        onToggleFolder={(folderId) => toggleInFolder(folderId, selectedPlayer.id)}
        onBack={() => setSelectedPlayer(null)}
        inCompare={compareIds.includes(selectedPlayer.id)}
        onToggleCompare={() =>
          setCompareIds((c) =>
            c.includes(selectedPlayer.id) ? c.filter((x) => x !== selectedPlayer.id) : [...c, selectedPlayer.id].slice(-MAX_COMPARE),
          )
        }
        onWriteReport={() => {
          setReportPlayerId(selectedPlayer.id);
          setReportTarget({ id: selectedPlayer.id, name: selectedPlayer.name, position: selectedPlayer.position });
          setSelectedPlayer(null);
          setOverlay("reports");
        }}
      />
    );
  } else if (selectedOffer) {
    content = (
      <OfertaScreen
        offer={selectedOffer}
        live={!!session}
        saved={savedIds.includes(selectedOffer.id)}
        onToggleSave={() => toggleSave(selectedOffer.id)}
        me={user.role === "player" ? viewOfProfile(user, profile, verification === "verified", t("career.present")) : undefined}
        applied={appliedIds.includes(selectedOffer.id)}
        onBack={() => setSelectedOffer(null)}
        onApply={() => apply(selectedOffer.id)}
        onOpenClub={(c) => {
          setSelectedOffer(null);
          setSelectedClub(c);
        }}
        onOpenLeague={(l) => {
          setSelectedOffer(null);
          setSelectedClub(null);
          setSelectedLeague(l);
        }}
        onOpenCountry={(c) => {
          setSelectedOffer(null);
          setCountryStart(c);
          setOverlay("countries");
        }}
        own={
          (session && selectedOffer.ownerId === session.userId) || myOffers.some((o) => o.id === selectedOffer.id)
            ? {
                onApplicants: () => {
                  const mine = myOffers.find((o) => o.id === selectedOffer.id) ?? ({ id: selectedOffer.id, title: selectedOffer.title, type: selectedOffer.type, status: "ACTIVE", postedHoursAgo: 0, candidates: [] } as MyOffer);
                  if (!myOffers.some((o) => o.id === mine.id)) setMyOffers((c) => [mine, ...c]);
                  setSelectedOffer(null);
                  openOfferCandidates(mine);
                },
                onEdit: () => {
                  setActiveOfferId(selectedOffer.id);
                  setEditingOfferId(selectedOffer.id);
                  setSelectedOffer(null);
                  setOverlay("publish");
                },
                onDelete: async () => {
                  await deleteMyOffer(selectedOffer.id);
                  setSelectedOffer(null);
                },
              }
            : undefined
        }
        agency={
          session && user.role === "agency"
            ? {
                myId: session.userId,
                onOpenPortfolio: () => {
                  setSelectedOffer(null);
                  setOverlay("portfolio");
                },
              }
            : undefined
        }
      />
    );
  } else if ((selectedClub || selectedLeague) && session) {
    // Con cuenta real: la página completa del club o la liga (como la web).
    content = (
      <LiveOrgPageScreen
        key={selectedClub ? "c" + selectedClub.id : "l" + selectedLeague!.id}
        pageId={(selectedClub ?? selectedLeague)!.id}
        loggedIn
        appliedIds={appliedIds}
        savedIds={savedIds}
        onOpenOffer={setSelectedOffer}
        onApply={apply}
        onToggleSave={toggleSave}
        onOpenPage={(p) => {
          if (p.type === "CLUB") setSelectedClub(clubFrom({ id: p.id, name: p.name }));
          else {
            setSelectedClub(null);
            setSelectedLeague(leagueFrom({ id: p.id, name: p.name }));
          }
        }}
        onOpenPlayer={openSearchUser}
        onOpenAgent={openAgent}
        onBack={() => {
          if (selectedClub) {
            setSelectedClub(null);
            if (playerBeforeClub.current) {
              setSelectedPlayer(playerBeforeClub.current);
              playerBeforeClub.current = null;
            }
          } else setSelectedLeague(null);
        }}
      />
    );
  } else if (selectedClub || selectedLeague) {
    content = (
      <OrgDetailScreen
        live={!!session}
        key={selectedClub ? "c" + selectedClub.id : "l" + selectedLeague!.id}
        club={selectedClub ?? undefined}
        league={selectedClub ? undefined : (selectedLeague ?? undefined)}
        offers={allOffers}
        appliedIds={appliedIds}
        savedIds={savedIds}
        onOpenOffer={setSelectedOffer}
        onApply={apply}
        onToggleSave={toggleSave}
        onOpenLeague={(l) => {
          setSelectedClub(null);
          setSelectedLeague(l);
        }}
        onOpenClub={setSelectedClub}
        onBack={() => {
          if (selectedClub) {
            setSelectedClub(null);
            if (playerBeforeClub.current) {
              setSelectedPlayer(playerBeforeClub.current);
              playerBeforeClub.current = null;
            }
          } else setSelectedLeague(null);
        }}
      />
    );
  } else if (adminMode && overlay !== "publish") {
    // El admin tiene su propia app: Hoy · Ofertas · + · Soporte · Más.
    content = (
      <AdminApp
        userName={user.name}
        onOpenOffer={setSelectedOffer}
        onOpenUser={openUserById}
        onPublish={() => setOverlay("publish")}
        onLogout={logout}
      />
    );
  } else if (overlay === "messages" && openThreadData) {
    content = (
      <ThreadScreen
        thread={openThreadData}
        onBack={() => {
          setOpenThreadId(null);
          if (tab === "mensajes") setOverlay(null);
        }}
        onSend={(text) => {
          feedback.sent();
          addMessage(openThreadData.id, { body: text });
          if (session) {
            const tid = openThreadData.id;
            api
              .replyThread(tid, text)
              .then(() => syncThread(tid, false))
              .catch((e: Error) => Alert.alert(t("messages.sendError"), e.message));
          }
        }}
        onCounter={(text) =>
          addMessage(openThreadData.id, { body: i18n.t("messages.counterPrefix") + text })
        }
        onRespond={async (accept) => {
          if (session) {
            // Respuesta real (propuesta o solicitud de representación), como en la web.
            const th = openThreadData;
            try {
              await api.respondThread(th, accept ? "ACCEPTED" : "REJECTED");
              accept ? feedback.success() : feedback.toggled();
              await syncThread(th.id, false);
              if (accept && th.requestId) api.fetchCurrentAgent(session.userId).then(setOwnAgent);
              api.fetchThreads().then((list) => setThreads((cur) => list.map((x) => ({ ...x, messages: cur.find((c) => c.id === x.id)?.messages ?? [] })))).catch(() => undefined);
            } catch (e) {
              Alert.alert(t("mp.respondError"), (e as Error)?.message ?? "");
            }
            return;
          }
          addMessage(
            openThreadData.id,
            { bodyKey: accept ? "messages.youAccepted" : "messages.youRejected" },
            accept ? "ACCEPTED" : "REJECTED",
          );
        }}
        onReload={session ? () => syncThread(openThreadData.id, false) : undefined}
        live={!!session}
        onBlocked={() => setOpenThreadId(null)}
        onCounterOffer={
          session
            ? async (offer, message) => {
                await api.counterThread(openThreadData.id, offer, message);
                feedback.sent();
                await syncThread(openThreadData.id, false);
              }
            : undefined
        }
      />
    );
  } else if (overlay === "messages") {
    content = (
      <MessagesScreen
        threads={visibleThreads}
        onOpen={openThread}
        onBack={() => setOverlay(null)}
      />
    );
  } else if (overlay === "publish") {
    const buildOffer = (id: string, draft: OfferDraft): Offer => {
      const knownFlag = MOCK_OFFERS.find((o) => o.country === draft.country.trim())?.flag;
      const ownPage = pages.find((p) => p.status === "APPROVED");
      const title = draft.title.trim() || `${tc(draft.position)} – ${tc(draft.category)}`;
      return {
        id,
        type: draft.type,
        flag: knownFlag ?? "🌍",
        country: draft.country.trim(),
        region: [draft.city.trim(), draft.country.trim()].filter(Boolean).join(", "),
        club: ownPage?.name ?? user.name,
        league: "",
        title,
        salary: draft.salary ? `${draft.currency}${draft.salary}` : "",
        postedHoursAgo: 0,
        description: draft.description.trim(),
        positions: [draft.position],
        category: draft.category,
        sportGenres: draft.genre,
        contractDuration: draft.contract,
        minExperience: "",
        minAge: draft.minAge ? parseInt(draft.minAge, 10) : null,
        maxAge: draft.maxAge ? parseInt(draft.maxAge, 10) : null,
        euPassport: "No",
        availabilityToTravel: "No",
        extras: draft.extras,
        requirements: [],
      };
    };
    const editing = editingOfferId ? myOffers.find((o) => o.id === editingOfferId) ?? ({ id: editingOfferId } as MyOffer) : undefined;
    const liveEdit = !!(session && editing);
    content = liveEdit && !editDraft?.draft ? (
      <View style={{ flex: 1 }}>
        <ScreenHeader
          title={t("publish.editTitle")}
          onBack={() => {
            setOverlay(activeOfferId ? "candidates" : null);
            setEditingOfferId(null);
          }}
        />
        {editDraft?.error ? (
          <View style={{ alignItems: "center", padding: 28, gap: 14 }}>
            <Text style={{ color: COLORS.muted, textAlign: "center" }}>{t("api.errServer")}</Text>
            <Button title={t("adm.retry")} variant="outline" onPress={() => setEditDraft(null)} />
          </View>
        ) : (
          <ActivityIndicator color={COLORS.primary} style={{ marginTop: 40 }} />
        )}
      </View>
    ) : (
      <SearchWizardScreen
        onBack={() => {
          setOverlay(editing ? "candidates" : publishSeed ? "match" : null);
          setEditingOfferId(null);
          setPublishError(null);
          setPublishSeed(null);
        }}
        initial={editing ? (liveEdit && editDraft?.draft ? editDraft.draft : offerToDraft(publishedOffers.find((o) => o.id === editing.id), editing)) : undefined}
        seed={editing ? undefined : publishSeed ?? undefined}
        key={editing ? "edit-" + editing.id : publishSeed ? "seed" : "plain"}
        reusable={myOffers.map((m) => ({
          id: m.id,
          title: m.title,
          draft: offerToDraft(publishedOffers.find((o) => o.id === m.id), m),
        }))}
        role={user.role as "player" | "staff" | "agency"}
        busy={publishBusy}
        live={!!session}
        error={publishError}
        admin={adminMode}
        onPublish={(draft) => {
          if (session) {
            // Con sesión real: se crea (o edita) la oferta en la web, con las mismas reglas.
            setPublishBusy(true);
            setPublishError(null);
            const call = editing ? api.updateJob(editing.id, draft).then(() => ({ status: "SAME" })) : api.publishJob(draft);
            call
              .then((r) => {
                feedback.success();
                reloadMyJobs();
                setEditingOfferId(null);
                if (publishSeed && !editing) api.matchEvent("OFFER_PUBLISHED", (r as any).id);
                setPublishSeed(null);
                if (r.status === "SCHEDULED") {
                  setCelebrate({ title: t("adm.doneScheduled"), subtitle: draft.scheduledAt ? new Date(draft.scheduledAt).toLocaleString(i18n.language, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "" });
                } else if (r.status === "OPEN") {
                  setPublished({ jobId: (r as any).id ?? "", inReview: false });
                  api.fetchOffers({ salaryOpen: t("api.salaryOpen") }).then(setLiveOffers).catch(() => undefined);
                } else if (r.status !== "SAME") {
                  setPublished({ jobId: (r as any).id ?? "", inReview: true });
                } else {
                  setCelebrate({ title: t("panel.saved") });
                }
                setOverlay(editing ? "candidates" : null);
                if (!editing && !adminMode) setTab(canRecruit ? "inicio" : "panel");
              })
              .catch((e: Error) => setPublishError(e.message || t("api.errServer")))
              .finally(() => setPublishBusy(false));
            return;
          }
          feedback.success();
          if (editing) {
            const updated = buildOffer(editing.id, draft);
            setMyOffers((c) => c.map((o) => (o.id === editing.id ? { ...o, type: draft.type, title: updated.title } : o)));
            setPublishedOffers((c) =>
              c.map((o) => (o.id === editing.id ? { ...updated, postedHoursAgo: o.postedHoursAgo } : o)),
            );
            setEditingOfferId(null);
            setOverlay("candidates");
            return;
          }
          const id = `mo${Date.now()}`;
          const offer = buildOffer(id, draft);
          setMyOffers((current) => [
            { id, type: draft.type, title: offer.title, status: "ACTIVE", postedHoursAgo: 0, candidates: [] },
            ...current,
          ]);
          // En la plataforma la revisa el equipo antes de mostrarla; acá se aprueba al instante.
          setPublishedOffers((current) => [offer, ...current]);
          setOverlay(null);
          setTab(canRecruit ? "inicio" : "panel");
        }}
      />
    );
  } else if (overlay === "candidates" && myOffers.some((o) => o.id === activeOfferId)) {
    content = (
      <CandidatesScreen
        offer={myOffers.find((o) => o.id === activeOfferId) as MyOffer}
        offerDetail={
          allOffers.find((o) => o.id === activeOfferId) ??
          allOffers.find((o) => o.title === myOffers.find((m) => m.id === activeOfferId)?.title) ??
          null
        }
        canRequestRepresentation={user.role === "agency"}
        proposalIds={proposalIds}
        onSendProposal={
          user.role === "agency"
            ? undefined
            : (p) => {
                if (session) return setProposalFor(p);
                feedback.sent();
                setProposalIds((c) => (c.includes(p.id) ? c : [...c, p.id]));
              }
        }
        onOpenPlayer={openCandidate}
        onToggle={toggleCandidate}
        onRequestRepresentation={(playerId) =>
          setPortfolio((c) => (c.some((e) => e.playerId === playerId) ? c : [...c, { playerId, status: "pending" }]))
        }
        onOpenOffer={(offer) => {
          setOverlay(null);
          setSelectedOffer(offer);
        }}
        onEditOffer={() => {
          setEditingOfferId(activeOfferId);
          setOverlay("publish");
        }}
        onBack={() => setOverlay(null)}
        live={session && activeOfferId ? { jobId: activeOfferId, myId: session.userId } : undefined}
        onOpenApplicant={openSearchUser}
        onStatusesChange={reloadMyJobs}
      />
    );
  } else if (overlay === "board" && session) {
    content = (
      <CandidatesBoardScreen
        onOpenUserId={openUserById}
        onSearchPlayers={() => {
          setOverlay(null);
          setBuscarQuery("");
          changeTab("buscar");
        }}
        onBack={() => setOverlay(null)}
      />
    );
  } else if (overlay === "portfolio" && user.role === "agency" && session) {
    content = (
      <AgencyPortfolioScreen
        quickAdd={quickAdd}
        myId={session.userId}
        offers={liveOffers ?? []}
        agencyEmail={user.email}
        onWizardChange={setPagesWizard}
        onOpenUser={openSearchUser}
        onOpenUserId={openUserById}
        onBack={() => {
          setOverlay(null);
          setQuickAdd(false);
          refreshPortfolioCount();
        }}
      />
    );
  } else if (overlay === "quickAdd" && user.role === "agency" && !session) {
    // Demo: la carga rápida con una captura (la lectura y el guardado se simulan).
    content = (
      <PortfolioPlayerWizard
        demo
        agencyId="demo"
        onClose={() => (setOverlay(null), setQuickAdd(false))}
        onSaved={() => (setOverlay(null), setQuickAdd(false))}
      />
    );
  } else if (overlay === "portfolio" && user.role === "agency") {
    content = (
      <PortfolioScreen
        offers={allOffers}
        portfolio={portfolio}
        applications={agencyApps}
        onRequest={(playerId) =>
          setPortfolio((c) => (c.some((e) => e.playerId === playerId) ? c : [...c, { playerId, status: "pending" }]))
        }
        onRemove={(playerId) => {
          setPortfolio((c) => c.filter((e) => e.playerId !== playerId));
        }}
        onApply={(playerId, offerId) =>
          setAgencyApps((c) =>
            c.length >= MONTHLY_CREDITS || c.some((a) => a.playerId === playerId && a.offerId === offerId)
              ? c
              : [...c, { playerId, offerId }],
          )
        }
        onOpenPlayer={setSelectedPlayer}
        onBack={() => setOverlay(null)}
      />
    );
  } else if (overlay === "match") {
    content = session ? (
      <LiveMatchScreen
        key={matchInitial ? "club-" + matchInitial.position : "free"}
        initial={matchInitial}
        onOpenUser={openSearchUser}
        onPublishOffer={(seed) => {
          setPublishSeed(seed);
          setEditingOfferId(null);
          setPublishError(null);
          setOverlay("publish");
        }}
        onBack={() => {
          setOverlay(matchBack);
          setMatchInitial(null);
          setMatchBack(null);
        }}
      />
    ) : (
      <MatchScreen onOpenPlayer={setSelectedPlayer} onBack={() => setOverlay(null)} />
    );
  } else if (overlay === "folders") {
    content = (
      <FoldersScreen
        folders={folders}
        onCreate={createFolder}
        onRemovePlayer={removeFromFolder}
        onOpenPlayer={setSelectedPlayer}
        onBack={() => setOverlay(null)}
      />
    );
  } else if (overlay === "edit") {
    content = (
      <EditProfileScreen
        onInStep={setEditInStep}
        agent={session ? ownAgent : null}
        onFindAgent={user.role === "player" ? openFindAgent : undefined}
        onOpenAgent={openAgent}
        name={user.name}
        role={user.role}
        profile={profile}
        startAt={editStart ?? undefined}
        onBack={() => {
          setEditStart(null);
          setOverlay(null);
        }}
        onSave={(name, next) => {
          setUser({ ...user, name });
          setProfile(next);
          // Con sesión real, se guarda en la web.
          if (session)
            api
              .saveProfile(session.userId, user.role, name, next)
              .then((saved) => setProfile((cur) => ({ ...cur, photoUri: saved.photoUri, extraPhotos: saved.extraPhotos, hasPhoto: saved.hasPhoto })))
              .catch((e: Error) => Alert.alert(t("api.saveError"), e.message));
        }}
      />
    );
  } else if (overlay === "findAgent") {
    content = (
      <FindAgentScreen
        live={!!session}
        myAgentId={ownAgent?.id ?? (session ? null : repAgentId)}
        onOpenAgent={openAgent}
        onBack={() => setOverlay(findAgentBack.current)}
      />
    );
  } else if (overlay === "agent" && agentView) {
    content = (
      <AgentProfileScreen
        key={agentView}
        agentId={agentView}
        live={!!session}
        userId={session?.userId}
        isPlayer={user.role === "player"}
        myAgentId={ownAgent?.id ?? (session ? null : repAgentId)}
        onOpenPlayer={(id) => {
          const demo = MOCK_PLAYERS.find((p) => p.id === id);
          if (!session && demo) return setSelectedPlayer(demo);
          openUserById(id);
        }}
        onDemoRequest={(agentId, message) =>
          setRepRequests((c) => [...c, { id: `r${Date.now()}`, agentId, status: "PENDING", byPlayer: true, daysAgo: 0, message }])
        }
        onBack={() => setOverlay(agentBack.current)}
      />
    );
  } else if (overlay === "representation" && session) {
    content = (
      <PlayerRepresentationScreen
        userId={session.userId}
        agent={ownAgent}
        onAgentChange={() => api.fetchCurrentAgent(session.userId).then(setOwnAgent)}
        onFindAgent={openFindAgent}
        onOpenUserId={openAgent}
        onBack={() => setOverlay(null)}
      />
    );
  } else if (overlay === "representation") {
    content = (
      <RepresentationScreen
        plan={plans.visibility}
        requests={repRequests}
        agentId={repAgentId}
        onRequest={(agentId, message) =>
          setRepRequests((c) => [...c, { id: `r${Date.now()}`, agentId, status: "PENDING", byPlayer: true, daysAgo: 0, message }])
        }
        onRespond={(id, status) => {
          setRepRequests((c) => c.map((r) => (r.id === id ? { ...r, status } : r)));
          if (status === "ACCEPTED") {
            const req = repRequests.find((r) => r.id === id);
            if (req) setRepAgentId(req.agentId);
          }
        }}
        onReleaseAgent={() => setRepAgentId(null)}
        onSeePlans={() => setOverlay("plan")}
        onBack={() => setOverlay(null)}
      />
    );
  } else if (overlay === "cv") {
    content = (
      <CVScreen
        user={user}
        profile={profile}
        verified={verification === "verified"}
        profileUrl={shareLinks.user(session?.userId ?? "demo")}
        canDownload={plans.visibility === "profesional"}
        onBack={() => setOverlay(null)}
      />
    );
  } else if (overlay === "proposals") {
    content = (
      <ProposalsScreen
        proposals={session ? (liveProposals ?? []) : sentProposals}
        loading={!!session && liveProposals === null}
        onOpenThread={(p) => {
          setOverlay("messages");
          if (session && p.threadId) {
            const id = p.threadId;
            api
              .fetchThread(id)
              .then(({ thread, messages }) => {
                setThreads((cur) => (cur.some((x) => x.id === id) ? cur.map((x) => (x.id === id ? { ...thread, messages } : x)) : [{ ...thread, messages }, ...cur]));
                setOpenThreadId(id);
              })
              .catch(() => undefined);
          }
        }}
        onNew={() => {
          setOverlay(null);
          changeTab("buscar");
        }}
        onBack={() => setOverlay(null)}
      />
    );
  } else if (overlay === "invite") {
    content = <InviteScreen role={user.role} onBack={() => setOverlay(null)} live={!!session} />;
  } else if (overlay === "review") {
    content = <ReviewScreen role={user.role} name={user.name} onBack={() => setOverlay(null)} live={!!session} />;
  } else if (overlay === "reports" && session) {
    content = (
      <LiveReportsScreen
        key={reportTarget?.id ?? "list"}
        startWith={reportTarget}
        onEditingChange={setPagesWizard}
        onOpenPlayer={openUserById}
        onOpenPlans={() => setOverlay("plan")}
        onBack={() => {
          setReportTarget(null);
          setReportPlayerId(null);
          setOverlay(null);
        }}
      />
    );
  } else if (overlay === "reports") {
    content = (
      <ReportsScreen
        key={reportPlayerId ?? "list"}
        reports={reports}
        onChange={setReports}
        startWithPlayerId={reportPlayerId}
        onOpenPlayer={setSelectedPlayer}
        onBack={() => {
          setReportPlayerId(null);
          setOverlay(null);
        }}
      />
    );
  } else if (overlay === "admin" && session && user.admin) {
    content = (
      <AdminScreen
        onWizardChange={setPagesWizard}
        onOpenOffer={setSelectedOffer}
        onOpenUser={openUserById}
        onBack={() => {
          setOverlay(null);
          refreshAdminCount();
        }}
      />
    );
  } else if (overlay === "compare" && session) {
    content = (
      <LiveCompareScreen
        ids={compareIds}
        onChange={setCompareIds}
        scout={user.role !== "player"}
        onOpenPlayer={openUserById}
        onFindPlayers={() => {
          setOverlay(null);
          changeTab("buscar");
        }}
        onOpenMyClub={user.role === "staff" ? () => setOverlay("myClub") : undefined}
        onOpenPlans={() => setOverlay("plan")}
        onBack={() => setOverlay(null)}
      />
    );
  } else if (overlay === "compare") {
    content = (
      <CompareScreen
        ids={compareIds}
        onChange={setCompareIds}
        reports={reports}
        needs={clubNeeds}
        onOpenPlayer={setSelectedPlayer}
        onFindPlayers={() => {
          setOverlay(null);
          changeTab("buscar");
        }}
        onBack={() => setOverlay(null)}
      />
    );
  } else if (overlay === "myClub" && session) {
    content = (
      <LiveMyClubScreen
        onOpenUser={openSearchUser}
        onOpenMatch={(q) => {
          setMatchInitial(q);
          setMatchBack("myClub");
          setOverlay("match");
        }}
        onOpenPage={(id) =>
          loadOrgPage(id)
            .then((r) => {
              if (r.club) {
                setSelectedLeague(r.league ?? null);
                setSelectedClub(r.club);
              } else if (r.league) setSelectedLeague(r.league);
            })
            .catch(() => undefined)
        }
        onOpenPlans={() => setOverlay("plan")}
        onCreatePage={() => setOverlay("pages")}
        onEditingChange={setPagesWizard}
        onBack={() => setOverlay(null)}
      />
    );
  } else if (overlay === "myClub") {
    content = <MyClubScreen needs={clubNeeds} onSave={setClubNeeds} onOpenPlayer={setSelectedPlayer} onBack={() => setOverlay(null)} />;
  } else if (overlay === "guides") {
    content = <GuidesScreen onBack={() => setOverlay(null)} />;
  } else if (overlay === "leagues" || overlay === "clubs") {
    content = (
      <LeaguesScreen live={!!session} mode={overlay} onOpenLeague={setSelectedLeague} onOpenClub={setSelectedClub} onBack={() => setOverlay(null)} />
    );
  } else if (overlay === "news") {
    content = (
      <NoticiasScreen
        isAdmin={!!user.admin}
        onBack={() => setOverlay(null)}
        onReadingChange={setPagesWizard}
        onOpenMarket={() => (setOverlay(null), setTab("mercado"))}
      />
    );
  } else if (overlay === "signings" || overlay === "countries") {
    content = (
      <View style={styles.content}>
        <ScreenHeader title={t("hub." + overlay)} onBack={() => setOverlay(null)} />
        {overlay === "signings" && <FichajesScreen onOpenPlayer={openUserById} />}
        {overlay === "countries" && (
          <PaisesScreen
            offers={allOffers}
            onOpenOffer={setSelectedOffer}
            initialCountry={countryStart}
            onOpenLeague={(l) => setSelectedLeague(l)}
          />
        )}
      </View>
    );
  } else if (overlay === "tryouts") {
    content = <TryoutsScreen onBack={() => setOverlay(null)} />;
  } else if (overlay === "search") {
    content = (
      <SearchScreen
        initialTab={searchTab}
        live={!!session}
        userId={session?.userId}
        onOpenUser={openSearchUser}
        onOpenAgent={openAgent}
        mode={canRecruit ? "recruit" : user.role === "player" ? "player" : "pro"}
        repAgentId={repAgentId}
        repRequests={repRequests}
        onBack={() => setOverlay(null)}
        onOpenPlayer={setSelectedPlayer}
        onOpenClub={setSelectedClub}
        onOpenLeague={setSelectedLeague}
        onOpenRepresentation={openRepresentation}
        onAdvanced={(q) => {
          setBuscarQuery(q);
          setOverlay(null);
          changeTab("buscar");
        }}
      />
    );
  } else if (overlay === "success") {
    content = <SuccessCasesScreen onBack={() => setOverlay(null)} />;
  } else if (overlay === "help") {
    content = <HelpScreen onBack={() => setOverlay("settings")} onOpenCoach={() => setOverlay("coach")} onStartTour={canRecruit ? startTour : undefined} />;
  } else if (overlay === "coach") {
    content = <CoachScreen live={!!session} firstName={String(user.name ?? "").trim().split(" ")[0] || undefined} onBack={() => setOverlay("help")} />;
  } else if (overlay === "applications") {
    content = (
      <MyApplicationsScreen
        offers={[
          ...allOffers.filter((o) => appliedIds.includes(o.id)),
          ...appliedOffers.filter((o) => !allOffers.some((x) => x.id === o.id)),
        ]}
        statuses={appStatuses}
        live={!!session}
        onOpenOffer={setSelectedOffer}
        onSearchOffers={() => {
          setOverlay(null);
          changeTab("mercado");
        }}
        onBack={() => setOverlay(null)}
      />
    );
  } else if (overlay === "notifications") {
    content = (
      <NotificationsScreen
        items={notifications.filter((n) => n.audience === myAudience)}
        onMarkAllRead={() => {
          setNotifications((c) => c.map((n) => (n.audience === myAudience ? { ...n, read: true } : n)));
          if (session) api.markAllNotificationsRead();
        }}
        onOpen={openNotification}
        onRepDone={repAnswered}
        viewerIsPlayer={user.role !== "agency"}
        onBack={() => setOverlay(null)}
      />
    );
  } else if (overlay === "pages" && session) {
    content = (
      <LiveOrgPagesScreen
        agencyOnly={user.role === "agency"}
        onWizardChange={setPagesWizard}
        onView={(page) => {
          loadOrgPage(page.id)
            .then((r) => {
              if (r.club) {
                setSelectedLeague(r.league ?? null);
                setSelectedClub(r.club);
              } else if (r.league) setSelectedLeague(r.league);
            })
            .catch(() => Alert.alert(page.name, t("org.statusInReview")));
        }}
        onBack={() => setOverlay(null)}
      />
    );
  } else if (overlay === "pages") {
    content = (
      <OrgPagesScreen
        pages={pages}
        onOpen={(page) => {
          setActivePageId(page.id);
          setOverlay("pageDetail");
        }}
        onCreate={() => {
          setEditingPage(false);
          setOverlay("pageForm");
        }}
        onBack={() => setOverlay(null)}
      />
    );
  } else if (overlay === "pageForm") {
    const current = pages.find((p) => p.id === activePageId) ?? null;
    content = (
      <OrgFormScreen
        page={editingPage ? current : null}
        onBack={() => setOverlay(editingPage ? "pageDetail" : "pages")}
        onSubmit={(data) => {
          if (editingPage && current) {
            // Si la rechazaron, al volver a guardarla pasa de nuevo a revisión.
            const status = current.status === "REJECTED" ? "PENDING_REVIEW" : current.status;
            setPages((c) => c.map((p) => (p.id === current.id ? { ...p, ...data, status, rejectionReason: undefined } : p)));
            setOverlay("pageDetail");
          } else {
            const created: OrgPage = { ...EMPTY_ORG, ...data, id: "org" + (pages.length + 1) + "-" + Date.now(), status: "APPROVED" };
            setPages((c) => [...c, created]);
            setActivePageId(created.id);
            setOverlay("pageDetail");
          }
        }}
      />
    );
  } else if (overlay === "pageDetail" && pages.some((p) => p.id === activePageId)) {
    const page = pages.find((p) => p.id === activePageId) as OrgPage;
    content = (
      <OrgPageScreen
        page={page}
        portfolioPlayerIds={portfolio.filter((e) => e.status === "active").map((e) => e.playerId)}
        onEdit={() => {
          setEditingPage(true);
          setOverlay("pageForm");
        }}
        onBack={() => setOverlay("pages")}
      />
    );
  } else if (overlay === "plan") {
    content = <PlanScreen role={user.role} plans={plans} onChange={setPlans} live={!!session} onBack={() => setOverlay("settings")} />;
  } else if (overlay === "verification") {
    content = (
      <VerificationScreen
        role={user.role}
        name={user.name}
        profile={profile}
        status={verification}
        onAddPhoto={() => {
          setEditStart("photo");
          setOverlay("edit");
        }}
        onEditProfile={() => setOverlay("edit")}
        onRequest={() => setVerification("pending")}
        onSimulateApproval={() => setVerification("verified")}
        onBack={() => setOverlay("settings")}
        liveUserId={session?.userId}
        onStatusChange={setVerification}
      />
    );
  } else if (overlay === "settings") {
    content = (
      <SettingsScreen
        email={user.email}
        onEmailChanged={(email) => setUser({ ...user, email })}
        prefs={prefs}
        onPrefsChange={(next) => {
          const prevPrefs = prefs;
          setPrefs(next);
          if (session) {
            const patch: Partial<typeof next> = {};
            if (next.emailNotifyJobMatches !== prevPrefs.emailNotifyJobMatches) patch.emailNotifyJobMatches = next.emailNotifyJobMatches;
            if (next.emailNotifyTalentAlerts !== prevPrefs.emailNotifyTalentAlerts) patch.emailNotifyTalentAlerts = next.emailNotifyTalentAlerts;
            api.saveNotificationPrefs(session.userId, patch).catch(() => setPrefs(prevPrefs));
          }
        }}
        showJobMatches={user.role !== "agency"}
        showTalentAlerts={user.role === "agency" || canRecruit}
        onChangePassword={session ? () => api.requestPasswordReset(user.email).then(() => undefined) : undefined}
        live={!!session}
        verification={verification}
        onOpenPlan={() => setOverlay("plan")}
        onOpenHelp={() => setOverlay("help")}
        onOpenVerification={() => setOverlay("verification")}
        onLogout={logout}
        onBack={() => setOverlay(null)}
        userId={session?.userId}
        role={user.role as "player" | "staff" | "agency"}
        isAdmin={!!user.admin}
        onDeleted={() => {
          track("account_deleted");
          logout();
        }}
      />
    );
  } else if (tab === "inicio" && canRecruit && !isAgencyUser) {
    content = (
      <MyPositionsScreen
        firstName={user.name.split(" ")[0]}
        verified={verification === "verified"}
        myOffers={myOffers}
        offers={allOffers}
        live={!!session}
        todo={recruiterTodo}
        tools={recruiterTools}
        onOpenPuesto={openOfferCandidates}
        onNewPuesto={(seed) => {
          setPublishSeed(seed ?? null);
          setEditingOfferId(null);
          setPublishError(null);
          setOverlay("publish");
        }}
        onOpenPlayer={openShowPlayer}
        onMoreLike={(position, kind) => openMatch({ position, profileKind: kind })}
        onOpenProposals={() => setOverlay("proposals")}
        onOpenThread={(id) => {
          setOverlay("messages");
          setOpenThreadId(id);
          if (session) syncThread(id, false);
        }}
        onOpenMarket={user.intent === "BOTH" ? () => changeTab("mercado") : undefined}
        onUpgrade={() => setOverlay("plan")}
      />
    );
  } else if (tab === "inicio" && isAgencyUser) {
    content = (
      <MyPlayersScreen
        firstName={user.name.split(" ")[0]}
        verified={verification === "verified"}
        roster={roster}
        offers={allOffers}
        myId={session?.userId}
        todo={recruiterTodo}
        tools={recruiterTools}
        onOpenPlayer={openShowPlayer}
        onOpportunities={(id) => {
          changeTab("oportunidades");
          setOppPlayer(id);
        }}
        onOpenOffer={setSelectedOffer}
        onAddPlayer={() => setOverlay("portfolio")}
        onQuickAdd={() => {
          setQuickAdd(true);
          setOverlay(session ? "portfolio" : "quickAdd");
        }}
      />
    );
  } else if (tab === "oportunidades" && isAgencyUser) {
    content = (
      <OpportunitiesScreen
        roster={roster}
        offers={allOffers}
        initialPlayer={oppPlayer}
        myId={session?.userId}
        onOpenOffer={setSelectedOffer}
        onAddPlayer={() => setOverlay("portfolio")}
      />
    );
  } else if (tab === "mensajes") {
    content = <MessagesScreen threads={visibleThreads} onOpen={(th) => (setOverlay("messages"), openThread(th))} />;
  } else if (tab === "inicio") {
    content = (
      <HomeScreen
        live={!!session}
        monthReal={session ? (monthReview ? { recruiter: monthReview.kind === "RECRUITER", n: monthReview.kind === "RECRUITER" ? (monthReview.recruiter?.candidates ?? 0) : (monthReview.player?.visits ?? 0) } : null) : undefined}
        offers={allOffers}
        user={user}
        profile={profile}
        plans={plans}
        appliedIds={appliedIds}
        myOffers={myOffers}
        notifications={notifications}
        verified={verification === "verified"}
        representedCount={portfolio.filter((e) => e.status === "active").length}
        creditsLeft={MONTHLY_CREDITS - agencyApps.length}
        onOpenOffer={setSelectedOffer}
        onSearchOffers={() => changeTab("mercado")}
        onEditProfile={() => setOverlay("edit")}
        onOpenPlan={() => setOverlay("plan")}
        onOpenNotifications={() => setOverlay("notifications")}
        onOpenApplications={() => setOverlay("applications")}
        onOpenSuccess={() => setOverlay("success")}
        appStatuses={appStatuses}
        onOpenMyOffer={openOfferCandidates}
        onPublish={() => setOverlay("publish")}
        onSearchPlayers={
          canRecruit
            ? () => {
                setBuscarQuery("");
                changeTab("buscar");
              }
            : undefined
        }
        onOpenNotification={openNotification}
        onRepDone={repAnswered}
        recruiter={canRecruit}
      />
    );
  } else if (tab === "explorar") {
    content = (
      <ExploreHubScreen
        live={!!session}
        onOpenUser={openUserById}
        onOpenPlayer={setSelectedPlayer}
        onOpenSection={(sec: ExploreSection) => {
          setCountryStart(null);
          setOverlay(sec);
        }}
        onOpenLeague={setSelectedLeague}
        onOpenClub={setSelectedClub}
        onOpenOffer={setSelectedOffer}
        myLeague={(() => {
          // La liga del club actual (de su trayectoria).
          const cur = profile.career.find((c) => !c.end && (c.league || c.ligaPageId));
          return cur ? { id: cur.ligaPageId, name: cur.league, logo: cur.ligaPageLogo ?? null } : null;
        })()}
        onAddClub={() => {
          setEditStart("career");
          setOverlay("edit");
        }}
      />
    );
  } else if (tab === "mercado") {
    content = (
      <MercadoScreen
        offers={allOffers}
        appliedIds={appliedIds}
        savedIds={savedIds}
        onOpenOffer={setSelectedOffer}
        onApply={apply}
        onToggleSave={toggleSave}
        user={user}
        profile={profile}
        customAlerts={customAlerts}
        onAlertsChange={changeAlerts}
        onEditProfile={() => setOverlay("edit")}
        live={!!session}
        serverAlerts={session ? serverAlerts : null}
      />
    );
  } else if (tab === "panel" && canRecruit) {
    content = (
      <PanelScreen
        offers={myOffers}
        folders={folders}
        onPublish={() => setOverlay("publish")}
        onOpenOffer={openOfferCandidates}
        onEditOffer={(o) => {
          setActiveOfferId(o.id);
          setEditingOfferId(o.id);
          setOverlay("publish");
        }}
        onDeleteOffer={(o) => deleteMyOffer(o.id)}
        live={!!session}
        onOpenFolders={() => setOverlay(session ? "board" : "folders")}
        liveBoard={!!session}
        onOpenMatch={() => setOverlay("match")}
        offersOnly={canRecruit && !adminMode}
        onStartTour={startTour}
        admin={user.admin && session ? { count: adminCount, onPress: () => setOverlay("admin") } : undefined}
        portfolioCount={user.role === "agency" ? (session ? (livePortfolioCount ?? 0) : portfolio.filter((e) => e.status === "active").length) : undefined}
        onOpenPortfolio={user.role === "agency" ? () => setOverlay("portfolio") : undefined}
        extraTools={[
          {
            key: "proposals",
            icon: "paper-plane-outline",
            title: t("proposals.title"),
            meta: t("proposals.toolHint", { count: myProposals.filter((p) => p.status === "OPEN" && p.turn === "SENDER").length }),
            onPress: () => setOverlay("proposals"),
          },
          {
            key: "reports",
            icon: "document-text-outline",
            title: t("scout.reportsTitle"),
            meta: t("scout.toolHint", { count: reports.length }),
            onPress: () => setOverlay("reports"),
          },
          {
            key: "compare",
            icon: "git-compare-outline",
            title: t("scout.compareTitle"),
            meta: t("scout.compareHint", { count: compareIds.length }),
            onPress: () => setOverlay("compare"),
          },
          ...(user.role === "staff"
            ? [{ key: "myClub", icon: "shield-outline" as const, title: t("scout.clubTitle"), meta: t("scout.clubHint"), onPress: () => setOverlay("myClub") }]
            : []),
        ]}
      />
    );
  } else if (tab === "buscar") {
    content = (
      <BuscarScreen
        key={buscarQuery}
        initialQuery={buscarQuery}
        live={!!session}
        onOpenUser={openSearchUser}
        onOpenUserId={openUserById}
        country={residenceCountry(profile)}
        savedIds={savedPlayerIds}
        onOpenPlayer={setSelectedPlayer}
        onToggleSave={toggleSavePlayer}
      />
    );
  } else {
    content = (
      <PerfilScreen
        shareId={session?.userId}
        monthVisits={monthReview?.player?.visits ?? null}
        ownStats={session ? ownStats : DEMO_OWN_STATS}
        ownView={
          user.role === "player" || (user.role === "staff" && !canRecruit)
            ? {
                ...viewOfProfile(user, profile, verification === "verified", t("career.present")),
                seasons: ownSeasons,
                ...(ownAgent ? { agent: ownAgent.name, agentImg: ownAgent.imgUrl, agentUrl: ownAgent.url } : {}),
              }
            : undefined
        }
        onChangePhoto={() => {
          setEditStart("photo");
          setOverlay("edit");
        }}
        onOpenCurrentClub={(name) => {
          findClubByName(name).then((c) => c && setSelectedClub(c));
        }}
        user={user}
        profile={profile}
        appliedCount={appliedIds.length}
        onEdit={() => setOverlay("edit")}
        onSettings={() => setOverlay("settings")}
        verified={verification === "verified"}
        onVerify={() => setOverlay("verification")}
        onOpenPages={user.role !== "player" ? () => setOverlay("pages") : undefined}
        onOpenCV={user.role === "player" ? () => setOverlay("cv") : undefined}
        onOpenRepresentation={user.role === "player" || (user.role === "staff" && !canRecruit) ? openRepresentation : undefined}
        extraTools={[
          { key: "invite", icon: "gift-outline", title: t("invite.open"), meta: t("invite.openDesc"), onPress: () => setOverlay("invite") },
        ]}
      />
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {proposalFor && (
        <SendProposalSheet
          visible
          recipient={proposalFor}
          myClub={(() => {
            const cur = profile.career.find((c) => !c.end);
            return cur?.club ? { name: cur.club, logoUrl: cur.logo ?? undefined } : null;
          })()}
          onClose={() => setProposalFor(null)}
          onSent={() => {
            const id = proposalFor.id;
            setProposalIds((c) => (c.includes(id) ? c : [...c, id]));
            api.fetchThreads().then((list) => setThreads((cur) => list.map((x) => ({ ...x, messages: cur.find((c) => c.id === x.id)?.messages ?? [] })))).catch(() => undefined);
          }}
        />
      )}
      <View style={styles.root}>
        <SafeAreaView style={styles.content} edges={["top"]}>
          {!adminMode && !selectedOffer && !selectedPlayer && !selectedLeague && !selectedClub && !overlay && tab !== "perfil" && tab !== "mensajes" && tab !== "buscar" && (
            <TopBar
              hideMessages={canRecruit}
              initials={initials}
              photoUri={profile.photoUri}
              name={user.name}
              onAvatar={() => changeTab("perfil")}
              onSearch={() => {
                // Quien recluta tiene un solo buscador: la pestaña "Buscar".
                if (canRecruit && !adminMode) return goSearchPlayers();
                setSearchTab("people");
                setOverlay("search");
              }}
              searchLabel={canRecruit ? t("top.searchRecruit") : t("top.searchSeeker")}
              onMessages={() => {
                setSelectedOffer(null);
                setSelectedPlayer(null);
                setOverlay("messages");
              }}
              unreadCount={visibleThreads.filter((th) => th.unread).length}
              onNotifications={() => {
                setSelectedOffer(null);
                setSelectedPlayer(null);
                setOverlay("notifications");
              }}
              notificationCount={notifications.filter((n) => n.audience === myAudience && !n.read).length}
            />
          )}
          <Animated.View key={screenKey} entering={entering} style={styles.content}>
            <ScreenGuard onBack={() => changeTab("inicio")} onError={(e) => captureError(e, `screen:${screenKey}`)}>
              {content}
            </ScreenGuard>
          </Animated.View>
          {depth > 0 && <View style={styles.edge} {...edgeSwipe.panHandlers} />}
        </SafeAreaView>
        {!adminMode && (overlay !== "edit" || !editInStep) && overlay !== "publish" && overlay !== "coach" && overlay !== "quickAdd" && !((overlay === "pages" || overlay === "reports" || overlay === "myClub" || overlay === "portfolio" || overlay === "admin" || overlay === "news") && pagesWizard && !selectedClub && !selectedLeague && !selectedPlayer) && (
          <TabBar active={tab} onChange={changeTab} showPanel={canRecruit} items={recruiterTabs} badges={canRecruit ? { mensajes: unreadThreads } : undefined} />
        )}
        <GuidedTour
          visible={tourOpen}
          steps={tourSteps}
          onClose={() => {
            setTourOpen(false);
            setTab((cur) => (cur === "perfil" ? "inicio" : cur));
          }}
        />
        <Celebration data={celebrate} onDone={endCelebrate} />
        <NetBanner />
        <UpdateBanner />
        <PublishedSheet
          info={published}
          onClose={() => setPublished(null)}
          onOpenPanel={() => {
            setPublished(null);
            setOverlay(null);
            setTab(canRecruit ? "inicio" : "panel");
          }}
          onOpenMatch={
            session && (user?.role === "agency" || (user?.role === "staff" && (user.intent === "RECRUIT" || user.intent === "BOTH")))
              ? () => {
                  setPublished(null);
                  setOverlay("match");
                }
              : undefined
          }
        />
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  content: { flex: 1 },
  // Franja invisible del borde izquierdo para el gesto de "volver" (como en iOS).
  edge: { position: "absolute", left: 0, top: 0, bottom: 0, width: 22 },
});
