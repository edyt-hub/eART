"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import world from "world-atlas/countries-110m.json";
import { feature } from "topojson-client";
import { getSupabase } from "../lib/supabase";

// ---------------------------------------------------------------------------
// CONFIG
// ---------------------------------------------------------------------------

// Name of the Supabase Storage bucket that holds artwork images.
// Create it in Supabase (Storage -> New bucket) and make it public.
const ARTWORK_BUCKET = "artworks";

// The globe lives in GlobeCanvas.tsx (next to this file) so a ref can be passed.
const Globe = dynamic(() => import("./GlobeCanvas"), {
  ssr: false,
  loading: () => (
    <div className="p-10 text-center text-white">Preparing the Earth...</div>
  ),
}) as any;

const countriesGeo = (
  feature(world as any, (world as any).objects.countries) as any
).features as any[];

// ---------------------------------------------------------------------------
// TYPES
// ---------------------------------------------------------------------------

type Artwork = {
  id?: string;
  artistId?: string;
  title: string;
  artist: string;
  artistUsername?: string;
  country: string;
  category: string;
  image: string;
  description?: string;
  isOwn?: boolean;
};

type Artist = {
  id?: string;
  name: string;
  username: string;
  country: string;
  category: string;
  bio: string;
  image: string;
};

type Follow = {
  follower_id: string;
  following_id: string;
  created_at?: string;
};

type Exhibition = {
  id: number;
  title: string;
  country: string;
  city: string;
  venue: string;
  type: string;
  format: string;
  date: string;
  description: string;
  image: string;
  status: string;
};

// Named ArtComment so it doesn't clash with the browser's built-in Comment type.
type ArtComment = {
  id: string;
  artwork_id: string;
  user_id: string;
  text: string;
  created_at: string;
};

type DirectMessage = {
  id: string;
  sender_id: string;
  receiver_id: string;
  text: string;
  created_at: string;
  read_at: string | null;
};

type Like = {
  user_id: string;
  artwork_id: string;
  created_at?: string;
};

type FeedbackItem = {
  id: string;
  user_id: string;
  text: string;
  created_at: string;
};

// One line in the notifications panel: someone followed, liked or commented.
type ActivityItem = {
  id: string;
  kind: "follow" | "like" | "comment";
  actorId: string;
  artworkId?: string;
  text?: string;
  at: string;
};

// ---------------------------------------------------------------------------
// DEMO DATA (used until real data exists in Supabase)
// ---------------------------------------------------------------------------

const artworks: Artwork[] = [
  { title: "The Quiet Between", artist: "Amara N.", country: "Kenya", category: "Painting", image: "photo-1579783902614-a3fb3927b6a5" },
  { title: "Urban Fragments", artist: "David K.", country: "Nigeria", category: "Photography", image: "photo-1519608487953-e999c86e7455" },
  { title: "Form and Space", artist: "Lena M.", country: "France", category: "Sculpture", image: "photo-1578749556568-bc2c40e68b61" },
  { title: "A Different World", artist: "Joel A.", country: "Japan", category: "Digital Art", image: "photo-1549490349-8643362247b5" },
  { title: "Untitled No. 04", artist: "Nia W.", country: "Ghana", category: "Painting", image: "photo-1577083552431-6e5fd01aa342" },
  { title: "Light Studies", artist: "Brian T.", country: "South Africa", category: "Photography", image: "photo-1470770841072-f978cf4d019e" },
  { title: "Beyond the Horizon", artist: "Daniel O.", country: "Kenya", category: "Digital Art", image: "photo-1549490349-8643362247b5" },
];

const artists: Artist[] = [
  { name: "Amara N.", username: "@amara.creates", country: "Kenya", category: "Painter", bio: "Exploring memory, colour and everyday life through painting.", image: "photo-1534528741775-53994a69daeb" },
  { name: "David K.", username: "@david.frames", country: "Nigeria", category: "Photographer", bio: "Finding stories in ordinary streets and unexpected moments.", image: "photo-1500648767791-00dcc994a43e" },
  { name: "Lena M.", username: "@lena.forms", country: "France", category: "Sculptor", bio: "Interested in form, space, material and the relationship between objects.", image: "photo-1531123897727-8f129e1688ce" },
  { name: "Joel A.", username: "@joel.digital", country: "Japan", category: "Digital artist", bio: "Building imagined worlds through digital experimentation.", image: "photo-1506794778202-cad84cf45f1d" },
  { name: "Nia W.", username: "@nia.works", country: "Ghana", category: "Painter", bio: "A visual diary of people, places and changing identities.", image: "photo-1524504388940-b1c1722653e1" },
  { name: "Brian T.", username: "@brian.sees", country: "South Africa", category: "Photographer", bio: "Light, landscapes and the details people often walk past.", image: "photo-1507003211169-0a1dd7228f2d" },
  { name: "Daniel O.", username: "@daniel.makes", country: "Kenya", category: "Digital artist", bio: "Experiments in shape, colour and visual storytelling.", image: "photo-1500648767791-00dcc994a43e" },
];

const exhibitions: Exhibition[] = [
  { id: 1, title: "The Future of African Art", country: "Kenya", city: "Nairobi", venue: "Nairobi National Museum", type: "Art Exhibition", format: "Physical", date: "December 12, 2026", description: "An exploration of contemporary African creativity, identity and visual storytelling.", image: "photo-1579783902614-a3fb3927b6a5", status: "Upcoming" },
  { id: 2, title: "Beyond the Canvas", country: "France", city: "Paris", venue: "Paris Art Gallery", type: "Art Exhibition", format: "Virtual", date: "November 25, 2026", description: "Discover contemporary painting, experimental techniques and emerging artists.", image: "photo-1577083552431-6e5fd01aa342", status: "Upcoming" },
  { id: 3, title: "Digital Dimensions", country: "Japan", city: "Tokyo", venue: "Tokyo Digital Arts Centre", type: "Digital Art Festival", format: "Virtual", date: "November 30, 2026", description: "A celebration of digital creativity, 3D art and experimental visual experiences.", image: "photo-1549490349-8643362247b5", status: "Upcoming" },
  { id: 4, title: "Photography and Humanity", country: "South Africa", city: "Cape Town", venue: "Cape Town Art Space", type: "Photography Exhibition", format: "Physical", date: "December 5, 2026", description: "Photographers explore humanity through portraits, landscapes and everyday life.", image: "photo-1470770841072-f978cf4d019e", status: "Upcoming" },
  { id: 5, title: "Sculpture Without Borders", country: "Nigeria", city: "Lagos", venue: "Lagos Creative Centre", type: "Sculpture Exhibition", format: "Virtual", date: "December 18, 2026", description: "A collection celebrating form, materials and contemporary sculpture.", image: "photo-1578749556568-bc2c40e68b61", status: "Upcoming" },
];

const navigation = [
  { name: "Home", icon: "⌂" },
  { name: "Explore", icon: "◎" },
  { name: "Upload", icon: "+" },
  { name: "Chats", icon: "▤" },
  { name: "Profile", icon: "○" },
];

const exploreCategories = [
  "All",
  "Painters",
  "Sculptors",
  "Photographers",
  "Illustrators",
  "Digital Artists",
  "Graphic Designers",
  "Mixed Media",
  "Printmakers",
];

// Which words in an artist's niches/category belong to each Explore filter.
// Covers the onboarding niches (e.g. "Painting") and the demo artists ("Painter").
const exploreKeywords: Record<string, string[]> = {
  Painters: ["painter", "painting"],
  Sculptors: ["sculptor", "sculpture"],
  Photographers: ["photographer", "photography"],
  Illustrators: ["illustrator", "illustration", "drawing"],
  "Digital Artists": ["digital art", "3d art", "animation", "motion graphics", "vfx"],
  "Graphic Designers": ["graphic design"],
  "Mixed Media": ["mixed media", "collage"],
  Printmakers: ["printmaker", "printmaking"],
};

const uploadCategories = [
  "Painting",
  "Photography",
  "Sculpture",
  "Digital Art",
  "Illustration",
  "Mixed Media",
  "Other",
];

const initialProfile = {
  name: "Artist Name",
  username: "@yourname",
  country: "Your country",
  category: "Visual artist",
  bio: "Welcome to my creative space. This is where I share my work, experiments, inspirations and visual stories.",
  avatar: "",
};

// ---------------------------------------------------------------------------
// HELPERS (outside the component so they are not re-created every render)
// ---------------------------------------------------------------------------

function imageUrl(image: string) {
  if (!image) return "";
  if (
    image.startsWith("data:") ||
    image.startsWith("blob:") ||
    image.startsWith("http")
  ) {
    return image;
  }
  return `https://images.unsplash.com/${image}?w=900&q=85`;
}

function exhibitionStatus(dateText: string, today: Date | null) {
  const eventDate = new Date(dateText);
  if (isNaN(eventDate.getTime()) || !today) return "Upcoming";
  const a = new Date(eventDate.getFullYear(), eventDate.getMonth(), eventDate.getDate()).getTime();
  const b = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  if (a === b) return "Today";
  return a > b ? "Upcoming" : "Ended";
}

// Country name (as written on the globe or in profiles) -> two-letter flag code.
// Flags are shown as images because flag emoji don't render on Windows.
const flagCodes: Record<string, string> = {
  "afghanistan": "af", "albania": "al", "algeria": "dz", "angola": "ao", "antarctica": "aq",
  "argentina": "ar", "armenia": "am", "australia": "au", "austria": "at", "azerbaijan": "az",
  "bahamas": "bs", "bangladesh": "bd", "belarus": "by", "belgium": "be", "belize": "bz",
  "benin": "bj", "bhutan": "bt", "bolivia": "bo", "bosnia and herz.": "ba",
  "bosnia and herzegovina": "ba", "botswana": "bw", "brazil": "br", "brunei": "bn",
  "bulgaria": "bg", "burkina faso": "bf", "burundi": "bi", "cambodia": "kh", "cameroon": "cm",
  "canada": "ca", "central african rep.": "cf", "central african republic": "cf", "chad": "td",
  "chile": "cl", "china": "cn", "colombia": "co", "congo": "cg", "republic of the congo": "cg",
  "costa rica": "cr", "côte d'ivoire": "ci", "cote d'ivoire": "ci", "ivory coast": "ci",
  "croatia": "hr", "cuba": "cu", "cyprus": "cy", "n. cyprus": "cy", "czechia": "cz",
  "czech republic": "cz", "dem. rep. congo": "cd", "democratic republic of the congo": "cd",
  "denmark": "dk", "djibouti": "dj", "dominican rep.": "do", "dominican republic": "do",
  "ecuador": "ec", "egypt": "eg", "el salvador": "sv", "eq. guinea": "gq",
  "equatorial guinea": "gq", "eritrea": "er", "estonia": "ee", "eswatini": "sz",
  "ethiopia": "et", "falkland is.": "fk", "fiji": "fj", "finland": "fi", "france": "fr",
  "fr. s. antarctic lands": "tf", "gabon": "ga", "gambia": "gm", "georgia": "ge",
  "germany": "de", "ghana": "gh", "greece": "gr", "greenland": "gl", "guatemala": "gt",
  "guinea": "gn", "guinea-bissau": "gw", "guyana": "gy", "haiti": "ht", "honduras": "hn",
  "hungary": "hu", "iceland": "is", "india": "in", "indonesia": "id", "iran": "ir",
  "iraq": "iq", "ireland": "ie", "israel": "il", "italy": "it", "jamaica": "jm",
  "japan": "jp", "jordan": "jo", "kazakhstan": "kz", "kenya": "ke", "kosovo": "xk",
  "kuwait": "kw", "kyrgyzstan": "kg", "laos": "la", "latvia": "lv", "lebanon": "lb",
  "lesotho": "ls", "liberia": "lr", "libya": "ly", "lithuania": "lt", "luxembourg": "lu",
  "macedonia": "mk", "north macedonia": "mk", "madagascar": "mg", "malawi": "mw",
  "malaysia": "my", "mali": "ml", "mauritania": "mr", "mexico": "mx", "moldova": "md",
  "mongolia": "mn", "montenegro": "me", "morocco": "ma", "mozambique": "mz", "myanmar": "mm",
  "namibia": "na", "nepal": "np", "netherlands": "nl", "new caledonia": "nc",
  "new zealand": "nz", "nicaragua": "ni", "niger": "ne", "nigeria": "ng",
  "north korea": "kp", "norway": "no", "oman": "om", "pakistan": "pk", "palestine": "ps",
  "panama": "pa", "papua new guinea": "pg", "paraguay": "py", "peru": "pe",
  "philippines": "ph", "poland": "pl", "portugal": "pt", "puerto rico": "pr", "qatar": "qa",
  "romania": "ro", "russia": "ru", "rwanda": "rw", "saudi arabia": "sa", "senegal": "sn",
  "serbia": "rs", "sierra leone": "sl", "slovakia": "sk", "slovenia": "si",
  "solomon is.": "sb", "somalia": "so", "somaliland": "so", "south africa": "za",
  "south korea": "kr", "s. sudan": "ss", "south sudan": "ss", "spain": "es",
  "sri lanka": "lk", "sudan": "sd", "suriname": "sr", "sweden": "se", "switzerland": "ch",
  "syria": "sy", "taiwan": "tw", "tajikistan": "tj", "tanzania": "tz", "thailand": "th",
  "timor-leste": "tl", "togo": "tg", "trinidad and tobago": "tt", "tunisia": "tn",
  "turkey": "tr", "turkmenistan": "tm", "uganda": "ug", "ukraine": "ua",
  "united arab emirates": "ae", "united kingdom": "gb", "uk": "gb",
  "united states of america": "us", "united states": "us", "usa": "us", "uruguay": "uy",
  "uzbekistan": "uz", "vanuatu": "vu", "venezuela": "ve", "vietnam": "vn",
  "w. sahara": "eh", "yemen": "ye", "zambia": "zm", "zimbabwe": "zw",
};

// Returns a flag image URL for a country name, or "" if we don't know it.
function countryFlagUrl(name: string, width = 80) {
  const code = flagCodes[(name || "").trim().toLowerCase()];
  return code ? `https://flagcdn.com/w${width}/${code}.png` : "";
}

// "10:42" for today, otherwise a short date.
function shortTime(iso: string) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  return sameDay
    ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString([], { month: "short", day: "numeric" });
}

// A shared artwork travels inside a normal chat message as "[art:<id>]".
function sharedArtId(text: string) {
  const m = /^\[art:([A-Za-z0-9-]+)\]$/.exec((text || "").trim());
  return m ? m[1] : "";
}

function Avatar({
  src,
  name,
  size = 48,
}: {
  src?: string;
  name: string;
  size?: number;
}) {
  const url = src ? imageUrl(src) : "";
  const style = { width: size, height: size };

  if (url) {
    return (
      <img
        src={url}
        alt={name}
        style={style}
        className="rounded-full object-cover shrink-0"
      />
    );
  }

  return (
    <div
      style={{ ...style, fontSize: size / 2.6 }}
      className="rounded-full bg-[#d6a437] text-black font-bold flex items-center justify-center shrink-0"
    >
      {(name || "?").charAt(0).toUpperCase()}
    </div>
  );
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`w-12 h-7 rounded-full p-1 transition shrink-0 ${
        checked ? "bg-[#d6a437]" : "bg-gray-400/50"
      }`}
    >
      <span
        className={`block w-5 h-5 rounded-full bg-white transition-transform ${
          checked ? "translate-x-5" : ""
        }`}
      />
    </button>
  );
}

// ---------------------------------------------------------------------------
// GLOBE (own component so hovering a country doesn't re-render the whole page)
// ---------------------------------------------------------------------------

const GlobeView = memo(function GlobeView({
  width,
  height,
  artistCounts,
  onSelect,
}: {
  width: number;
  height: number;
  artistCounts: Map<string, number>;
  onSelect: (name: string) => void;
}) {
  const globeRef = useRef<any>(null);
  const [hover, setHover] = useState<any>(null);
  const flying = useRef(false);

  // Rough centre of a country's largest landmass.
  function centreOf(f: any) {
    const g = f.geometry;
    const rings: number[][][] =
      g.type === "MultiPolygon"
        ? g.coordinates
            .map((p: any) => p[0])
            .sort((a: any, b: any) => b.length - a.length)
        : [g.coordinates[0]];
    const ring = rings[0];
    const lngs = ring.map((p) => p[0]);
    const lats = ring.map((p) => p[1]);
    return {
      lat: (Math.min(...lats) + Math.max(...lats)) / 2,
      lng: (Math.min(...lngs) + Math.max(...lngs)) / 2,
    };
  }

  // Fly the camera to the country first, then open it.
  function handleClick(d: any) {
    const name = d?.properties?.name;
    if (!name || flying.current) return;
    flying.current = true;
    try {
      globeRef.current?.pointOfView({ ...centreOf(d), altitude: 0.9 }, 900);
    } catch {
      /* if the camera can't move, we still open the country */
    }
    setTimeout(() => {
      flying.current = false;
      onSelect(name);
    }, 950);
  }

  return (
    <Globe
      globeRef={globeRef}
      width={width}
      height={height}
      globeImageUrl="//unpkg.com/three-globe/example/img/earth-blue-marble.jpg"
      bumpImageUrl="//unpkg.com/three-globe/example/img/earth-topology.png"
      backgroundImageUrl="//unpkg.com/three-globe/example/img/night-sky.png"
      showAtmosphere={true}
      atmosphereColor="#9ec9ff"
      atmosphereAltitude={0.18}
      polygonsData={countriesGeo}
      polygonAltitude={(d: any) => (d === hover ? 0.03 : 0.006)}
      polygonCapColor={(d: any) =>
        d === hover ? "rgba(214,164,55,0.55)" : "rgba(214,164,55,0.06)"
      }
      polygonSideColor={() => "rgba(0,0,0,0)"}
      polygonStrokeColor={() => "rgba(255,255,255,0.25)"}
      polygonsTransitionDuration={200}
      onPolygonHover={(d: any) => setHover(d || null)}
      polygonLabel={(d: any) => {
        const name = d?.properties?.name || "";
        const flag = countryFlagUrl(name, 40);
        const n = artistCounts.get(name.toLowerCase()) || 0;
        return `<div style="padding:6px 10px;background:rgba(17,17,17,.88);color:#fff;border-radius:8px;font-size:13px">
          <div style="display:flex;align-items:center;gap:8px">${
            flag ? `<img src="${flag}" width="24" style="border-radius:2px" />` : ""
          }${name}</div>
          <div style="opacity:.7;font-size:11px;margin-top:2px">${n} ${
          n === 1 ? "artist" : "artists"
        }</div></div>`;
      }}
      onPolygonClick={handleClick}
    />
  );
});

// ---------------------------------------------------------------------------
// PAGE
// ---------------------------------------------------------------------------

export default function Home() {
  const router = useRouter();
  const [activePage, setActivePage] = useState("Home");
  const [selectedCountry, setSelectedCountry] = useState("");
  const [search, setSearch] = useState("");
  const [homeCategory, setHomeCategory] = useState("For you");
  const [selectedArtist, setSelectedArtist] = useState<Artist | null>(null);

  const [profile, setProfile] = useState(initialProfile);
  const [editDraft, setEditDraft] = useState(initialProfile);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);

  // Detected from your real `profiles` table so load and save always agree.
  const [profileSchema, setProfileSchema] = useState({
    avatarColumn: "avatar_url",
    hasNiches: false,
  });

  const [dbArtworks, setDbArtworks] = useState<Artwork[]>([]);
  const [registeredArtists, setRegisteredArtists] = useState<Artist[]>([]);
  const [follows, setFollows] = useState<Follow[]>([]);
  const [currentUserId, setCurrentUserId] = useState("");
  const [followBusy, setFollowBusy] = useState(false);
  const [feedMessage, setFeedMessage] = useState("");

  // SOCIAL STATE: comments, saves, messages
  const [comments, setComments] = useState<ArtComment[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [likes, setLikes] = useState<Like[]>([]);
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [chatPartnerId, setChatPartnerId] = useState("");
  const [openArtworkId, setOpenArtworkId] = useState("");
  const [commentDraft, setCommentDraft] = useState("");
  const [toast, setToast] = useState("");

  const [view, setView] = useState<
    "main" | "settings" | "edit-profile" | "artist-profile"
  >("main");

  const [theme, setTheme] = useState<"light" | "dark" | "system">("light");
  const [systemDark, setSystemDark] = useState(false);

  const [notifications, setNotifications] = useState({
    followers: true,
    likes: true,
    messages: true,
    activity: false,
  });

  const [exploreTab, setExploreTab] = useState("Overview");
  const [exploreCategory, setExploreCategory] = useState("All");
  const [exhibitionFilter, setExhibitionFilter] = useState("All");
  const [followedExhibitions, setFollowedExhibitions] = useState<number[]>([]);
  const [selectedExhibition, setSelectedExhibition] = useState<Exhibition | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);

  // Notifications panel: when you last opened it, and where "new" starts.
  const [lastSeen, setLastSeen] = useState("");
  const [highlightFrom, setHighlightFrom] = useState("");

  // Sharing an artwork to another artist inside the app.
  const [shareArt, setShareArt] = useState<Artwork | null>(null);
  const [shareSearch, setShareSearch] = useState("");
  const [shareBusy, setShareBusy] = useState("");

  // Feedback: anyone can send; only admins (rows in the `admins` table) can read.
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackText, setFeedbackText] = useState("");
  const [feedbackSending, setFeedbackSending] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [feedbackList, setFeedbackList] = useState<FeedbackItem[]>([]);

  const [isPrivate, setIsPrivate] = useState(false);
  const [messagePermission, setMessagePermission] = useState("Everyone");

  const [chatDraft, setChatDraft] = useState("");
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const [globeSize, setGlobeSize] = useState({ width: 900, height: 650 });

  // Set after mount (not during render) so server and browser can't disagree.
  const [currentDate, setCurrentDate] = useState<Date | null>(null);

  // UPLOAD STATE
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadPreview, setUploadPreview] = useState("");
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadDescription, setUploadDescription] = useState("");
  const [uploadCategory, setUploadCategory] = useState("Painting");
  const [uploadMessage, setUploadMessage] = useState("");
  const [uploading, setUploading] = useState(false);

  const isDark = theme === "dark" || (theme === "system" && systemDark);

  const pageBg = isDark
    ? "bg-[#111111] text-[#f5f2eb]"
    : "bg-[#faf9f6] text-[#191919]";
  const panel = isDark
    ? "bg-[#1c1c1c] border-white/10"
    : "bg-white border-black/10";
  const muted = isDark ? "text-gray-400" : "text-gray-500";
  const border = isDark ? "border-white/10" : "border-black/10";
  const inputStyle = `w-full border rounded-xl px-4 py-3 outline-none mt-2 ${
    isDark
      ? "bg-[#111] border-white/15 text-white"
      : "bg-white border-black/15 text-black"
  }`;

  // Opening a country only uses state setters, so it can be a stable function
  // (this is what lets the memoised globe skip re-rendering).
  const enterCountry = useCallback((name: string) => {
    if (!name) return;
    setSelectedCountry(name);
    setSearch("");
    setExploreTab("Overview");
    setExploreCategory("All");
  }, []);

  // -------------------------------------------------------------------------
  // EFFECTS
  // -------------------------------------------------------------------------

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setSystemDark(media.matches);
    update();
    media.addEventListener?.("change", update);
    return () => media.removeEventListener?.("change", update);
  }, []);

  // Restore the theme the person chose last time.
  useEffect(() => {
    try {
      const saved = localStorage.getItem("eart-theme");
      if (saved === "light" || saved === "dark" || saved === "system") {
        setTheme(saved);
      }
    } catch {
      /* storage unavailable (private mode): keep the default */
    }
  }, []);

  // Remember when the notifications panel was last opened.
  useEffect(() => {
    try {
      setLastSeen(localStorage.getItem("eart-notif-seen") || "");
    } catch {
      /* ignore */
    }
  }, []);

  // Keep currentDate fresh: set it now, then again just after each midnight,
  // so Artist of the day changes even if the tab stays open overnight.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;

    function schedule() {
      const now = new Date();
      setCurrentDate(now);

      const nextMidnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        0,
        0,
        1
      );
      timer = setTimeout(schedule, nextMidnight.getTime() - now.getTime());
    }

    schedule();
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    function resize() {
      setGlobeSize({
        width: Math.min(window.innerWidth - 20, 1100),
        height: Math.max(400, window.innerHeight - 220),
      });
    }
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadPlatformData() {
      const supabase = getSupabase();

      if (!supabase) {
        if (isMounted) {
          setProfileError("Supabase is not configured. Check your environment variables.");
          setFeedMessage("Supabase is not configured. Showing demo content.");
          setProfileLoading(false);
        }
        return;
      }

      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        // Not signed in: sign-in comes first.
        if (!user) {
          router.replace("/login");
          return;
        }

        if (isMounted) setCurrentUserId(user.id);

        // Registered artists (select("*") so a missing column can't break loading)
        const { data: profilesData, error: profilesError } = await supabase
          .from("profiles")
          .select("*");

        if (profilesError) throw profilesError;

        const loadedArtists: Artist[] = (profilesData || []).map((item: any) => {
          const cleanUsername = (item.username || "").replace(/^@/, "");
          const niches = Array.isArray(item.niches) ? item.niches.join(", ") : "";

          return {
            id: item.id,
            name: cleanUsername || "Artist",
            username: cleanUsername ? `@${cleanUsername}` : "@artist",
            country: item.country || "Unknown",
            category: niches || "Visual artist",
            bio: item.bio || "",
            image: item.avatar_url || item.avatar || "",
          };
        });

        // Artworks
        const { data: artworkData, error: artworkError } = await supabase
          .from("artworks")
          .select("id, artist_id, title, description, image_url, category, created_at")
          .order("created_at", { ascending: false });

        if (artworkError) throw artworkError;

        const artistLookup = new Map(loadedArtists.map((a) => [a.id, a]));

        const loadedArtworks: Artwork[] = (artworkData || []).map((item: any) => {
          const artist = artistLookup.get(item.artist_id);
          return {
            id: item.id,
            artistId: item.artist_id,
            title: item.title || "Untitled",
            artist: artist?.name || "Unknown artist",
            artistUsername: artist?.username || "",
            country: artist?.country || "Unknown",
            category: item.category || "Other",
            image: item.image_url,
            description: item.description || "",
            isOwn: !!user && item.artist_id === user.id,
          };
        });

        // Follows, saves, comments and messages are all non-fatal: if a table is
        // missing or unreachable, the rest of the app still loads.
        // select("*") so created_at comes through for the notifications panel.
        const { data: followsData, error: followsError } = await supabase
          .from("follows")
          .select("*");

        if (followsError) console.error("Follows loading error:", followsError);

        const { data: savesData, error: savesError } = await supabase
          .from("saves")
          .select("artwork_id")
          .eq("user_id", user.id);

        if (savesError) console.error("Saves loading error:", savesError);

        const { data: commentsData, error: commentsError } = await supabase
          .from("comments")
          .select("*")
          .order("created_at", { ascending: true });

        if (commentsError) console.error("Comments loading error:", commentsError);

        const { data: messagesData, error: messagesError } = await supabase
          .from("messages")
          .select("*")
          .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
          .order("created_at", { ascending: true });

        if (messagesError) console.error("Messages loading error:", messagesError);

        const { data: likesData, error: likesError } = await supabase
          .from("likes")
          .select("*");

        if (likesError) console.error("Likes loading error:", likesError);

        if (!isMounted) return;

        setRegisteredArtists(loadedArtists);
        setDbArtworks(loadedArtworks);
        setFollows((followsData as Follow[]) || []);
        setSavedIds((savesData || []).map((s: any) => s.artwork_id));
        setComments((commentsData as ArtComment[]) || []);
        setMessages((messagesData as DirectMessage[]) || []);
        setLikes((likesData as Like[]) || []);

        // Shared link: /?art=<id> opens that artwork.
        const sharedId = new URLSearchParams(window.location.search).get("art");
        if (sharedId) setOpenArtworkId(sharedId);

        const own = (profilesData || []).find((p: any) => p.id === user.id);

        // Signed in but onboarding not finished: finish it first.
        if (!own || !own.username || !own.country) {
          router.replace("/onboarding");
          return;
        }

        const cleanUsername = (own.username || "").replace(/^@/, "");
        const avatarColumn = "avatar_url" in own ? "avatar_url" : "avatar";

        const loadedProfile = {
          name: cleanUsername || "Artist",
          username: cleanUsername ? `@${cleanUsername}` : "@yourname",
          country: own.country || "",
          category:
            Array.isArray(own.niches) && own.niches.length > 0
              ? own.niches.join(", ")
              : "Visual artist",
          bio: own.bio || "",
          avatar: own[avatarColumn] || "",
        };

        setProfileSchema({ avatarColumn, hasNiches: "niches" in own });
        setProfile(loadedProfile);
        setEditDraft(loadedProfile);
        setProfileError("");

        const problems: string[] = [];
        if (followsError) problems.push("follows");
        if (savesError) problems.push("saved artwork");
        if (commentsError) problems.push("comments");
        if (messagesError) problems.push("messages");
        if (likesError) problems.push("likes");

        setFeedMessage(
          problems.length > 0
            ? `Artists and artwork loaded. Could not load: ${problems.join(", ")}.`
            : ""
        );
        setProfileLoading(false);
      } catch (error: any) {
        console.error("Platform loading error:", error);
        if (isMounted) {
          setProfileError(error?.message || "Could not load your profile.");
          setFeedMessage("Could not load the artwork feed. Showing demo content.");
          setProfileLoading(false);
        }
      }
    }

    loadPlatformData();
    return () => {
      isMounted = false;
    };
  }, []);

  // LIVE MESSAGES: new messages sent to you appear instantly.
  useEffect(() => {
    if (!currentUserId) return;
    const supabase = getSupabase();
    if (!supabase) return;

    const channel = supabase
      .channel(`messages-${currentUserId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `receiver_id=eq.${currentUserId}`,
        },
        (payload: any) => {
          const m = payload.new as DirectMessage;
          setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUserId]);

  // ADMIN CHECK: if your user id is in the `admins` table, load all feedback.
  useEffect(() => {
    if (!currentUserId) return;
    const supabase = getSupabase();
    if (!supabase) return;
    let cancelled = false;

    async function checkAdmin() {
      const { data: adminRow } = await supabase!
        .from("admins")
        .select("user_id")
        .eq("user_id", currentUserId)
        .maybeSingle();

      if (cancelled || !adminRow) return;
      setIsAdmin(true);

      const { data, error } = await supabase!
        .from("feedback")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) console.error("Feedback loading error:", error);
      else if (!cancelled) setFeedbackList((data as FeedbackItem[]) || []);
    }

    checkAdmin();
    return () => {
      cancelled = true;
    };
  }, [currentUserId]);

  // LIVE ACTIVITY: new followers, likes and comments appear in the notifications
  // panel without a refresh. Needs Realtime turned on for follows, likes and
  // comments in Supabase; without it, activity shows up after a refresh.
  useEffect(() => {
    if (!currentUserId) return;
    const supabase = getSupabase();
    if (!supabase) return;

    const channel = supabase
      .channel(`activity-${currentUserId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "follows",
          filter: `following_id=eq.${currentUserId}`,
        },
        (payload: any) => {
          const f = payload.new as Follow;
          setFollows((prev) =>
            prev.some(
              (x) => x.follower_id === f.follower_id && x.following_id === f.following_id
            )
              ? prev
              : [...prev, f]
          );
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "likes" },
        (payload: any) => {
          const l = payload.new as Like;
          setLikes((prev) =>
            prev.some((x) => x.user_id === l.user_id && x.artwork_id === l.artwork_id)
              ? prev
              : [...prev, l]
          );
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "comments" },
        (payload: any) => {
          const c = payload.new as ArtComment;
          setComments((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUserId]);

  // While a conversation is open, mark incoming messages as read.
  useEffect(() => {
    if (!chatPartnerId || !currentUserId) return;
    const hasUnread = messages.some(
      (m) =>
        m.sender_id === chatPartnerId &&
        m.receiver_id === currentUserId &&
        !m.read_at
    );
    if (hasUnread) markThreadRead(chatPartnerId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatPartnerId, messages, currentUserId]);

  // Scroll to the newest message.
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, chatPartnerId]);

  // -------------------------------------------------------------------------
  // DERIVED DATA
  // -------------------------------------------------------------------------

  const categories = ["For you", "Painting", "Photography", "Sculpture", "Digital Art"];

  const availableArtists = registeredArtists.length > 0 ? registeredArtists : artists;

  const feedArtworks = dbArtworks.length > 0 ? dbArtworks : artworks;

  // Home feed: artwork from artists you follow comes first. The sort is stable,
  // so each group keeps its newest-first order.
  const homeArtworks = useMemo(() => {
    const list =
      homeCategory === "For you"
        ? feedArtworks
        : feedArtworks.filter((art) => art.category === homeCategory);

    const followedIds = new Set(
      follows
        .filter((f) => f.follower_id === currentUserId)
        .map((f) => f.following_id)
    );

    return [...list].sort(
      (a, b) =>
        Number(followedIds.has(b.artistId || "")) -
        Number(followedIds.has(a.artistId || ""))
    );
  }, [homeCategory, feedArtworks, follows, currentUserId]);

  const allArtworks = useMemo(
    () => [...dbArtworks, ...artworks],
    [dbArtworks]
  );

  const openArtwork =
    allArtworks.find((a) => a.id && a.id === openArtworkId) || null;

  const savedArtworks = dbArtworks.filter((a) => a.id && savedIds.includes(a.id));

  // Countries that have artwork AND exist on the globe (used by "Surprise me").
  const surpriseCountries = useMemo(() => {
    const geoNames = new Map<string, string>(
      countriesGeo.map((f: any) => [
        String(f.properties?.name || "").toLowerCase(),
        String(f.properties?.name || ""),
      ])
    );
    const found = new Set<string>();
    allArtworks.forEach((art) => {
      const name = geoNames.get((art.country || "").toLowerCase());
      if (name) found.add(name);
    });
    return Array.from(found);
  }, [allArtworks]);

  // How many artists live in each country (lower-case country name -> count).
  const artistCounts = useMemo(() => {
    const m = new Map<string, number>();
    availableArtists.forEach((a) => {
      const key = (a.country || "").toLowerCase();
      m.set(key, (m.get(key) || 0) + 1);
    });
    return m;
  }, [availableArtists]);

  // Today's country: changes once a day, same for everyone.
  const countryOfDay = useMemo(() => {
    if (!currentDate || surpriseCountries.length === 0) return null;
    const day = Math.floor(
      Date.UTC(
        currentDate.getFullYear(),
        currentDate.getMonth(),
        currentDate.getDate()
      ) / 86400000
    );
    return [...surpriseCountries].sort()[day % surpriseCountries.length];
  }, [surpriseCountries, currentDate]);

  const filteredArtworks = useMemo(
    () =>
      allArtworks.filter((art) => {
        const matchesCountry =
          art.country.toLowerCase() === selectedCountry.toLowerCase();
        const q = search.toLowerCase();
        const matchesSearch =
          art.title.toLowerCase().includes(q) ||
          art.artist.toLowerCase().includes(q) ||
          art.category.toLowerCase().includes(q);
        return matchesCountry && matchesSearch;
      }),
    [allArtworks, selectedCountry, search]
  );

  const countryExhibitions = exhibitions.filter(
    (event) => event.country.toLowerCase() === selectedCountry.toLowerCase()
  );

  const filteredExhibitions = exhibitions.filter(
    (event) =>
      exhibitionFilter === "All" ||
      event.format === exhibitionFilter ||
      event.type === exhibitionFilter
  );

  const filteredArtists = availableArtists.filter((artist) => {
    const matchesCountry =
      !selectedCountry ||
      artist.country.toLowerCase() === selectedCountry.toLowerCase();
    const keywords = exploreKeywords[exploreCategory] || [
      exploreCategory.replace(/s$/, "").toLowerCase(),
    ];
    const matchesCategory =
      exploreCategory === "All" ||
      keywords.some((word) => artist.category.toLowerCase().includes(word));
    const q = search.toLowerCase();
    const matchesSearch =
      artist.name.toLowerCase().includes(q) ||
      artist.username.toLowerCase().includes(q);
    return matchesCountry && matchesCategory && matchesSearch;
  });

  // ARTIST OF THE DAY
  const artistOfDay = useMemo(() => {
    if (availableArtists.length === 0 || !currentDate) return null;

    const dayNumber = Math.floor(
      Date.UTC(
        currentDate.getFullYear(),
        currentDate.getMonth(),
        currentDate.getDate()
      ) / 86400000
    );

    return availableArtists[dayNumber % availableArtists.length];
  }, [availableArtists, currentDate]);

  const myArtworks = dbArtworks.filter((art) => art.isOwn);

  // NOTIFICATIONS: built from follows, likes and comments you already load.
  // Follows and likes respect the toggles in Settings.
  const activity = useMemo(() => {
    if (!currentUserId) return [] as ActivityItem[];
    const mine = new Set(myArtworks.map((a) => a.id));
    const items: ActivityItem[] = [];

    if (notifications.followers) {
      follows
        .filter((f) => f.following_id === currentUserId)
        .forEach((f) =>
          items.push({
            id: `f-${f.follower_id}`,
            kind: "follow",
            actorId: f.follower_id,
            at: f.created_at || "",
          })
        );
    }

    if (notifications.likes) {
      likes
        .filter((l) => l.user_id !== currentUserId && mine.has(l.artwork_id))
        .forEach((l) =>
          items.push({
            id: `l-${l.user_id}-${l.artwork_id}`,
            kind: "like",
            actorId: l.user_id,
            artworkId: l.artwork_id,
            at: l.created_at || "",
          })
        );
    }

    comments
      .filter((c) => c.user_id !== currentUserId && mine.has(c.artwork_id))
      .forEach((c) =>
        items.push({
          id: `c-${c.id}`,
          kind: "comment",
          actorId: c.user_id,
          artworkId: c.artwork_id,
          text: c.text,
          at: c.created_at,
        })
      );

    return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 30);
  }, [currentUserId, follows, likes, comments, myArtworks, notifications]);

  const unreadCount = activity.filter((i) => i.at && i.at > lastSeen).length;

  // CONVERSATIONS: one entry per person you've messaged, newest first.
  const conversations = useMemo(() => {
    const map = new Map<string, DirectMessage[]>();
    messages.forEach((m) => {
      const other = m.sender_id === currentUserId ? m.receiver_id : m.sender_id;
      map.set(other, [...(map.get(other) || []), m]);
    });
    return Array.from(map.entries())
      .map(([partnerId, msgs]) => ({
        partnerId,
        last: msgs[msgs.length - 1],
        unread: msgs.filter((m) => m.receiver_id === currentUserId && !m.read_at)
          .length,
      }))
      .sort((a, b) => b.last.created_at.localeCompare(a.last.created_at));
  }, [messages, currentUserId]);

  const totalUnread = conversations.reduce((n, c) => n + c.unread, 0);

  const partner = registeredArtists.find((a) => a.id === chatPartnerId);

  const threadMessages = messages.filter(
    (m) =>
      (m.sender_id === chatPartnerId && m.receiver_id === currentUserId) ||
      (m.receiver_id === chatPartnerId && m.sender_id === currentUserId)
  );

  function followerCount(id?: string) {
    return id ? follows.filter((f) => f.following_id === id).length : 0;
  }

  function followingCount(id?: string) {
    return id ? follows.filter((f) => f.follower_id === id).length : 0;
  }

  function isFollowing(id?: string) {
    return (
      !!id &&
      !!currentUserId &&
      follows.some((f) => f.follower_id === currentUserId && f.following_id === id)
    );
  }

  function commentCount(artworkId?: string) {
    return artworkId ? comments.filter((c) => c.artwork_id === artworkId).length : 0;
  }

  function likeCount(artworkId?: string) {
    return artworkId ? likes.filter((l) => l.artwork_id === artworkId).length : 0;
  }

  function hasLiked(artworkId?: string) {
    return (
      !!artworkId &&
      !!currentUserId &&
      likes.some((l) => l.artwork_id === artworkId && l.user_id === currentUserId)
    );
  }

  // -------------------------------------------------------------------------
  // ACTIONS
  // -------------------------------------------------------------------------

  function showToast(text: string) {
    setToast(text);
    setTimeout(() => setToast(""), 2400);
  }

  function changeTheme(option: "light" | "dark" | "system") {
    setTheme(option);
    try {
      localStorage.setItem("eart-theme", option);
    } catch {
      /* ignore */
    }
  }

  function goTo(page: string) {
    setActivePage(page);
    setSelectedCountry("");
    setSearch("");
    setChatPartnerId("");
    setSelectedArtist(null);
    setSelectedExhibition(null);
    setOpenArtworkId("");
    setShowNotifications(false);
    setView("main");
    if (typeof window !== "undefined") window.scrollTo({ top: 0 });
  }

  // Opening the bell: remember where "new" starts, then mark everything as seen.
  function openNotifications() {
    if (showNotifications) {
      setShowNotifications(false);
      return;
    }
    setHighlightFrom(lastSeen);
    const now = new Date().toISOString();
    setLastSeen(now);
    try {
      localStorage.setItem("eart-notif-seen", now);
    } catch {
      /* ignore */
    }
    setShowNotifications(true);
  }

  function surpriseMe() {
    const options = surpriseCountries.filter(
      (name) => name.toLowerCase() !== selectedCountry.toLowerCase()
    );
    if (options.length === 0) return;

    const pick = options[Math.floor(Math.random() * options.length)];
    enterCountry(pick);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openArtist(name: string, id?: string) {
    const artist =
      availableArtists.find((item) => (id ? item.id === id : false)) ||
      availableArtists.find((item) => item.name === name) ||
      artists.find((item) => item.name === name);

    if (artist) {
      setOpenArtworkId("");
      setChatPartnerId("");
      setSelectedArtist(artist);
      setView("artist-profile");
      if (typeof window !== "undefined") window.scrollTo({ top: 0 });
    }
  }

  function toggleFollowExhibition(id: number) {
    setFollowedExhibitions((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id]
    );
  }

  // ----- FOLLOW / UNFOLLOW -----
  async function toggleFollowArtist(artist: Artist) {
    if (!artist.id) {
      showToast("This is a demo artist and cannot be followed yet.");
      return;
    }
    if (!currentUserId) {
      showToast("Please log in to follow artists.");
      return;
    }
    if (artist.id === currentUserId) return;

    const supabase = getSupabase();
    if (!supabase) return;

    const targetId = artist.id;
    const wasFollowing = isFollowing(targetId);

    setFollowBusy(true);

    // Update the screen immediately, then undo if the database refuses.
    setFollows((prev) =>
      wasFollowing
        ? prev.filter(
            (f) => !(f.follower_id === currentUserId && f.following_id === targetId)
          )
        : [
            ...prev,
            {
              follower_id: currentUserId,
              following_id: targetId,
              created_at: new Date().toISOString(),
            },
          ]
    );

    try {
      const { error } = wasFollowing
        ? await supabase
            .from("follows")
            .delete()
            .eq("follower_id", currentUserId)
            .eq("following_id", targetId)
        : await supabase
            .from("follows")
            .insert({ follower_id: currentUserId, following_id: targetId });

      if (error) throw error;
      showToast(wasFollowing ? `Unfollowed ${artist.name}` : `Following ${artist.name}`);
    } catch (error: any) {
      console.error("Follow error:", error);
      // Undo the optimistic change.
      setFollows((prev) =>
        wasFollowing
          ? [...prev, { follower_id: currentUserId, following_id: targetId }]
          : prev.filter(
              (f) => !(f.follower_id === currentUserId && f.following_id === targetId)
            )
      );
      showToast(error?.message || "Could not update follow.");
    } finally {
      setFollowBusy(false);
    }
  }

  // ----- SAVE -----
  async function toggleSave(art: Artwork) {
    if (!art.id) return showToast("Demo artwork can't be saved.");
    if (!currentUserId) return showToast("Log in to save artwork.");
    const supabase = getSupabase();
    if (!supabase) return;

    const artId = art.id;
    const wasSaved = savedIds.includes(artId);

    setSavedIds((prev) =>
      wasSaved ? prev.filter((i) => i !== artId) : [...prev, artId]
    );

    const { error } = wasSaved
      ? await supabase
          .from("saves")
          .delete()
          .eq("user_id", currentUserId)
          .eq("artwork_id", artId)
      : await supabase
          .from("saves")
          .insert({ user_id: currentUserId, artwork_id: artId });

    if (error) {
      console.error("Save error:", error);
      setSavedIds((prev) =>
        wasSaved ? [...prev, artId] : prev.filter((i) => i !== artId)
      );
      showToast("Could not update saved artwork.");
    } else {
      showToast(wasSaved ? "Removed from saved" : "Saved");
    }
  }

  // ----- LIKES -----
  async function toggleLike(art: Artwork) {
    if (!art.id) return showToast("Demo artwork can't be liked.");
    if (!currentUserId) return showToast("Log in to like artwork.");
    const supabase = getSupabase();
    if (!supabase) return;

    const artId = art.id;
    const wasLiked = hasLiked(artId);

    // Update the screen immediately, undo if the database refuses.
    setLikes((prev) =>
      wasLiked
        ? prev.filter((l) => !(l.artwork_id === artId && l.user_id === currentUserId))
        : [
            ...prev,
            {
              user_id: currentUserId,
              artwork_id: artId,
              created_at: new Date().toISOString(),
            },
          ]
    );

    const { error } = wasLiked
      ? await supabase
          .from("likes")
          .delete()
          .eq("user_id", currentUserId)
          .eq("artwork_id", artId)
      : await supabase
          .from("likes")
          .insert({ user_id: currentUserId, artwork_id: artId });

    if (error) {
      console.error("Like error:", error);
      setLikes((prev) =>
        wasLiked
          ? [...prev, { user_id: currentUserId, artwork_id: artId }]
          : prev.filter((l) => !(l.artwork_id === artId && l.user_id === currentUserId))
      );
      showToast(error.message || "Could not update like.");
    }
  }

  // ----- COMMENTS -----
  async function addComment() {
    const text = commentDraft.trim();
    if (!text || !openArtwork?.id) return;
    const supabase = getSupabase();
    if (!supabase) return showToast("Supabase is not configured.");

    // Ask Supabase who is signed in right now, instead of trusting stored state.
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return showToast("Your session has expired. Please log in again.");

    const { data, error } = await supabase
      .from("comments")
      .insert({ artwork_id: openArtwork.id, user_id: user.id, text })
      .select("*")
      .single();

    if (error) {
      console.error("Comment error:", error);
      return showToast(error.message || "Could not post comment.");
    }
    setComments((prev) =>
      prev.some((c) => c.id === (data as ArtComment).id)
        ? prev
        : [...prev, data as ArtComment]
    );
    setCommentDraft("");
  }

  async function deleteComment(id: string) {
    const supabase = getSupabase();
    if (!supabase) return;
    const { error } = await supabase.from("comments").delete().eq("id", id);
    if (error) {
      console.error("Delete comment error:", error);
      return showToast("Could not delete comment.");
    }
    setComments((prev) => prev.filter((c) => c.id !== id));
  }

  // ----- SHARE -----
  // Copy text even where navigator.clipboard is blocked (plain http, older browsers).
  async function copyText(text: string) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      /* fall through to the older method */
    }
    try {
      const box = document.createElement("textarea");
      box.value = text;
      box.style.position = "fixed";
      box.style.opacity = "0";
      document.body.appendChild(box);
      box.focus();
      box.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(box);
      return ok;
    } catch {
      return false;
    }
  }

  // Opens the "send to an artist" window.
  function shareArtwork(art: Artwork) {
    if (!art.id) return showToast("Demo artwork can't be shared yet.");
    if (!currentUserId) return showToast("Log in to share artwork.");
    setShareSearch("");
    setShareArt(art);
  }

  // Send the artwork to one artist as a chat message.
  async function sendArtworkTo(artist: Artist) {
    if (!shareArt?.id || !artist.id || !currentUserId) return;
    const supabase = getSupabase();
    if (!supabase) return showToast("Supabase is not configured.");

    setShareBusy(artist.id);
    const { data, error } = await supabase
      .from("messages")
      .insert({
        sender_id: currentUserId,
        receiver_id: artist.id,
        text: `[art:${shareArt.id}]`,
      })
      .select("*")
      .single();
    setShareBusy("");

    if (error) {
      console.error("Share artwork error:", error);
      return showToast("Could not send the artwork.");
    }

    setMessages((prev) =>
      prev.some((m) => m.id === (data as DirectMessage).id)
        ? prev
        : [...prev, data as DirectMessage]
    );
    setShareArt(null);
    showToast(`Sent to ${artist.name}`);
  }

  // Share outside the app: phone share sheet, or copy the link.
  async function shareExternally(art: Artwork) {
    const url = art.id
      ? `${window.location.origin}/?art=${art.id}`
      : window.location.origin;

    // 1. The phone's share sheet, where it exists.
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: art.title,
          text: `${art.title} by ${art.artist} on e-ART`,
          url,
        });
        return;
      } catch (error: any) {
        if (error?.name === "AbortError") return; // person closed the sheet
        /* otherwise fall back to copying */
      }
    }

    // 2. Copy the link.
    if (await copyText(url)) {
      showToast("Link copied");
      return;
    }

    // 3. Last resort: show the link so it can be copied by hand.
    window.prompt("Copy this link:", url);
  }

  // ----- FEEDBACK -----
  async function sendFeedback() {
    const text = feedbackText.trim();
    if (!text) return;
    const supabase = getSupabase();
    if (!supabase) return showToast("Supabase is not configured.");
    if (!currentUserId) return showToast("Log in to send feedback.");

    setFeedbackSending(true);
    const { error } = await supabase
      .from("feedback")
      .insert({ user_id: currentUserId, text });
    setFeedbackSending(false);

    if (error) {
      console.error("Feedback error:", error);
      return showToast(
        error.message
          ? `Could not send feedback: ${error.message}`
          : "Could not send feedback. Please try again."
      );
    }

    setFeedbackText("");
    setFeedbackOpen(false);
    showToast("Thank you for your feedback!");
  }

  // ----- MESSAGES -----
  async function markThreadRead(partnerId: string) {
    const supabase = getSupabase();
    if (!supabase || !currentUserId) return;
    const now = new Date().toISOString();

    // Update the screen first so the effect above doesn't fire twice.
    setMessages((prev) =>
      prev.map((m) =>
        m.sender_id === partnerId && m.receiver_id === currentUserId && !m.read_at
          ? { ...m, read_at: now }
          : m
      )
    );

    const { error } = await supabase
      .from("messages")
      .update({ read_at: now })
      .eq("sender_id", partnerId)
      .eq("receiver_id", currentUserId)
      .is("read_at", null);

    if (error) console.error("Mark read error:", error);
  }

  function openChat(artistId?: string) {
    if (!artistId) return showToast("This is a demo artist and can't be messaged.");
    if (!currentUserId) return showToast("Log in to send messages.");
    if (artistId === currentUserId) return;

    setActivePage("Chats");
    setView("main");
    setSelectedArtist(null);
    setOpenArtworkId("");
    setChatPartnerId(artistId);
    if (typeof window !== "undefined") window.scrollTo({ top: 0 });
  }

  async function sendChatMessage() {
    const text = chatDraft.trim();
    if (!text || !chatPartnerId || !currentUserId) return;
    const supabase = getSupabase();
    if (!supabase) return;

    setChatDraft("");

    const { data, error } = await supabase
      .from("messages")
      .insert({ sender_id: currentUserId, receiver_id: chatPartnerId, text })
      .select("*")
      .single();

    if (error) {
      console.error("Send message error:", error);
      setChatDraft(text);
      return showToast("Message could not be sent.");
    }
    setMessages((prev) =>
      prev.some((m) => m.id === (data as DirectMessage).id)
        ? prev
        : [...prev, data as DirectMessage]
    );
  }

  // ----- UPLOAD -----
  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setUploadMessage("Please select an image file.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadMessage("Please choose an image smaller than 10 MB.");
      return;
    }

    setUploadFile(file);
    setUploadMessage("");

    const reader = new FileReader();
    reader.onload = () => setUploadPreview(reader.result as string);
    reader.readAsDataURL(file);
  }

  async function publishArtwork() {
    if (!uploadFile || !uploadPreview) {
      setUploadMessage("Please select an image first.");
      return;
    }
    if (!uploadTitle.trim()) {
      setUploadMessage("Please give your artwork a title.");
      return;
    }

    const supabase = getSupabase();
    if (!supabase) {
      setUploadMessage("Supabase is not configured. Check your environment variables.");
      return;
    }
    if (!currentUserId) {
      setUploadMessage("Please log in before uploading artwork.");
      return;
    }

    setUploading(true);
    setUploadMessage("");

    let uploadedPath = "";

    try {
      const extension =
        uploadFile.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      uploadedPath = `${currentUserId}/${Date.now()}.${extension}`;

      const { error: storageError } = await supabase.storage
        .from(ARTWORK_BUCKET)
        .upload(uploadedPath, uploadFile, {
          contentType: uploadFile.type,
          upsert: false,
        });

      if (storageError) throw storageError;

      const { data: publicData } = supabase.storage
        .from(ARTWORK_BUCKET)
        .getPublicUrl(uploadedPath);

      const { data: row, error: insertError } = await supabase
        .from("artworks")
        .insert({
          artist_id: currentUserId,
          title: uploadTitle.trim(),
          description: uploadDescription.trim(),
          image_url: publicData.publicUrl,
          category: uploadCategory,
        })
        .select("id, artist_id, title, description, image_url, category")
        .single();

      if (insertError) {
        // Don't leave an orphaned file behind if the database insert failed.
        await supabase.storage.from(ARTWORK_BUCKET).remove([uploadedPath]);
        throw insertError;
      }

      const newArtwork: Artwork = {
        id: row.id,
        artistId: row.artist_id,
        title: row.title || "Untitled",
        artist: profile.name,
        artistUsername: profile.username,
        country: profile.country || "Unknown",
        category: row.category || "Other",
        image: row.image_url,
        description: row.description || "",
        isOwn: true,
      };

      setDbArtworks((prev) => [newArtwork, ...prev]);

      setUploadFile(null);
      setUploadPreview("");
      setUploadTitle("");
      setUploadDescription("");
      setUploadCategory("Painting");
      setHomeCategory("For you");
      goTo("Home");
    } catch (error: any) {
      console.error("Upload error:", error);
      setUploadMessage(
        error?.message
          ? `Upload failed: ${error.message}`
          : "Upload failed. Please try again."
      );
    } finally {
      setUploading(false);
    }
  }

  async function saveProfile() {
    setProfileSaving(true);
    setProfileError("");

    try {
      const supabase = getSupabase();
      if (!supabase) {
        throw new Error("Supabase is not configured. Check your environment variables.");
      }

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("Your session has expired. Please log in again.");
      }

      const cleanUsername = editDraft.username.trim().replace(/^@/, "");
      const niches = editDraft.category
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);

      const update: Record<string, any> = {
        username: cleanUsername,
        country: editDraft.country.trim(),
        bio: editDraft.bio.trim(),
        [profileSchema.avatarColumn]: editDraft.avatar.trim() || null,
      };

      if (profileSchema.hasNiches) update.niches = niches;

      const { error } = await supabase
        .from("profiles")
        .update(update)
        .eq("id", user.id);

      if (error) throw error;

      const updatedProfile = {
        ...editDraft,
        name: cleanUsername || "Artist",
        username: cleanUsername ? `@${cleanUsername}` : "@yourname",
        category: niches.join(", ") || "Visual artist",
      };

      setProfile(updatedProfile);
      setEditDraft(updatedProfile);

      // Keep the artist list and feed in sync with the new profile details.
      setRegisteredArtists((prev) =>
        prev.map((a) =>
          a.id === user.id
            ? {
                ...a,
                name: updatedProfile.name,
                username: updatedProfile.username,
                country: updatedProfile.country || "Unknown",
                bio: updatedProfile.bio,
                image: updatedProfile.avatar,
                category: updatedProfile.category,
              }
            : a
        )
      );
      setDbArtworks((prev) =>
        prev.map((art) =>
          art.artistId === user.id
            ? {
                ...art,
                artist: updatedProfile.name,
                artistUsername: updatedProfile.username,
                country: updatedProfile.country || "Unknown",
              }
            : art
        )
      );

      setView("main");
    } catch (error: any) {
      console.error("Profile update error:", error);
      setProfileError(error?.message || "Could not save your profile.");
    } finally {
      setProfileSaving(false);
    }
  }

  async function logOut() {
    const supabase = getSupabase();
    if (supabase) await supabase.auth.signOut();
    setCurrentUserId("");
    setProfile(initialProfile);
    setEditDraft(initialProfile);
    setProfileError("Please log in to view your profile.");
    setDbArtworks((prev) => prev.map((a) => ({ ...a, isOwn: false })));
    setMessages([]);
    setSavedIds([]);
    setLikes([]);
    router.replace("/login");
  }

  // -------------------------------------------------------------------------
  // SMALL RENDER HELPERS (plain functions, not components, so inputs keep focus)
  // -------------------------------------------------------------------------

  function artistLink(name: string, id?: string) {
    return (
      <button
        onClick={() => openArtist(name, id)}
        className="text-left hover:text-[#b1842d] transition underline-offset-4 hover:underline"
      >
        {name}
      </button>
    );
  }

  function followButton(artist: Artist) {
    if (artist.id && artist.id === currentUserId) {
      return (
        <span className={`${muted} text-sm border ${border} rounded-full px-5 py-2`}>
          This is you
        </span>
      );
    }

    const following = isFollowing(artist.id);

    return (
      <button
        onClick={() => toggleFollowArtist(artist)}
        disabled={followBusy}
        className={`rounded-full px-6 py-2.5 text-sm font-semibold transition disabled:opacity-50 ${
          following
            ? `border ${border} hover:border-red-400 hover:text-red-500`
            : "bg-[#d6a437] text-black hover:bg-[#e5bd55]"
        }`}
      >
        {following ? "Following" : "Follow"}
      </button>
    );
  }

  function artworkCard(art: Artwork, index: number) {
    const saved = !!art.id && savedIds.includes(art.id);
    const liked = hasLiked(art.id);

    return (
      <article
        key={`${art.id || art.title}-${index}`}
        className="break-inside-avoid mb-8 group"
      >
        <div
          className={`overflow-hidden rounded-sm ${
            isDark ? "bg-[#222]" : "bg-gray-200"
          }`}
        >
          <img
            src={imageUrl(art.image)}
            alt={art.title}
            loading="lazy"
            onClick={() => art.id && setOpenArtworkId(art.id)}
            className={`w-full object-cover transition duration-500 group-hover:scale-[1.03] ${
              art.id ? "cursor-pointer" : ""
            } ${index % 3 === 0 ? "h-72" : index % 3 === 1 ? "h-96" : "h-80"}`}
          />
        </div>

        <div className="pt-4">
          <div className="flex justify-between items-start gap-3">
            <div>
              <h3 className="font-semibold text-base">{art.title}</h3>
              <p className={`${muted} text-sm mt-1`}>
                By {artistLink(art.artist, art.artistId)}
              </p>
            </div>
            <span className={`${muted} text-xs whitespace-nowrap`}>
              {art.country}
            </span>
          </div>

          <p className="text-xs text-[#a17a29] mt-2 uppercase tracking-wider">
            {art.category}
          </p>

          {art.description && (
            <p className={`${muted} text-sm mt-2`}>{art.description}</p>
          )}

          <div className="flex items-center gap-5 mt-4 text-sm">
            {art.id && (
              <button
                onClick={() => toggleLike(art)}
                aria-label={liked ? "Unlike" : "Like"}
                className={`transition ${
                  liked
                    ? "text-red-500 font-semibold"
                    : `${muted} hover:text-red-500`
                }`}
              >
                {liked ? "♥" : "♡"} {likeCount(art.id)}
              </button>
            )}
            {art.id && (
              <button
                onClick={() => toggleSave(art)}
                className={`transition ${
                  saved
                    ? "text-[#d6a437] font-semibold"
                    : `${muted} hover:text-[#d6a437]`
                }`}
              >
                {saved ? "★ Saved" : "☆ Save"}
              </button>
            )}
            {art.id && (
              <button
                onClick={() => setOpenArtworkId(art.id!)}
                className={`${muted} hover:text-[#d6a437] transition`}
              >
                💬 {commentCount(art.id)}
              </button>
            )}
            <button
              onClick={() => shareArtwork(art)}
              className={`${muted} hover:text-[#d6a437] transition`}
            >
              ↗ Share
            </button>
          </div>
        </div>
      </article>
    );
  }

  function artistCard(artist: Artist) {
    return (
      <div
        key={artist.id || artist.username}
        className={`border rounded-2xl p-5 flex gap-4 ${panel}`}
      >
        <Avatar src={artist.image} name={artist.name} size={64} />

        <div className="min-w-0 flex-1">
          <button
            onClick={() => openArtist(artist.name, artist.id)}
            className="font-semibold hover:text-[#b1842d] text-left"
          >
            {artist.name}
          </button>
          <p className={`${muted} text-xs mt-0.5`}>{artist.username}</p>
          <p className="text-xs text-[#a17a29] mt-1">
            {artist.category} · {artist.country}
          </p>
          <p className={`${muted} text-sm mt-2 line-clamp-2`}>{artist.bio}</p>
          <div className="mt-3 flex flex-wrap gap-2">{followButton(artist)}</div>
        </div>
      </div>
    );
  }

  function exhibitionCard(event: Exhibition) {
    const following = followedExhibitions.includes(event.id);
    const status = exhibitionStatus(event.date, currentDate);

    return (
      <div
        key={event.id}
        className={`border rounded-2xl overflow-hidden ${panel}`}
      >
        <img
          src={imageUrl(event.image)}
          alt={event.title}
          className="w-full h-44 object-cover"
        />
        <div className="p-5">
          <div className="flex justify-between gap-3 items-start">
            <h3 className="font-semibold">{event.title}</h3>
            <span
              className={`text-[10px] px-2 py-1 rounded-full shrink-0 ${
                status === "Ended"
                  ? "bg-gray-500/20 text-gray-400"
                  : "bg-[#d6a437]/20 text-[#b1842d]"
              }`}
            >
              {status}
            </span>
          </div>

          <p className={`${muted} text-xs mt-2`}>
            {event.city}, {event.country} · {event.format}
          </p>
          <p className="text-xs text-[#b1842d] mt-1">{event.date}</p>

          <div className="flex gap-3 mt-4">
            <button
              onClick={() => setSelectedExhibition(event)}
              className={`border ${border} rounded-full px-4 py-2 text-xs hover:border-[#d6a437]`}
            >
              Details
            </button>
            <button
              onClick={() => toggleFollowExhibition(event.id)}
              className={`rounded-full px-4 py-2 text-xs font-semibold ${
                following
                  ? "bg-[#d6a437] text-black"
                  : `border ${border} hover:border-[#d6a437]`
              }`}
            >
              {following ? "Following" : "Follow"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // RENDER
  // -------------------------------------------------------------------------

  const bellCount = unreadCount + followedExhibitions.length;

  return (
    <main className={`min-h-screen pb-20 md:pb-0 transition-colors ${pageBg}`}>
      {/* TOP NAVIGATION */}

      <nav
        className={`sticky top-0 z-50 backdrop-blur-md border-b px-5 md:px-10 py-4 ${
          isDark ? "bg-[#111]/95 border-white/10" : "bg-[#faf9f6]/95 border-black/10"
        }`}
      >
        <div className="max-w-[1600px] mx-auto flex justify-between items-center">
          <button
            onClick={() => goTo("Home")}
            className="text-3xl font-black tracking-tight"
          >
            e-ART<span className="text-[#d6a437]">.</span>
          </button>

          <div className="hidden md:flex items-center gap-8">
            {navigation.map((item) => (
              <button
                key={item.name}
                onClick={() => goTo(item.name)}
                className={`relative text-sm transition ${
                  activePage === item.name
                    ? "font-bold text-[#d6a437]"
                    : `${muted} hover:text-[#d6a437]`
                } ${
                  item.name === "Upload"
                    ? "bg-[#d6a437] text-black rounded-full w-10 h-10 text-xl font-bold hover:bg-[#e5bd55]"
                    : ""
                }`}
                aria-label={item.name}
              >
                {item.name === "Upload" ? "+" : item.name}
                {item.name === "Chats" && totalUnread > 0 && (
                  <span className="absolute -top-2 -right-4 bg-[#d6a437] text-black text-[9px] rounded-full min-w-4 h-4 px-1 flex items-center justify-center font-bold">
                    {totalUnread}
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-5">
            <div className="relative">
              <button
                onClick={openNotifications}
                className="relative text-xl hover:text-[#d6a437] transition"
                aria-label="Notifications"
              >
                ♧
                {bellCount > 0 && (
                  <span className="absolute -top-1 -right-2 bg-[#d6a437] text-black text-[9px] rounded-full min-w-4 h-4 px-1 flex items-center justify-center font-bold">
                    {bellCount}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div
                  className={`absolute right-0 top-10 w-80 max-w-[90vw] rounded-xl border shadow-2xl p-5 z-[100] ${panel}`}
                >
                  <div className="flex justify-between items-center mb-5">
                    <h3 className="font-semibold">Notifications</h3>
                    <button onClick={() => setShowNotifications(false)} className={muted}>
                      ✕
                    </button>
                  </div>

                  <p className="text-xs uppercase tracking-widest text-[#a17a29] mb-3">
                    Activity
                  </p>

                  {activity.length === 0 ? (
                    <p className={`${muted} text-sm pb-4`}>No activity yet.</p>
                  ) : (
                    <div className="max-h-72 overflow-y-auto mb-4">
                      {activity.map((i) => {
                        const actor = registeredArtists.find((a) => a.id === i.actorId);
                        const art = allArtworks.find((a) => a.id === i.artworkId);
                        const verb =
                          i.kind === "follow"
                            ? "started following you"
                            : i.kind === "like"
                            ? `liked "${art?.title || "your artwork"}"`
                            : `commented on "${art?.title || "your artwork"}"`;
                        const isNew = !!i.at && i.at > highlightFrom;

                        return (
                          <button
                            key={i.id}
                            onClick={() => {
                              setShowNotifications(false);
                              if (i.kind === "follow") {
                                openArtist(actor?.name || "", i.actorId);
                              } else if (i.artworkId) {
                                setOpenArtworkId(i.artworkId);
                              }
                            }}
                            className={`flex gap-3 w-full text-left py-3 border-b ${border} ${
                              isNew ? "bg-[#d6a437]/10" : ""
                            }`}
                          >
                            <Avatar
                              src={actor?.image}
                              name={actor?.name || "?"}
                              size={32}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-sm">
                                <strong>{actor?.name || "Someone"}</strong> {verb}
                              </p>
                              {i.text && (
                                <p className={`${muted} text-xs truncate`}>{i.text}</p>
                              )}
                              <p className={`${muted} text-[10px] mt-0.5`}>
                                {i.at ? shortTime(i.at) : ""}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <p className="text-xs uppercase tracking-widest text-[#a17a29] mb-4">
                    Exhibition updates
                  </p>

                  {followedExhibitions.length > 0 ? (
                    exhibitions
                      .filter((event) => followedExhibitions.includes(event.id))
                      .map((event) => (
                        <button
                          key={event.id}
                          onClick={() => {
                            setSelectedExhibition(event);
                            setShowNotifications(false);
                          }}
                          className={`block w-full text-left py-3 border-b ${border}`}
                        >
                          <p className="font-medium text-sm">{event.title}</p>
                          <p className={`${muted} text-xs mt-1`}>
                            {event.city}, {event.country}
                          </p>
                          <p className="text-xs text-[#b1842d] mt-1">{event.date}</p>
                        </button>
                      ))
                  ) : (
                    <div className="py-5">
                      <p className="text-sm">No exhibition notifications yet.</p>
                      <p className={`${muted} text-xs mt-2`}>
                        Follow exhibitions in Explore to receive updates here.
                      </p>
                    </div>
                  )}

                  <button
                    onClick={() => {
                      goTo("Explore");
                      setExploreTab("Exhibitions");
                    }}
                    className="text-[#b1842d] text-sm mt-4"
                  >
                    Discover exhibitions ↗
                  </button>
                </div>
              )}
            </div>

            <div className={`text-xs hidden md:block ${muted}`}>
              A world of visual expression
            </div>
          </div>
        </div>
      </nav>

      {/* HOME FEED */}

      {activePage === "Home" && view === "main" && (
        <section className="max-w-[1600px] mx-auto px-5 md:px-10 pt-10 pb-20">
          <div className="flex flex-col md:flex-row md:justify-between md:items-end gap-5 mb-10">
            <div>
              <p className="text-xs uppercase tracking-[0.25em] text-[#a17a29] mb-3">
                A world of visual expression
              </p>
              <h1 className="text-4xl md:text-5xl font-semibold tracking-tight">
                Discover art.
              </h1>
              <p className={`${muted} mt-3 text-sm`}>
                Different perspectives. Different worlds. One creative space.
              </p>
            </div>

            <button
              onClick={() => goTo("Explore")}
              className={`border ${border} px-6 py-3 rounded-full text-sm hover:bg-[#d6a437] hover:text-black transition w-fit`}
            >
              Explore the world ↗
            </button>
          </div>

          {feedMessage && (
            <p className={`${muted} text-sm mb-6`}>{feedMessage}</p>
          )}

          {/* ARTIST OF THE DAY */}

          {artistOfDay && (
            <div className={`border rounded-2xl p-5 mb-8 flex items-center gap-5 ${panel}`}>
              <Avatar src={artistOfDay.image} name={artistOfDay.name} size={64} />
              <div className="flex-1 min-w-0">
                <p className="text-xs uppercase tracking-widest text-[#a17a29]">
                  Artist of the day
                </p>
                <h3 className="font-semibold text-lg mt-1">{artistOfDay.name}</h3>
                <p className={`${muted} text-sm truncate`}>
                  {artistOfDay.category} · {artistOfDay.country}
                </p>
              </div>
              <button
                onClick={() => openArtist(artistOfDay.name, artistOfDay.id)}
                className={`border ${border} rounded-full px-5 py-2 text-sm hover:bg-[#d6a437] hover:text-black transition shrink-0`}
              >
                View
              </button>
            </div>
          )}

          {/* CATEGORIES */}

          <div className="flex items-center gap-3 overflow-x-auto pb-4 mb-7">
            {categories.map((category) => (
              <button
                key={category}
                onClick={() => setHomeCategory(category)}
                className={`shrink-0 px-5 py-2.5 rounded-full text-sm transition ${
                  homeCategory === category
                    ? "bg-[#d6a437] text-black"
                    : `${panel} border ${muted}`
                }`}
              >
                {category}
              </button>
            ))}
          </div>

          {/* ARTWORK FEED */}

          {homeArtworks.length > 0 ? (
            <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-5">
              {homeArtworks.map((art, index) => artworkCard(art, index))}
            </div>
          ) : (
            <p className={`${muted} text-center py-20`}>
              No artwork in this category yet. Be the first to upload one.
            </p>
          )}

          <div className={`text-center mt-16 border-t ${border} pt-10`}>
            <p className={`${muted} text-sm`}>
              You're exploring the beginning of a world of art.
            </p>
          </div>
        </section>
      )}

      {/* EXPLORE */}

      {activePage === "Explore" && view === "main" && (
        <section className="max-w-[1600px] mx-auto px-5 md:px-10 py-10 min-h-[85vh]">
          <div className="mb-8">
            <p className="text-xs uppercase tracking-[0.25em] text-[#a17a29] mb-3">
              {selectedCountry || "The world"}
            </p>
            <div className="flex items-center gap-4">
              {selectedCountry && countryFlagUrl(selectedCountry, 160) && (
                <img
                  src={countryFlagUrl(selectedCountry, 160)}
                  alt={`Flag of ${selectedCountry}`}
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                  className="h-10 md:h-12 w-auto rounded-sm shadow-md border border-black/10"
                />
              )}
              <h1 className="text-4xl md:text-5xl font-semibold tracking-tight">
                {selectedCountry ? `Art from ${selectedCountry}.` : "Explore the world."}
              </h1>
            </div>
            {selectedCountry && (
              <p className={`${muted} text-sm mt-2`}>
                {artistCounts.get(selectedCountry.toLowerCase()) || 0}{" "}
                {(artistCounts.get(selectedCountry.toLowerCase()) || 0) === 1
                  ? "artist"
                  : "artists"}
              </p>
            )}
          </div>

          <div className="flex items-center gap-3 overflow-x-auto pb-4 mb-6">
            {["Overview", "Artists", "Exhibitions"].map((tab) => (
              <button
                key={tab}
                onClick={() => setExploreTab(tab)}
                className={`shrink-0 px-5 py-2.5 rounded-full text-sm transition ${
                  exploreTab === tab
                    ? "bg-[#d6a437] text-black"
                    : `${panel} border ${muted}`
                }`}
              >
                {tab}
              </button>
            ))}

            <button
              onClick={surpriseMe}
              disabled={surpriseCountries.length === 0}
              className="shrink-0 px-5 py-2.5 rounded-full text-sm font-semibold bg-[#d6a437] text-black hover:bg-[#e5bd55] transition disabled:opacity-50"
            >
              ✦ Surprise me
            </button>

            {selectedCountry && (
              <button
                onClick={() => setSelectedCountry("")}
                className={`shrink-0 px-5 py-2.5 rounded-full text-sm border ${border} hover:border-[#d6a437]`}
              >
                Back to globe ✕
              </button>
            )}
          </div>

          {/* OVERVIEW: GLOBE OR COUNTRY */}

          {exploreTab === "Overview" && !selectedCountry && (
            <>
              {countryOfDay && (
                <button
                  onClick={() => enterCountry(countryOfDay)}
                  className={`w-full mb-5 border rounded-2xl p-4 flex items-center gap-4 text-left hover:border-[#d6a437] transition ${panel}`}
                >
                  {countryFlagUrl(countryOfDay, 80) && (
                    <img
                      src={countryFlagUrl(countryOfDay, 80)}
                      alt=""
                      className="h-8 w-auto rounded-sm"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-xs uppercase tracking-widest text-[#a17a29]">
                      Today's country
                    </p>
                    <p className="font-semibold">{countryOfDay}</p>
                  </div>
                  <span className="text-[#b1842d] text-sm shrink-0">Visit ↗</span>
                </button>
              )}

              <div className="rounded-2xl overflow-hidden bg-black flex flex-col items-center">
                <p className="text-white/70 text-sm pt-5 px-5 text-center">
                  Drag to rotate, then click a country to see its art.
                </p>
                <GlobeView
                  width={globeSize.width}
                  height={globeSize.height}
                  artistCounts={artistCounts}
                  onSelect={enterCountry}
                />
              </div>
            </>
          )}

          {exploreTab === "Overview" && selectedCountry && (
            <div>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search artwork, artists or categories"
                className={`${inputStyle} mb-8 max-w-xl`}
              />

              {countryExhibitions.length > 0 && (
                <div className="mb-10">
                  <h2 className="font-semibold text-lg mb-4">Exhibitions</h2>
                  <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {countryExhibitions.map(exhibitionCard)}
                  </div>
                </div>
              )}

              <h2 className="font-semibold text-lg mb-4">Artwork</h2>
              {filteredArtworks.length > 0 ? (
                <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-5">
                  {filteredArtworks.map((art, index) => artworkCard(art, index))}
                </div>
              ) : (
                <p className={`${muted} py-10`}>
                  No artwork from {selectedCountry} yet.
                </p>
              )}
            </div>
          )}

          {/* ARTISTS TAB */}

          {exploreTab === "Artists" && (
            <div>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search artists"
                className={`${inputStyle} mb-5 max-w-xl`}
              />

              <div className="flex items-center gap-3 overflow-x-auto pb-4 mb-5">
                {exploreCategories.map((category) => (
                  <button
                    key={category}
                    onClick={() => setExploreCategory(category)}
                    className={`shrink-0 px-4 py-2 rounded-full text-xs transition ${
                      exploreCategory === category
                        ? "bg-[#d6a437] text-black"
                        : `${panel} border ${muted}`
                    }`}
                  >
                    {category}
                  </button>
                ))}
              </div>

              {filteredArtists.length > 0 ? (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredArtists.map(artistCard)}
                </div>
              ) : (
                <p className={`${muted} py-10`}>No artists match your search.</p>
              )}
            </div>
          )}

          {/* EXHIBITIONS TAB */}

          {exploreTab === "Exhibitions" && (
            <div>
              <div className="flex items-center gap-3 overflow-x-auto pb-4 mb-5">
                {["All", "Physical", "Virtual"].map((filter) => (
                  <button
                    key={filter}
                    onClick={() => setExhibitionFilter(filter)}
                    className={`shrink-0 px-4 py-2 rounded-full text-xs transition ${
                      exhibitionFilter === filter
                        ? "bg-[#d6a437] text-black"
                        : `${panel} border ${muted}`
                    }`}
                  >
                    {filter}
                  </button>
                ))}
              </div>

              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredExhibitions.map(exhibitionCard)}
              </div>
            </div>
          )}
        </section>
      )}

      {/* UPLOAD ARTWORK */}

      {activePage === "Upload" && view === "main" && (
        <section className="max-w-4xl mx-auto px-5 md:px-10 py-12 min-h-[85vh]">
          <div className="mb-10">
            <p className="text-xs uppercase tracking-[0.25em] text-[#a17a29] mb-3">
              Share your creativity
            </p>
            <h1 className="text-4xl md:text-5xl font-semibold tracking-tight">
              Upload artwork.
            </h1>
            <p className={`${muted} text-sm mt-3`}>
              Give your work a place in the world.
            </p>
          </div>

          <div className={`border rounded-2xl p-5 md:p-8 ${panel}`}>
            <div>
              <label className="block text-sm font-semibold mb-3">Your artwork</label>

              {uploadPreview ? (
                <div className="relative">
                  <img
                    src={uploadPreview}
                    alt="Artwork preview"
                    className="w-full max-h-[550px] object-contain rounded-xl bg-black/5"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setUploadFile(null);
                      setUploadPreview("");
                    }}
                    className="absolute top-3 right-3 bg-black/75 text-white rounded-full px-4 py-2 text-sm hover:bg-black"
                  >
                    Remove image ✕
                  </button>
                </div>
              ) : (
                <label
                  htmlFor="artwork-upload"
                  className={`min-h-[300px] border-2 border-dashed rounded-xl flex flex-col items-center justify-center text-center p-8 cursor-pointer transition hover:border-[#d6a437] ${
                    isDark ? "border-white/20 bg-[#111]" : "border-black/20 bg-[#faf9f6]"
                  }`}
                >
                  <span className="text-5xl text-[#b1842d] mb-5">＋</span>
                  <h3 className="text-lg font-semibold">Browse your computer</h3>
                  <p className={`${muted} text-sm mt-2`}>
                    Select an image of your artwork to upload.
                  </p>
                  <span className="mt-6 bg-[#d6a437] text-black rounded-full px-6 py-3 text-sm font-semibold">
                    Choose image
                  </span>
                  <p className={`${muted} text-xs mt-4`}>
                    JPG, PNG, WEBP · Maximum size 10 MB
                  </p>
                </label>
              )}

              <input
                id="artwork-upload"
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            <div className="mt-8 space-y-6">
              <label className="block text-sm font-medium">
                Artwork title
                <input
                  type="text"
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  placeholder="Give your artwork a name"
                  maxLength={100}
                  className={inputStyle}
                />
              </label>

              <label className="block text-sm font-medium">
                Description
                <textarea
                  value={uploadDescription}
                  onChange={(e) => setUploadDescription(e.target.value)}
                  placeholder="Tell people a little about your work..."
                  rows={4}
                  maxLength={1000}
                  className={inputStyle}
                />
              </label>

              <label className="block text-sm font-medium">
                Category
                <select
                  value={uploadCategory}
                  onChange={(e) => setUploadCategory(e.target.value)}
                  className={inputStyle}
                >
                  {uploadCategories.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </label>

              {uploadMessage && (
                <p className="text-sm text-red-500">{uploadMessage}</p>
              )}

              {!currentUserId && !profileLoading && (
                <p className={`${muted} text-sm`}>
                  You need to be logged in to publish artwork.
                </p>
              )}

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={publishArtwork}
                  disabled={uploading}
                  className="bg-[#d6a437] text-black rounded-full px-8 py-3 text-sm font-semibold hover:bg-[#e5bd55] transition disabled:opacity-50"
                >
                  {uploading ? "Publishing..." : "Publish artwork"}
                </button>
                <button
                  type="button"
                  onClick={() => goTo("Home")}
                  disabled={uploading}
                  className={`border ${border} rounded-full px-8 py-3 text-sm hover:border-[#d6a437] disabled:opacity-50`}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* CHATS */}

      {activePage === "Chats" && view === "main" && (
        <section className="max-w-4xl mx-auto px-5 md:px-10 py-12 min-h-[85vh]">
          {!chatPartnerId ? (
            <>
              <div className="flex items-center justify-between gap-4 mb-8">
                <h1 className="text-4xl font-semibold tracking-tight">Chats.</h1>
                <button
                  onClick={() => setFeedbackOpen(true)}
                  className={`border ${border} rounded-full px-5 py-2.5 text-sm hover:border-[#d6a437] hover:text-[#b1842d] transition`}
                >
                  ✎ Send feedback
                </button>
              </div>

              {conversations.length === 0 ? (
                <div className={`border rounded-2xl p-8 text-center ${panel}`}>
                  <p className="text-sm">No messages yet.</p>
                  <p className={`${muted} text-xs mt-2`}>
                    Open an artist's profile and tap Message to start a conversation.
                  </p>
                  <button
                    onClick={() => {
                      goTo("Explore");
                      setExploreTab("Artists");
                    }}
                    className="mt-5 bg-[#d6a437] text-black rounded-full px-6 py-2.5 text-sm font-semibold"
                  >
                    Find artists
                  </button>
                </div>
              ) : (
                <div className={`border rounded-2xl overflow-hidden ${panel}`}>
                  {conversations.map((c) => {
                    const p = registeredArtists.find((a) => a.id === c.partnerId);
                    return (
                      <button
                        key={c.partnerId}
                        onClick={() => openChat(c.partnerId)}
                        className={`w-full flex items-center gap-4 p-5 text-left border-b last:border-b-0 ${border} hover:bg-[#d6a437]/10`}
                      >
                        <Avatar src={p?.image} name={p?.name || "?"} size={48} />
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold">{p?.name || "Artist"}</p>
                          <p
                            className={`text-sm truncate ${
                              c.unread > 0 ? "font-semibold" : muted
                            }`}
                          >
                            {c.last.sender_id === currentUserId ? "You: " : ""}
                            {sharedArtId(c.last.text)
                              ? "🖼 Shared an artwork"
                              : c.last.text}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className={`${muted} text-xs`}>
                            {shortTime(c.last.created_at)}
                          </p>
                          {c.unread > 0 && (
                            <span className="inline-flex mt-2 min-w-5 h-5 px-1.5 items-center justify-center rounded-full bg-[#d6a437] text-black text-[10px] font-bold">
                              {c.unread}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <div
              className={`border rounded-2xl overflow-hidden flex flex-col h-[70vh] ${panel}`}
            >
              <div className={`flex items-center gap-3 p-4 border-b ${border}`}>
                <button
                  onClick={() => setChatPartnerId("")}
                  className="text-xl px-2"
                  aria-label="Back to chats"
                >
                  ←
                </button>
                <Avatar src={partner?.image} name={partner?.name || "?"} size={36} />
                <button
                  onClick={() => openArtist(partner?.name || "", partner?.id)}
                  className="font-semibold hover:text-[#b1842d]"
                >
                  {partner?.name || "Artist"}
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-3">
                {threadMessages.length === 0 && (
                  <p className={`${muted} text-sm text-center`}>
                    No messages yet. Say hello.
                  </p>
                )}

                {threadMessages.map((m) => {
                  const mine = m.sender_id === currentUserId;
                  return (
                    <div
                      key={m.id}
                      className={`flex ${mine ? "justify-end" : "justify-start"}`}
                    >
                      <div className="max-w-[75%]">
                        {sharedArtId(m.text) ? (
                          (() => {
                            const shared = allArtworks.find(
                              (a) => a.id === sharedArtId(m.text)
                            );
                            return shared ? (
                              <button
                                onClick={() => setOpenArtworkId(shared.id!)}
                                className={`block w-56 text-left rounded-2xl overflow-hidden border ${border} ${
                                  isDark ? "bg-[#2a2a2a]" : "bg-gray-50"
                                }`}
                              >
                                <img
                                  src={imageUrl(shared.image)}
                                  alt={shared.title}
                                  className="w-full h-40 object-cover"
                                />
                                <div className="p-3">
                                  <p className="text-sm font-semibold truncate">
                                    {shared.title}
                                  </p>
                                  <p className={`${muted} text-xs truncate`}>
                                    By {shared.artist}
                                  </p>
                                </div>
                              </button>
                            ) : (
                              <p
                                className={`rounded-2xl px-4 py-2 text-sm ${
                                  isDark ? "bg-[#2a2a2a]" : "bg-gray-100"
                                } ${muted}`}
                              >
                                Shared artwork is no longer available.
                              </p>
                            );
                          })()
                        ) : (
                          <p
                            className={`rounded-2xl px-4 py-2 text-sm break-words ${
                              mine
                                ? "bg-[#d6a437] text-black"
                                : isDark
                                ? "bg-[#2a2a2a]"
                                : "bg-gray-100"
                            }`}
                          >
                            {m.text}
                          </p>
                        )}
                        <p
                          className={`${muted} text-[10px] mt-1 ${
                            mine ? "text-right" : "text-left"
                          }`}
                        >
                          {shortTime(m.created_at)}
                          {mine && m.read_at ? " · Seen" : ""}
                        </p>
                      </div>
                    </div>
                  );
                })}
                <div ref={chatEndRef} />
              </div>

              <div className={`flex gap-3 p-4 border-t ${border}`}>
                <input
                  value={chatDraft}
                  onChange={(e) => setChatDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") sendChatMessage();
                  }}
                  placeholder="Write a message"
                  maxLength={2000}
                  className={`${inputStyle} mt-0 flex-1`}
                />
                <button
                  onClick={sendChatMessage}
                  className="bg-[#d6a437] text-black rounded-full px-6 text-sm font-semibold"
                >
                  Send
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* PROFILE */}

      {activePage === "Profile" && view === "main" && (
        <section className="max-w-4xl mx-auto px-5 md:px-10 py-12 min-h-[85vh]">
          {profileLoading ? (
            <p className={muted}>Loading your profile...</p>
          ) : (
            <>
              {profileError && (
                <p className="text-sm text-red-500 mb-6">{profileError}</p>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center gap-6 mb-10">
                <Avatar src={profile.avatar} name={profile.name} size={96} />

                <div className="flex-1">
                  <h1 className="text-3xl font-semibold tracking-tight">
                    {profile.name}
                  </h1>
                  <p className={`${muted} text-sm mt-1`}>{profile.username}</p>
                  <p className="text-xs text-[#a17a29] mt-2">
                    {profile.category}
                    {profile.country ? ` · ${profile.country}` : ""}
                  </p>
                  <p className={`${muted} text-sm mt-3 max-w-xl`}>{profile.bio}</p>

                  <div className="flex gap-6 mt-4 text-sm">
                    <span>
                      <strong>{myArtworks.length}</strong>{" "}
                      <span className={muted}>artworks</span>
                    </span>
                    <span>
                      <strong>{followerCount(currentUserId)}</strong>{" "}
                      <span className={muted}>followers</span>
                    </span>
                    <span>
                      <strong>{followingCount(currentUserId)}</strong>{" "}
                      <span className={muted}>following</span>
                    </span>
                    <span>
                      <strong>
                        {
                          likes.filter((l) =>
                            myArtworks.some((a) => a.id === l.artwork_id)
                          ).length
                        }
                      </strong>{" "}
                      <span className={muted}>likes</span>
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 mb-10">
                <button
                  onClick={() => {
                    setEditDraft(profile);
                    setView("edit-profile");
                  }}
                  className="bg-[#d6a437] text-black rounded-full px-6 py-2.5 text-sm font-semibold hover:bg-[#e5bd55]"
                >
                  Edit profile
                </button>
                <button
                  onClick={() => setView("settings")}
                  className={`border ${border} rounded-full px-6 py-2.5 text-sm hover:border-[#d6a437]`}
                >
                  Settings
                </button>
              </div>

              <h2 className="font-semibold text-lg mb-5">Your artwork</h2>

              {myArtworks.length > 0 ? (
                <div className="columns-1 sm:columns-2 gap-5">
                  {myArtworks.map((art, index) => artworkCard(art, index))}
                </div>
              ) : (
                <div className={`border rounded-2xl p-8 text-center ${panel}`}>
                  <p className="text-sm">You haven't uploaded any artwork yet.</p>
                  <button
                    onClick={() => goTo("Upload")}
                    className="mt-4 bg-[#d6a437] text-black rounded-full px-6 py-2.5 text-sm font-semibold"
                  >
                    Upload artwork
                  </button>
                </div>
              )}

              <h2 className="font-semibold text-lg mt-12 mb-5">Saved</h2>

              {savedArtworks.length > 0 ? (
                <div className="columns-1 sm:columns-2 gap-5">
                  {savedArtworks.map((art, index) => artworkCard(art, index))}
                </div>
              ) : (
                <p className={`${muted} text-sm`}>
                  Artwork you save will appear here.
                </p>
              )}
            </>
          )}
        </section>
      )}

      {/* EDIT PROFILE */}

      {view === "edit-profile" && (
        <section className="max-w-2xl mx-auto px-5 md:px-10 py-12 min-h-[85vh]">
          <button
            onClick={() => setView("main")}
            className={`${muted} text-sm mb-6 hover:text-[#d6a437]`}
          >
            ← Back
          </button>

          <h1 className="text-3xl font-semibold tracking-tight mb-8">Edit profile.</h1>

          <div className={`border rounded-2xl p-6 space-y-6 ${panel}`}>
            <label className="block text-sm font-medium">
              Username
              <input
                value={editDraft.username}
                onChange={(e) => setEditDraft({ ...editDraft, username: e.target.value })}
                className={inputStyle}
              />
            </label>

            <label className="block text-sm font-medium">
              Country
              <input
                value={editDraft.country}
                onChange={(e) => setEditDraft({ ...editDraft, country: e.target.value })}
                className={inputStyle}
              />
            </label>

            {profileSchema.hasNiches && (
              <label className="block text-sm font-medium">
                Art categories (separate with commas)
                <input
                  value={editDraft.category}
                  onChange={(e) => setEditDraft({ ...editDraft, category: e.target.value })}
                  className={inputStyle}
                />
              </label>
            )}

            <label className="block text-sm font-medium">
              Profile picture URL
              <input
                value={editDraft.avatar}
                onChange={(e) => setEditDraft({ ...editDraft, avatar: e.target.value })}
                placeholder="https://..."
                className={inputStyle}
              />
            </label>

            <label className="block text-sm font-medium">
              Bio
              <textarea
                value={editDraft.bio}
                onChange={(e) => setEditDraft({ ...editDraft, bio: e.target.value })}
                rows={4}
                maxLength={500}
                className={inputStyle}
              />
            </label>

            {profileError && <p className="text-sm text-red-500">{profileError}</p>}

            <div className="flex gap-3">
              <button
                onClick={saveProfile}
                disabled={profileSaving}
                className="bg-[#d6a437] text-black rounded-full px-8 py-3 text-sm font-semibold hover:bg-[#e5bd55] disabled:opacity-50"
              >
                {profileSaving ? "Saving..." : "Save changes"}
              </button>
              <button
                onClick={() => {
                  setEditDraft(profile);
                  setProfileError("");
                  setView("main");
                }}
                className={`border ${border} rounded-full px-8 py-3 text-sm hover:border-[#d6a437]`}
              >
                Cancel
              </button>
            </div>
          </div>
        </section>
      )}

      {/* SETTINGS */}

      {view === "settings" && (
        <section className="max-w-2xl mx-auto px-5 md:px-10 py-12 min-h-[85vh]">
          <button
            onClick={() => setView("main")}
            className={`${muted} text-sm mb-6 hover:text-[#d6a437]`}
          >
            ← Back
          </button>

          <h1 className="text-3xl font-semibold tracking-tight mb-8">Settings.</h1>

          <div className={`border rounded-2xl p-6 mb-6 ${panel}`}>
            <h2 className="font-semibold mb-4">Appearance</h2>
            <div className="flex gap-3">
              {(["light", "dark", "system"] as const).map((option) => (
                <button
                  key={option}
                  onClick={() => changeTheme(option)}
                  className={`px-5 py-2 rounded-full text-sm capitalize ${
                    theme === option
                      ? "bg-[#d6a437] text-black"
                      : `border ${border}`
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          <div className={`border rounded-2xl p-6 mb-6 ${panel}`}>
            <h2 className="font-semibold mb-4">Notifications</h2>
            {(
              [
                ["followers", "New followers"],
                ["likes", "Likes on your artwork"],
                ["messages", "Messages"],
                ["activity", "Activity from artists you follow"],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="flex items-center justify-between py-3">
                <span className="text-sm">{label}</span>
                <Toggle
                  label={label}
                  checked={notifications[key]}
                  onChange={(value) =>
                    setNotifications({ ...notifications, [key]: value })
                  }
                />
              </div>
            ))}
          </div>

          <div className={`border rounded-2xl p-6 mb-6 ${panel}`}>
            <h2 className="font-semibold mb-4">Privacy</h2>
            <div className="flex items-center justify-between py-3">
              <span className="text-sm">Private account</span>
              <Toggle label="Private account" checked={isPrivate} onChange={setIsPrivate} />
            </div>

            <label className="block text-sm mt-3">
              Who can message you
              <select
                value={messagePermission}
                onChange={(e) => setMessagePermission(e.target.value)}
                className={inputStyle}
              >
                <option>Everyone</option>
                <option>People you follow</option>
                <option>No one</option>
              </select>
            </label>
          </div>

          <p className={`${muted} text-xs mb-6`}>
            Notification and privacy settings are saved on this device only for now.
          </p>

          {isAdmin && (
            <div className={`border rounded-2xl p-6 mb-6 ${panel}`}>
              <h2 className="font-semibold mb-4">
                Feedback inbox ({feedbackList.length})
              </h2>
              {feedbackList.length === 0 ? (
                <p className={`${muted} text-sm`}>No feedback yet.</p>
              ) : (
                <div className="max-h-96 overflow-y-auto">
                  {feedbackList.map((f) => {
                    const author = registeredArtists.find((a) => a.id === f.user_id);
                    return (
                      <div key={f.id} className={`py-4 border-b last:border-b-0 ${border}`}>
                        <p className="text-sm">
                          <strong>{author?.name || "Artist"}</strong>{" "}
                          <span className={`${muted} text-xs`}>
                            {author?.username || ""} · {shortTime(f.created_at)}
                          </span>
                        </p>
                        <p className="text-sm mt-1 break-words whitespace-pre-wrap">
                          {f.text}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <button
            onClick={logOut}
            className="border border-red-500/50 text-red-500 rounded-full px-8 py-3 text-sm hover:bg-red-500/10"
          >
            Log out
          </button>
        </section>
      )}

      {/* ARTIST PROFILE */}

      {view === "artist-profile" && selectedArtist && (
        <section className="max-w-4xl mx-auto px-5 md:px-10 py-12 min-h-[85vh]">
          <button
            onClick={() => {
              setView("main");
              setSelectedArtist(null);
            }}
            className={`${muted} text-sm mb-6 hover:text-[#d6a437]`}
          >
            ← Back
          </button>

          <div className="flex flex-col sm:flex-row sm:items-center gap-6 mb-10">
            <Avatar src={selectedArtist.image} name={selectedArtist.name} size={96} />

            <div className="flex-1">
              <h1 className="text-3xl font-semibold tracking-tight">
                {selectedArtist.name}
              </h1>
              <p className={`${muted} text-sm mt-1`}>{selectedArtist.username}</p>
              <p className="text-xs text-[#a17a29] mt-2">
                {selectedArtist.category} · {selectedArtist.country}
              </p>
              <p className={`${muted} text-sm mt-3 max-w-xl`}>{selectedArtist.bio}</p>

              <div className="flex gap-6 mt-4 text-sm">
                <span>
                  <strong>{followerCount(selectedArtist.id)}</strong>{" "}
                  <span className={muted}>followers</span>
                </span>
                <span>
                  <strong>{followingCount(selectedArtist.id)}</strong>{" "}
                  <span className={muted}>following</span>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3 mt-4">
                {followButton(selectedArtist)}

                {selectedArtist.id && selectedArtist.id !== currentUserId && (
                  <button
                    onClick={() => openChat(selectedArtist.id)}
                    className={`border ${border} rounded-full px-6 py-2.5 text-sm hover:border-[#d6a437]`}
                  >
                    Message
                  </button>
                )}
              </div>
            </div>
          </div>

          <h2 className="font-semibold text-lg mb-5">Artwork</h2>

          {(() => {
            const theirWork = allArtworks.filter((art) =>
              selectedArtist.id
                ? art.artistId === selectedArtist.id
                : art.artist === selectedArtist.name
            );

            return theirWork.length > 0 ? (
              <div className="columns-1 sm:columns-2 gap-5">
                {theirWork.map((art, index) => artworkCard(art, index))}
              </div>
            ) : (
              <p className={`${muted} py-6`}>
                {selectedArtist.name} hasn't uploaded any artwork yet.
              </p>
            );
          })()}
        </section>
      )}

      {/* ARTWORK DETAILS + COMMENTS */}

      {openArtwork && openArtwork.id && (
        <div
          className="fixed inset-0 z-[200] bg-black/70 flex items-center justify-center p-4"
          onClick={() => setOpenArtworkId("")}
        >
          <div
            className={`max-w-4xl w-full max-h-[90vh] overflow-hidden rounded-2xl border flex flex-col md:flex-row ${panel}`}
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={imageUrl(openArtwork.image)}
              alt={openArtwork.title}
              className="md:w-3/5 max-h-[40vh] md:max-h-none object-contain bg-black"
            />

            <div className="md:w-2/5 flex flex-col min-h-0 flex-1">
              <div className={`p-5 border-b ${border}`}>
                <div className="flex justify-between items-start gap-3">
                  <div>
                    <h2 className="font-semibold text-lg">{openArtwork.title}</h2>
                    <p className={`${muted} text-sm mt-1`}>
                      By {artistLink(openArtwork.artist, openArtwork.artistId)}
                    </p>
                  </div>
                  <button
                    onClick={() => setOpenArtworkId("")}
                    className={muted}
                    aria-label="Close"
                  >
                    ✕
                  </button>
                </div>

                {openArtwork.description && (
                  <p className={`${muted} text-sm mt-3`}>{openArtwork.description}</p>
                )}

                <div className="flex gap-3 mt-4">
                  <button
                    onClick={() => toggleLike(openArtwork)}
                    className={`rounded-full px-4 py-2 text-xs font-semibold ${
                      hasLiked(openArtwork.id)
                        ? "bg-red-500 text-white"
                        : `border ${border}`
                    }`}
                  >
                    {hasLiked(openArtwork.id) ? "♥" : "♡"} {likeCount(openArtwork.id)}
                  </button>
                  <button
                    onClick={() => toggleSave(openArtwork)}
                    className={`rounded-full px-4 py-2 text-xs font-semibold ${
                      savedIds.includes(openArtwork.id)
                        ? "bg-[#d6a437] text-black"
                        : `border ${border}`
                    }`}
                  >
                    {savedIds.includes(openArtwork.id) ? "Saved" : "Save"}
                  </button>
                  <button
                    onClick={() => shareArtwork(openArtwork)}
                    className={`border ${border} rounded-full px-4 py-2 text-xs`}
                  >
                    Share
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4 min-h-[120px]">
                {commentCount(openArtwork.id) === 0 && (
                  <p className={`${muted} text-sm`}>
                    No comments yet. Start the conversation.
                  </p>
                )}

                {comments
                  .filter((c) => c.artwork_id === openArtwork.id)
                  .map((c) => {
                    const author = registeredArtists.find((a) => a.id === c.user_id);
                    return (
                      <div key={c.id} className="flex gap-3">
                        <Avatar
                          src={author?.image}
                          name={author?.name || "?"}
                          size={32}
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm">
                            <strong>{author?.name || "Artist"}</strong>{" "}
                            <span className={`${muted} text-xs`}>
                              {shortTime(c.created_at)}
                            </span>
                          </p>
                          <p className="text-sm mt-0.5 break-words">{c.text}</p>
                        </div>
                        {c.user_id === currentUserId && (
                          <button
                            onClick={() => deleteComment(c.id)}
                            className={`${muted} text-xs hover:text-red-500`}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    );
                  })}
              </div>

              <div className={`flex gap-2 p-4 border-t ${border}`}>
                <input
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") addComment();
                  }}
                  placeholder="Add a comment"
                  maxLength={1000}
                  className={`${inputStyle} mt-0 flex-1`}
                />
                <button
                  onClick={addComment}
                  className="bg-[#d6a437] text-black rounded-full px-5 text-sm font-semibold"
                >
                  Post
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EXHIBITION DETAILS */}

      {selectedExhibition && (
        <div
          className="fixed inset-0 z-[200] bg-black/70 flex items-center justify-center p-5"
          onClick={() => setSelectedExhibition(null)}
        >
          <div
            className={`max-w-lg w-full rounded-2xl overflow-hidden border ${panel}`}
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={imageUrl(selectedExhibition.image)}
              alt={selectedExhibition.title}
              className="w-full h-56 object-cover"
            />
            <div className="p-6">
              <h2 className="text-xl font-semibold">{selectedExhibition.title}</h2>
              <p className={`${muted} text-sm mt-2`}>
                {selectedExhibition.venue}, {selectedExhibition.city},{" "}
                {selectedExhibition.country}
              </p>
              <p className="text-sm text-[#b1842d] mt-1">
                {selectedExhibition.date} · {selectedExhibition.format} ·{" "}
                {exhibitionStatus(selectedExhibition.date, currentDate)}
              </p>
              <p className="text-sm mt-4">{selectedExhibition.description}</p>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => toggleFollowExhibition(selectedExhibition.id)}
                  className={`rounded-full px-6 py-2.5 text-sm font-semibold ${
                    followedExhibitions.includes(selectedExhibition.id)
                      ? "bg-[#d6a437] text-black"
                      : `border ${border} hover:border-[#d6a437]`
                  }`}
                >
                  {followedExhibitions.includes(selectedExhibition.id)
                    ? "Following"
                    : "Follow exhibition"}
                </button>
                <button
                  onClick={() => setSelectedExhibition(null)}
                  className={`border ${border} rounded-full px-6 py-2.5 text-sm`}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SHARE ARTWORK TO AN ARTIST */}

      {shareArt && (
        <div
          className="fixed inset-0 z-[250] bg-black/70 flex items-center justify-center p-5"
          onClick={() => setShareArt(null)}
        >
          <div
            className={`max-w-md w-full max-h-[85vh] flex flex-col rounded-2xl border ${panel}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`flex items-center gap-3 p-5 border-b ${border}`}>
              <img
                src={imageUrl(shareArt.image)}
                alt={shareArt.title}
                className="w-12 h-12 rounded-lg object-cover shrink-0"
              />
              <div className="min-w-0 flex-1">
                <h2 className="font-semibold">Share artwork</h2>
                <p className={`${muted} text-xs truncate`}>{shareArt.title}</p>
              </div>
              <button
                onClick={() => setShareArt(null)}
                className={muted}
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <div className="p-4">
              <input
                value={shareSearch}
                onChange={(e) => setShareSearch(e.target.value)}
                placeholder="Search artists"
                className={`${inputStyle} mt-0`}
              />
            </div>

            <div className="flex-1 overflow-y-auto px-4 pb-2">
              {(() => {
                const q = shareSearch.trim().toLowerCase();
                const recent = new Set(conversations.map((c) => c.partnerId));
                const people = registeredArtists
                  .filter((a) => a.id && a.id !== currentUserId)
                  .filter(
                    (a) =>
                      !q ||
                      a.name.toLowerCase().includes(q) ||
                      a.username.toLowerCase().includes(q)
                  )
                  .sort(
                    (a, b) =>
                      Number(recent.has(b.id!)) +
                      Number(isFollowing(b.id)) -
                      (Number(recent.has(a.id!)) + Number(isFollowing(a.id)))
                  );

                if (people.length === 0) {
                  return (
                    <p className={`${muted} text-sm py-6 text-center`}>
                      No artists found.
                    </p>
                  );
                }

                return people.map((a) => (
                  <div
                    key={a.id}
                    className={`flex items-center gap-3 py-3 border-b last:border-b-0 ${border}`}
                  >
                    <Avatar src={a.image} name={a.name} size={40} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{a.name}</p>
                      <p className={`${muted} text-xs truncate`}>{a.username}</p>
                    </div>
                    <button
                      onClick={() => sendArtworkTo(a)}
                      disabled={!!shareBusy}
                      className="bg-[#d6a437] text-black rounded-full px-5 py-2 text-xs font-semibold hover:bg-[#e5bd55] disabled:opacity-50"
                    >
                      {shareBusy === a.id ? "Sending..." : "Send"}
                    </button>
                  </div>
                ));
              })()}
            </div>

            <div className={`p-4 border-t ${border}`}>
              <button
                onClick={() => {
                  const art = shareArt;
                  setShareArt(null);
                  shareExternally(art);
                }}
                className={`w-full border ${border} rounded-full py-2.5 text-sm hover:border-[#d6a437]`}
              >
                Share outside the app / copy link
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SEND FEEDBACK */}

      {feedbackOpen && (
        <div
          className="fixed inset-0 z-[200] bg-black/70 flex items-center justify-center p-5"
          onClick={() => !feedbackSending && setFeedbackOpen(false)}
        >
          <div
            className={`max-w-lg w-full rounded-2xl border p-6 ${panel}`}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-xl font-semibold">Send feedback</h2>
            <p className={`${muted} text-sm mt-2`}>
              Tell us what you like, what is confusing, or what you would love to see in e-ART.
            </p>
            <textarea
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
              placeholder="Write your feedback here..."
              rows={6}
              maxLength={2000}
              className={inputStyle}
            />
            <div className="flex gap-3 mt-5">
              <button
                onClick={sendFeedback}
                disabled={feedbackSending || !feedbackText.trim()}
                className="bg-[#d6a437] text-black rounded-full px-8 py-3 text-sm font-semibold hover:bg-[#e5bd55] disabled:opacity-50"
              >
                {feedbackSending ? "Sending..." : "Send"}
              </button>
              <button
                onClick={() => setFeedbackOpen(false)}
                disabled={feedbackSending}
                className={`border ${border} rounded-full px-8 py-3 text-sm hover:border-[#d6a437] disabled:opacity-50`}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOAST */}

      {toast && (
        <div className="fixed bottom-24 md:bottom-8 left-1/2 -translate-x-1/2 z-[300] bg-black text-white text-sm rounded-full px-5 py-3 shadow-xl max-w-[90vw] text-center">
          {toast}
        </div>
      )}

      {/* MOBILE BOTTOM NAVIGATION */}

      <nav
        className={`md:hidden fixed bottom-0 inset-x-0 z-50 border-t flex justify-around items-center py-2 ${
          isDark ? "bg-[#111] border-white/10" : "bg-[#faf9f6] border-black/10"
        }`}
      >
        {navigation.map((item) => (
          <button
            key={item.name}
            onClick={() => goTo(item.name)}
            aria-label={item.name}
            className={`relative flex flex-col items-center text-[10px] px-3 py-1 ${
              activePage === item.name ? "text-[#d6a437] font-bold" : muted
            } ${
              item.name === "Upload"
                ? "bg-[#d6a437] !text-black rounded-full w-11 h-11 justify-center"
                : ""
            }`}
          >
            <span className="text-xl leading-none">{item.icon}</span>
            {item.name !== "Upload" && <span className="mt-1">{item.name}</span>}
            {item.name === "Chats" && totalUnread > 0 && (
              <span className="absolute top-0 right-1 bg-[#d6a437] text-black text-[9px] rounded-full min-w-4 h-4 px-1 flex items-center justify-center font-bold">
                {totalUnread}
              </span>
            )}
          </button>
        ))}
      </nav>
    </main>
  );
}