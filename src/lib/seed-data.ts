import { computeMatch } from "./matching";
import { AgentLogEntry, PublicItem } from "./types";

export interface SeedItemInput {
  id: string;
  reporter_id: string;
  reporter_name: string;
  item_type: "lost" | "found";
  name: string;
  category: PublicItem["category"];
  brand: string | null;
  color: string | null;
  secondary_color: string | null;
  description: string;
  identifying_features: string | null;
  location: string;
  event_date: string;
  event_time: string | null;
  image_url: string;
  private_details?: string[];
}

export interface SeedUserInput {
  id: string;
  name: string;
  email: string;
  role: "student" | "staff" | "admin";
}

function getDemoDateOffset(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

export function buildBaselineSeedPayload() {
  const now = new Date().toISOString();

  const users: SeedUserInput[] = [
    { id: "user-demo-student-1", name: "Maya Patel", email: "maya.p@campus.edu", role: "student" },
    { id: "user-demo-student-2", name: "Liam Chen", email: "liam.c@campus.edu", role: "student" },
    { id: "user-demo-staff-1", name: "Campus Library Desk", email: "desk@campus.edu", role: "staff" },
    { id: "user-demo-admin-1", name: "Demo Admin Reviewer", email: "admin@campus.edu", role: "admin" },
  ];

  const rawItems: SeedItemInput[] = [
    {
      id: "demo-lost-wallet-1",
      reporter_id: "user-demo-student-1",
      reporter_name: "Maya Patel",
      item_type: "lost",
      name: "Black Leather Bifold Wallet",
      category: "Wallets",
      brand: "Fossil",
      color: "Black",
      secondary_color: "Silver",
      description:
        "Slim matte black leather bifold wallet last seen on the second floor study tables near the quiet reading room.",
      identifying_features: "Slightly worn edges and silver snap flap",
      location: "Main Library",
      event_date: getDemoDateOffset(1),
      event_time: "14:30",
      image_url: "/demo-items/wallet-black-lost.jpg",
    },
    {
      id: "demo-found-wallet-1",
      reporter_id: "user-demo-staff-1",
      reporter_name: "Campus Library Desk",
      item_type: "found",
      name: "Black Leather Wallet",
      category: "Wallets",
      brand: "Fossil",
      color: "Black",
      secondary_color: null,
      description:
        "Black leather bifold wallet turned in after being found under a desk on the 2nd floor of the Main Library.",
      identifying_features: "Matte grain leather with zippered interior pocket",
      location: "Main Library",
      event_date: getDemoDateOffset(1),
      event_time: "16:15",
      image_url: "/demo-items/wallet-black-found.jpg",
      private_details: [
        "A small blue thread is tied to the interior coin-pocket zipper",
        "Contains a Bean & Book campus coffee punch card with four stamps",
      ],
    },
    {
      id: "demo-lost-bottle-2",
      reporter_id: "user-demo-student-2",
      reporter_name: "Liam Chen",
      item_type: "lost",
      name: "Blue Insulated Water Bottle",
      category: "Accessories",
      brand: "Hydro Flask",
      color: "Blue",
      secondary_color: "Black",
      description:
        "32oz cobalt blue stainless steel water bottle left beside the south dining booths during lunch.",
      identifying_features: "Black loop cap, matte finish",
      location: "Student Union & Cafeteria",
      event_date: getDemoDateOffset(2),
      event_time: "12:45",
      image_url: "/demo-items/bottle-blue-lost.jpg",
    },
    {
      id: "demo-found-bottle-2",
      reporter_id: "user-demo-staff-1",
      reporter_name: "Campus Library Desk",
      item_type: "found",
      name: "Cobalt Blue Stainless Water Bottle",
      category: "Accessories",
      brand: "Hydro Flask",
      color: "Blue",
      secondary_color: "Black",
      description:
        "Blue insulated water bottle found near the cafeteria seating area after the midday rush.",
      identifying_features: "Wide-mouth black loop lid",
      location: "Student Union & Cafeteria",
      event_date: getDemoDateOffset(2),
      event_time: "13:30",
      image_url: "/demo-items/bottle-blue-found.jpg",
      private_details: [
        "Small dent and scratch along the bottom left rim",
        "Yellow mountain outline decal stuck underneath the base",
      ],
    },
    {
      id: "demo-lost-earbuds-3",
      reporter_id: "user-demo-student-1",
      reporter_name: "Maya Patel",
      item_type: "lost",
      name: "White Wireless Earbuds in Case",
      category: "Electronics",
      brand: "Apple",
      color: "White",
      secondary_color: null,
      description:
        "White wireless earbuds charging case dropped near row G in Lecture Hall B after Algorithms class.",
      identifying_features: "Standard white glossy case",
      location: "Lecture Hall A–C",
      event_date: getDemoDateOffset(1),
      event_time: "11:10",
      image_url: "/demo-items/earbuds-white-lost.jpg",
    },
    {
      id: "demo-found-earbuds-3",
      reporter_id: "user-demo-student-2",
      reporter_name: "Liam Chen",
      item_type: "found",
      name: "White Wireless Earbuds Charging Case",
      category: "Electronics",
      brand: "Apple",
      color: "White",
      secondary_color: null,
      description:
        "Found a white wireless earbuds charging case under a seat in Lecture Hall B.",
      identifying_features: "Both earbuds inside, amber charge light",
      location: "Lecture Hall A–C",
      event_date: getDemoDateOffset(1),
      event_time: "12:00",
      image_url: "/demo-items/earbuds-white-found.jpg",
      private_details: [
        "Tiny blue ink mark inside the upper magnetic lid hinge",
        "Left earbud mesh has a slight scuff near the sensor",
      ],
    },
    {
      id: "demo-found-id-4",
      reporter_id: "user-demo-staff-1",
      reporter_name: "Campus Library Desk",
      item_type: "found",
      name: "Campus Student ID Card",
      category: "ID cards",
      brand: null,
      color: "White",
      secondary_color: "Indigo",
      description:
        "University student ID badge found on the path outside the Security & Campus Desk. Owner identity withheld pending desk verification.",
      identifying_features: "Clear plastic sleeve with barcode",
      location: "Security & Campus Desk",
      event_date: getDemoDateOffset(3),
      event_time: "09:20",
      image_url: "/demo-items/id-card.jpg",
      private_details: [
        "Cardholder first name starts with K and graduation year is 2027",
        "Hologram sticker on the back corner is peeling slightly",
      ],
    },
    {
      id: "demo-found-keys-5",
      reporter_id: "user-demo-staff-1",
      reporter_name: "Campus Library Desk",
      item_type: "found",
      name: "Two Brass Keys on Indigo Lanyard",
      category: "Keys",
      brand: "Schlage",
      color: "Gold",
      secondary_color: "Indigo",
      description:
        "Pair of brass keys attached to an indigo nylon lanyard found outside the Engineering Building entrance.",
      identifying_features: "Split steel ring, two brass house/dorm keys",
      location: "Engineering Building",
      event_date: getDemoDateOffset(2),
      event_time: "17:05",
      image_url: "/demo-items/keys-lanyard.jpg",
      private_details: [
        "Small circular rubber tag with hand-written room number 4B on the ring",
      ],
    },
    {
      id: "demo-lost-laptop-6",
      reporter_id: "user-demo-student-2",
      reporter_name: "Liam Chen",
      item_type: "lost",
      name: '14" Silver Ultrabook Laptop',
      category: "Electronics",
      brand: "Dell",
      color: "Silver",
      secondary_color: "Black",
      description:
        "Left my silver 14-inch laptop in the Science Complex atrium study pod before lab.",
      identifying_features: "Aluminum chassis, matte black keyboard",
      location: "Science Complex",
      event_date: getDemoDateOffset(4),
      event_time: "15:40",
      image_url: "/demo-items/laptop-silver.jpg",
    },
    {
      id: "demo-found-hoodie-7",
      reporter_id: "user-demo-staff-1",
      reporter_name: "Campus Library Desk",
      item_type: "found",
      name: "Navy Blue Campus Zip Hoodie",
      category: "Clothing",
      brand: "Champion",
      color: "Navy",
      secondary_color: null,
      description:
        "Medium-weight navy fleece hoodie left on the bleachers at the Campus Recreation Center.",
      identifying_features: "Front kangaroo pockets, missing right drawstring aglet",
      location: "Campus Recreation Center",
      event_date: getDemoDateOffset(3),
      event_time: "19:15",
      image_url: "/demo-items/hoodie-navy.jpg",
      private_details: [
        "Name initials J.R. written on the inside neck care tag",
      ],
    },
    {
      id: "demo-lost-backpack-8",
      reporter_id: "user-demo-student-1",
      reporter_name: "Maya Patel",
      item_type: "lost",
      name: "Charcoal 22L Canvas Daypack",
      category: "Bags",
      brand: "Herschel",
      color: "Gray",
      secondary_color: "Black",
      description:
        "Charcoal gray backpack forgotten near the Bus Loop bench during the 5 PM shuttle arrival.",
      identifying_features: "Front zippered pocket and top haul handle",
      location: "Bus Loop & Transit Hub",
      event_date: getDemoDateOffset(5),
      event_time: "17:10",
      image_url: "/demo-items/backpack-charcoal.jpg",
    },
    {
      id: "demo-found-book-9",
      reporter_id: "user-demo-student-2",
      reporter_name: "Liam Chen",
      item_type: "found",
      name: "Multivariable Calculus Textbook",
      category: "Books",
      brand: "Stewart",
      color: "Red",
      secondary_color: "White",
      description:
        "Hardcover 8th edition calculus textbook found on a seminar table in Arts & Humanities Wing.",
      identifying_features: "Red cover with white title block",
      location: "Arts & Humanities Wing",
      event_date: getDemoDateOffset(4),
      event_time: "14:00",
      image_url: "/demo-items/textbook-calc.jpg",
      private_details: [
        "Yellow sticky note bookmark on page 412 with a trig identity formula",
      ],
    },
    {
      id: "demo-found-sunglasses-10",
      reporter_id: "user-demo-staff-1",
      reporter_name: "Campus Library Desk",
      item_type: "found",
      name: "Tortoiseshell Sunglasses",
      category: "Accessories",
      brand: "Ray-Ban",
      color: "Brown",
      secondary_color: "Black",
      description:
        "Classic tortoiseshell sunglasses found on a courtyard bench at North Residence Quad.",
      identifying_features: "Dark tinted lenses, rounded square frame",
      location: "North Residence Quad",
      event_date: getDemoDateOffset(2),
      event_time: "16:20",
      image_url: "/demo-items/sunglasses-tortoise.jpg",
      private_details: [
        "Right temple hinge is slightly loose and has a tiny scratch near the nose bridge",
      ],
    },
    {
      id: "demo-lost-umbrella-11",
      reporter_id: "user-demo-student-1",
      reporter_name: "Maya Patel",
      item_type: "lost",
      name: "Olive Green Compact Umbrella",
      category: "Other",
      brand: "Totes",
      color: "Green",
      secondary_color: "Black",
      description:
        "Foldable olive green umbrella left in the umbrella stand outside Main Library.",
      identifying_features: "Curved dark handle",
      location: "Main Library",
      event_date: getDemoDateOffset(6),
      event_time: "08:50",
      image_url: "/demo-items/umbrella-olive.jpg",
    },
    {
      id: "demo-found-watch-12",
      reporter_id: "user-demo-staff-1",
      reporter_name: "Campus Library Desk",
      item_type: "found",
      name: "Midnight Sport Smartwatch",
      category: "Electronics",
      brand: "Garmin",
      color: "Black",
      secondary_color: "Indigo",
      description:
        "Digital fitness smartwatch found inside locker room bench area at Campus Recreation Center.",
      identifying_features: "Square watch face with silicone sport strap",
      location: "Campus Recreation Center",
      event_date: getDemoDateOffset(1),
      event_time: "18:40",
      image_url: "/demo-items/watch-sport.jpg",
      private_details: [
        "Watch face wallpaper shows a mountain trail elevation widget and 24-hour clock",
      ],
    },
    {
      id: "demo-lost-charger-13",
      reporter_id: "user-demo-student-2",
      reporter_name: "Liam Chen",
      item_type: "lost",
      name: "65W USB-C Laptop Power Adapter",
      category: "Electronics",
      brand: "Anker",
      color: "White",
      secondary_color: null,
      description:
        "White 65W GaN USB-C charger brick plugged into wall outlet in Engineering Building room 204.",
      identifying_features: "Foldable prongs with braided white cable",
      location: "Engineering Building",
      event_date: getDemoDateOffset(3),
      event_time: "15:00",
      image_url: "/demo-items/charger-usbc.jpg",
    },
    {
      id: "demo-found-notebook-14",
      reporter_id: "user-demo-student-1",
      reporter_name: "Maya Patel",
      item_type: "found",
      name: "A5 Black Hardbound Grid Notebook",
      category: "Books",
      brand: "Moleskine",
      color: "Black",
      secondary_color: "Indigo",
      description:
        "Hardcover black grid notebook left on a lab counter in Science Complex.",
      identifying_features: "Indigo elastic closure band",
      location: "Science Complex",
      event_date: getDemoDateOffset(2),
      event_time: "10:15",
      image_url: "/demo-items/notebook-black.jpg",
      private_details: [
        "First page contains a sketch of a circuit diagram and a red ink date stamp",
      ],
    },
    {
      id: "demo-lost-headphones-15",
      reporter_id: "user-demo-student-2",
      reporter_name: "Liam Chen",
      item_type: "lost",
      name: "Matte Black Over-Ear ANC Headphones",
      category: "Electronics",
      brand: "Sony",
      color: "Black",
      secondary_color: null,
      description:
        "Over-ear noise-cancelling headphones left at the quiet study carrels in Main Library.",
      identifying_features: "Matte black earcups with swivel hinge",
      location: "Main Library",
      event_date: getDemoDateOffset(2),
      event_time: "20:00",
      image_url: "/demo-items/headphones-black.jpg",
    },
    {
      id: "demo-found-scarf-16",
      reporter_id: "user-demo-staff-1",
      reporter_name: "Campus Library Desk",
      item_type: "found",
      name: "Burgundy Wool Knit Scarf",
      category: "Clothing",
      brand: null,
      color: "Maroon",
      secondary_color: null,
      description:
        "Warm burgundy knit wool scarf left on a chair inside Student Union & Cafeteria.",
      identifying_features: "Ribbed knit texture, no visible brand tag",
      location: "Student Union & Cafeteria",
      event_date: getDemoDateOffset(5),
      event_time: "18:05",
      image_url: "/demo-items/scarf-maroon.jpg",
      private_details: [
        "Handmade small green stitch repair near one fringed end",
      ],
    },
    {
      id: "demo-found-calc-17",
      reporter_id: "user-demo-staff-1",
      reporter_name: "Campus Library Desk",
      item_type: "found",
      name: "TI-84 Plus Graphing Calculator",
      category: "Electronics",
      brand: "Texas Instruments",
      color: "Black",
      secondary_color: "Gray",
      description:
        "Graphing calculator collected after midterm exam in Lecture Hall A–C.",
      identifying_features: "Slide-on protective cover, indigo accent enter key",
      location: "Lecture Hall A–C",
      event_date: getDemoDateOffset(4),
      event_time: "13:15",
      image_url: "/demo-items/calculator-ti.jpg",
      private_details: [
        "Has a small silver star sticker on the back battery cover",
      ],
    },
  ];

  const items: PublicItem[] = [];
  const privateDetails: Array<{
    id: string;
    item_id: string;
    private_details: string[];
    created_at: string;
  }> = [];

  rawItems.forEach((item, index) => {
    const created = new Date(Date.now() - (rawItems.length - index) * 1800 * 1000).toISOString();
    items.push({
      id: item.id,
      reporter_id: item.reporter_id,
      reporter_name: item.reporter_name,
      item_type: item.item_type,
      name: item.name,
      category: item.category,
      brand: item.brand,
      color: item.color,
      secondary_color: item.secondary_color,
      description: item.description,
      identifying_features: item.identifying_features,
      location: item.location,
      event_date: item.event_date,
      event_time: item.event_time,
      image_url: item.image_url,
      status: "open",
      ai_assisted: item.item_type === "found",
      is_demo: true,
      created_at: created,
    });

    if (item.private_details && item.private_details.length > 0) {
      privateDetails.push({
        id: `priv-${item.id}`,
        item_id: item.id,
        private_details: item.private_details,
        created_at: created,
      });
    }
  });

  const demoMatchIds: Record<string, string> = {
    "demo-lost-wallet-1::demo-found-wallet-1": "match-demo-wallet",
    "demo-lost-bottle-2::demo-found-bottle-2": "match-demo-bottle",
    "demo-lost-earbuds-3::demo-found-earbuds-3": "match-demo-earbuds",
  };

  const lostItems = items.filter((i) => i.item_type === "lost");
  const foundItems = items.filter((i) => i.item_type === "found");
  const matchedItemIds = new Set<string>();
  const matches: Array<{
    id: string;
    lost_item_id: string;
    found_item_id: string;
    score: number;
    explanation: string;
    evidence: ReturnType<typeof computeMatch>["evidence"];
    status: "pending";
    created_at: string;
  }> = [];

  for (const lost of lostItems) {
    for (const found of foundItems) {
      const computed = computeMatch(lost, found);
      if (computed.compatible && computed.score >= 60) {
        const pairKey = `${lost.id}::${found.id}`;
        const matchId = demoMatchIds[pairKey] || `match-demo-${lost.id.slice(-4)}-${found.id.slice(-4)}`;
        matches.push({
          id: matchId,
          lost_item_id: lost.id,
          found_item_id: found.id,
          score: computed.score,
          explanation: computed.explanation,
          evidence: computed.evidence,
          status: "pending",
          created_at: now,
        });
        matchedItemIds.add(lost.id);
        matchedItemIds.add(found.id);
      }
    }
  }

  for (const item of items) {
    if (matchedItemIds.has(item.id)) {
      item.status = "matched";
    }
  }

  const logs: AgentLogEntry[] = [
    {
      id: "log-demo-1",
      related_item_id: "demo-found-wallet-1",
      related_match_id: null,
      service: "Intake AI",
      event_type: "demo_seed_intake",
      status: "info",
      safe_output:
        "Seeded sample found report: Black Leather Wallet (Main Library). Private ownership clues stored separately.",
      is_demo: true,
      created_at: now,
    },
    {
      id: "log-demo-2",
      related_item_id: "demo-lost-wallet-1",
      related_match_id: "match-demo-wallet",
      service: "Matching Engine",
      event_type: "demo_seed_match",
      status: "success",
      safe_output:
        "Sample deterministic match generated between lost & found black leather wallets near Main Library.",
      is_demo: true,
      created_at: now,
    },
  ];

  return { now, users, items, privateDetails, matches, logs };
}
