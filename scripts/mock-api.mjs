import http from "node:http";

const PORT = 8001;

const packs = [
  {
    id: 1,
    slug: "birthday",
    name: "Birthday",
    description: "Kids & adult birthday",
    version: "1.0",
    is_system: true,
    roles: [
      { id: 1, key: "birthday_person", label: "Birthday person / Birthday child", group_key: "Principals", sort_order: 1 },
      { id: 2, key: "mother", label: "Mother", group_key: "Parents / guardians", sort_order: 2 },
      { id: 3, key: "father", label: "Father", group_key: "Parents / guardians", sort_order: 3 },
      { id: 4, key: "sibling", label: "Sibling", group_key: "Family", sort_order: 4 },
      { id: 5, key: "photographer", label: "Photographer", group_key: "Shared", is_exclude_default: true, sort_order: 90 },
      { id: 6, key: "cake_helpers", label: "Cake helpers", group_key: "Party", sort_order: 5 },
    ],
  },
  {
    id: 2,
    slug: "wedding",
    name: "Wedding / Muhurtham",
    is_system: true,
    roles: [
      { id: 11, key: "groom", label: "Groom", group_key: "Couple", side: "groom_side", sort_order: 1 },
      { id: 12, key: "bride", label: "Bride", group_key: "Couple", side: "bride_side", sort_order: 2 },
      { id: 13, key: "photographer", label: "Photographer", group_key: "Shared", is_exclude_default: true, sort_order: 90 },
    ],
  },
  {
    id: 3,
    slug: "corporate",
    name: "Corporate / conference",
    is_system: true,
    roles: [
      { id: 21, key: "ceo", label: "CEO / MD", group_key: "Leadership", sort_order: 1 },
      { id: 22, key: "award_recipient", label: "Award recipient", group_key: "Program", sort_order: 2 },
      { id: 23, key: "photographer", label: "Photographer", group_key: "Shared", is_exclude_default: true, sort_order: 90 },
    ],
  },
];

let albumPacks = [packs[0]];
let identities = [
  {
    id: 1,
    album_id: 1,
    label: "Aarav · Birthday person / Birthday child",
    role_key: "birthday_person",
    group_key: "Principals",
    has_centroid: true,
    sample_image_ids: [1],
    crop_previews: [
      {
        key: "k1",
        preview_url:
          "https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?w=256&h=256&fit=crop",
        is_primary: true,
      },
    ],
  },
  {
    id: 2,
    album_id: 1,
    label: "Meena · Mother",
    role_key: "mother",
    group_key: "Parents / guardians",
    has_centroid: true,
    sample_image_ids: [2],
    crop_previews: [
      {
        key: "k2",
        preview_url:
          "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=256&h=256&fit=crop",
        is_primary: true,
      },
    ],
  },
  {
    id: 3,
    album_id: 1,
    label: "Karthik · Father",
    role_key: "father",
    group_key: "Parents / guardians",
    has_centroid: false,
    sample_image_ids: [],
    crop_previews: [],
  },
];

const album = {
  id: 1,
  title: "Priya Birthday Album",
  status: "DRAFT",
  event_type_id: 4,
  event_type: {
    id: 4,
    name: "Birthday",
    slug: "birthday",
    default_role_pack_slug: "birthday",
  },
  sheet_count: 20,
  orientation: "LANDSCAPE",
  album_size: "12x36",
  bit_depth: 16,
};

const briefing = [
  {
    sheet_id: 10,
    sheet_order: 0,
    slot_id: 101,
    slot_name: "birthday-stage-hero",
    instruction_text:
      "Stage with birthday person; include Mother and Father for kids birthday hero frame.",
    scene_type: "stage",
    chapter: "Stage",
    must_include_roles: ["birthday_person", "mother", "father"],
    must_exclude_roles: ["photographer"],
    min_faces: 3,
    max_faces: 6,
    pose_type: "full_body",
    required_objects: ["stage"],
    resolved_must_include_identity_ids: [1, 2, 3],
    resolved_must_exclude_identity_ids: [],
    status: "EMPTY",
  },
  {
    sheet_id: 10,
    sheet_order: 0,
    slot_id: 102,
    slot_name: "cake-moment",
    instruction_text: "Cake moment on stage — Birthday child must include; cake helpers optional.",
    scene_type: "cake",
    chapter: "Cake",
    must_include_roles: ["birthday_person"],
    must_exclude_roles: ["photographer"],
    min_faces: 1,
    max_faces: 4,
    pose_type: "half_body",
    required_objects: ["cake"],
    resolved_must_include_identity_ids: [1],
    resolved_must_exclude_identity_ids: [],
    status: "EMPTY",
  },
  {
    sheet_id: 11,
    sheet_order: 1,
    slot_id: 111,
    slot_name: "family-group",
    instruction_text: "Formal family group — Birthday person + parents + siblings. Min 3 faces.",
    scene_type: "group",
    chapter: "Family",
    must_include_roles: ["birthday_person", "mother", "father"],
    must_exclude_roles: ["photographer"],
    min_faces: 3,
    resolved_must_include_identity_ids: [1, 2, 3],
    resolved_must_exclude_identity_ids: [],
    status: "EMPTY",
  },
];

const sheets = [
  {
    id: 10,
    order: 0,
    slots: [
      {
        id: 101,
        slot_id_in_layout: "birthday-stage-hero",
        status: "EMPTY",
        x_pct: 8,
        y_pct: 12,
        width_pct: 40,
        height_pct: 70,
        instructions: {
          text: briefing[0].instruction_text,
          scene_type: "stage",
          must_include_roles: ["birthday_person", "mother", "father"],
        },
      },
      {
        id: 102,
        slot_id_in_layout: "cake-moment",
        status: "EMPTY",
        x_pct: 55,
        y_pct: 15,
        width_pct: 38,
        height_pct: 65,
        instructions: {
          text: briefing[1].instruction_text,
          scene_type: "cake",
          must_include_roles: ["birthday_person"],
        },
      },
    ],
  },
  {
    id: 11,
    order: 1,
    slots: [
      {
        id: 111,
        slot_id_in_layout: "family-group",
        status: "EMPTY",
        x_pct: 10,
        y_pct: 20,
        width_pct: 80,
        height_pct: 60,
        instructions: {
          text: briefing[2].instruction_text,
          must_include_roles: ["birthday_person", "mother", "father"],
        },
      },
    ],
  },
];

function json(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "*",
    "Access-Control-Allow-Methods": "*",
  });
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  if (!chunks.length) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return {};
  }
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") return json(res, 204, {});
  const url = new URL(req.url || "/", `http://localhost:${PORT}`);
  const path = url.pathname.replace(/\/$/, "") || "/";
  const method = req.method || "GET";

  if (path === "/api/v1/auth/login" && method === "POST") {
    return json(res, 200, { access_token: "demo-token" });
  }
  if (path === "/api/v1/event-types") {
    return json(res, 200, [
      { id: 1, name: "Wedding", slug: "wedding", default_role_pack_slug: "wedding" },
      { id: 4, name: "Birthday", slug: "birthday", default_role_pack_slug: "birthday" },
      { id: 7, name: "Corporate Event", slug: "corporate", default_role_pack_slug: "corporate" },
    ]);
  }

  if (path === "/api/v1/role-packs") return json(res, 200, packs);
  if (path === "/api/v1/role-packs/by-event/birthday") return json(res, 200, packs[0]);
  if (path === "/api/v1/role-packs/album/1" && method === "GET") return json(res, 200, albumPacks);
  if (path === "/api/v1/role-packs/album/1" && method === "PUT") {
    const body = await readBody(req);
    albumPacks = packs.filter((p) => (body.pack_slugs || []).includes(p.slug));
    if (!albumPacks.length) albumPacks = [packs[0]];
    return json(res, 200, albumPacks);
  }
  if (path.match(/^\/api\/v1\/role-packs\/[^/]+\/roles$/) && method === "POST") {
    const body = await readBody(req);
    return json(res, 200, {
      id: 999,
      key: body.key,
      label: body.label,
      group_key: body.group_key || "Custom",
      is_custom: true,
      sort_order: 50,
    });
  }
  if (path.startsWith("/api/v1/role-packs/")) {
    const slug = path.split("/").pop();
    const p = packs.find((x) => x.slug === slug || String(x.id) === slug);
    return p ? json(res, 200, p) : json(res, 404, { detail: "Not found" });
  }

  if (path === "/api/v1/albums/1") return json(res, 200, album);
  if (path === "/api/v1/albums/1/identities" && method === "GET") return json(res, 200, identities);
  if (path === "/api/v1/albums/1/identities" && method === "POST") {
    const body = await readBody(req);
    const created = {
      id: identities.length + 1,
      album_id: 1,
      label: body.label,
      role_key: body.role_key || null,
      group_key: body.group_key || null,
      side: body.side || null,
      related_to_id: body.related_to_id || null,
      has_centroid: false,
      sample_image_ids: [],
      crop_previews: [],
    };
    identities.push(created);
    return json(res, 200, created);
  }
  if (path.match(/^\/api\/v1\/albums\/1\/identities\/\d+$/) && method === "PATCH") {
    const id = Number(path.split("/").pop());
    const body = await readBody(req);
    identities = identities.map((i) => (i.id === id ? { ...i, ...body } : i));
    return json(res, 200, identities.find((i) => i.id === id));
  }
  if (path.includes("/sample-upload-url") && method === "POST") {
    return json(res, 200, {
      upload_url: "http://127.0.0.1:8001/mock-put",
      key: `sample-${Date.now()}`,
    });
  }
  if (path === "/mock-put" && method === "PUT") return json(res, 200, { ok: true });

  if (path === "/api/v1/albums/1/slot-briefing") return json(res, 200, briefing);
  if (path === "/api/v1/albums/1/sync-slot-rules" && method === "POST") {
    return json(res, 200, { updated: briefing.length, message: "ok" });
  }
  if (path === "/api/v1/slot-assignments/album/1/sheets") return json(res, 200, sheets);
  if (path.startsWith("/api/v1/slot-rules/slot/")) return json(res, 404, { detail: "Not found" });
  if (path === "/api/v1/slot-rules/" || path === "/api/v1/slot-rules") {
    return json(res, 200, { id: 1 });
  }
  if (path === "/api/v1/images/1/images") return json(res, 200, []);
  if (path === "/api/v1/albums/dashboard/in-progress") {
    return json(res, 200, [
      {
        id: 1,
        title: album.title,
        status: "AUTO_FILLED",
        sheet_count: 20,
        progress_message: "Ready to review & render",
      },
    ]);
  }
  if (path === "/api/v1/albums/dashboard/completed") return json(res, 200, []);
  if (path === "/api/v1/albums/dashboard/failed") return json(res, 200, []);

  json(res, 200, { ok: true, path, method });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Mock API (PR#3) on http://127.0.0.1:${PORT}`);
});
